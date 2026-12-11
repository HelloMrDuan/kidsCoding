import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { g2u2L02 } from '../../src/content/curriculum/g2-u2-scratch-lessons'
import {
  checkButton, editField, gui, openLesson, revealInWorkspace,
  selectPrediction, selectSprite, selectStage, status, workspace,
} from './_fixtures/scratch-golden-edit'

/**
 * G2-U2-L02《制作昼夜交替》真实 Chrome 验收（v2.1）。
 * practiceA 只认 live 快照：同一次现场运行满足 2 次切换、每段约 3 秒后，
 * 学生按红色停止按钮。反例 n6/n7/n8/n9 是裁定新增（v2.1 修订说明 §3）。
 */
const lesson = g2u2L02
const goldenUrl = `/learn/scratch-lab/${lesson.id}/golden`
const predictionLabel = new RegExp(lesson.predict.question.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
const stage = 'Stage'
const owl = '猫头鹰'
const cat = '小橘猫'

function stepLabel(page: Page, step: number) {
  return page.getByText(new RegExp(`^第 ${step} / 5 关`))
}

function completion(page: Page) {
  return page.getByRole('heading', { name: `${lesson.title}完成`, exact: true })
}

function block(page: Page, id: string) {
  return workspace(gui(page)).locator(`[data-id="${id}"]`)
}

function blockValue(page: Page, id: string, value: string) {
  return block(page, id).getByText(value, { exact: true }).first()
}

async function pickMenuValue(page: Page, current: Locator, value: string) {
  await current.click()
  const exact = new RegExp(`^\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`)
  const item = gui(page).locator('.blocklyDropDownDiv .blocklyMenuItem').filter({ hasText: exact })
  await expect(item).toBeVisible()
  await item.click()
}

async function selectScratchTarget(page: Page, target: string) {
  if (target === stage) await selectStage(gui(page))
  else await selectSprite(gui(page), target)
}

async function closeGuide(page: Page) {
  const close = page.getByRole('button', { name: '收起指引' })
  if (await close.isVisible()) await close.click()
}

async function checkStep(page: Page, next: number) {
  await closeGuide(page)
  await checkButton(page).click()
  await expect(checkButton(page)).toBeEnabled({ timeout: 45_000 })
  await expect(page.getByRole('button', { name: '收起指引' })).toBeVisible()
  await expect(status(page)).toBeVisible()
  await expect(stepLabel(page, next)).toBeVisible()
}

async function checkStepStays(page: Page, current: number, detail: RegExp) {
  await closeGuide(page)
  await checkButton(page).click()
  await expect(checkButton(page)).toBeEnabled({ timeout: 45_000 })
  await expect(status(page)).toContainText(detail, { timeout: 15_000 })
  await expect(stepLabel(page, current)).toBeVisible()
}

async function editWait(page: Page, from: string, to: string) {
  await closeGuide(page)
  await selectScratchTarget(page, stage)
  await editField(page, blockValue(page, 'stage_wait', from), to)
  await expect(blockValue(page, 'stage_wait', to)).toBeVisible()
  await expect(page.getByText(/有改动未保存/)).toBeVisible()
}

async function editMenu(page: Page, target: string, id: string, from: string, to: string) {
  await closeGuide(page)
  await selectScratchTarget(page, target)
  const previous = blockValue(page, id, from)
  await revealInWorkspace(page, previous)
  await expect(previous).toBeVisible()
  await pickMenuValue(page, previous, to)
  await expect(blockValue(page, id, to)).toBeVisible()
}

async function startProject(page: Page) {
  await gui(page).getByRole('button', { name: 'Start project' }).click()
}

async function stopProject(page: Page) {
  await gui(page).getByRole('button', { name: 'Stop project' }).click()
}

async function passPrediction(page: Page) {
  await selectPrediction(page, predictionLabel, lesson.predict.correct)
  await checkStep(page, 2)
  await expect(status(page)).toContainText(`你的预测：${lesson.predict.correct}。实际运行：`)
}

async function openDayNight(page: Page) {
  await openLesson(page, goldenUrl)
  await expect(page.getByRole('heading', { name: lesson.title, exact: true })).toBeVisible()
  await expect(stepLabel(page, 1)).toBeVisible()
}

/** 读初始作品并写成可导入的 .sb3 文件（n2/n7 的夹具）。写进系统临时目录
 * 的 ASCII 路径——实测 Playwright 的 setInputFiles 在含中文的路径上
 * 会静默地不设置文件（input.files 长度 0），且 testInfo.outputDir
 * 含中文用例名，不能用。 */
const fixtureDir = join(tmpdir(), 'l02-e2e-fixtures')

async function starterSb3Path(name: string) {
  const b64 = await readFile('public/scratch-samples/g2-u2-l02-day-night.sb3.b64', 'utf8')
  const path = join(fixtureDir, `${name}.sb3`)
  await mkdir(fixtureDir, { recursive: true })
  await writeFile(path, Buffer.from(b64, 'base64'))
  return path
}

async function stopBlockSb3Path() {
  const b64 = await readFile('public/scratch-samples/g2-u2-l02-day-night.sb3.b64', 'utf8')
  const zip = await JSZip.loadAsync(Buffer.from(b64, 'base64'))
  const project = JSON.parse(await zip.file('project.json')!.async('string'))
  const stageTarget = project.targets.find((t: { name: string }) => t.name === stage)
  stageTarget.blocks.stage_next.next = 'stage_stop'
  stageTarget.blocks.stage_stop = {
    opcode: 'control_stop', next: null, parent: 'stage_next',
    inputs: {}, fields: { STOP_OPTION: ['all', null] },
    shadow: false, topLevel: false,
  }
  zip.file('project.json', JSON.stringify(project))
  const path = join(fixtureDir, 'g2-u2-l02-stop-block.sb3')
  await mkdir(fixtureDir, { recursive: true })
  await writeFile(path, await zip.generateAsync({ type: 'nodebuffer' }))
  return path
}

async function importSb3(page: Page, path: string) {
  page.on('dialog', (dialog) => void dialog.accept())
  await page.locator('input[accept=".sb3"]').setInputFiles(path)
  await expect(status(page)).toContainText('作品已导入', { timeout: 30_000 })
  await expect(stepLabel(page, 1)).toBeVisible()
}

test(`${lesson.id} ${lesson.title} completes with a live stop press`, async ({ page }) => {
  test.setTimeout(300_000)
  await openDayNight(page)
  await test.step('预测：昼夜一直换，直到按停止', async () => {
    await passPrediction(page)
  })
  await test.step('练习 A：等待 3 秒，看够 2 次切换再按红色停止', async () => {
    await editWait(page, '1', '3')
    await startProject(page)
    await page.waitForTimeout(8000)
    await stopProject(page)
    await expect(status(page)).toContainText('已按红色停止按钮')
    await checkStep(page, 3)
  })
  await test.step('练习 B：小橘猫在白天开口', async () => {
    await editMenu(page, cat, 'cat_hat', '夜晚', '白天')
    await checkStep(page, 4)
  })
  await test.step('找错：猫头鹰只在夜晚叫', async () => {
    await editMenu(page, owl, 'owl_hat', '白天', '夜晚')
    await checkStep(page, 5)
  })
  await test.step('创意：猫头鹰的新夜话', async () => {
    await closeGuide(page)
    await selectScratchTarget(page, owl)
    await editField(page, blockValue(page, 'owl_say', '咕咕，天黑啦！'), '月亮出来啦！')
    await checkStep(page, 5)
  })
  await expect(completion(page)).toBeVisible()
  await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()
})

test('n1 不按停止：运行再久也不通过', async ({ page }) => {
  test.setTimeout(180_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  // 不按停止，直接检查。
  await checkStepStays(page, 2, /还没有按红色停止按钮/)
})

test('n2 停止积木不算按停止按钮', async ({ page }) => {
  test.setTimeout(180_000)
  await openDayNight(page)
  const path = await stopBlockSb3Path()
  await importSb3(page, path)
  await passPrediction(page)
  // 舞台循环里的“停止 全部脚本”会在第 1 次切换后自己停下运行，
  // 但学生没有按红色停止按钮，练习 A 仍不通过。
  await startProject(page)
  await page.waitForTimeout(4000)
  await checkStepStays(page, 2, /还没有按红色停止按钮/)
})

test('n3 按停止后又点绿旗：旧证据作废', async ({ page }) => {
  test.setTimeout(180_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  await stopProject(page)
  await expect(status(page)).toContainText('已按红色停止按钮')
  // 再点绿旗，不再按停止，直接检查。
  await startProject(page)
  await page.waitForTimeout(1000)
  await checkStepStays(page, 2, /又点了绿旗/)
})

test('n6 立即按停止：未满 2 次切换不通过', async ({ page }) => {
  test.setTimeout(180_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(1000)
  await stopProject(page)
  await checkStepStays(page, 2, /按停止太早了/)
})

test('n7 跨作品：作品 A 的按停止在作品 B 上不通过', async ({ page }) => {
  test.setTimeout(240_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  await stopProject(page)
  await expect(status(page)).toContainText('已按红色停止按钮')
  // 导入另一份作品（初始作品），重做预测、改等待，不按停止直接检查。
  const path = await starterSb3Path('g2-u2-l02-work-b')
  await importSb3(page, path)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await checkStepStays(page, 2, /还没有按红色停止按钮/)
})

test('n8 跨宿主会话：重载页面后旧证据不通过', async ({ page }) => {
  test.setTimeout(240_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  await stopProject(page)
  await expect(status(page)).toContainText('已按红色停止按钮')
  // 保存当前作品，再整页重载（宿主重挂载，sessionId 换新）。
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(status(page)).toContainText('作品已保存到本机')
  await page.reload()
  await openLesson(page, goldenUrl)
  await expect(stepLabel(page, 2)).toBeVisible()
  // 不按停止，直接检查。
  await checkStepStays(page, 2, /还没有按红色停止按钮/)
})

test('n9 第二轮运行本身满足判据，但该轮没按停止：不通过', async ({ page }) => {
  test.setTimeout(240_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  await stopProject(page)
  await expect(status(page)).toContainText('已按红色停止按钮')
  // 再点绿旗，让第二轮运行本身也跑够 2 次切换，但该轮不按停止。
  await startProject(page)
  await page.waitForTimeout(8000)
  await checkStepStays(page, 2, /又点了绿旗/)
})

test('n10 OPS-090 运行中连续点绿旗：前一轮切换不进入下一轮', async ({ page }) => {
  test.setTimeout(240_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  // 第 1 轮已换够 2 次背景，但运行尚未停止时再点绿旗：第 1 轮的切换记录作废。
  await startProject(page)
  await page.waitForTimeout(1000)
  await stopProject(page)
  // 第 2 轮只跑了 1 秒、0 次切换：即使第 1 轮已换够，也必须报按停止太早。
  // 若 runSwitches 泄漏，快照会带上第 1 轮的切换而错误通过，本用例即失败。
  await checkStepStays(page, 2, /按停止太早了/)
})

test('n11 OPS-090 运行中连续点绿旗后，第二轮跑够切换再按停止：通过', async ({ page }) => {
  test.setTimeout(240_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  // 运行尚未停止时再点绿旗，第 2 轮重新跑够 2 次切换再按停止。
  await startProject(page)
  await page.waitForTimeout(8000)
  await stopProject(page)
  await expect(status(page)).toContainText('已按红色停止按钮')
  await checkStep(page, 3)
})

test('n12 OPS-090 HOLD 整改 1：运行中改积木后按停止，证据失效不通过', async ({ page }) => {
  test.setTimeout(240_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  // 第 1 轮已换够 2 次背景，但运行尚未停止时改积木（等待 3 改回 1）：
  // 本轮现场证据失效，按停止的快照不得通过——旧切换记录不得重新
  // 绑定到新作品版本。
  await editWait(page, '3', '1')
  await stopProject(page)
  await checkStepStays(page, 2, /已失效/)
})

test('n13 OPS-090 HOLD 整改 1：运行中改积木失效后，重新点绿旗跑够再按停止：通过', async ({ page }) => {
  test.setTimeout(240_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  // 运行中改积木：本轮证据失效，先确认失效的快照不通过。
  await editWait(page, '3', '1')
  await stopProject(page)
  await checkStepStays(page, 2, /已失效/)
  // 把等待改回 3 秒，重新点绿旗跑够 2 次切换再按停止：新一轮证据有效。
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  await stopProject(page)
  await expect(status(page)).toContainText('已按红色停止按钮')
  await checkStep(page, 3)
})

test('n14 OPS-090 HOLD 整改 2：检查进行中重启绿旗，旧判定不得提交', async ({ page }) => {
  test.setTimeout(240_000)
  await openDayNight(page)
  await passPrediction(page)
  await editWait(page, '1', '3')
  await startProject(page)
  await page.waitForTimeout(8000)
  await stopProject(page)
  await expect(status(page)).toContainText('已按红色停止按钮')
  // 点检查后立刻重启绿旗（不等待）：检查的 getProject 已在 click 处理里
  // 同步发出，重启必然落在检查进行中。注意：不要等 100ms 再重启——本次
  // 检查约 150~400ms 完成，等 100ms 再点绿旗可能落在保存之后、检查已
  // 通过（n14 首轮即因此误报通过）；也不要用 toBeDisabled 断言“检查已
  // 开始”，按钮变灰的窗口太短，Playwright 轮询可能一次也抓不到。
  // 两个 locator click 串行解析+可操作性检查的间隔已足够让检查先提交
  // （OPS-091 后本地与 CI 均稳定复现误报通过：重启点击被提交保护的
  // inert 挡到发布后才落地）。预先解析两处坐标，用原始鼠标事件背靠背
  // 派发，把间隔压到毫秒级，重启真实落在检查进行中。
  // 背靠背派发后仍有合法交错，取决于重启相对检查首次 getProject
  // 身份捕获的落点（捕获无外部可观测信号，无法确定性选一）：
  // (a) 重启落在捕获之后——宿主导出一致性快照回 stale 抛错
  //     「GUI 桥接返回错误：stale（检查期间作品或运行状态变了，
  //     请重新检查。）」，或编辑器身份校验拦截干净中止
  //     「检查期间运行或作品又变了，请重新检查。」；
  // (b) 重启落在捕获之前——首次 getProject 已是新运行，旧按停止证据
  //     对新运行报 stale-run，判定不通过
  //     「按停止后又点了绿旗，之前的按停止已经作废。…」。
  // 三者都是旧判定未提交（不推进、不写通过记录），断言核心不变量 +
  // 状态文案恰为三条合法终态之一；若旧判定被错误提交，文案会是通过
  // 详情且推进第 3 关，两条断言都会失败。
  await closeGuide(page)
  // 检查按钮可能被吸顶页眉遮挡（boundingBox 在视口内但命中页眉），
  // 先滚动到可见区再取坐标，两个坐标都在滚动后读取。
  await checkButton(page).evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const checkBox = await checkButton(page).boundingBox()
  const startBox = await gui(page).getByRole('button', { name: 'Start project' }).boundingBox()
  expect(checkBox, 'check button box').toBeTruthy()
  expect(startBox, 'green flag box').toBeTruthy()
  await page.mouse.click(checkBox!.x + checkBox!.width / 2, checkBox!.y + checkBox!.height / 2)
  await page.mouse.click(startBox!.x + startBox!.width / 2, startBox!.y + startBox!.height / 2)
  await expect(checkButton(page)).toBeEnabled({ timeout: 45_000 })
  // 旧判定未提交：不推进（仍在第 2 关）、不写通过记录，状态文案恰为
  // 上面 (a) 两条中止抛错或 (b) stale-run 判定失败三条合法终态之一。
  // (a) 是抛错，提示以 role="alert" 呈现，不在 role="status" 里；
  // 用 .kc-scratch-course-status 定位（两种角色共用此类）。
  await expect(page.locator('.kc-scratch-course-status')).toContainText(
    /GUI 桥接返回错误：stale（检查期间作品或运行状态变了，请重新检查。）|检查期间运行或作品又变了，请重新检查。|按停止后又点了绿旗，之前的按停止已经作废。请在这次运行里看够 2 次切换后再按停止。/,
    { timeout: 15_000 },
  )
  await expect(page.locator('.kc-scratch-course-status')).not.toContainText('按红色停止按钮后全部脚本停下')
  await expect(stepLabel(page, 2)).toBeVisible()
  await expect(stepLabel(page, 3)).toBeHidden()
  // 旧判定未提交后状态干净：重启的这一轮跑够 2 次切换再按停止，
  // 仍可通过。注意：上面的提示仍留在状态栏里，按停止后
  // “已按红色停止按钮”追加在同一栏内；用 .kc-scratch-course-status 定位。
  await page.waitForTimeout(8000)
  await stopProject(page)
  await expect(page.locator('.kc-scratch-course-status')).toContainText('已按红色停止按钮')
  await checkStep(page, 3)
})
