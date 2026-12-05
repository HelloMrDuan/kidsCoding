/**
 * G3 课后练习：真实 Scratch Golden 课堂的独立练习入口。
 *
 * 不复制课程、编辑器或判定。每道练习复用对应课堂关卡已有的真实 judge
 * （官方 scratch-vm 运行孩子导出的 .sb3），只提供练习自己的场景、目标、
 * 三层提示和独立草稿键：
 * - 基础复用第 1 关的能力，孩子独立完成同一核心能力；
 * - 进阶复用第 2 关，叠加前一项能力并改变条件；
 * - 创作复用最后一关，孩子换主题、角色和参数，自动检查只覆盖真实 VM
 *   能客观确认的部分，审美与同伴反馈保持开放。
 */
import { course as g1l01 } from '@/features/lessons/g3/courses/l01-star-flags.course'
import { course as g1l02 } from '@/features/lessons/golden-scratch/meteor-course.course'
import { course as g1l03 } from '@/features/lessons/g3/courses/l03-backpack.course'
import { course as g1l04 } from '@/features/lessons/g3/courses/l04-states.course'
import { course as g1l05 } from '@/features/lessons/g3/courses/l05-enemies.course'
import { course as g1l06 } from '@/features/lessons/g3/courses/l06-defense.course'
import { course as g2l01 } from '@/features/lessons/g3-u2/courses/l01-level-entry.course'
import { course as g2l02 } from '@/features/lessons/g3-u2/courses/l02-multi-backdrop.course'
import { course as g2l03 } from '@/features/lessons/g3-u2/courses/l03-collect-unlock.course'
import { course as g2l04 } from '@/features/lessons/g3-u2/courses/l04-moving-platform.course'
import { course as g2l05 } from '@/features/lessons/g3-u2/courses/l05-retry-challenge.course'
import { course as g2l06 } from '@/features/lessons/g3-u2/courses/l06-fantasy-castle.course'
import { course as g3l01 } from '@/features/lessons/g3-u3/courses/l01-day-night.course'
import { course as g3l02 } from '@/features/lessons/g3-u3/courses/l02-rain-drops.course'
import { course as g3l03 } from '@/features/lessons/g3-u3/courses/l03-dice-probability.course'
import { course as g3l04 } from '@/features/lessons/g3-u3/courses/l04-ball-bounce.course'
import { course as g3l05 } from '@/features/lessons/g3-u3/courses/l05-food-chain.course'
import { course as g3l06 } from '@/features/lessons/g3-u3/courses/l06-science-board.course'
import { course as g4l01 } from '@/features/lessons/g3-u4/courses/l01-idea-spin.course'
import { course as g4l02 } from '@/features/lessons/g3-u4/courses/l02-world-stage.course'
import { course as g4l03 } from '@/features/lessons/g3-u4/courses/l03-playtest.course'
import { course as g4l04 } from '@/features/lessons/g3-u4/courses/l04-feedback.course'
import { course as g4l05 } from '@/features/lessons/g3-u4/courses/l05-difficulty.course'
import { course as g4l06 } from '@/features/lessons/g3-u4/courses/l06-launch.course'
import type { ScratchGoldenCourse } from '@/features/lessons/golden-scratch/scratch-course-editor'

import type { PracticeKind, ScratchPracticeExercise, ScratchPracticeLevel, UnitPracticeProject } from './practice-model'

export type G3GoldenEntry = {
  course: ScratchGoldenCourse
}

