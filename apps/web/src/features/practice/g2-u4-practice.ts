/**
 * G2-U4 课后练习：真实 Scratch GUI 课堂的独立练习入口。
 *
 * 不复制课程、编辑器或判定。每道练习复用对应课堂关卡已有的 starter、
 * 事件注入和真实 judge（官方 Scratch GUI 保存 .sb3 → 隐藏 iframe 的真实
 * Scratch VM 运行），只提供练习自己的场景、目标、步骤、三层提示和独立
 * 草稿键：
 * - 基础复用第一关的能力，孩子独立完成同一核心能力；
 * - 进阶复用第二关，把条件或组合再推进一步；
 * - 创作复用最后一关，换主题和参数；自动检查只覆盖真实 VM 能客观确认
 *   的部分，审美与同伴反馈保持开放。
 */
import { U4_LESSONS } from '@/features/lessons/g2-u4/lessons'
import type { U4LessonSpec, U4LevelSpec } from '@/features/lessons/g2-u4/shared/types'

import type { PracticeKind, U4PracticeExercise, U4PracticeLevel, UnitPracticeProject } from './practice-model'

type ExerciseSpec = {
  title: string
  scenario: string
  goal: string
  step: string
  hints: [string, string, string]
  capabilities: string[]
}

const KIND: Record<PracticeKind, { minutes: [number, number]; open: boolean; level: number }> = {
  basic: { minutes: [5, 10], open: false, level: 0 },
  advanced: { minutes: [10, 15], open: false, level: 1 },
  creative: { minutes: [15, 30], open: true, level: 2 },
}

const TRANSFER: Record<PracticeKind, string> = {
  basic: '课堂第一关由老师带着补一处；练习只给目标和三层提示，草稿单独保存，孩子要自己把同一项真实能力做出来。',
  advanced: '课堂第二关开始让学生独立完成；练习把前后能力放进同一次运行，做法由孩子自己决定。',
  creative: '课堂最后一关是完整验收；练习把参数、讲述和一部分规则交给孩子设计，自动检查只覆盖真实 VM 能确认的部分。',
}

