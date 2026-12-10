import { readFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { g2u1L04, g2u1L05, g2u1L06, type G2Lesson } from '../../src/content/curriculum/g2-u1-scratch-lessons'
import { g2u2L01, g2u2L03, g2u2L04, g2u2L05, g2u2L06 } from '../../src/content/curriculum/g2-u2-scratch-lessons'
import { g2u3L01 } from '../../src/content/curriculum/g2-u3-scratch-lessons'
import {
  checkButton, editField, gui, revealInWorkspace, saveAndReload,
  screenshotIfRequested, selectPrediction, selectSprite, selectStage, status, workspace,
} from './_fixtures/scratch-golden-edit'
import { openG2Lab, selectTarget } from './scratch-g2-helpers'

const cat = '小橘猫'
const bird = '小鸟'
const rabbit = '小白兔'
const drum = '小鼓'
const butterfly = '蝴蝶'
const boat = '巡逻小船'
const stage = 'Stage'

const viewports = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 375, height: 812 },
]

type FieldEdit = { target: string; block: string; from: string; to: string; dropdown?: true }
type LegacyEdit = FieldEdit & { input: string; exportField: string; copyValue: string }
type LessonCase = {
  course: G2Lesson
  legacy: LegacyEdit
  practiceA: readonly FieldEdit[]
  practiceB: readonly FieldEdit[]
  debug: readonly FieldEdit[]
  create: readonly FieldEdit[]
}

function field(target: string, block: string, from: string, to: string): FieldEdit {
  return { target, block, from, to }
}

function menu(target: string, block: string, from: string, to: string): FieldEdit {
  return { target, block, from, to, dropdown: true }
}

function legacyEdit(
  target: string,
  block: string,
  [from, to, copyValue]: [starter: string, saved: string, copy: string],
  input: string,
  exportField: string,
): LegacyEdit {
  return { ...field(target, block, from, to), input: `g2-edit-${input}`, exportField, copyValue }
}