/** Only lessons with a merged, real Golden course are registered. */
export const G3_GOLDEN_COURSES: Record<string, G3GoldenEntry> = {
  'G3-U1-L01': { course: g1l01 },
  'G3-U1-L02': { course: g1l02 },
  'G3-U1-L03': { course: g1l03 },
  'G3-U1-L04': { course: g1l04 },
  'G3-U1-L05': { course: g1l05 },
  'G3-U1-L06': { course: g1l06 },
  'G3-U2-L01': { course: g2l01 },
  'G3-U2-L02': { course: g2l02 },
  'G3-U2-L03': { course: g2l03 },
  'G3-U2-L04': { course: g2l04 },
  'G3-U2-L05': { course: g2l05 },
  'G3-U2-L06': { course: g2l06 },
  'G3-U3-L01': { course: g3l01 },
  'G3-U3-L02': { course: g3l02 },
  'G3-U3-L03': { course: g3l03 },
  'G3-U3-L04': { course: g3l04 },
  'G3-U3-L05': { course: g3l05 },
  'G3-U3-L06': { course: g3l06 },
  'G3-U4-L01': { course: g4l01 },
  'G3-U4-L02': { course: g4l02 },
  'G3-U4-L03': { course: g4l03 },
  'G3-U4-L04': { course: g4l04 },
  'G3-U4-L05': { course: g4l05 },
  'G3-U4-L06': { course: g4l06 },
}

/** The changed situation is per lesson; the classroom activity supplies the aligned real goal. */
const BASIC_SCENARIO: Record<string, string> = {
  'G3-U1-L01': '课后，隔壁班想借这套画笔程序布置“毕业旗”。旧作品还是每面旗一样大，先自己运行看现象，再把它修好。',
  'G3-U1-L02': '观测站临时加演一场流星雨：十颗流星要各自落到底部再退场。先独立跑一遍，找出留下不走的流星并修好。',
  'G3-U1-L03': '探险机器人换了一个背包：管理员又把装备写错、漏放。先独立整理好，再看程序真的让背包有序。',
  'G3-U1-L04': '训练室换了新计时器，主角一换状态造型就不对。先自己观察，再把状态和造型重新对上。',
  'G3-U1-L05': '防线今天要守第 3 关，敌机数量比课堂更多。先让这一关按规则放出正确数量的敌机。',
  'G3-U1-L06': '飞船第一次试射，只有冷却在变、炮口没有光弹。先独立找出开火脚本缺的那一步。',
  'G3-U2-L01': '城堡换了新门厅，按空格只改数字却不换背景。先让入口的按键、背景和广播重新连成一条线。',
  'G3-U2-L02': '四张背景被搬到了新的展示路线，按 1、2、3 却切错场景。先修好广播和背景的对应关系。',
  'G3-U2-L03': '走廊里换成三把新钥匙，第三把还是不肯进背包。先让第三把钥匙真正被收下并藏起来。',
  'G3-U2-L04': '塔楼电梯搬到更长的走廊，石台到右边界仍不回头。先让石台来回巡逻，而不是一直往外跑。',
  'G3-U2-L05': '勇者在新的地刺区一碰就掉光生命。先给受伤加冷却，让一次碰撞只扣一条命。',
  'G3-U2-L06': '城堡今天只带了两把钥匙，门却提前打开。先让三把钥匙才开门，再让整段冒险能重来。',
  'G3-U3-L01': '观测站搬到新的纬度，太阳 24 点还不落山。先修好日落判断，让记录符合一天的时间。',
  'G3-U3-L02': '实验换成小雨云，雨滴克隆体一出生就往上飞。先让它们真的落向地面。',
  'G3-U3-L03': '概率小组换了新骰子，随机数仍取不到 6。先修好取值范围，让 6 真的可能出现。',
  'G3-U3-L04': '实验箱换了新边界，小球到底部仍向下钻。先修好下边界的反弹方向。',
  'G3-U3-L05': '草地换了新的生态比例，狐狸永远等不到兔子。先修好繁殖门槛，让食物链继续运行。',
  'G3-U3-L06': '展厅新增第三块骰子展板，讲解员却报出“雨滴”。先修好这块展板自己的名字和知识。',
  'G3-U4-L01': '新游戏小组第一次开会，点子灯却只转出三个点子。先让第四个点子也能被抽到，再把自己的选择讲清楚。',
  'G3-U4-L02': '游戏换了新舞台，按开始却还停在旧场景。先让舞台、角色和广播重新对上，再开始试玩。',
  'G3-U4-L03': '试玩员报告“第一关走不通”。先自己玩一遍，找到卡住的那一步，再修到能通关。',
  'G3-U4-L04': '体验官留下三条意见，反馈墙却只亮了一盏灯。先让每条意见都能被记录和展示。',
  'G3-U4-L05': '游戏一开始太难，试玩员第一关就放弃。先调整难度曲线，让前面能过、后面有挑战。',
  'G3-U4-L06': '发布会彩排：主持人还没报出游戏名和类型。先把自己的游戏信息说完整，再让彩带谢幕。',
}

