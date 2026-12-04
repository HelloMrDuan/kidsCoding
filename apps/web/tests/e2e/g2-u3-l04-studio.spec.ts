/**
 * OPS-073《判断碰撞得分》Studio E2E — 真实 Chrome，生产构建。
 *
 * 覆盖（与任务书一一对应）：
 * 1. Studio 路由 200 且 GUI iframe 挂载；
 * 2. 课程详情页出现试玩入口并链到 Studio；
 * 3. 每关 starter 载入后恰好 1 个舞台且角色名与 compileProject 一致；
 * 4. 恢复完成前检查按钮禁用；
 * 5. 切关先保存、保存失败不切换。
 *
 * 需要真实 Scratch GUI 的用例（1、4、5）在没有配置
 * NEXT_PUBLIC_SCRATCH_GUI_URL 时跳过（与 G3 golden 系列同款门禁）；
 * GUI 地址由部署时注入，构建期 baked 进页面。用例 2 不需要 GUI：
 * 登记已在本 PR 内（lesson-maturity.ts 的 trialIntegrations 有
 * G2-U3-L04 条目：{ engine: 'scratch-vm',
 * route: '/studio/scratch/g2-u3-l04',
 * e2eSpec: 'tests/e2e/g2-u3-l04-studio.spec.ts' }），断言详情页
 * 试玩入口链到 Studio。
 * 用例 3 不需要 GUI：直接断言页面将要载入的初始作品本身。
 *
 * 每次等待都是条件期望（可见 testid、存储状态），不用固定时长睡眠。
 * 运行方式与 studio-shell.spec.ts 相同（生产构建 + 临时端口由
 * playwright.config.ts 的 webServer 提供）。
 */
import { expect, test, type Page } from '@playwright/test'

import { compileProject } from '../../src/features/lessons/g2-u3-l04/compile'
import { L04_LEVEL_ORDER } from '../../src/features/lessons/g2-u3-l04/params'
import {
  buildLevelStarterSb3,
  starterProgramFor,
} from '../../src/features/lessons/g2-u3-l04/studio/build-starter'
import { parseSb3 } from '../../src/features/lessons/dance-show/evaluate-project'
import { L04_LEVELS } from '../../src/features/lessons/g2-u3-l04/params'

const STUDIO_ROUTE = '/studio/scratch/g2-u3-l04'
const CATALOG_ROUTE = '/learn/catalog/G2-U3-L04'
const GUI_URL = process.env.NEXT_PUBLIC_SCRATCH_GUI_URL ?? ''
const HAS_GUI = GUI_URL !== ''

async function readIdbRecord(
  page: Page,
  key: string,
): Promise<{ bytes: number; savedAt: number } | null> {
  return page.evaluate(async (k) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('kidscoding-g2-u3-l04', 1)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    try {
      const value = await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction('projects', 'readonly')
        const req = tx.objectStore('projects').get(k)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      const record = value as { bytes?: ArrayBuffer; savedAt?: number } | null
      if (!record || !(record.bytes instanceof ArrayBuffer)) return null
      return { bytes: record.bytes.byteLength, savedAt: record.savedAt ?? 0 }
    } finally {
      db.close()
    }
  }, key)
}

