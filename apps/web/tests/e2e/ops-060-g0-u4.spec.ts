import { expect, test, type Page } from '@playwright/test'

import { showLessonPane } from './lesson-pane-helpers'

/**
 * OPS-060: G0-U4 条件与小游戏六节，全部在同一个 V3 网格工作台真实运行。
 * 草稿只注入每关的“正确程序”，运行、判定、舞台状态仍由真实引擎与 Blockly 完成；
 * 断点截图保存在 docs/roadmap/OPS-060-evidence/。
 */
const EVIDENCE_DIR = '../../docs/roadmap/OPS-060-evidence'

// OPS-091: seeds resolve the real guest:<uuid> owner key at runtime.

const STEP_TITLES: Record<string, string> = {
  'G0-U4-L01': '先拉开关，再过桥',
  'G0-U4-L02': '先学捡一颗',
  'G0-U4-L03': '先按按钮，等绿灯',
  'G0-U4-L04': '先看，再走或跳',
  'G0-U4-L05': '先拿钥匙，再开门',
  'G0-U4-L06': '重复三次走完冒险',
}

type Seed = {
  id: string
  stepId: string
  program: Array<Record<string, unknown>>
  stage: Record<string, string>
  paletteBlock: string
}

const f = { type: 'move_forward' }
const seeds: Seed[] = [
  {
    id: 'G0-U4-L01',
    stepId: 'pull-and-cross',
    program: [{ type: 'when_start' }, f, { type: 'pull_lever' }, f, f],
    stage: { 'data-bridge-open': 'true' },
    paletteBlock: 'pull_lever',
  },
  {
    id: 'G0-U4-L02',
    stepId: 'one-pinecone',
    program: [{ type: 'when_start' }, f, { type: 'pick_pinecone' }, f],
    stage: { 'data-pinecones': '1' },
    paletteBlock: 'pick_pinecone',
  },
  {
    id: 'G0-U4-L03',
    stepId: 'press-and-cross',
    program: [{ type: 'when_start' }, f, { type: 'press_signal' }, f, f],
    stage: { 'data-signal': 'green' },
    paletteBlock: 'press_signal',
  },
  {
    id: 'G0-U4-L04',
    stepId: 'choose-walk-or-jump',
    program: [
      { type: 'when_start' },
      {
        type: 'if_else',
        condition: 'front_clear',
        then: [f],
        else: [{ type: 'jump_forward' }],
      },
      f,
    ],
    stage: {},
    paletteBlock: 'if_else',
  },
  {
    id: 'G0-U4-L05',
    stepId: 'key-then-door',
    program: [
      { type: 'when_start' },
      f,
      { type: 'pick_key' },
      f,
      { type: 'open_door' },
      f,
      f,
    ],
    stage: {},
    paletteBlock: 'open_door',
  },
  {
    id: 'G0-U4-L06',
    stepId: 'repeat-three',
    program: [
      { type: 'when_start' },
      { type: 'repeat_times', times: 3, body: [f, { type: 'pick_pinecone' }, f, f] },
    ],
    stage: { 'data-pinecones': '3' },
    paletteBlock: 'repeat_times',
  },
]

const seedDraft = (page: Page, seed: Seed) =>
  page.evaluate(async ({ id, stepId, program }) => {
    const owner = (await (await fetch('/api/lesson-draft-owner', { cache: 'no-store' })).json()).owner as string
    window.localStorage.setItem(
      `kids-lesson-owner-v1:${encodeURIComponent(owner)}:kidscoding-draft:${id}`,
      JSON.stringify({
        lessonId: id,
        savedAt: '2026-11-30T00:00:00.000Z',
        version: 1,
        script: {
          version: 1,
          lessonId: id,
          stepIndex: 1,
          programs: { [stepId]: program },
          passed: [],
          failures: 0,
        },
      }),
    )
  }, { id: seed.id, stepId: seed.stepId, program: seed.program })