const KIND: Record<PracticeKind, { minutes: [number, number]; open: boolean }> = {
  basic: { minutes: [5, 10], open: false },
  advanced: { minutes: [10, 15], open: false },
  creative: { minutes: [15, 30], open: true },
}

const TRANSFER: Record<PracticeKind, string> = {
  basic: '课堂第 1 关由老师带着找问题；练习只给目标、场景和三层提示，草稿单独保存，孩子要自己完成同一项真实能力。',
  advanced: '课堂第 2 关在第一个能力上增加条件；练习把前后两项能力放在一起，参数与做法由孩子自己选。',
  creative: '课堂最后一关给出完整情境；练习把主题、角色和参数交给孩子设计，自动检查只覆盖真实 VM 能客观确认的部分。',
}

/** Lessons whose second classroom step is observation-only use a later build step instead. */
const ADVANCED_STEP: Record<string, number> = {
  'G3-U1-L02': 2,
}

function stepFor(lessonId: string, kind: PracticeKind, last: number): number {
  if (kind === 'basic') return 0
  if (kind === 'advanced') return Math.min(ADVANCED_STEP[lessonId] ?? 1, last)
  return last
}

function makeExercise(entry: G3GoldenEntry, lessonId: string, unitId: string, kind: PracticeKind): ScratchPracticeExercise {
  const last = entry.course.activities.length - 1
  const step = stepFor(lessonId, kind, last)
  const activity = entry.course.activities[step]
  if (!activity) throw new Error(`${lessonId} 缺少第 ${step + 1} 关活动`)
  const advancedScene = `在修好的作品上再进一步：完成「${activity.title}」，条件已经变化，参数和做法由你决定。`
  const creativeScene = `现在由你出题：围绕「${entry.course.title}」做一个自己的版本。主题、角色和参数都可以换，但「${activity.title}」要求的能力必须在真实运行中发生。`
  return {
    id: `${lessonId}/${kind}`,
    lessonId,
    unitId,
    track: 'G3',
    kind,
    engine: 'scratch',
    title: activity.title,
    scenario: kind === 'basic' ? BASIC_SCENARIO[lessonId] ?? entry.course.story : kind === 'advanced' ? advancedScene : creativeScene,
    goal: activity.goal,
    minutes: KIND[kind].minutes,
    hints: [activity.hints[0], activity.hints[1], activity.hints[2]],
    allowedBlocks: [],
    starterBlocks: [],
    transfer: TRANSFER[kind],
    sourceLessonId: lessonId,
    sourceStep: step,
    platform: 'g3-golden',
    requiredCapabilities: [activity.title],
    openEnded: KIND[kind].open,
  }
}

/** Separate .sb3 draft key for a practice, never the classroom lesson id. */
export function archiveKeyFor(exerciseId: string, sourceLessonId?: string): string {
  const safe = exerciseId.replace(/[^A-Za-z0-9-]+/g, '-').replace(/-+/g, '-')
  if (/^G3-U\d-(?:L\d{2}-(?:basic|advanced|creative|project)|project)$/.test(safe)) return safe
  const lesson = sourceLessonId?.match(/^G3-U\d-L\d{2}$/)?.[0]
  if (lesson) return `${lesson}-${exerciseId.endsWith('/project') ? 'project' : 'creative'}`
  const unit = sourceLessonId?.match(/^G3-U\d$/)?.[0]
  return unit ? `${unit}-project` : safe
}

function level(entry: G3GoldenEntry, lessonId: string, unitId: string): ScratchPracticeLevel {
  return {
    lessonId,
    unitId,
    track: 'G3',
    exercises: [
      makeExercise(entry, lessonId, unitId, 'basic'),
      makeExercise(entry, lessonId, unitId, 'advanced'),
      makeExercise(entry, lessonId, unitId, 'creative'),
    ],
  }
}