const SPECS: Record<string, Record<PracticeKind, ExerciseSpec>> = {
  'G2-U4-L01': {
    basic: {
      title: '借给隔壁班的开局',
      scenario: '隔壁班借走了接水果游戏。他们发现每轮开始时分数和时间没有回到起点，想请你先补上这两条初值。',
      goal: '在“说明书”的绿旗脚本开头补上得分 0、时间 8，让每一轮都从干净状态开始。',
      step: '选中“说明书”角色，把两个“将变量设为”接到绿旗之后、说规则之前。',
      hints: [
        '先看绿旗后面已经接了哪些复位积木，缺的是得分和时间。',
        '两块初始化要放在说规则之前，游戏才会从干净状态开始。',
        '变量面板里显示的初值就是规则初值：得分 0、时间 8。',
      ],
      capabilities: ['四个初值都在点绿旗后由说明书复位', '四条规则按顺序说完后才开始游戏', '真实游戏跑完两轮且第二轮重新计分'],
    },
    advanced: {
      title: '自己写一份完整开局',
      scenario: '社团要做一份不依赖老师提示的说明书：同伴只看规则，就能把一局游戏完整重开两次。',
      goal: '四个变量全部由你初始化：得分 0、时间 8、生命 3、开始 0，并保证两轮都成立。',
      step: '在绿旗后面依次接四个“将变量设为”，再接已有的规则台词和点击开始。',
      hints: [
        '四个变量是得分、时间、生命、开始；先想清楚每个变量的初值。',
        '初始化全部放在说规则之前，开始状态最后再处理。',
        '检查第 0 帧和第二次点绿旗之后的变量面板。',
      ],
      capabilities: ['四个初值都由说明书写出', '两轮开始时都复位到规则初值', '游戏在每轮点击后才真正开始'],
    },
    creative: {
      title: '修好一份被改坏的初值',
      scenario: '有人把说明书里的初值改乱了：得分从 1 开始、时间从 0 开始，游戏第一轮就不对。',
      goal: '先原样运行看清问题，再把初值改回规则值；自己的讲述可以保留。',
      step: '直接检查一次看真实结果，然后逐个核对四个初值，只改错的两处。',
      hints: [
        '先原样运行一次，看时间是不是一开始就满足结束条件。',
        '对照规则：得分应该从 0 开始，时间应该从 8 开始。',
        '只改初值，不要把后面说规则和开始的积木拆掉。',
      ],
      capabilities: ['两轮都由你自己的说明书复位', '规则按顺序说完后才开始', '真实游戏得分与结束条件都对得上'],
    },
  },
  'G2-U4-L02': {
    basic: {
      title: '补上两种新障碍',
      scenario: '赛道新增了小鸟和定时火焰，但猫咪只会对石头做反应。玩家撞到新障碍时什么提示也收不到。',
      goal: '给小鸟和火焰各补一条“如果碰到……就……”分支，让它们各触发一次不同提示。',
      step: '在猫咪已有的石头判断旁边，照着同样的“已碰”写法补两条分支。',
      hints: [
        '每种障碍都要有自己的“已碰”变量，否则会一直重复触发。',
        '分支里的广播名字要和提示员听到的名字一致。',
        '石头分支已经写好，可以把它当作结构参考，但提示内容要各不相同。',
      ],
      capabilities: ['三种障碍各触发一次不同广播', '提示员给出三种不同反馈', '猫咪真实走完全程'],
    },
    advanced: {
      title: '由你设计三条侦测',
      scenario: '新关卡把石头、小鸟和火焰的位置都换了。所有侦测都由你重新接，玩家要能分清自己撞到了什么。',
      goal: '三种障碍的侦测全部由你写：每种只触发一次，并让提示员说出各自的话。',
      step: '从绿旗和一直重复开始，按“如果碰到且还没碰过”的结构写三条分支。',
      hints: [
        '先在循环里判断，再用“已碰”变量挡住第二次触发。',
        '三种广播名字必须不同，提示员才会说不同的话。',
        '运行后检查观察区：三条广播是否都真实出现。',
      ],
      capabilities: ['三种障碍的侦测都来自你的积木', '每条分支只触发一次', '提示员的三种反馈都能在真实运行中被观察到'],
    },
    creative: {
      title: '让三种障碍各说各的',
      scenario: '试玩员抱怨：撞到石头、小鸟、火焰，提示员都只会说同一句话。',
      goal: '先原样运行复现问题，再让三种障碍触发不同广播和不同提示；台词由你决定。',
      step: '先检查一次看真实广播，再逐条核对分支里的广播名与提示员的台词。',
      hints: [
        '问题不在猫咪走位，而在广播名字或提示台词被写成了同一个。',
        '广播是给提示员听的消息，名字不同，反应才能不同。',
        '改完后重新检查，确认三条广播都真实出现。',
      ],
      capabilities: ['三种障碍真实触发三条不同广播', '提示员给出三种不同反馈', '猫咪完整通过赛道'],
    },
  },
  'G2-U4-L03': {
    basic: {
      title: '补上失败结局',
      scenario: '第一轮生命先归零，可字幕员还在等一条永远不会来的失败消息。',
      goal: '给裁判补一条“失败”广播，让生命归零的那一轮真实显示失败结局。',
      step: '在裁判的循环里，照着已有的胜利判断补一条失败判断。',
      hints: [
        '失败条件是生命到 0，和胜利条件一样要在循环里持续判断。',
        '广播名字要和字幕员等待的名字一致。',
        '每一轮只能有一个结局，广播前先想清楚状态变量。',
      ],
      capabilities: ['两轮各出现一个结局', '胜利与失败广播对应正确', '字幕与状态变量一致'],
    },
    advanced: {
      title: '自己写两种结局',
      scenario: '新一轮比赛需要完整裁判：第一轮生命先归零，第二轮得分先到 5，两轮各只宣布一次结局。',
      goal: '胜利和失败两个判断都由你写，让两轮各显示一个正确结局。',
      step: '在裁判循环里分别写出胜利与失败条件，并用状态变量保证只宣布一次。',
      hints: [
        '胜利是得分到 5，失败是生命到 0，两个条件都要判断。',
        '广播前把状态改成唯一值，另一条分支就不会再抢着宣布。',
        '运行后对照观察区：每轮的广播、字幕和状态要互相对得上。',
      ],
      capabilities: ['两轮各只有一个结局', '胜利和失败条件都来自你的积木', '字幕与状态变量一致'],
    },
    creative: {
      title: '结局不能同时出现',
      scenario: '彩排时胜利和失败一起弹了出来，玩家不知道这一局到底算赢还是算输。',
      goal: '先原样运行复现，再让每轮只出现一个结局；胜利字幕可以写成你自己的话。',
      step: '先检查一次看真实广播顺序，再修正状态判断与广播时机。',
      hints: [
        '同时出现通常是因为两个分支都没有检查状态。',
        '广播前先设状态，再让另一条分支看到状态就跳过。',
        '字幕员只该收到一条结局广播；重新运行确认。',
      ],
      capabilities: ['每轮只出现一个结局', '两条结局广播都来自真实条件判断', '字幕与状态一致'],
    },
  },
  'G2-U4-L04': {
    basic: {
      title: '让第二关真的更快',
      scenario: '游戏已经会广播“第二关”，但水果下落的速度和第一关一模一样，玩家感觉不到升级。',
      goal: '补上进入第二关时的速度变化，让水果真实读取更大的速度值。',
      step: '在关卡管理员的升级分支里补上“将速度设为”，再接上已有广播。',
      hints: [
        '关卡管理员已经有了关卡判断，缺的是速度变量。',
        '水果每帧读取速度变量；只改显示数字不会让水果变快。',
        '运行后对照观察区：升级后的下落步长要真的变大。',
      ],
      capabilities: ['得分到 3 时进入第二关', '水果真实读取更大的速度', '第二关广播真实出现'],
    },
    advanced: {
      title: '自己写升级规则',
      scenario: '新版本要求：得分到 3 才升级，进入第二关时关卡变成 2、速度变成 12，并通知其他角色。',
      goal: '升级条件、关卡变量、速度变量和广播全部由你接好，让第二关真的更难。',
      step: '在关卡管理员的绿旗脚本里写循环判断，满足条件时一次完成三项变化。',
      hints: [
        '升级必须有条件，否则一开局就会变难。',
        '关卡和速度要同时改变，广播才会和真实难度对得上。',
        '检查观察区：水果升级前后的每帧下落步长是否不同。',
      ],
      capabilities: ['升级条件由你的积木判断', '关卡与速度同时改变', '水果真实变快并广播第二关'],
    },
    creative: {
      title: '修好没有生效的升级',
      scenario: '试玩员说第二关还是老速度，也没有收到升级广播，可关卡数字看起来变了。',
      goal: '先原样检查找出没生效的两处，再修好；第二关速度由你选一个更大的值。',
      step: '先运行一次看真实观察值，再回到关卡管理员的升级分支逐项核对。',
      hints: [
        '关卡数字变了不代表水果变快；水果读的是速度变量。',
        '广播和速度变化要在同一次升级里发生。',
        '改完重新运行，确认观察区的下落步长和广播都变了。',
      ],
      capabilities: ['升级后的速度真实生效', '第二关广播真实出现', '水果的下落步长在真实运行中变大'],
    },
  },
  'G2-U4-L05': {
    basic: {
      title: '写一份可复现的试玩记录',
      scenario: '测试组只收到一句“重开后分数不对”，没人能照着复现。',
      goal: '先不改积木，原样检查一次，把复现步骤、期望和实际写进试玩记录。',
      step: '打开试玩记录表，用你自己的话写清怎么触发、本该怎样、实际怎样。',
      hints: [
        '复现步骤要能让别人照着点两下就出现同样的问题。',
        '期望写规则要求的结果，实际写你真实看到的结果。',
        '这份记录会随练习草稿一起保存。',
      ],
      capabilities: ['试玩记录三项都写完整', '记录与真实运行现象一致', '真实运行复现了重开未复位'],
    },
    advanced: {
      title: '补上漏掉的初始化',
      scenario: '重开后分数还留着上一轮的值。测试组请你把漏掉的复位补进开始按钮。',
      goal: '把得分和时间的初始化补进开始按钮脚本，让两轮都从干净状态开始。',
      step: '选中“开始按钮”，在开始之前补上缺的两个“将变量设为”。',
      hints: [
        '按钮脚本里已有生命和开始的复位，缺的是得分和时间。',
        '复位要放在说提示语和等待点击之前。',
        '用两轮运行验证：第二轮开始时变量是否回到初值。',
      ],
      capabilities: ['两轮开始时得分与时间复位', '全部复位来自开始按钮', '真实运行第二轮重新计分'],
    },
    creative: {
      title: '两轮回归测试',
      scenario: '四个变量都设置了，但初值写错。发布前必须用两轮运行证明重开真的干净。',
      goal: '改正错误初值，并按自己的方式完成两轮回归测试。',
      step: '先检查一次看哪一轮不对，再逐项核对初值并重新运行两轮。',
      hints: [
        '四个变量都要对照规则检查，不要只看分数。',
        '第二轮开始时变量应回到规则初值。',
        '改完至少运行两轮，确认旧值没有留下。',
      ],
      capabilities: ['四个初值都正确', '两轮开始时都复位', '真实运行第二轮重新计分'],
    },
  },
  'G2-U4-L06': {
    basic: {
      title: '补上胜利裁判',
      scenario: '发布彩排发现：玩家拿到 5 分后什么也没有发生，游戏不会宣布胜利。',
      goal: '给发布员补上胜利判断，让每轮结束时最多宣布一次胜利。',
      step: '在发布员的循环里补一条得分判断，并按状态变量挡住重复广播。',
      hints: [
        '胜利条件是得分到 5，要在游戏运行中持续判断。',
        '广播前先看状态变量，避免同一轮重复宣布。',
        '失败判断已有，照它的结构写，但条件不同。',
      ],
      capabilities: ['得分到 5 时真实广播胜利', '每轮只宣布一次胜利', '失败条件仍然有效'],
    },
    advanced: {
      title: '修好重开并写发布信息',
      scenario: '第二轮没有重新宣布胜利，发布信息也还没写。团队等着你的版本上线。',
      goal: '修好重开后的复位，并把名称、操作、胜利、失败四项发布信息写完整。',
      step: '先检查第二轮缺了什么复位，再打开发布信息表逐项填写。',
      hints: [
        '重开时要复位状态，否则第二轮以为胜利已经宣布过。',
        '发布信息要能让没玩过的人照着开始和重玩。',
        '检查一次看真实结果，确认第二轮也宣布了胜利。',
      ],
      capabilities: ['两轮各宣布一次胜利', '重开后状态复位', '发布信息四项完整'],
    },
    creative: {
      title: '发布前最后一次验收',
      scenario: '最后一个缺陷：重开后“开始”没有归零，玩家点不动新一局。发布信息也要按你自己的游戏写。',
      goal: '修好重开后的开始状态，并按验收清单完成你自己的发布检查。',
      step: '先原样检查看第二轮卡在哪里，再修正复位并写完整发布信息。',
      hints: [
        '“开始”停在 1，新一局就会被当成已经开始了。',
        '复位要覆盖操作、得分、胜负和重玩四项。',
        '发布信息写清玩法、胜利和失败条件；主题由你决定。',
      ],
      capabilities: ['两轮都能开始并宣布一次胜利', '重开后开始状态归零', '发布信息四项完整'],
    },
  },
}

