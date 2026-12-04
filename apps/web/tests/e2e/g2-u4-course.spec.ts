import { expect, test, type Page } from '@playwright/test'

import { L01 } from '../../src/features/lessons/g2-u4/lessons/l01'
import { L02 } from '../../src/features/lessons/g2-u4/lessons/l02'
import { L04 } from '../../src/features/lessons/g2-u4/lessons/l04'
import { L05 } from '../../src/features/lessons/g2-u4/lessons/l05'
import { L06 } from '../../src/features/lessons/g2-u4/lessons/l06'
import { RULE_LINES } from '../../src/features/lessons/g2-u4/shared/games'
import {
  and,
  broadcast,
  buildSb3,
  eq,
  flag,
  forever,
  gt,
  ifThen,
  mouseDown,
  say,
  setVar,
  touching,
  varOf,
  waitUntil,
} from '../../src/features/lessons/g2-u4/shared/project'
import type { BlockNode, ProjectSpec, SpriteSpec } from '../../src/features/lessons/g2-u4/shared/project'

const checkButton = (page: Page) => page.getByTestId('u4-check-button')

async function openLesson(page: Page, id: string) {
  await page.goto(`/learn/g2-u4-${id}`)
  await expect(page.getByTestId('u4-gui-iframe')).toBeVisible({ timeout: 30_000 })
  await expect(checkButton(page)).toBeEnabled({ timeout: 90_000 })
  await page.getByTestId('u4-levels-toggle').click()
  await expect(page.getByTestId('u4-panel')).toBeVisible()
}

async function check(page: Page) {
  await checkButton(page).click()
  await expect(checkButton(page)).toBeDisabled({ timeout: 10_000 })
  await expect(checkButton(page)).toBeEnabled({ timeout: 120_000 })
  await expect(page.getByTestId('u4-result')).toBeVisible({ timeout: 120_000 })
}

async function importSolved(page: Page, project: ProjectSpec) {
  const buffer = Buffer.from(await buildSb3(project))
  await page.getByTestId('u4-file-input').setInputFiles({ name: 'solution.sb3', mimeType: 'application/octet-stream', buffer })
  await expect(page.getByTestId('u4-notice')).toContainText('已导入', { timeout: 60_000 })
  await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
}

function spriteOf(spec: ProjectSpec, name: string): SpriteSpec {
  const sprite = spec.sprites.find((item) => item.name === name)
  if (!sprite) throw new Error(`缺角色 ${name}`)
  return sprite
}

function withSprite(spec: ProjectSpec, name: string, sprite: SpriteSpec): ProjectSpec {
  return { ...spec, sprites: spec.sprites.map((item) => (item.name === name ? sprite : item)) }
}

function l01Solution(): ProjectSpec {
  const base = L01.levels[1].starter
  const student = spriteOf(base, '说明书')
  const blocks: BlockNode[] = [
    flag(),
    setVar('得分', 0),
    setVar('时间', 8),
    setVar('生命', 3),
    setVar('开始', 0),
    ...RULE_LINES.map((line) => say(line)),
    waitUntil(mouseDown()),
    setVar('开始', 1),
  ]
  return withSprite(base, '说明书', { ...student, scripts: [{ x: 0, y: 0, blocks }] })
}

function l02Solution(): ProjectSpec {
  const base = L02.levels[1].starter
  const branch = (who: string, guard: string, message: string) =>
    ifThen(and(eq(varOf(guard), 0), touching(who)), [setVar(guard, 1), broadcast(message)])
  const detection: BlockNode[] = [
    flag(),
    forever([
      branch('石头', '石头已碰', '碰到石头'),
      branch('小鸟', '小鸟已碰', '碰到小鸟'),
      branch('火堆', '火已碰', '碰到火堆'),
    ]),
  ]
  const cat = spriteOf(base, '猫咪')
  return withSprite(base, '猫咪', { ...cat, scripts: [...cat.scripts, { x: 0, y: 220, blocks: detection }] })
}

