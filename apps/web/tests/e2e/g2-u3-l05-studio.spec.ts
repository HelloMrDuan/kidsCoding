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
 * 2. 课程详情页出现试玩入口并链到 Studio（依赖协调员后续加的
 *    lesson-maturity 注册：trialRoute 登记为 Studio 路由；未注册
 *    时本用例失败是正确的）；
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
  await page.goto(STUDIO_ROUTE)
  // 导航刚返回（load 事件）时恢复尚未完成：单次即时读取，不轮询
  // 等待——轮询到“已启用”再断言就什么也证明不了。
  const disabled = await page.evaluate(
    () =>
      (
        document.querySelector(
          '[data-testid="l05-check-button"]',
        ) as HTMLButtonElement | null
      )?.disabled,
  )
  expect(disabled).toBe(true)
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

test('level switch is fail-closed when saving fails: stays on the current level', async ({
  page,
}) => {
  // 让本页的 IndexedDB 打不开：恢复时读不到存档会走初始作品（恢复
  // 流程本身不依赖写库），但切关时的“先保存”一定失败。
  await page.addInitScript(() => {
    const open = window.indexedDB.open.bind(window.indexedDB)
    window.indexedDB.open = () => {
      throw new Error('E2E fixture: IndexedDB unavailable')
    }
    void open
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(STUDIO_ROUTE)
  await expect(page.getByTestId('l05-check-button')).toBeEnabled({
    timeout: 30000,
  })
  await page.getByTestId('l05-levels-toggle').click()
  await expect(page.getByTestId('l05-level-current-explore')).toBeVisible()
  await page.getByTestId('l05-level-switch-solve').click()
  await expect(page.getByTestId('l05-notice')).toContainText(
    '没能保存到本机，先不切换关卡',
  )
  await expect(page.getByTestId('l05-level-current-explore')).toBeVisible()
  await expect(
    page.getByTestId('l05-level-current-solve'),
  ).toHaveCount(0)
})