function lessonOf(lessonId: string) {
  const lesson = U4_LESSONS.find((item) => item.id === lessonId)
  if (!lesson) throw new Error(`未登记的 G2-U4 课堂：${lessonId}`)
  return lesson
}

function makeExercise(lessonId: string, kind: PracticeKind): U4PracticeExercise {
  const lesson = lessonOf(lessonId)
  const spec = SPECS[lessonId]?.[kind]
  if (!spec) throw new Error(`${lessonId} 缺少 ${kind} 练习规格`)
  const source = lesson.levels[KIND[kind].level]
  if (!source) throw new Error(`${lessonId} 缺少第 ${KIND[kind].level + 1} 关`)
  return {
    id: `${lessonId}/${kind}`,
    lessonId,
    unitId: 'G2-U4',
    track: 'G2',
    kind,
    engine: 'u4',
    title: spec.title,
    scenario: spec.scenario,
    goal: spec.goal,
    minutes: KIND[kind].minutes,
    hints: spec.hints,
    allowedBlocks: [],
    starterBlocks: [],
    transfer: TRANSFER[kind],
    sourceLessonId: lessonId,
    sourceLevelId: source.id,
    step: spec.step,
    objectiveCapabilities: spec.capabilities,
    draftId: `${lessonId}-${kind}`,
    openEnded: KIND[kind].open,
  }
}

