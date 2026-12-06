/**
 * OPS-073《判断碰撞得分》Studio E2E — 真实 Chrome，生产构建。
 *
 * 覆盖（与任务书一一对应）：
 * 1. Studio 路由 200 且 GUI iframe 挂载；
 * 2. 课程详情页出现试玩入口并链到 Studio；
 * 3. 每关 starter 载入后恰好 1 个舞台且角色名与 compileProject 一致；
 * 4. 恢复完成前检查按钮禁用；
 * 5. 切关先保存：切到下一关后上一关的作品已存进本机库；
 * 6. 初始化读库失败进 fail-closed：IndexedDB 不可用时不载入初始
 *    作品、检查保持禁用（HOLD 收口 2）。
 * “保存失败不切换”不再用 IndexedDB 整体不可用的方式在 E2E 覆盖：
 * 初始化读失败已进 fail-closed、到不了切关那一步，切关保存失败
 * 不切换仍由页面单测覆盖（与 L03 同款裁定）。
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
import JSZip from 'jszip'

import { compileProject } from '../../src/features/lessons/g2-u3-l04/compile'
import { L04_LEVEL_ORDER } from '../../src/features/lessons/g2-u3-l04/params'
import {
  buildLevelStarterSb3,
  buildStarterSb3,
  L04_REFERENCE_PROGRAM,
  L04_STUDIO_ASSETS,
  starterProgramFor,
} from '../../src/features/lessons/g2-u3-l04/studio/build-starter'
import { parseSb3 } from '../../src/features/lessons/dance-show/evaluate-project'
import { L04_LEVELS } from '../../src/features/lessons/g2-u3-l04/params'

const STUDIO_ROUTE = '/studio/scratch/g2-u3-l04'
const CATALOG_ROUTE = '/learn/catalog/G2-U3-L04'
const GUI_URL = process.env.NEXT_PUBLIC_SCRATCH_GUI_URL ?? ''
const HAS_GUI = GUI_URL !== ''

async function readSavedRecord(
  page: Page,
  levelId: string,
): Promise<{ bytes: number; savedAt: number } | null> {
  // 存档键是 [owner, 关卡 id]（HOLD 收口 1：按 owner 隔离）；E2E 不写死
  // owner，扫全部键、按关卡 id 匹配本浏览器唯一的那条记录。
  return page.evaluate(
    ({ dbName, level }) =>
      new Promise<{ bytes: number; savedAt: number } | null>(
        (resolve, reject) => {
          const request = indexedDB.open(dbName, 1)
          request.onerror = () => reject(request.error)
          request.onsuccess = () => {
            const db = request.result
            const tx = db.transaction('projects', 'readonly')
            const store = tx.objectStore('projects')
            const keysRequest = store.getAllKeys()
            const valuesRequest = store.getAll()
            keysRequest.onerror = () => reject(keysRequest.error)
            valuesRequest.onerror = () => reject(valuesRequest.error)
            let keys: unknown[] | null = null
            let values: unknown[] | null = null
            const done = () => {
              if (keys === null || values === null) return
              db.close()
              const index = keys.findIndex(
                (key) =>
                  key === level ||
                  (Array.isArray(key) && key[1] === level),
              )
              if (index < 0) {
                resolve(null)
                return
              }
              const record = values[index] as
                | { bytes: ArrayBuffer; savedAt: number }
                | undefined
              if (!record || !(record.bytes instanceof ArrayBuffer)) {
                resolve(null)
                return
              }
              resolve({
                bytes: record.bytes.byteLength,
                savedAt: record.savedAt ?? 0,
              })
            }
            keysRequest.onsuccess = () => {
              keys = keysRequest.result as unknown[]
              done()
            }
            valuesRequest.onsuccess = () => {
              values = valuesRequest.result as unknown[]
              done()
            }
            tx.oncomplete = () => db.close()
          }
        },
      ),
    { dbName: 'kidscoding-g2-u3-l04', level: levelId },
  )
}

test.describe('OPS-073 G2-U3-L04 Studio（需要真实 GUI）', () => {
  test.skip(
    !HAS_GUI,
    '需要真实 Scratch GUI：设置 NEXT_PUBLIC_SCRATCH_GUI_URL（Studio 路由用例）',
  )

  async function importSb3(
    page: Page,
    sb3: ArrayBuffer,
    name = 'l04-reference.sb3',
  ) {
    // 文件输入只在关卡面板打开时才在 DOM 里（panelOpen && <aside>），
    // 调用前须先点开面板；hidden 的 file input 可直接 setInputFiles。
    await page.getByTestId('l04-file-input').setInputFiles({
      name,
      mimeType: 'application/x-scratch-project',
      buffer: Buffer.from(sb3),
    })
    // 导入完成才点检查：等“已导入”提示出现（导入与检查互斥，
    // 检查没等导入完成会静默跳过）。
    await expect(page.getByTestId('l04-notice')).toContainText('已导入', {
      timeout: 60000,
    })
  }

  async function withOversizedBasket(sb3: ArrayBuffer): Promise<ArrayBuffer> {
    // 篮子造型换成 100×50（本课要求 80×40）：渲染器永远等不到
    // “造型就绪”，2000ms 后超时抛错——走造型加载异常路径。
    // 只换 SVG 内容，文件名（真实 md5）与 project.json 都不动，
    // GUI 照常导入，异常只在 run-trace 的等造型守卫里触发。
    const zip = await JSZip.loadAsync(sb3)
    zip.file(
      `${L04_STUDIO_ASSETS.basket.md5}.svg`,
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50" viewBox="0 0 100 50"><rect width="100" height="50" fill="#b87a3d"/></svg>',
    )
    return zip.generateAsync({ type: 'arraybuffer' })
  }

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
    // 本用例等检查按钮 60 秒才启用，默认 30 秒测试超时会在 expect 跑满前
    // 先杀掉测试（与收口 1/2 的 120 秒同款）；expect 本身的 60 秒不变。
    test.setTimeout(120_000)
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
    // 本用例等检查按钮 60 秒才启用，默认 30 秒测试超时会在 expect 跑满前
    // 先杀掉测试（与收口 1/2 的 120 秒同款）；expect 本身的 60 秒不变。
    test.setTimeout(120_000)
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
    const saved = await readSavedRecord(page, 'explore')
    expect(saved, '切关前当前关的作品已保存').not.toBeNull()
    expect(saved!.bytes).toBeGreaterThan(1000)
    // 再切回来：载入的仍是刚才保存的那一份（保存时间不变）。
    await page.getByTestId('l04-level-switch-explore').click()
    await expect(
      page.getByTestId('l04-level-current-explore'),
    ).toBeVisible()
    const again = await readSavedRecord(page, 'explore')
    expect(again?.savedAt).toBe(saved!.savedAt)
  })

  test('初始化读库失败进 fail-closed：IndexedDB 不可用时不载入初始作品、检查保持禁用', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.indexedDB.open = () => {
        throw new Error('E2E fault injection: IndexedDB unavailable')
      }
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(STUDIO_ROUTE)
    // HOLD 收口 2：读库异常不再当成“无存档”——不载入初始作品、
    // 检查保持禁用，等刷新重试；切关保存失败不切换仍由页面单测覆盖。
    await expect(page.getByTestId('l04-check-button')).toBeDisabled()
    await page.getByTestId('l04-levels-toggle').click()
    await expect(page.getByTestId('l04-notice')).toContainText(
      '读不到已保存的作品',
      { timeout: 60000 },
    )
    await expect(page.getByTestId('l04-notice')).toContainText(
      '没有载入初始作品',
    )
  })

  test('OPS-073 收口 1：标准作品走 Studio 检查链路，三层判定全过（真实 runProjectTrace）', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    // 标准作品：重复 40 次 { 如果碰到篮子 { 得分+1；隐藏 } }——第二关
    // 的参考做法。必须实际走 Studio 页的检查链路（页内动态 import
    // ../run-trace 调 runProjectTrace，再 judgeRun），不借用旧沙箱
    // （g2-u3-l04-vm.spec.ts）的运行结果当证据。
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(STUDIO_ROUTE)
    await expect(page.getByTestId('l04-check-button')).toBeEnabled({
      timeout: 60000,
    })
    await page.getByTestId('l04-levels-toggle').click()
    await page.getByTestId('l04-level-switch-solve').click()
    await expect(page.getByTestId('l04-level-current-solve')).toBeVisible()
    const sb3 = await buildStarterSb3(
      L04_REFERENCE_PROGRAM,
      L04_LEVELS.solve,
    )
    await importSb3(page, sb3)
    await page.getByTestId('l04-check-button').click()
    await expect(page.getByTestId('l04-conclusion')).toContainText(
      '任务达标',
      { timeout: 60000 },
    )
    await expect(page.getByTestId('l04-layer-stage')).toContainText(
      '最终得分是 1 分，正好是本关要求的 1 分',
    )
    await expect(page.getByTestId('l04-layer-task')).toContainText(
      '红球碰到篮子时加了 1 次、共 1 分，蓝球落在地上没有加分',
    )
    await expect(page.getByTestId('l04-layer-knowledge')).toContainText(
      '每一次加分之前，“碰到 篮子？”都是真的',
    )
    // 检查跑完后，run-trace 建的隐藏画布已经从页面上移除（不泄漏）。
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelectorAll('canvas').length),
      )
      .toBe(0)
  })

  test('OPS-073 收口 2：造型加载异常时检查失败、已占资源已释放，下一次检查照常通过', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(STUDIO_ROUTE)
    await expect(page.getByTestId('l04-check-button')).toBeEnabled({
      timeout: 60000,
    })
    await page.getByTestId('l04-levels-toggle').click()
    await page.getByTestId('l04-level-switch-solve').click()
    await expect(page.getByTestId('l04-level-current-solve')).toBeVisible()
    const bad = await withOversizedBasket(
      await buildStarterSb3(L04_REFERENCE_PROGRAM, L04_LEVELS.solve),
    )
    await importSb3(page, bad, 'l04-oversized-basket.sb3')
    await page.getByTestId('l04-check-button').click()
    await expect(page.getByTestId('l04-notice')).toContainText(
      '造型在 2000ms 内没有就绪',
      { timeout: 60000 },
    )
    // 失败的检查没有在页面上留下隐藏画布（渲染器与 VM 已释放）。
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelectorAll('canvas').length),
      )
      .toBe(0)
    // 失败不污染下一次：导入标准作品再检查，三层全过。
    const good = await buildStarterSb3(
      L04_REFERENCE_PROGRAM,
      L04_LEVELS.solve,
    )
    await importSb3(page, good)
    await page.getByTestId('l04-check-button').click()
    await expect(page.getByTestId('l04-conclusion')).toContainText(
      '任务达标',
      { timeout: 60000 },
    )
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelectorAll('canvas').length),
      )
      .toBe(0)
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
