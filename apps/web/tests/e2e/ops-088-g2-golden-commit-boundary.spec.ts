import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import { expect, test, type Page } from '@playwright/test'

import { checkButton, editField, gui, selectSprite, status, workspace } from './_fixtures/scratch-golden-edit'
import { checkOnce, editAndLand, trackProjectChanges } from './_fixtures/scratch-edit-landed'

/**
 * OPS-088 / #656 复审补充的真实 Chrome 证据（真实 GUI、真实桥接、真实 VM 判定）：
 * - G2-U1-L04 进阶：同一份作品的合法连续运行累计并通过（对照）；
 * - 导入另一份作品后，旧作品的累计观测失效（P1-02）；
 * - G2-U1、G2-U2 单元项目：经真实“导入 .sb3”放入按学生方式改好的作品，真实 VM
 *   正向通过、写入练习记录，刷新后作品与通过状态都恢复。
 *
 * 导入的作品都由课堂起始作品改积木值得到，改动与课堂 golden 的 VM 测试相同。
 */
const PASSED = '真实 Scratch VM 的运行结果达到了这道练习的目标。'
const PROJECT_PASSED = '真实 Scratch VM 的运行结果达到了这个项目能自动确认的验收条件。'
const NOT_YET = '还没有达到目标'
const IMPORTED = '作品已导入。请从第一个目标开始验证。'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Blocks = Record<string, Record<string, any>>

async function editedSample(sample: string, edit: (sprites: Record<string, Blocks>) => void) {
  const text = await readFile(`public/scratch-samples/${sample}`, 'utf8')
  const zip = await JSZip.loadAsync(Buffer.from(text.replace(/\s+/g, ''), 'base64'))
  const project = JSON.parse(await zip.file('project.json')!.async('string'))
  edit(Object.fromEntries(project.targets.map((target: { name: string; blocks: Blocks }) => [target.name, target.blocks])))
  zip.file('project.json', JSON.stringify(project))
  return zip.generateAsync({ type: 'nodebuffer' })
}

const setInput = (block: Record<string, any>, name: string, value: string) => { block.inputs[name][1][1] = value }
const setField = (block: Record<string, any>, name: string, value: string) => { block.fields[name][0] = value }

const fixedCatWalk = () => editedSample('g2-u1-l04-cat-walks.sb3.b64', s => {
  setInput(s['小橘猫'].cat_point, 'DIRECTION', '90')
  setInput(s['小橘猫'].cat_move, 'STEPS', '240')
})

const fixedCard = () => editedSample('g2-u1-l06-birthday-card.sb3.b64', s => {
  setField(s['蛋糕'].cake_costume_menu, 'COSTUME', '蜡烛点亮')
  setInput(s['气球'].balloon_wait, 'DURATION', '2')
  setInput(s['气球'].balloon_repeat, 'TIMES', '6')
  setInput(s['小橘猫'].cat_say, 'MESSAGE', '祝你天天开心！')
})

const fixedFilm = () => editedSample('g2-u2-l06-music-short.sb3.b64', s => {
  setField(s['小橘猫'].cat_stop, 'STOP_OPTION', 'all')
  setInput(s.Stage.stage_wait1, 'DURATION', '5')
  setInput(s.Stage.stage_wait2, 'DURATION', '35')
  setInput(s['小橘猫'].cat_wait, 'DURATION', '0.5')
  setInput(s['小橘猫'].cat_hello, 'MESSAGE', '欢迎来看我们的短片！')
  setInput(s['小橘猫'].cat_bye, 'MESSAGE', '下次再见！')
})

const runner = (page: Page) => page.locator('[data-testid^="practice-runner-"][data-practice="true"]')

async function openReady(page: Page, path: string) {
  await page.goto(path)
  await expect(runner(page)).toBeVisible({ timeout: 45_000 })
  await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
  await expect(gui(page).getByRole('button', { name: 'Start project' })).toBeVisible()
}

/** The real import path: the toolbar's hidden .sb3 input, then the editor loads it into the GUI. */
async function importWork(page: Page, name: string, buffer: Buffer) {
  await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
  await page.locator('input[type="file"][accept=".sb3"]').setInputFiles({ name, mimeType: 'application/x.scratch.sb3', buffer })
  await expect(status(page)).toContainText(IMPORTED, { timeout: 45_000 })
}

async function closeGuide(page: Page) {
  const collapse = page.getByRole('button', { name: '收起指引' })
  if (await collapse.isVisible().catch(() => false)) await collapse.click()
}