function level(lessonId: string): U4PracticeLevel {
  return {
    lessonId,
    unitId: 'G2-U4',
    track: 'G2',
    exercises: [
      makeExercise(lessonId, 'basic'),
      makeExercise(lessonId, 'advanced'),
      makeExercise(lessonId, 'creative'),
    ],
  }
}

export const G2_U4_PRACTICE: Record<string, U4PracticeLevel> = Object.fromEntries(
  ['G2-U4-L01', 'G2-U4-L02', 'G2-U4-L03', 'G2-U4-L04', 'G2-U4-L05', 'G2-U4-L06'].map((lessonId) => [
    lessonId,
    level(lessonId),
  ]),
)

/**
 * One-level practice lesson built from the classroom level: starter, events,
 * seed, form gate and the real judge are reused; only the child-facing goal,
 * step, question and hints change.
 */
export function u4PracticeLesson(exercise: U4PracticeExercise): U4LessonSpec {
  const lesson = lessonOf(exercise.sourceLessonId)
  const source = lesson.levels.find((item) => item.id === exercise.sourceLevelId)
  if (!source) throw new Error(`${exercise.sourceLessonId} 缺少课堂关卡 ${exercise.sourceLevelId}`)
  const practiceLevel: U4LevelSpec = {
    ...source,
    id: 'practice',
    title: exercise.title,
    task: exercise.goal,
    step: exercise.step,
    question: '先想一想：换一种做法，真实运行还会通过吗？',
    hints: [exercise.hints[0], exercise.hints[1], exercise.hints[2]],
  }
  return {
    id: exercise.draftId,
    slug: `${lesson.slug}-practice`,
    title: exercise.title,
    subtitle: exercise.scenario,
    intro: exercise.scenario,
    goals: [exercise.goal, ...exercise.objectiveCapabilities, '只有真实运行通过才算完成；练习不计入正式课程进度。'],
    brief: exercise.scenario,
    backHref: `/learn/${lesson.slug}`,
    guide: lesson.guide,
    levels: [practiceLevel],
  }
}

