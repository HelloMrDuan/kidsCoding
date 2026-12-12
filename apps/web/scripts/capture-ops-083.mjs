#!/usr/bin/env node
/**
 * OPS-083 visual/interaction evidence capture.
 *
 * Candidate: the shared course-detail page on :3100 for the four stage
 *            samples (G0/G1/G2/G3 U1 L01) of the unified 96-lesson template.
 * Baseline:  optional legacy catalog lesson page for G0-U1-L01 on :3101
 *            (OPS083_BASELINE); skipped when unreachable, never faked.
 *
 * Real Chrome is driven through Playwright at the four required viewports.
 * Screenshots and a JSON report are written to docs/roadmap/OPS-083-evidence/
 * (override with OPS083_OUT) so the evidence is committed with the PR and the
 * measurements can be re-checked from GitHub.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { chromium } from '@playwright/test'

const CANDIDATE = process.env.OPS083_CANDIDATE ?? 'http://127.0.0.1:3100'
const BASELINE = process.env.OPS083_BASELINE ?? 'http://127.0.0.1:3101'
const OUT =
  process.env.OPS083_OUT ??
  path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../docs/roadmap/OPS-083-evidence')
const ROUTES = [
  { key: 'g0', lessonId: 'G0-U1-L01' },
  { key: 'g1', lessonId: 'G1-U1-L01' },
  { key: 'g2', lessonId: 'G2-U1-L01' },
  { key: 'g3', lessonId: 'G3-U1-L01' },
]
const VIEWPORTS = [
  ['desktop-1440x900', 1440, 900],
  ['laptop-1366x768', 1366, 768],
  ['tablet-768x1024', 768, 1024],
  ['mobile-375x812', 375, 812],
]

const report = { generatedAt: new Date().toISOString(), viewports: {}, checks: {} }

const routeOf = (lessonId) => `/learn/catalog/${lessonId}`

async function measure(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const el = document.querySelector(selector)
      if (!el) return null
      const box = el.getBoundingClientRect()
      return {
        top: Math.round(box.top),
        bottom: Math.round(box.bottom),
        height: Math.round(box.height),
        width: Math.round(box.width),
      }
    }
    const style = (selector, props) => {
      const el = document.querySelector(selector)
      if (!el) return null
      const computed = getComputedStyle(el)
      return Object.fromEntries(props.map((prop) => [prop, computed.getPropertyValue(prop)]))
    }
    const doc = document.documentElement
    const hero = document.querySelector('[data-testid="course-detail-hero"]')
    const heroBox = hero?.getBoundingClientRect()
    const actions = document.querySelector('[data-testid="course-detail-hero"] [class*="actions"]')
    const actionsBox = actions?.getBoundingClientRect()
    const heroCopy = document.querySelector('[class*="heroCopy"]')
    const heroCopyBox = heroCopy?.getBoundingClientRect()
    const practiceAnchor = document.querySelector('#practice')
    const practiceRect = practiceAnchor?.getBoundingClientRect()
    return {
      title: doc.title,
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      horizontalOverflow: doc.scrollWidth > doc.clientWidth + 1,
      hero: rect('[data-testid="course-detail-hero"]'),
      scene: rect('[data-testid="course-detail-scene"]'),
      goals: rect('[data-testid="course-detail-goals"]'),
      routePanel: rect('[data-testid="course-detail-route"]'),
      practice: rect('#practice'),
      heroBlankBelowActions:
        heroBox && actionsBox ? Math.round(heroBox.bottom - actionsBox.bottom - 22) : null,
      heroCopyBlankBelowActions:
        heroCopyBox && actionsBox ? Math.round(heroCopyBox.bottom - actionsBox.bottom - 10) : null,
      practiceBottomGap: practiceRect ? Math.round(practiceRect.bottom) : null,
      titleType: style('[data-testid="course-detail-hero"] h1', [
        'font-size',
        'font-weight',
        'letter-spacing',
        'line-height',
      ]),
      heroRadius: style('[data-testid="course-detail-hero"]', ['border-radius', 'padding']),
      panelRadius: style('[data-testid="course-detail-goals"]', ['border-radius', 'padding']),
      statusNoteColor: style('[class*="statusNote"]', ['color', 'font-size', 'line-height']),
      sceneVariant: document
        .querySelector('[data-testid="course-detail-scene"]')
        ?.getAttribute('data-variant'),
      sceneLabel: document.querySelector('[data-testid="course-detail-scene"] figcaption')?.textContent ?? null,
      actorCount: document.querySelectorAll('[data-testid="course-detail-scene"] [data-slot]').length,
      backdropLoaded: Array.from(
        document.querySelectorAll('[data-testid="course-detail-scene"] img[aria-hidden="true"]'),
      ).map((img) => ({
        src: img.getAttribute('src'),
        naturalWidth: img.naturalWidth,
      })),
      thumbs: Array.from(document.querySelectorAll('[data-testid^="course-detail-practice"]')).map((card) => ({
        testid: card.getAttribute('data-testid'),
        hasThumbArt: !!card.querySelector('[class*="thumbArt"]'),
        height: Math.round(card.getBoundingClientRect().height),
      })),
      unitProject: (() => {
        const card = document.querySelector('[data-testid="course-detail-unit-project"]')
        return card ? { hasThumbArt: !!card.querySelector('[class*="thumbArt"]') } : null
      })(),
      outcomeRow: !!document.querySelector('[class*="outcome"]'),
      cta: (() => {
        const el = document.querySelector('[data-course-detail-cta]')
        return el
          ? {
              label: el.textContent?.trim() ?? null,
              state: el.getAttribute('data-entry-state'),
              href: el.getAttribute('href'),
            }
          : null
      })(),
      backHref: document.querySelector('a.kc-v2h-sub-action')?.getAttribute('href') ?? null,
      firstStep: document.querySelector('[data-testid="course-detail-first-step"]')?.textContent ?? null,
      statusRow: document.querySelector('[data-testid="catalog-lesson-maturity"]')?.textContent ?? null,
      topbarHeight: Math.round(
        document.querySelector('.kc-topbar')?.getBoundingClientRect().height ?? 0,
      ),
    }
  })
}

async function collectRoute(browser, base, target, route) {
  for (const [name, width, height] of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: name.startsWith('mobile') || name.startsWith('tablet'),
      deviceScaleFactor: 1,
    })
    const page = await context.newPage()
    const consoleErrors = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    const response = await page.goto(base + routeOf(route.lessonId), { waitUntil: 'domcontentloaded' })
    await page
      .locator('[data-testid="course-detail"], main')
      .first()
      .waitFor({ state: 'visible', timeout: 30_000 })
      .catch(() => {})
    await page.waitForTimeout(600)

    const dir = path.join(OUT, target, route.key)
    await fs.mkdir(dir, { recursive: true })
    await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true })
    await page.screenshot({ path: path.join(dir, `${name}-fold.png`), fullPage: false })

    const layout = await measure(page)
    const filteredErrors = consoleErrors.filter(
      (text) => !/websocket|WebSocket|hmr|HMR|Failed to load resource/i.test(text),
    )

    report.viewports[`${target}:${route.key}:${name}`] = {
      status: response?.status() ?? null,
      consoleErrors: filteredErrors,
      ...layout,
    }
    await context.close()
    console.log(
      `[capture] ${target} ${route.key} ${name} ${response?.status() ?? 'no-response'} overflow=${layout.horizontalOverflow} hero=${layout.hero?.height}`,
    )
  }
}

async function interactions(browser, route) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const result = {}
  await page.goto(CANDIDATE + routeOf(route.lessonId), { waitUntil: 'networkidle' })

  result.initial = {
    back: {
      text: (await page.locator('a.kc-v2h-sub-action').textContent())?.trim(),
      href: await page.locator('a.kc-v2h-sub-action').getAttribute('href'),
    },
    start: {
      label: (await page.locator('[data-course-detail-cta]').textContent())?.trim(),
      state: await page.locator('[data-course-detail-cta]').getAttribute('data-entry-state'),
      href: await page.locator('[data-course-detail-cta]').getAttribute('href'),
    },
  }

  // Anchor must land below the 76px sticky topbar, not under it.
  await page.getByRole('link', { name: '看看课后练习' }).click()
  await page.waitForTimeout(900)
  result.practiceAnchor = await page.evaluate(() => {
    const panel = document.querySelector('#practice')
    const topbar = document.querySelector('.kc-topbar')
    const panelBox = panel?.getBoundingClientRect()
    const topbarBox = topbar?.getBoundingClientRect()
    const hit = panelBox
      ? document.elementFromPoint(
          Math.min(window.innerWidth - 2, panelBox.left + 12),
          Math.max(topbarBox?.bottom ?? 0, panelBox.top + 12),
        )
      : null
    return {
      scrollY: Math.round(window.scrollY),
      panelTop: panelBox ? Math.round(panelBox.top) : null,
      topbarBottom: topbarBox ? Math.round(topbarBox.bottom) : null,
      visibleBelowTopbar: panelBox ? panelBox.top >= (topbarBox?.bottom ?? 0) - 1 : null,
      hitInsidePanel: panel ? hit?.closest('#practice') === panel : null,
      hash: location.hash,
    }
  })

  // CTA states: first visit → start; seeded draft → continue; completed → replay.
  // OPS-091/OPS-082: seed under the confirmed concrete owner
  // (guest:<id>/user:<id> from /api/lesson-draft-owner, never bare 'guest')
  // and record completion in the unified completedCourseIds registry.
  const owner = await page.evaluate(async () => {
    const response = await fetch('/api/lesson-draft-owner', { cache: 'no-store' })
    if (!response.ok) return null
    return (await response.json()).owner ?? null
  })
  const scoped = (legacyKey) =>
    `kids-lesson-owner-v1:${encodeURIComponent(owner)}:${legacyKey}`
  const progressKey = `kids-progress-owner-v1:${encodeURIComponent(owner)}:kc-progress`
  const seeds = {
    g0: [
      [scoped('kids-grid-lesson-v1:G0-U1-L01'), '{"stepIndex":0}'],
      [scoped('kidscoding-draft:G0-U1-L01'), '{"stepIndex":0}'],
    ],
    g1: [[scoped('kidscoding-draft:G1-U1-L01'), '{"stepIndex":0}']],
  }[route.key]

  if (seeds) {
    await page.goto(CANDIDATE + routeOf(route.lessonId), { waitUntil: 'networkidle' })
    await page.evaluate((entries) => {
      for (const [key, value] of entries) localStorage.setItem(key, value)
    }, seeds)
    await page.reload({ waitUntil: 'networkidle' })
    // Owner resolution is async; wait for the CTA to flip before recording.
    await page.waitForFunction(
      () => document.querySelector('[data-course-detail-cta]')?.getAttribute('data-entry-state') === 'continue',
      null,
      { timeout: 15000 },
    ).catch(() => {})
    result.continueState = {
      label: (await page.locator('[data-course-detail-cta]').textContent())?.trim(),
      state: await page.locator('[data-course-detail-cta]').getAttribute('data-entry-state'),
    }
    await page.evaluate((key) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          currentLessonId: null,
          completedLessonIds: [],
          completedCourseIds: [],
          completedProjectIds: [],
          projectSnapshots: [],
        }),
      )
    }, progressKey)
    // Replay: no draft left, but the lesson is recorded as completed.
    await page.evaluate(() => {
      for (const key of Object.keys(localStorage)) {
        if (key.includes('kids-grid-lesson-v1') || key.includes('kidscoding-draft:')) {
          localStorage.removeItem(key)
        }
      }
    })
    await page.evaluate(
      ([lessonId, key]) => {
        const current = JSON.parse(localStorage.getItem(key) ?? '{}')
        current.completedCourseIds = [lessonId]
        localStorage.setItem(key, JSON.stringify(current))
      },
      [route.lessonId, progressKey],
    )
    await page.reload({ waitUntil: 'networkidle' })
    // Owner resolution is async; wait for the CTA to flip before recording.
    await page.waitForFunction(
      () => document.querySelector('[data-course-detail-cta]')?.getAttribute('data-entry-state') === 'replay',
      null,
      { timeout: 15000 },
    ).catch(() => {})
    result.replayState = {
      label: (await page.locator('[data-course-detail-cta]').textContent())?.trim(),
      state: await page.locator('[data-course-detail-cta]').getAttribute('data-entry-state'),
    }
    await page.evaluate(() => {
      for (const key of Object.keys(localStorage)) {
        if (key.includes('kids-grid-lesson-v1') || key.includes('kidscoding-draft:') || key.includes('kc-progress')) {
          localStorage.removeItem(key)
        }
      }
    })
  }

  // Real classroom entry from the CTA.
  await page.goto(CANDIDATE + routeOf(route.lessonId), { waitUntil: 'networkidle' })
  const expectedHref = await page
    .locator('[data-course-detail-cta]')
    .getAttribute('href')
  await page.locator('[data-course-detail-cta]').click()
  await page.waitForURL((url) => !url.pathname.startsWith('/learn/catalog/'), { timeout: 90_000 })
  await page.waitForTimeout(2000)
  result.classroom = {
    href: expectedHref,
    url: new URL(page.url()).pathname + new URL(page.url()).search,
    title: await page.title(),
    bodyTextLength: (await page.locator('body').innerText()).length,
  }
  await page.goBack({ waitUntil: 'domcontentloaded' })
  await page.locator('[data-testid="course-detail"]').waitFor({ state: 'visible', timeout: 30_000 })
  result.recovered = {
    url: new URL(page.url()).pathname,
    detailVisible: await page.locator('[data-testid="course-detail"]').isVisible(),
    startVisible: await page.locator('[data-course-detail-cta]').isVisible(),
  }

  result.consoleErrors = errors.filter(
    (text) => !/websocket|WebSocket|hmr|HMR|Failed to load resource/i.test(text),
  )
  report.checks[route.key] = result
  console.log(`[interaction] ${route.key}`, JSON.stringify(result, null, 2))
  await context.close()
}

async function globalChecks(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()

  const missingResponse = await page.goto(CANDIDATE + '/learn/catalog/G0-NOT-A-LESSON', {
    waitUntil: 'domcontentloaded',
  })
  report.checks.missingLesson = {
    status: missingResponse?.status() ?? null,
  }

  // Since the 2026-12-08 rollout all 96 G0-G3 core lessons use the unified
  // template; only non-core tracks keep the legacy page (no regression).
  for (const lessonId of ['G0-U1-L02', 'G1-U1-L02', 'G2-U1-L02']) {
    await page.goto(CANDIDATE + routeOf(lessonId), { waitUntil: 'domcontentloaded' })
    report.checks[`unified:${lessonId}`] = {
      hasCourseDetail: (await page.locator('[data-testid="course-detail"]').count()) > 0,
    }
  }
  await page.goto(CANDIDATE + routeOf('P0-U1-L01'), { waitUntil: 'domcontentloaded' })
  report.checks['legacy:P0-U1-L01'] = {
    hasCourseDetail: (await page.locator('[data-testid="course-detail"]').count()) > 0,
    hasLegacyEntry:
      (await page
        .locator('[data-testid$="trial-entry"], [data-testid="practice-entry"]')
        .count()) > 0,
  }
  await context.close()
}

await fs.mkdir(OUT, { recursive: true })
// CI/dev machines use the installed Google Chrome channel; OPS083_CHROME_PATH
// points at a local Chromium binary where no system Chrome exists.
const browser = await chromium.launch(
  process.env.OPS083_CHROME_PATH
    ? { executablePath: process.env.OPS083_CHROME_PATH, headless: true }
    : { channel: 'chrome', headless: true },
)
try {
  for (const route of ROUTES) await collectRoute(browser, CANDIDATE, 'after', route)
  try {
    await collectRoute(browser, BASELINE, 'before', ROUTES[0])
  } catch (error) {
    // Baseline is comparison-only; record the skip instead of failing the
    // candidate evidence or fabricating "before" screenshots.
    report.checks.baseline = { skipped: true, reason: String(error).slice(0, 200) }
    console.log('[capture] baseline unreachable, skipped:', String(error).slice(0, 120))
  }
  for (const route of ROUTES) await interactions(browser, route)
  await globalChecks(browser)
} finally {
  await browser.close()
}
await fs.writeFile(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2))
console.log(`[done] ${OUT}`)