function unit(unitId: string, lessonIds: string[]): Record<string, ScratchPracticeLevel> {
  return Object.fromEntries(lessonIds.map((lessonId) => {
    const entry = G3_GOLDEN_COURSES[lessonId]
    if (!entry) throw new Error(`未登记的 G3 课堂：${lessonId}`)
    return [lessonId, level(entry, lessonId, unitId)]
  }))
}

export const G3_U1_PRACTICE = unit('G3-U1', ['G3-U1-L01', 'G3-U1-L02', 'G3-U1-L03', 'G3-U1-L04', 'G3-U1-L05', 'G3-U1-L06'])
export const G3_U2_PRACTICE = unit('G3-U2', ['G3-U2-L01', 'G3-U2-L02', 'G3-U2-L03', 'G3-U2-L04', 'G3-U2-L05', 'G3-U2-L06'])
export const G3_U3_PRACTICE = unit('G3-U3', ['G3-U3-L01', 'G3-U3-L02', 'G3-U3-L03', 'G3-U3-L04', 'G3-U3-L05', 'G3-U3-L06'])
export const G3_U4_PRACTICE = unit('G3-U4', ['G3-U4-L01', 'G3-U4-L02', 'G3-U4-L03', 'G3-U4-L04', 'G3-U4-L05', 'G3-U4-L06'])

function project(spec: {
  unitId: string
  title: string
  theme: string
  knowledge: string[]
  goals: string[]
  objectiveAcceptance: string[]
  suggestions: [string, string, string]
  creativeExtensions: string[]
  showcase: string
  sourceLessonId: string
}): UnitPracticeProject {
  const entry = G3_GOLDEN_COURSES[spec.sourceLessonId]
  if (!entry) throw new Error(`未登记的 G3 单元项目来源：${spec.sourceLessonId}`)
  const step = entry.course.activities.length - 1
  return {
    id: `${spec.unitId}/project`,
    unitId: spec.unitId,
    track: 'G3',
    title: spec.title,
    theme: spec.theme,
    knowledge: spec.knowledge,
    goals: spec.goals,
    engine: 'scratch',
    allowedBlocks: [],
    starterBlocks: [],
    suggestions: spec.suggestions,
    objectiveAcceptance: spec.objectiveAcceptance,
    creativeExtensions: spec.creativeExtensions,
    showcase: spec.showcase,
    sourceLessonId: spec.sourceLessonId,
    sourceStep: step,
    platform: 'g3-golden',
  }
}

const PROJECT_ACCEPTANCE = '真实 Scratch VM 运行孩子导出的 .sb3 后，最后一关的全部客观检查通过（复用课堂同一判定，不降低标准）'

export const G3_U1_PROJECT = project({
  unitId: 'G3-U1',
  title: '我的星际防御作品',
  theme: '把自制积木、列表、状态、克隆、胜负条件和重开组合成一个能完整玩一遍的星际防御小游戏。',
  knowledge: ['自制积木与参数', '列表记录与清理', '角色状态与造型', '克隆体与计数', '胜利、失败和重试'],
  goals: ['飞船能开火并击落敌机', '达到目标后判定胜利', '生命耗尽后判定失败', '按 R 能完整重新开始'],
  objectiveAcceptance: [
    PROJECT_ACCEPTANCE,
    '开火、胜利、失败、重试四项能力在同一次真实运行轨迹中都能被观察到',
    '作品保存到独立练习草稿，重新打开后可继续编辑',
    '主题、角色造型、关卡节奏和视觉风格由孩子决定，机器不评价好看或同伴意见',
  ],
  suggestions: [
    '先画一张游戏流程卡：开始、开火、胜利或失败、重来。',
    '先把开火单独跑通，再把胜利和失败条件接上。',
    '卡住时回看 U1-L06 的真实判定结果，按缺口逐项补。',
  ],
  creativeExtensions: ['换一套自制造型', '增加第二种子弹', '设计三档难度'],
  showcase: '作品保存在本机作品中心，可重新打开继续编辑；试玩反馈由课堂展示环节人工完成。',
  sourceLessonId: 'G3-U1-L06',
})

