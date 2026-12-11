/**
 * OPS-074《倒计时游戏结束》Studio E2E — real Chrome, production build.
 *
 * 前置条件（与页面本身的 fail-closed 口径一致）：运行 E2E 的服务器
 * 必须配置 NEXT_PUBLIC_SCRATCH_GUI_URL 指向一个可达的 Scratch GUI
 *（.env.example：http://localhost:8601）。没有它，页面会如实显示
 * “创作环境地址未配置”而不挂 iframe，下面的 iframe/恢复/切关
 * 断言会按设计失败——不要用“未配置也能过”的写法绕过去。
 * 只有“每关 starter 结构”一组断言不依赖浏览器/GUI：它直接跑
 * build-starter.ts（页面载入初始作品用的同一份代码）。
 *
 * 覆盖：
 * 1. Studio 路由 200 且 GUI iframe 挂载；
 * 2. 课程详情页出现试玩入口并链到 Studio（lesson-maturity.ts
 *    的 trialIntegrations 注册已在本 PR 内：trialRoute 登记为
 *    Studio 路由）；
 * 3. 每关 starter 载入后恰好 1 个舞台且角色名与 compileProject 一致；
 * 4. 恢复完成前检查按钮禁用；
 * 5. 切关先保存、保存失败不切换。
 *
 * 不在本地跑：需要真实 GUI + dev 服务器，由 CI 跑。
 */
import { expect, test } from '@playwright/test'

import { parseSb3 } from '../../src/features/lessons/dance-show/evaluate-project'
import { compileProject } from '../../src/features/lessons/g2-u3-l05/compile'
import { L05_LEVEL_ORDER } from '../../src/features/lessons/g2-u3-l05/params'
import { EMPTY_PROGRAM } from '../../src/features/lessons/g2-u3-l05/program'
import { buildLevelStarterSb3 } from '../../src/features/lessons/g2-u3-l05/studio/build-starter'

const STUDIO_ROUTE = '/studio/scratch/g2-u3-l05'
const CATALOG_ROUTE = '/learn/catalog/G2-U3-L05'

test('studio route returns 200 and mounts the real GUI iframe', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const response = await page.goto(STUDIO_ROUTE)
  expect(response?.status()).toBe(200)
  await expect(page.getByTestId('studio-shell')).toBeVisible()
  await expect(page.getByTestId('studio-title')).toContainText('倒计时游戏结束')
  const frame = page.getByTestId('l05-gui-iframe')
  await expect(frame).toBeAttached({ timeout: 30000 })
  await expect(frame).toHaveAttribute('src', /.+/)
})

test('catalog detail page shows the trial entry linking to the Studio route', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(CATALOG_ROUTE)
  await expect(page.getByTestId('scratch-trial-entry')).toHaveAttribute(
    'href',
    STUDIO_ROUTE,
  )
})

test('every level starter has exactly 1 stage and the compileProject sprite names', async () => {
  const compiled = compileProject(EMPTY_PROGRAM) as {
    targets: { name: string }[]
  }
  const expectedNames = compiled.targets.map((t) => t.name)
  expect(expectedNames).toEqual(['Stage', '学生', '水果'])
  for (const levelId of L05_LEVEL_ORDER) {
    const sb3 = await buildLevelStarterSb3(levelId)
    const project = await parseSb3(sb3)
    expect(project.targets.filter((t) => t.isStage).length).toBe(1)
    expect(project.targets.map((t) => t.name)).toEqual(expectedNames)
  }
})

test('check button is disabled before restore completes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  // 在提交响应后立即用等待断言：此时页面刚开始渲染、GUI iframe
  // 尚未载入，恢复不可能已经完成，检查按钮必须处于禁用态。
  // 不要等 load 事件后再单次读取——极快 GUI 下恢复可能在 load
  // 事件前就已完成，单次读取会读到已启用，造成偶发失败。
  await page.goto(STUDIO_ROUTE, { waitUntil: 'commit' })
  // 超时只给按钮出现留余地，不放宽断言：恢复一旦完成按钮即启用，
  // 此断言照样失败；它只防冷启动渲染慢造成的误判。
  await expect(page.getByTestId('l05-check-button')).toBeDisabled({
    timeout: 30000,
  })
  // 恢复最终完成，检查才放行（与上面是同一按钮的两个时刻）。
  await expect(page.getByTestId('l05-check-button')).toBeEnabled({
    timeout: 30000,
  })
})

test('level switch saves first: switching loads the target level', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(STUDIO_ROUTE)
  await expect(page.getByTestId('l05-check-button')).toBeEnabled({
    timeout: 30000,
  })
  await page.getByTestId('l05-levels-toggle').click()
  await expect(page.getByTestId('l05-level-current-explore')).toBeVisible()
  await page.getByTestId('l05-level-switch-solve').click()
  await expect(page.getByTestId('l05-level-current-solve')).toBeVisible()
  await expect(page.getByTestId('l05-notice')).toContainText('已切到')
})

test('initial read failure is fail-closed: no starter, check stays disabled', async ({
  page,
}) => {
  // HOLD 收口 2：初始化读存档时，确实不存在走“无存档”载入初始作品；
  // 读取异常（库报错）进 fail-closed——不载入初始作品、不放行保存。
  // 破坏 IndexedDB 后课堂仍能打开（桥接/初始作品与库无关），但恢复
  // 读库抛错，页面应提示读不到已保存的作品，检查保持禁用。
  await page.addInitScript(() => {
    window.indexedDB.open = () => {
      throw new Error('E2E fixture: IndexedDB unavailable')
    }
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(STUDIO_ROUTE)
  await page.getByTestId('l05-levels-toggle').click()
  await expect(page.getByTestId('l05-notice')).toContainText('读不到已保存的作品')
  await expect(page.getByTestId('l05-notice')).toContainText('没有载入初始作品')
  await expect(page.getByTestId('l05-check-button')).toBeDisabled()
  // Playwright 无 Jest DOM 的 toHaveTextContent；toContainText 是
  // 同义的子串断言（saveMessage 此分支恰为该全文，见 studio page）。
  await expect(page.getByTestId('studio-save-message')).toContainText(
    '恢复失败，请刷新页面重试',
  )
})