function l04Solution(): ProjectSpec {
  const base = L04.levels[0].starter
  const manager = spriteOf(base, '关卡管理员')
  return withSprite(base, '关卡管理员', {
    ...manager,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [
          flag(),
          setVar('关卡', 1),
          setVar('速度', 6),
          forever([
            ifThen(and(gt(varOf('得分'), 2), eq(varOf('关卡'), 1)), [
              setVar('关卡', 2),
              setVar('速度', 12),
              broadcast('第二关'),
            ]),
          ]),
        ],
      },
    ],
  })
}

function l05Solution(): ProjectSpec {
  const base = L05.levels[1].starter
  const button = spriteOf(base, '开始按钮')
  return withSprite(base, '开始按钮', {
    ...button,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [
          flag(),
          setVar('得分', 0),
          setVar('时间', 6),
          setVar('生命', 3),
          setVar('开始', 0),
          say('点一下开始按钮'),
          waitUntil(mouseDown()),
          setVar('开始', 1),
        ],
      },
    ],
  })
}

function l06Solution(): ProjectSpec {
  const base = L06.levels[1].starter
  const publisher = spriteOf(base, '发布员')
  return withSprite(base, '发布员', {
    ...publisher,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [
          flag(),
          setVar('得分', 0),
          setVar('生命', 3),
          setVar('状态', 0),
          setVar('开始', 0),
          ...RULE_LINES.map((line) => say(line)),
          waitUntil(mouseDown()),
          setVar('开始', 1),
          forever([
            ifThen(and(gt(varOf('得分'), 4), eq(varOf('状态'), 0)), [setVar('状态', 1), broadcast('胜利')]),
            ifThen(and(eq(varOf('生命'), 0), eq(varOf('状态'), 0)), [setVar('状态', 2), broadcast('失败')]),
          ]),
        ],
      },
    ],
  })
}