/**
 * The G2-U4 unit project reuses the last real classroom level of L06 with an
 * independent draft key; the publish form stays because it is part of the
 * objective acceptance.
 */
export const G2_U4_PROJECT: UnitPracticeProject = {
  id: 'G2-U4/project',
  unitId: 'G2-U4',
  track: 'G2',
  title: '我的第一款可重玩游戏',
  theme: '把操作、规则、得分、胜负和重开组合成一个能完整玩两轮的小游戏，并写清楚发布信息。',
  knowledge: ['变量与初始化', '条件判断与广播', '障碍与反馈', '难度升级', '试玩修复与发布验收'],
  goals: [
    '玩家能按说明开始游戏并真的拿到分',
    '胜负各只有一个结局，字幕与状态一致',
    '重开后从干净状态开始，两轮都能完整玩',
    '发布信息写清名称、操作、胜利与失败条件',
  ],
  engine: 'u4',
  allowedBlocks: [],
  starterBlocks: [],
  suggestions: [
    '先按操作、得分、胜负、重玩四项列一张验收清单。',
    '先把开局复位单独跑通，再接上胜负判断和重开。',
    '卡住时回看 L06 的真实检查结果，按没通过的那一项补。',
  ],
  objectiveAcceptance: [
    '真实 Scratch GUI 保存 .sb3 后，在真实 Scratch VM 里完整运行两轮',
    '两轮各宣布一次胜利，失败条件仍然有效，字幕与状态一致',
    '重开后开始状态归零，第二轮可以从头玩',
    '发布信息四项完整；作品保存在独立练习草稿，可重新打开继续编辑',
    '主题、角色造型和讲述由孩子决定，机器不评价好看或同伴意见',
  ],
  creativeExtensions: ['换一套主角和障碍造型', '增加第三关的加速规则', '自己写一段开场说明'],
  showcase: '作品保存在本机作品中心，可重新打开继续编辑；正式发布与同伴反馈由课堂展示环节人工完成。',
  sourceLessonId: 'G2-U4-L06',
  u4LevelId: 'l3',
  u4Step: '先按验收清单检查一次，再逐项补上缺的复位、结局或发布信息。',
}