const lessons: readonly LessonCase[] = [
  {
    course: g2u1L04,
    legacy: legacyEdit(cat, 'cat_move', ['100', '120', '140'], 'steps', 'STEPS'),
    practiceA: [field(cat, 'cat_point', '-90', '90'), field(cat, 'cat_move', '100', '240')],
    practiceB: [field('风车', 'wheel_repeat', '1', '6')],
    debug: [], // The first flag run saw the cat walk left. Practice A turned it around.
    create: [
      field('风车', 'wheel_repeat', '6', '4'), field('风车', 'wheel_turn', '15', '90'),
      field(cat, 'cat_say', '我走到这里啦！', '小鱼我来啦！'),
    ],
  },
  {
    course: g2u1L05,
    legacy: legacyEdit(rabbit, 'rabbit_goto', ['110', '85', '60'], 'x', 'X'),
    practiceA: [menu(stage, 'stage_switch', '幕布舞台', '灯光舞台')],
    practiceB: [field(rabbit, 'rabbit_goto', '110', '0')],
    debug: [menu(bird, 'bird_recv', '谢幕', '开场')],
    create: [field(bird, 'bird_say', '叽叽喳喳，欢迎大家！', '欢迎来到森林剧场！')],
  },
  {
    course: g2u1L06,
    legacy: legacyEdit('气球', 'balloon_repeat', ['2', '4', '3'], 'times', 'TIMES'),
    practiceA: [menu('蛋糕', 'cake_switch', '蜡烛熄灭', '蜡烛点亮')],
    practiceB: [field('气球', 'balloon_repeat', '2', '6')],
    debug: [field('气球', 'balloon_wait', '0', '3')],
    create: [field(cat, 'cat_say', '生日快乐！', '祝你天天开心！')],
  },
  {
    course: g2u2L01,
    legacy: legacyEdit(cat, 'cat_repeat', ['6', '5', '7'], 'times', 'TIMES'),
    practiceA: [field(cat, 'cat_repeat', '6', '8')],
    practiceB: [field(cat, 'cat_move', '20', '35')],
    debug: [field(cat, 'cat_wait', '0', '0.2')],
    create: [field(cat, 'cat_say', '我到家啦！', '回家吃鱼啦！')],
  },
  {
    course: g2u2L03,
    legacy: legacyEdit(drum, 'drum_bars', ['2', '3', '5'], 'times', 'TIMES'),
    practiceA: [field(drum, 'drum_bars', '2', '4')],
    // Play until done includes the actual sound length in each beat interval.
    practiceB: [field(drum, 'drum_wait1', '0.3', '0.4'), field(drum, 'drum_wait2', '0.6', '0.5')],
    debug: [field(drum, 'drum_beats', '4', '3')],
    create: [menu(drum, 'drum_accent', '嗒', '啪'), field(cat, 'cat_say', '一起打节拍！', '听我敲响开场鼓！')],
  },
  {
    course: g2u2L04,
    legacy: legacyEdit(butterfly, 'fly_repeat', ['6', '7', '9'], 'times', 'TIMES'),
    practiceA: [field(butterfly, 'fly_repeat', '6', '8')],
    practiceB: [field(butterfly, 'fly_turn', '45', '90')],
    debug: [], // The starter stopped at 270°. The edited two-lap flight closes the route.
    create: [
      field(butterfly, 'fly_repeat', '8', '12'), field(butterfly, 'fly_move', '40', '20'),
      field(butterfly, 'fly_turn', '90', '30'), field(butterfly, 'fly_say', '我飞回花朵啦！', '我绕着花园飞了一圈！'),
    ],
  },
  {
    course: g2u2L05,
    legacy: legacyEdit(rabbit, 'rabbit_wait', ['0.5', '1.4', '1.2'], 'wait', 'DURATION'),
    practiceA: [menu(rabbit, 'rabbit_recv', '谢幕', '开演'), field(rabbit, 'rabbit_wait', '0.5', '0')],
    practiceB: [field(rabbit, 'rabbit_wait', '0', '1')],
    debug: [], // The prediction saw the rabbit miss the cue. Both performers now enter.
    create: [
      field('小狐狸', 'fox_say', '我是小狐狸！', '春天的演出开始啦！'),
      field(rabbit, 'rabbit_wait', '1', '0.5'), field(rabbit, 'rabbit_say', '我是小白兔！', '我带来了花束！'),
    ],
  },
  {
    course: g2u2L06,
    legacy: legacyEdit(stage, 'stage_wait1', ['2', '4', '5'], 'wait', 'DURATION'),
    practiceA: [field(cat, 'cat_wait', '0.3', '0.5')],
    practiceB: [field(stage, 'stage_wait1', '2', '5'), field(stage, 'stage_wait2', '6', '35')],
    debug: [menu(cat, 'cat_stop', '这个脚本', '全部脚本')],
    create: [
      field(cat, 'cat_hello', '音乐短片开始啦！', '欢迎来看森林音乐会！'),
      field(cat, 'cat_bye', '谢谢观看！', '下次演出再见！'),
    ],
  },
  {
    course: g2u3L01,
    legacy: legacyEdit(boat, 'boat_left_move', ['10', '6', '-6'], 'dx-2', 'DX'),
    practiceA: [], // The untouched right script already reaches x=30 in three presses.
    practiceB: [field(boat, 'boat_left_move', '10', '-10')],
    debug: [], // The starter observation recorded the left key before the repair in B.
    create: [field(boat, 'boat_right_move', '10', '20'), field(boat, 'boat_left_move', '-10', '-5')],
  },
]

function stepLabel(page: Page, step: number) {
  return page.getByText(new RegExp(`^第 ${step} / 5 关`))
}

function completion(page: Page, course: G2Lesson) {
  return page.getByRole('heading', { name: `${course.title}完成`, exact: true })
}

function block(page: Page, id: string) {
  return workspace(gui(page)).locator(`[data-id="${id}"]`)
}