test.describe('G2-U4 六节课真实 Scratch 课堂', () => {
  test('L01 负向：初始初值缺失被真实运行挡住；导入完整开局后通过', async ({ page }) => {
    test.setTimeout(240_000)
    await openLesson(page, 'l01')
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('还没通过')
    await expect(page.getByTestId('u4-check-resets-round-1')).toHaveAttribute('data-pass', 'false')
    await expect(page.getByTestId('u4-check-rules-order')).toHaveAttribute('data-pass', 'true')

    await importSolved(page, l01Solution())
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('说明书完成')
    await expect(page.locator('[data-testid^="u4-check-"][data-pass="false"]')).toHaveCount(0)
    await expect(page.getByTestId('u4-observation')).toContainText('真实运行')
  })

  test('L02 负向：初始只有石头分支；导入三种障碍后真实碰撞判定通过', async ({ page }) => {
    test.setTimeout(240_000)
    await openLesson(page, 'l02')
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('还没通过')

    await importSolved(page, l02Solution())
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('三种障碍')
    await expect(page.getByTestId('u4-check-three-broadcasts')).toHaveAttribute('data-pass', 'true')
    await expect(page.getByTestId('u4-check-distinct-feedback')).toHaveAttribute('data-pass', 'true')
    await expect(page.getByTestId('u4-check-cat-crossed')).toHaveAttribute('data-pass', 'true')
  })

  test('L02 刷新后作品不丢：保存后重开仍是已解作品，再检查不覆盖（OPS-071）', async ({ page }) => {
    test.setTimeout(300_000)
    await openLesson(page, 'l02')
    await importSolved(page, l02Solution())
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('三种障碍')
    await expect(page.getByTestId('u4-check-three-broadcasts')).toHaveAttribute('data-pass', 'true')

    await page.reload()
    await expect(checkButton(page)).toBeEnabled({ timeout: 90_000 })
    await page.getByTestId('u4-levels-toggle').click()
    await expect(page.getByTestId('u4-panel')).toBeVisible()
    await expect(page.getByTestId('u4-notice')).toContainText('已恢复', { timeout: 30_000 })
    // 恢复后立即再检查：若恢复的是初始作品，这一关判定会失败；
    // 若检查把初始作品写回库里，已保存的解法就丢了。
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('三种障碍')
    await expect(page.getByTestId('u4-check-three-broadcasts')).toHaveAttribute('data-pass', 'true')
    await expect(page.getByTestId('u4-check-distinct-feedback')).toHaveAttribute('data-pass', 'true')
    await expect(page.getByTestId('u4-check-cat-crossed')).toHaveAttribute('data-pass', 'true')
  })

  test('L05 记录表门禁、复现缺陷、切关修复、保存后重开恢复', async ({ page }) => {
    test.setTimeout(300_000)
    await openLesson(page, 'l05')
    await checkButton(page).click()
    await expect(page.getByTestId('u4-notice')).toContainText('先补全记录表')
    await expect(page.getByTestId('u4-result')).toHaveCount(0)

    await page.getByTestId('u4-form-repro').fill('先玩一轮拿到分数，再点绿旗重新开始。')
    await page.getByTestId('u4-form-expected').fill('分数和时间回到初始值。')
    await page.getByTestId('u4-form-actual').fill('分数还是上一轮的 4，时间还是 0。')
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('复现')
    await expect(page.getByTestId('u4-check-bug-reproduced')).toHaveAttribute('data-pass', 'true')

    await page.getByTestId('u4-level-switch-l2').click()
    await expect(page.getByTestId('u4-notice')).toContainText('已切到「第二关', { timeout: 60_000 })
    await check(page)
    await expect(page.getByTestId('u4-check-reset-round-2')).toHaveAttribute('data-pass', 'false')

    await importSolved(page, l05Solution())
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('修好了')
    await expect(page.getByTestId('u4-check-reset-round-2')).toHaveAttribute('data-pass', 'true')

    await page.reload()
    await expect(checkButton(page)).toBeEnabled({ timeout: 90_000 })
    await page.getByTestId('u4-levels-toggle').click()
    await expect(page.getByTestId('u4-panel')).toBeVisible()
    await expect(page.getByTestId('u4-notice')).toContainText('已恢复', { timeout: 30_000 })
    await expect(page.getByTestId('u4-level-title')).toContainText('第二关')
    await expect(page.getByTestId('u4-passed-count')).toContainText('已通过 2 / 3 关')
  })

  test('L06 发布信息门禁与最终验收：初始第二关被挡住，补全后通过', async ({ page }) => {
    test.setTimeout(300_000)
    await openLesson(page, 'l06')
    await page.getByTestId('u4-level-switch-l2').click()
    await expect(page.getByTestId('u4-notice')).toContainText('已切到「第二关', { timeout: 60_000 })
    await page.getByTestId('u4-form-name').fill('接水果大冒险')
    await page.getByTestId('u4-form-controls').fill('移动鼠标控制篮子接住水果。')
    await page.getByTestId('u4-form-win').fill('得到 5 分就胜利。')
    await page.getByTestId('u4-form-lose').fill('生命用完就失败。')
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('还没通过')
    await expect(page.getByTestId('u4-check-reset-both')).toHaveAttribute('data-pass', 'false')

    await importSolved(page, l06Solution())
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('可以发布')
    await expect(page.getByTestId('u4-check-win-once-each-round')).toHaveAttribute('data-pass', 'true')
    await expect(page.getByTestId('u4-check-publish-info')).toHaveAttribute('data-pass', 'true')
  })

  test('L03 / L04 初始缺陷在真实运行中被挡住；L04 导入升级后通过', async ({ page }) => {
    test.setTimeout(300_000)
    await openLesson(page, 'l03')
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('还没通过')

    await openLesson(page, 'l04')
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('还没通过')
    await expect(page.getByTestId('u4-check-real-fast')).toHaveAttribute('data-pass', 'false')

    await importSolved(page, l04Solution())
    await check(page)
    await expect(page.getByTestId('u4-conclusion')).toContainText('第二关真的更快了')
    await expect(page.getByTestId('u4-check-real-fast')).toHaveAttribute('data-pass', 'true')
  })
})