async function editBlock(page: Page, blockId: string, from: string, to: string) {
  const value = (text: string) => workspace(gui(page)).locator(`[data-id="${blockId}"]`).getByText(text, { exact: true }).first()
  await editAndLand(page, async () => {
    await editField(page, value(from), to)
    await expect(value(to)).toBeVisible()
  })
}

/** The practice envelope for `exerciseId` with a real pass recorded on it. */
async function envelopePassed(page: Page, exerciseId: string) {
  return page.evaluate((id) => Object.keys(window.localStorage)
    .filter(key => key.startsWith('kids-post-practice-v1:'))
    .map(key => window.localStorage.getItem(key) ?? '')
    .some(value => value.includes(`"exerciseId":"${id}"`) && value.includes('"passed":true')), exerciseId)
}

test.beforeEach(async ({ page }) => { await trackProjectChanges(page) })

test('OPS-088 #656 G2-U1-L02：改好猫的舞蹈后由 VM 验证猫和小鸟都换装', async ({ page }) => {
  await openReady(page, '/learn/practice/G2-U1-L02')
  await checkOnce(page, NOT_YET)
  await closeGuide(page)
  await selectSprite(gui(page), '小橘猫')
  await editBlock(page, 'cat_repeat', '1', '3')
  await checkOnce(page, PASSED)
  await expect(page.getByTestId('practice-tab-basic')).toContainText('已完成')
})

const L04_ADVANCED = `/learn/practice/G2-U1-L04?exercise=${encodeURIComponent('G2-U1-L04/advanced')}`

test('OPS-088 #656 对照：同一份作品的合法连续运行累计并通过（先左后右）', async ({ page }) => {
  test.setTimeout(240_000)
  await openReady(page, L04_ADVANCED)
  await checkOnce(page, '已累计 1 次真实运行') // the starter walks left
  await closeGuide(page)
  await selectSprite(gui(page), '小橘猫')
  await editBlock(page, 'cat_point', '-90', '90')
  await editBlock(page, 'cat_move', '100', '240')
  await checkOnce(page, PASSED) // left run (accepted earlier) + right run
  await expect(page.getByTestId('practice-tab-advanced')).toContainText('已完成')
})

test('OPS-088 #656 P1-02：导入另一份作品及宿主重新载入都清空旧观测', async ({ page }) => {
  test.setTimeout(240_000)
  await openReady(page, L04_ADVANCED)
  await checkOnce(page, '已累计 1 次真实运行') // legal left run of the first work
  // Without the reset, this right run would pass together with the left run above (see the control test).
  await importWork(page, 'right-walk.sb3', await fixedCatWalk())
  await checkOnce(page, NOT_YET)
  await expect(status(page)).toContainText('已累计 1 次真实运行')
  await expect(page.getByTestId('practice-tab-advanced')).toContainText('未完成')

  // Reload the real host document while leaving the practice page and its owner mounted.
  await page.getByTitle('Scratch 完整课程编辑器').evaluate((iframe: HTMLIFrameElement) => {
    iframe.src = iframe.src
  })
  await expect(status(page)).toContainText('在 Scratch 中用绿旗运行', { timeout: 60_000 })
  await checkOnce(page, '已累计 1 次真实运行')
  await expect(page.getByTestId('practice-tab-advanced')).toContainText('未完成')
})

for (const { unitId, exerciseId, sample, build } of [
  { unitId: 'G2-U1', exerciseId: 'G2-U1/project', sample: 'birthday-card.sb3', build: fixedCard },
  { unitId: 'G2-U2', exerciseId: 'G2-U2/project', sample: 'music-short.sb3', build: fixedFilm },
] as const) {
  test(`OPS-088 #656 ${unitId} 单元项目：真实 VM 正向通过、保存并在刷新后恢复`, async ({ page }) => {
    test.setTimeout(300_000)
    await openReady(page, `/learn/practice/unit/${unitId}`)
    await checkOnce(page, NOT_YET, 90_000) // the untouched starter does not pass
    expect(await envelopePassed(page, exerciseId)).toBe(false)

    await importWork(page, sample, await build())
    await checkOnce(page, PROJECT_PASSED, 90_000)
    await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
    expect(await envelopePassed(page, exerciseId)).toBe(true)

    // Restore: the saved work and its pass come back after a reload, and the restored work still passes.
    await page.reload()
    await expect(runner(page)).toBeVisible({ timeout: 45_000 })
    await expect(checkButton(page)).toBeEnabled({ timeout: 60_000 })
    await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
    expect(await envelopePassed(page, exerciseId)).toBe(true)
    await checkOnce(page, PROJECT_PASSED, 90_000)
  })
}