test.describe('OPS-073 G2-U3-L04 Studio（需要真实 GUI）', () => {
  test.skip(
    !HAS_GUI,
    '需要真实 Scratch GUI：设置 NEXT_PUBLIC_SCRATCH_GUI_URL（Studio 路由用例）',
  )

  test('Studio 路由 200 且 GUI iframe 挂载，StudioShell 为唯一外壳', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const response = await page.goto(STUDIO_ROUTE)
    expect(response?.status()).toBe(200)
    await expect(page.getByTestId('studio-shell')).toBeVisible()
    await expect(page.getByTestId('studio-title')).toContainText('判断碰撞得分')
    // 没有旧 AppShell。
    await expect(page.locator('.kc-app')).toHaveCount(0)
    const frame = page.getByTestId('l04-gui-iframe')
    await expect(frame).toBeAttached()
    await expect(frame).toHaveAttribute('src', GUI_URL)
    await expect(page.getByTestId('studio-save-chip')).toBeVisible()
  })

  test('恢复完成前检查按钮禁用，恢复完成后才启用', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(STUDIO_ROUTE)
    // 恢复完成前：检查按钮禁用（恢复期间 GUI 默认作品不得写进本机库）。
    await expect(page.getByTestId('l04-check-button')).toBeDisabled()
    // 恢复完成：第一关初始作品载入，检查启用。
    await expect(page.getByTestId('l04-check-button')).toBeEnabled({
      timeout: 60000,
    })
  })

  test('切关先保存当前关：切到 solve 后本机关卡已存，再切回 explore 仍是同一份', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(STUDIO_ROUTE)
    await expect(page.getByTestId('l04-check-button')).toBeEnabled({
      timeout: 60000,
    })
    await page.getByTestId('l04-levels-toggle').click()
    await expect(page.getByTestId('l04-level-current-explore')).toBeVisible()
    await page.getByTestId('l04-level-switch-solve').click()
    await expect(page.getByTestId('l04-level-current-solve')).toBeVisible()
    // 切关先保存：explore 的作品已经写进本机库（不是空）。
    const saved = await readIdbRecord(page, 'explore')
    expect(saved, '切关前当前关的作品已保存').not.toBeNull()
    expect(saved!.bytes).toBeGreaterThan(1000)
    // 再切回来：载入的仍是刚才保存的那一份（保存时间不变）。
    await page.getByTestId('l04-level-switch-explore').click()
    await expect(
      page.getByTestId('l04-level-current-explore'),
    ).toBeVisible()
    const again = await readIdbRecord(page, 'explore')
    expect(again?.savedAt).toBe(saved!.savedAt)
  })

  test('保存失败不切换：IndexedDB 不可用时切关被拦住、仍在当前关', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      // 让本机作品库不可用：saveLevelProject 抛错 → 切关中止。
      try {
        Object.defineProperty(window, 'indexedDB', {
          value: undefined,
          configurable: true,
        })
      } catch {
        /* 覆盖失败时用例会如实失败，不静默通过 */
      }
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(STUDIO_ROUTE)
    await expect(page.getByTestId('l04-check-button')).toBeEnabled({
      timeout: 60000,
    })
    await page.getByTestId('l04-levels-toggle').click()
    await expect(page.getByTestId('l04-level-current-explore')).toBeVisible()
    await page.getByTestId('l04-level-switch-solve').click()
    // 没切过去：仍在 explore，且明确提示先不切换。
    await expect(
      page.getByTestId('l04-level-current-explore'),
    ).toBeVisible()
    await expect(page.getByTestId('l04-notice')).toContainText(
      '先不切换关卡',
    )
  })
})

test.describe('OPS-073 G2-U3-L04 Studio（不需要 GUI）', () => {
  test('每关 starter：恰好 1 个舞台，角色名与 compileProject 一致', async () => {
    for (const levelId of L04_LEVEL_ORDER) {
      const sb3 = await buildLevelStarterSb3(levelId)
      const parsed = await parseSb3(sb3)
      expect(parsed.targets.filter((t) => t.isStage)).toHaveLength(1)
      const compiled = compileProject(
        starterProgramFor(levelId),
        L04_LEVELS[levelId],
      )
      expect(parsed.targets.map((t) => t.name)).toEqual(
        compiled.targets.map((t) => t.name),
      )
      expect(parsed.targets.map((t) => t.name)).toEqual([
        'Stage',
        '篮子',
        '红球',
        '蓝球',
      ])
    }
  })

  test('课程详情页出现试玩入口并链到 Studio', async ({ page }) => {
    // 登记已在本 PR 内：lesson-maturity.ts 的 trialIntegrations 有
    // G2-U3-L04 条目（route /studio/scratch/g2-u3-l04）。
    await page.setViewportSize({ width: 1440, height: 900 })
    const response = await page.goto(CATALOG_ROUTE)
    expect(response?.status()).toBe(200)
    await expect(page.getByTestId('scratch-trial-entry')).toHaveAttribute(
      'href',
      STUDIO_ROUTE,
    )
  })
})