function blockValue(page: Page, id: string, value: string) {
  return block(page, id).getByText(value, { exact: true }).first()
}

// Open the dropdown by clicking the field that shows the current value. The first editable
// field in a stack can belong to a nested block, such as the speech text under a hat.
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

async function editBlocks(page: Page, edits: readonly FieldEdit[]) {
  await closeGuide(page)
  let target: string | undefined
  for (const edit of edits) {
    if (edit.target !== target) {
      await selectScratchTarget(page, edit.target)
      target = edit.target
    }
    const previous = blockValue(page, edit.block, edit.from)
    if (edit.dropdown) {
      await revealInWorkspace(page, previous)
      await expect(previous).toBeVisible()
      await pickMenuValue(page, previous, edit.to)
      await expect(blockValue(page, edit.block, edit.to)).toBeVisible()
    } else {
      await editField(page, previous, edit.to)
      await expect(blockValue(page, edit.block, edit.to)).toBeVisible()
    }
  }
  await expect(page.getByText(/有改动未保存/)).toBeVisible()
}

async function waitForCourse(page: Page) {
  await expect(checkButton(page)).toBeEnabled({ timeout: 45_000 })
  await expect(gui(page).getByRole('button', { name: 'Start project' })).toBeVisible()
}

async function checkStep(page: Page, next: number) {
  await closeGuide(page)
  await checkButton(page).click()
  await expect(checkButton(page)).toBeEnabled({ timeout: 45_000 })
  // Judgment reopens the guide, including when the step number stays the same.
  await expect(page.getByRole('button', { name: '收起指引' })).toBeVisible()
  await expect(status(page)).toBeVisible()
  await expect(stepLabel(page, next)).toBeVisible()
}

async function captureViewports(page: Page, lessonId: string) {
  await closeGuide(page)
  const frame = gui(page)
  for (const size of viewports) {
    await page.setViewportSize(size)
    const name = `${lessonId.toLowerCase()}-${size.width}x${size.height}`
    await frame.getByRole('button', { name: 'Start project' }).click()
    const stop = frame.getByRole('button', { name: 'Stop project' })
    await expect(stop).toBeVisible()
    await expect(frame.getByRole('region', { name: 'Stage', exact: true })).toBeVisible()
    await expect.poll(() => page.evaluate(() => {
      const root = document.documentElement
      return root.scrollWidth - root.clientWidth
    }), { message: `${name} lesson page horizontal overflow` }).toBeLessThanOrEqual(0)
    await expect.poll(() => frame.locator('html').evaluate(root => root.scrollWidth - root.clientWidth), {
      message: `${name} Scratch host horizontal overflow`,
    }).toBeLessThanOrEqual(0)
    await screenshotIfRequested(page, name)
    await stop.click()
  }
  await page.setViewportSize(viewports[0])
}

async function openLegacyArchive(page: Page, legacyUrl: string, edit: LegacyEdit) {
  const link = page.getByRole('link', { name: '旧课堂作品' })
  await expect(link).toHaveAttribute('href', legacyUrl)
  await link.click()
  await expect(page).toHaveURL(new RegExp(`${legacyUrl}$`))
  await expect(page.getByTestId('g2-local-save-status')).toContainText('已恢复本机保存的真实 Scratch .sb3', { timeout: 120_000 })
  await selectTarget(page, edit.target)
  await expect(page.getByTestId(edit.input)).toHaveValue(edit.to)
}