async function openSeededLesson(page: Page, seed: Seed) {
  await page.goto(`/studio/blockly/grid/${seed.id}`)
  await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
  await seedDraft(page, seed)
  await page.reload()
  await expect(page.getByTestId('grid-stage')).toBeAttached({ timeout: 30_000 })
  await expect(page.locator('svg.blocklySvg')).toBeAttached()
  await expect(page.getByTestId('grid-step-title')).toContainText(STEP_TITLES[seed.id], { timeout: 20_000 })
}

async function openTools(page: Page) {
  await showLessonPane(page, 'code')
  const tools = page.getByTestId('golden-block-tools')
  await expect(tools).toBeVisible({ timeout: 20_000 })
  if (!(await tools.evaluate((el) => (el.parentElement as HTMLDetailsElement).open))) await tools.click()
  await expect(page.getByTestId('lesson-block-palette')).toBeVisible()
}

async function runStage(page: Page) {
  await showLessonPane(page, 'stage')
  const toggle = page.getByTestId('ws-run-toggle')
  if (await toggle.isVisible()) await toggle.click()
  else await page.getByTestId('ws-sticky-run').click()
  await expect(page.getByTestId('grid-feedback')).toHaveAttribute('data-tone', 'success', { timeout: 20_000 })
}

async function addBlock(page: Page, type: string) {
  await showLessonPane(page, 'code')
  await page.getByTestId(`lesson-add-${type}`).click()
}

test('OPS-060: all six G0-U4 lessons run their seeded real solutions to success', async ({ page }) => {
  test.setTimeout(240_000)
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(`${message.text()} @ ${message.location().url}`)
  })

  for (const seed of seeds) {
    await openSeededLesson(page, seed)
    await openTools(page)
    await expect(page.getByTestId(`lesson-add-${seed.paletteBlock}`)).toBeVisible()
    await runStage(page)
    const stage = page.getByTestId('grid-stage')
    for (const [attribute, value] of Object.entries(seed.stage)) {
      await expect(stage).toHaveAttribute(attribute, value)
    }
  }

  // The app has no /favicon.ico (pre-existing, unrelated to G0-U4); keep it visible
  // in the report rather than pretending the console is completely clean.
  const faviconOnly = consoleErrors.every((error) => error.includes('/favicon.ico'))
  if (consoleErrors.length) test.info().annotations.push({ type: 'console', description: consoleErrors.join('\n') })
  expect(consoleErrors.filter((error) => !error.includes('/favicon.ico')), consoleErrors.join('\n')).toEqual([])
  expect(faviconOnly || consoleErrors.length === 0).toBe(true)
})

test('OPS-060: G0-U4-L01 fails on a real closed-bridge run and recovers through the toolbox', async ({ page }) => {
  test.setTimeout(120_000)
  const wrong = { ...seeds[0], program: [{ type: 'when_start' }, f, f] }
  await openSeededLesson(page, wrong)

  await showLessonPane(page, 'stage')
  await page.getByTestId('ws-run-toggle').click()
  const feedback = page.getByTestId('grid-feedback')
  await expect(feedback).toHaveAttribute('data-tone', 'error', { timeout: 20_000 })
  await expect(feedback).toContainText('木桥还立着')

  await openTools(page)
  await page.getByTestId('lesson-clear-program').click()
  await addBlock(page, 'when_start')
  await addBlock(page, 'move_forward')
  await addBlock(page, 'pull_lever')
  await addBlock(page, 'move_forward')
  await addBlock(page, 'move_forward')
  await runStage(page)
  await expect(page.getByTestId('grid-stage')).toHaveAttribute('data-bridge-open', 'true')
})

test('OPS-060: G0-U4-L01 real Chrome three-breakpoint check', async ({ page }) => {
  test.setTimeout(180_000)
  const seed = seeds[0]
  for (const [width, height] of [[1440, 900], [768, 1024], [375, 812]] as const) {
    await page.setViewportSize({ width, height })
    await openSeededLesson(page, seed)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, `${width}px horizontal overflow`).toBeLessThanOrEqual(1)
    await runStage(page)
    await expect(page.getByTestId('grid-stage')).toHaveAttribute('data-bridge-open', 'true')
    await page.screenshot({
      path: `${EVIDENCE_DIR}/ops-060-g0-u4-l01-${width}x${height}.png`,
      fullPage: false,
    })
  }
})