export const G3_U2_PROJECT = project({
  unitId: 'G3-U2',
  title: '我的奇幻城堡关卡',
  theme: '把入口、背景、钥匙、门、失败重来串成一段可以完整通关和重新挑战的城堡冒险。',
  knowledge: ['按键与状态', '广播与背景切换', '列表收集', '移动平台', '失败冷却与重试'],
  goals: ['按空格进入关卡并切换背景', '收集三把钥匙打开大门', '站在移动平台上不掉落', '失败后能重新挑战'],
  objectiveAcceptance: [
    PROJECT_ACCEPTANCE,
    '钥匙数量、背景名、平台移动和重试复位都由真实运行轨迹确认',
    '作品保存到独立练习草稿，重新打开后可继续编辑',
    '城堡主题、角色和关卡布局由孩子决定，审美与同伴反馈保持开放',
  ],
  suggestions: [
    '先画一张关卡地图：入口、走廊、塔楼、胜利庭院。',
    '先把入口和背景切换跑通，再逐个接钥匙和门。',
    '每次只改一个条件，用真实运行结果确认再继续。',
  ],
  creativeExtensions: ['增加隐藏房间', '加入第二段背景音乐', '设计两条不同路线'],
  showcase: '作品保存在本机作品中心，可重新打开继续编辑；同伴试玩意见由课堂展示环节人工收集。',
  sourceLessonId: 'G3-U2-L06',
})

export const G3_U3_PROJECT = project({
  unitId: 'G3-U3',
  title: '我的科学实验展板',
  theme: '把昼夜、降雨、概率、反弹和食物链中的知识做成一块可以互动演示的科学展板。',
  knowledge: ['时间与昼夜模拟', '随机与概率', '速度与反弹', '生态关系', '按键交互与播报'],
  goals: ['按键能切换到自己的实验', '实验数据真的被记录', '展板能说出自己的科学结论'],
  objectiveAcceptance: [
    PROJECT_ACCEPTANCE,
    '展板切换、数据记录和播报结论都能在真实运行轨迹中观察到',
    '作品保存到独立练习草稿，重新打开后可继续编辑',
    '主题、实验参数和讲解词由孩子决定，机器不伪造同伴评价',
  ],
  suggestions: [
    '先选一个自己最想讲的实验，再决定展板顺序。',
    '先让一个实验完整跑通并播报，再接入第二个。',
    '用真实运行记录检查数据，不凭动画看起来像。',
  ],
  creativeExtensions: ['增加第四个实验', '把结论做成自己的讲解词', '加入观众按键选择'],
  showcase: '作品保存在本机作品中心，可重新打开继续编辑；讲解表现由课堂展示环节人工评价。',
  sourceLessonId: 'G3-U3-L06',
})

export const G3_U4_PROJECT = project({
  unitId: 'G3-U4',
  title: '我的游戏发布会',
  theme: '把自己设计的游戏从点子、舞台、试玩、反馈和难度调整，整理成一场能说清楚、能演示的发布会。',
  knowledge: ['随机与列表记录', '广播与舞台切换', '试玩与缺陷修复', '反馈记录与展示', '难度调整与发布'],
  goals: ['能说出自己的游戏名、类型和目标', '演示一次完整试玩并说明关卡目标', '展示至少一条体验反馈及对应修改', '谢幕广播触发彩带并结束发布会'],
  objectiveAcceptance: [
    PROJECT_ACCEPTANCE,
    '游戏名、类型、目标和谢幕内容都能在真实运行轨迹中观察到',
    '作品保存到独立练习草稿，重新打开后可继续编辑',
    '游戏主题、关卡设计和讲解词由孩子决定，机器不评价好看或同伴意见',
  ],
  suggestions: [
    '先写一张发布会流程卡：名字、类型、目标、演示、反馈、谢幕。',
    '先让主持人完整说一遍，再接彩带和谢幕。',
    '卡住时回看 L06 的真实判定结果，按缺口逐项补。',
  ],
  creativeExtensions: ['增加现场试玩环节', '加入第二段谢幕动画', '设计观众提问按键'],
  showcase: '作品保存在本机作品中心，可重新打开继续编辑；发布会表现由课堂展示环节人工评价。',
  sourceLessonId: 'G3-U4-L06',
})