for (const { course, legacy, practiceA, practiceB, debug, create } of lessons) {
  test(`${course.id} ${course.title} completes in Scratch and preserves the legacy project`, async ({ page }) => {
    test.setTimeout(300_000)
    await page.setViewportSize(viewports[0])
    const legacyUrl = `/learn/scratch-lab/${course.id}`
    const goldenUrl = `${legacyUrl}/golden`
    const predictionLabel = new RegExp(course.predict.question.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

    await test.step('Save a distinctive real archive in the old classroom', async () => {
      await openG2Lab(page, course.id)
      await selectTarget(page, legacy.target)
      await expect(page.getByTestId(legacy.input)).toHaveValue(legacy.from)
      await page.getByTestId(legacy.input).fill(legacy.to)
      await page.getByTestId('g2-apply-blocks').click()
      await expect(page.getByTestId('g2-local-save-status')).toContainText('已在本机自动保存真实 Scratch .sb3', { timeout: 30_000 })
    })

    await test.step('Enter from the lesson page and check the untouched starter', async () => {
      await page.goto(`/learn/catalog/${course.id}`)
      await page.getByTestId('scratch-trial-entry').click()
      await expect(page).toHaveURL(new RegExp(`${goldenUrl}$`))
      await waitForCourse(page)
      await expect(page.getByRole('heading', { name: course.title, exact: true })).toBeVisible()
      await expect(stepLabel(page, 1)).toBeVisible()
      await selectScratchTarget(page, legacy.target)
      await expect(blockValue(page, legacy.block, legacy.from)).toBeVisible()
      await selectPrediction(page, predictionLabel, course.predict.correct)
      await checkStep(page, 2)
      await expect(status(page)).toContainText(`你的预测：${course.predict.correct}。实际运行：`)
    })

    await test.step('Run the project at desktop, tablet, and phone widths', async () => {
      await captureViewports(page, course.id)
    })

    for (const [index, edits] of [practiceA, practiceB, debug, create].entries()) {
      const current = index + 2
      await test.step(course.tasks[index].title, async () => {
        if (edits.length) {
          await checkStep(page, current)
          await expect(completion(page, course)).toHaveCount(0)
          await editBlocks(page, edits)
        }
        await checkStep(page, Math.min(current + 1, 5))
      })
    }
    await expect(completion(page, course)).toBeVisible()
    await expect(page.getByText(/当前作品已通过检查/)).toBeVisible()

    await test.step('Recover, export and explicitly import the old classroom project', async () => {
      await expect(page.getByTestId('legacy-lab-note')).toBeVisible()
      await openLegacyArchive(page, legacyUrl, legacy)
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 60_000 }),
        page.getByTestId('g2-export-sb3').click(),
      ])
      await expect(page.getByTestId('g2-export-status')).toContainText('独立 VM 中重新载入验证')
      await expect(page.getByTestId('g2-export-status')).toContainText(`${legacy.target} ${legacy.exportField}=${legacy.to}`)
      expect(download.suggestedFilename()).toBe(course.exportName)
      const buffer = await readFile(await download.path())

      await page.goBack()
      await expect(page).toHaveURL(new RegExp(`${goldenUrl}$`))
      await waitForCourse(page)
      await expect(completion(page, course)).toBeVisible()
      const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        page.getByRole('button', { name: '导入 .sb3' }).click(),
      ])
      await chooser.setFiles({ name: download.suggestedFilename(), mimeType: 'application/octet-stream', buffer })
      await expect(status(page)).toContainText('作品已导入', { timeout: 45_000 })
      await expect(stepLabel(page, 1)).toBeVisible()
      await expect(page.getByLabel(predictionLabel)).toHaveValue('')
      await expect(page.getByText(/历史成就/)).toBeVisible()
      await expect(page.getByText(/当前作品待重新检查/)).toBeVisible()
      await expect(completion(page, course)).toHaveCount(0)
    })

    await test.step('Edit and save the imported copy, then recover the original again', async () => {
      await editBlocks(page, [field(legacy.target, legacy.block, legacy.to, legacy.copyValue)])
      await saveAndReload(page, goldenUrl)
      await expect(stepLabel(page, 1)).toBeVisible()
      await expect(page.getByText(/当前作品待重新检查/)).toBeVisible()
      await closeGuide(page)
      await selectScratchTarget(page, legacy.target)
      await expect(blockValue(page, legacy.block, legacy.copyValue)).toBeVisible()
      await openLegacyArchive(page, legacyUrl, legacy)
    })
  })
}
