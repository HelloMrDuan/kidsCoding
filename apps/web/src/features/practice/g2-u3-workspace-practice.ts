/**
 * G2-U3-L02～L06 课后练习：共享 LessonWorkspace 练习模式的第一批课程。
 *
 * 练习页复用每节课自己的 LessonWorkspace、真实 Scratch VM、编辑器 / 舞台 /
 * 角色槽位；这里只提供独立练习契约、起始关卡、练习判定与独立草稿键。
 * 判定读的是课堂适配器真实运行产生的 RunTrace，并调用课堂自己的 judgeRun；
 * 创作题只在课堂判定之上放开不必要的知识约束，客观结果仍然由真实 VM 决定。
 */
import { judgeRun as judgeL02, type RunTrace as TraceL02 } from '@/features/lessons/g2-u3-l02/judge'
import { L02_LEVELS, type LevelId as LevelIdL02 } from '@/features/lessons/g2-u3-l02/params'
import { judgeRun as judgeL03 } from '@/features/lessons/g2-u3-l03/judge'
import { L03_LEVELS, type LevelId as LevelIdL03 } from '@/features/lessons/g2-u3-l03/params'
import { judgeRun as judgeL04, type RunTrace as TraceL04 } from '@/features/lessons/g2-u3-l04/judge'
import { L04_LEVELS, type LevelId as LevelIdL04 } from '@/features/lessons/g2-u3-l04/params'
import { judgeRun as judgeL05, type RunTrace as TraceL05 } from '@/features/lessons/g2-u3-l05/judge'
import { L05_LEVELS, type LevelId as LevelIdL05 } from '@/features/lessons/g2-u3-l05/params'
import { judgeRun as judgeL06, type RunTrace as TraceL06 } from '@/features/lessons/g2-u3-l06/judge'
import { L06_LEVELS, type LevelId as LevelIdL06 } from '@/features/lessons/g2-u3-l06/params'

import type { PracticeVerdict, UnitPracticeProject, WorkspacePracticeExercise, WorkspacePracticeLevel } from './practice-model'

const U3 = 'G2-U3'

type LayerShape = { passed: boolean; line: string }

type JudgedShape =
  | { status: 'judged'; passed: boolean; conclusion: string; stage: LayerShape; task: LayerShape }
  | { status: 'not-judged'; reason: string }

function verdictOf(judgment: JudgedShape): PracticeVerdict {
  if (judgment.status === 'not-judged') return { passed: false, detail: judgment.reason }
  return { passed: judgment.passed, detail: judgment.conclusion }
}

function stageVerdict(judgment: JudgedShape): PracticeVerdict {
  if (judgment.status === 'not-judged') return { passed: false, detail: judgment.reason }
  return { passed: judgment.stage.passed, detail: judgment.stage.line }
}

function stageTaskVerdict(judgment: JudgedShape): PracticeVerdict {
  if (judgment.status === 'not-judged') return { passed: false, detail: judgment.reason }
  return {
    passed: judgment.stage.passed && judgment.task.passed,
    detail: `${judgment.stage.line}；${judgment.task.line}`,
  }
}

function levelOf<T extends string>(levels: Record<T, { id: T }>, levelId: string): T | null {
  return levelId in levels ? (levelId as T) : null
}

/* ------------------------------------------------------------------ L02 */

function l02(levelId: LevelIdL02, mode: 'full' | 'stage' | 'loop3') {
  return (trace: unknown, seenLevelId: string): PracticeVerdict => {
    const level = levelOf(L02_LEVELS, seenLevelId)
    if (!level) return { passed: false, detail: '练习关卡对不上，这一次不判定。' }
    const judgment = judgeL02(trace as TraceL02, L02_LEVELS[level])
    if (mode === 'stage') return stageVerdict(judgment)
    if (mode === 'full') return verdictOf(judgment)
    if (judgment.status !== 'judged') return { passed: false, detail: judgment.reason }
    const real = trace as TraceL02
    const landingFrame = real.landing?.frame ?? 0
    const moves = real.basketMoves.filter((move) => move.frame <= landingFrame)
    const loopMoves = moves.filter((move) => move.inLoop && move.dx !== 0)
    const netAll = moves.reduce((sum, move) => sum + move.dx, 0)
    const netLoop = loopMoves.reduce((sum, move) => sum + move.dx, 0)
    const onlyLoop = netAll === netLoop
    const passed = judgment.passed && loopMoves.length >= 3 && onlyLoop
    return {
      passed,
      detail: passed
        ? `${judgment.conclusion} 这次篮子的全部位移都由“重复执行”里的 ${loopMoves.length} 次移动完成。`
        : `${judgment.conclusion} 练习还要求：所有移动都写在“重复执行”里，并且至少执行 3 次（这次循环里移动了 ${loopMoves.length} 次${onlyLoop ? '' : '，循环外还有移动'}）。`,
    }
  }
}

const L02_EXERCISES: Array<Omit<WorkspacePracticeExercise, 'id' | 'lessonId' | 'unitId' | 'track' | 'engine' | 'sourceLessonId' | 'allowedBlocks' | 'starterBlocks' | 'openEnded'>> = [
  {
    kind: 'basic',
    title: '左边掉下的水果',
    scenario: '水果这次从舞台左边落下，篮子的起点在中间。',
    goal: '用“重复执行”让篮子向左移动，在水果落到篮子高度时接住它（水果和篮子的 x 相差不超过 40）。',
    minutes: [5, 10],
    hints: [
      '先看水果和篮子各在什么 x：水果在 -100，篮子在 0，水果在篮子的左边。',
      '“将 x 坐标增加”可以一次走一大步；负数向左。',
      '把同一步放进“重复执行”，数一数要走几次才能到水果下面。',
    ],
    transfer: '课堂第二关的水果在右边；这次在左边，方向相反，必须重新判断正负号，而不是照抄课堂的步数。',
    initialLevel: 'transferLeft',
    evaluate: l02('transferLeft', 'full'),
  },
  {
    kind: 'advanced',
    title: '更快的下落',
    scenario: '水果落得更快了：同样的程序还没来得及走到，水果就落地了。',
    goal: '只用“重复执行”里的移动接住水果（不能有循环外的移动），并且循环至少执行 3 次，让篮子及时到位。',
    minutes: [10, 15],
    hints: [
      '先算水果这次几帧落地：每帧下落 30，从 150 到篮子的高度差 280。',
      '步子迈得太大，重复次数就会太少；把一步改小，多重复几次。',
      '所有移动都放进“重复执行”，运行后看水果落地那一帧篮子是否在水果下面。',
    ],
    transfer: '课堂有“掉得更快”的迁移关；这里再进一步，要求全部位移都由循环完成，检验孩子是否真的会用循环控制移动，而不是用零散积木碰巧接住。',
    initialLevel: 'transferFast',
    evaluate: l02('transferFast', 'loop3'),
  },
  {
    kind: 'creative',
    title: '我的接水果步伐',
    scenario: '水果在右边。用你自己喜欢的一步大小和重复次数把它接住。',
    goal: '自己决定每一步走多远、重复几次，只要真实运行中水果落地时篮子接住它，就算完成。',
    minutes: [15, 30],
    hints: [
      '先看水果的 x 是 150，篮子从 0 出发，一共要向右走 150。',
      '一步走 50 就重复 3 次；一步走 30 就重复 5 次——都行，自己试。',
      '运行后看水果落地那一帧，篮子是不是在水果下面；没接到就改步数或次数再试。',
    ],
    transfer: '课堂用固定的一组步数；创作练习把步数交给孩子决定，只客观验证“真的接住了”，不评价哪种步伐更好。',
    initialLevel: 'solve',
    evaluate: l02('solve', 'stage'),
  },
]

export const G2_U3_L02_PRACTICE: WorkspacePracticeLevel = {
  lessonId: 'G2-U3-L02',
  unitId: U3,
  track: 'G2',
  exercises: L02_EXERCISES.map((spec) => ({
    ...spec,
    id: `G2-U3-L02/${spec.kind}`,
    lessonId: 'G2-U3-L02',
    unitId: U3,
    track: 'G2',
    engine: 'workspace',
    allowedBlocks: [],
    starterBlocks: [],
    openEnded: spec.kind === 'creative',
    sourceLessonId: 'G2-U3-L02',
  })) as unknown as WorkspacePracticeLevel['exercises'],
}

/* ------------------------------------------------------------------ L03 */

function l03(levelId: LevelIdL03, mode: 'full' | 'stage-task') {
  return (trace: unknown, seenLevelId: string): PracticeVerdict => {
    const level = levelOf(L03_LEVELS, seenLevelId)
    if (!level) return { passed: false, detail: '练习关卡对不上，这一次不判定。' }
    const judgment = judgeL03(trace as Parameters<typeof judgeL03>[0], L03_LEVELS[level])
    return mode === 'full' ? verdictOf(judgment) : stageTaskVerdict(judgment)
  }
}

const L03_EXERCISES: Array<Omit<WorkspacePracticeExercise, 'id' | 'lessonId' | 'unitId' | 'track' | 'engine' | 'sourceLessonId' | 'allowedBlocks' | 'starterBlocks' | 'openEnded'>> = [
  {
    kind: 'basic',
    title: '只在右半边',
    scenario: '礼物只允许出现在舞台右半边（x 0～180），左边留给旁白。',
    goal: '用“在 0 和 180 之间取随机数”决定礼物的 x，重复至少 10 次，让礼物出现在不同位置。',
    minutes: [5, 10],
    hints: [
      '取随机数的两个数字就是礼物能出现的最小和最大 x。',
      '把“将 x 设为（随机数）”放进重复执行，重复 10 次。',
      '运行后看礼物出现的位置，是不是都在 0 到 180 之间，而且不止一个位置。',
    ],
    transfer: '课堂第二关的礼物可以出现在整个舞台；这次只允许右半边，孩子必须自己收窄随机范围。',
    initialLevel: 'transferRight',
    evaluate: l03('transferRight', 'full'),
  },
  {
    kind: 'advanced',
    title: '更窄的中间区',
    scenario: '礼物只在舞台中间一小段出现（x -60～60），用来配合聚光灯。',
    goal: '把取随机数的范围改成 -60～60，重复至少 10 次，并让礼物真的落在不同位置。',
    minutes: [10, 15],
    hints: [
      '上下界都要改：下界 -60，上界 60，只改一个不够。',
      '范围变窄后，位置仍然要不一样，重复次数不能太少。',
      '运行后检查每一次礼物的 x 是否都在 -60 到 60 之间。',
    ],
    transfer: '课堂迁移关改了范围；这次范围更窄，而且上下界都变了，照抄课堂其中一个数字就会越界。',
    initialLevel: 'transferMiddle',
    evaluate: l03('transferMiddle', 'full'),
  },
  {
    kind: 'creative',
    title: '我的礼物范围',
    scenario: '为一场自己的演出设计礼物出现的范围。',
    goal: '自己决定礼物出现的范围（不能超出舞台），重复至少 10 次，让礼物真的出现在至少 3 个不同位置。',
    minutes: [15, 30],
    hints: [
      '舞台的 x 是 -240 到 240，你的范围要在里面。',
      '范围太窄，礼物几乎不动；可以试试 -150～150 这样比较宽的范围。',
      '运行后看礼物的位置列表：至少 3 个不同的位置才算真的随机出现。',
    ],
    transfer: '创作练习不再要求固定的范围，只验证“真的出现在不同位置、没有跑出舞台”，范围大小和风格由孩子决定。',
    initialLevel: 'solve',
    evaluate: l03('solve', 'stage-task'),
  },
]

export const G2_U3_L03_PRACTICE: WorkspacePracticeLevel = {
  lessonId: 'G2-U3-L03',
  unitId: U3,
  track: 'G2',
  exercises: L03_EXERCISES.map((spec) => ({
    ...spec,
    id: `G2-U3-L03/${spec.kind}`,
    lessonId: 'G2-U3-L03',
    unitId: U3,
    track: 'G2',
    engine: 'workspace',
    allowedBlocks: [],
    starterBlocks: [],
    openEnded: spec.kind === 'creative',
    sourceLessonId: 'G2-U3-L03',
  })) as unknown as WorkspacePracticeLevel['exercises'],
}

/* ------------------------------------------------------------------ L04 */

function l04(levelId: LevelIdL04, mode: 'full' | 'hide') {
  return (trace: unknown, seenLevelId: string): PracticeVerdict => {
    const level = levelOf(L04_LEVELS, seenLevelId)
    if (!level) return { passed: false, detail: '练习关卡对不上，这一次不判定。' }
    const judgment = judgeL04(trace as TraceL04, L04_LEVELS[level])
    if (mode === 'full') return verdictOf(judgment)
    if (judgment.status !== 'judged') return { passed: false, detail: judgment.reason }
    const hid = (trace as TraceL04).hides.some((event) => event.ball === '红球')
    const passed = judgment.passed && hid
    return {
      passed,
      detail: passed
        ? `${judgment.conclusion} 红球得分后也隐藏了，舞台上不会留下已经得分的球。`
        : `${judgment.conclusion} 练习还要求：红球得分后执行“隐藏”，让得分的球从舞台上消失。`,
    }
  }
}

function l04Creative(trace: unknown, seenLevelId: string): PracticeVerdict {
  const level = levelOf(L04_LEVELS, seenLevelId)
  if (!level) return { passed: false, detail: '练习关卡对不上，这一次不判定。' }
  const judgment = judgeL04(trace as TraceL04, L04_LEVELS[level])
  if (judgment.status !== 'judged') return { passed: false, detail: judgment.reason }
  const real = trace as TraceL04
  const red = real.scores.filter((score) => score.ball === '红球')
  const blue = real.scores.filter((score) => score.ball === '蓝球')
  const by = red[0]?.by ?? 0
  const consistent = red.length === 1 && blue.length === 0 && real.finalScore === by && by >= 1 && by <= 9
  return {
    passed: consistent,
    detail: consistent
      ? `自己的计分规则成立：红球碰到篮子只加 1 次、每次加 ${by} 分，蓝球落在地上没有加分，最终得分 ${real.finalScore}。`
      : red.length === 0
        ? '这次红球没有得分：先确认“碰到篮子？”为真时执行加分。'
        : red.length > 1
          ? `红球被加了 ${red.length} 次分；自己定的规则也要保证每个球只算一次。`
          : blue.length > 0
            ? '落在地上的蓝球也被加了分；只有碰到篮子的球才能得分。'
            : `最终得分 ${real.finalScore} 与每次加分 ${by} 对不上，或者分数超出了 1～9。`,
  }
}

const L04_EXERCISES: Array<Omit<WorkspacePracticeExercise, 'id' | 'lessonId' | 'unitId' | 'track' | 'engine' | 'sourceLessonId' | 'allowedBlocks' | 'starterBlocks' | 'openEnded'>> = [
  {
    kind: 'basic',
    title: '慢球也要接准',
    scenario: '两个球落得更慢了：课堂里重复 30 次的写法会等太久。',
    goal: '重新数落地的帧数，让红球碰到篮子时只加 1 分、蓝球不加分，最终得分正好 1 分。',
    minutes: [5, 10],
    hints: [
      '慢球每帧只落 5，从 150 到地面要更多帧。',
      '先把重复次数调够，让检查发生在球真正碰到篮子的那一帧。',
      '运行后看最终得分是不是 1，以及红球、蓝球各自加了几次分。',
    ],
    transfer: '课堂的“球落得更慢”迁移关；练习要求同样的规则但重新数时序，照抄课堂次数会错过碰篮子的那一帧。',
    initialLevel: 'transferSlow',
    evaluate: l04('transferSlow', 'full'),
  },
  {
    kind: 'advanced',
    title: '每个球 2 分，还要隐藏',
    scenario: '本次计分改成每个球 2 分，得分的红球要从舞台上消失。',
    goal: '让红球碰到篮子时加 2 分（只加一次）、蓝球不加分、最终得分 2 分，并在红球得分后执行“隐藏”。',
    minutes: [10, 15],
    hints: [
      '把“将得分增加”的数字改成 2，不能靠多跑几圈凑分。',
      '“隐藏”要放在“如果〈碰到篮子？〉”里面，和加分一起执行。',
      '运行后确认最终得分是 2、红球看不见了、蓝球一直没加分。',
    ],
    transfer: '课堂迁移 A 只把分数改成 2；练习再加上“得分的球要隐藏”，检验孩子能否把新动作放进同一个条件分支。',
    initialLevel: 'transferPoints',
    evaluate: l04('transferPoints', 'hide'),
  },
  {
    kind: 'creative',
    title: '我的计分规则',
    scenario: '为一场自己的小游戏定一条计分规则。',
    goal: '自己决定每个球加几分（1～9 分），但必须保证：红球只加一次、蓝球不加分、最终得分和每次加分一致。',
    minutes: [15, 30],
    hints: [
      '先选一个分数，例如 3 分；把加分积木的数字改成它。',
      '“如果〈碰到篮子？〉”只包住加分，蓝球没有碰到篮子就不会进分支。',
      '运行后看红球加了几次、每次几分、蓝球有没有偷偷加分。',
    ],
    transfer: '创作练习把分数交给孩子决定，机器只核对“红球一次、蓝球零次、分数一致”，不评价规则好不好玩。',
    initialLevel: 'solve',
    evaluate: l04Creative,
  },
]

export const G2_U3_L04_PRACTICE: WorkspacePracticeLevel = {
  lessonId: 'G2-U3-L04',
  unitId: U3,
  track: 'G2',
  exercises: L04_EXERCISES.map((spec) => ({
    ...spec,
    id: `G2-U3-L04/${spec.kind}`,
    lessonId: 'G2-U3-L04',
    unitId: U3,
    track: 'G2',
    engine: 'workspace',
    allowedBlocks: [],
    starterBlocks: [],
    openEnded: spec.kind === 'creative',
    sourceLessonId: 'G2-U3-L04',
  })) as unknown as WorkspacePracticeLevel['exercises'],
}

/* ------------------------------------------------------------------ L05 */

function l05(levelId: LevelIdL05, mode: 'full' | 'stage-task') {
  return (trace: unknown, seenLevelId: string): PracticeVerdict => {
    const level = levelOf(L05_LEVELS, seenLevelId)
    if (!level) return { passed: false, detail: '练习关卡对不上，这一次不判定。' }
    const judgment = judgeL05(trace as TraceL05, L05_LEVELS[level])
    return mode === 'full' ? verdictOf(judgment) : stageTaskVerdict(judgment)
  }
}

function l05Creative(trace: unknown, seenLevelId: string): PracticeVerdict {
  const level = levelOf(L05_LEVELS, seenLevelId)
  if (!level) return { passed: false, detail: '练习关卡对不上，这一次不判定。' }
  const judgment = judgeL05(trace as TraceL05, L05_LEVELS[level])
  if (judgment.status !== 'judged') return { passed: false, detail: judgment.reason }
  const real = trace as TraceL05
  const last = real.frames[real.frames.length - 1]
  const maxTime = real.frames.reduce((max, frame) => Math.max(max, frame.timeLeft), Number.NEGATIVE_INFINITY)
  const finalTime = last?.timeLeft ?? 0
  const broadcastFrame = real.broadcasts[0]
  const scoreAtOver = broadcastFrame === undefined
    ? 0
    : real.frames.find((frame) => frame.frame === broadcastFrame)?.score ?? 0
  const scoreChangedAfter = broadcastFrame !== undefined &&
    real.frames.some((frame) => frame.frame > broadcastFrame && frame.score !== scoreAtOver)
  const problems: string[] = []
  if (!(maxTime > 0)) problems.push('倒计时没有从大于 0 的秒数开始')
  if (finalTime !== 0) problems.push(`倒计时最后停在 ${finalTime} 秒，没有数到 0`)
  if (real.broadcasts.length !== 1) problems.push(`“游戏结束”广播了 ${real.broadcasts.length} 次，应该只广播一次`)
  if (scoreAtOver === 0 && real.broadcasts.length > 0) problems.push('倒计时期间一分都没有得到')
  if (scoreChangedAfter) problems.push('“游戏结束”之后得分还在变化')
  return {
    passed: problems.length === 0,
    detail: problems.length === 0
      ? `自己的倒计时成立：从 ${maxTime} 秒数到 0，广播了一次“游戏结束”，之后得分不再变化。`
      : `自己的倒计时还没成立——${problems.join('；')}。`,
  }
}

const L05_EXERCISES: Array<Omit<WorkspacePracticeExercise, 'id' | 'lessonId' | 'unitId' | 'track' | 'engine' | 'sourceLessonId' | 'allowedBlocks' | 'starterBlocks' | 'openEnded'>> = [
  {
    kind: 'basic',
    title: '从 10 秒数到 0',
    scenario: '游戏从 10 秒开始倒计时，数到 0 时结束。',
    goal: '让倒计时从 10 秒开始、一路数到 0，数到 0 时广播一次“游戏结束”，之后得分不再变化。',
    minutes: [5, 10],
    hints: [
      '先把 timeLeft 设为 10，再用“重复执行直到”让它一直转到小于 1。',
      '循环里每次都等待、再把 timeLeft 减少 1；循环结束后广播“游戏结束”。',
      '运行后看舞台上的 timeLeft 最后是不是 0，广播是不是只有一次。',
    ],
    transfer: '课堂第二关用的是同样的 10 秒；练习要求独立搭出“设置—循环—广播”的完整结构，而不是复述步骤。',
    initialLevel: 'solve',
    evaluate: l05('solve', 'full'),
  },
  {
    kind: 'advanced',
    title: '只数 6 秒',
    scenario: '这次游戏只给 6 秒，结束条件不变。',
    goal: '把倒计时起点改成 6 秒，仍然数到 0 时广播一次“游戏结束”，并且之后得分不再变化。',
    minutes: [10, 15],
    hints: [
      '起点变了，但“重复执行直到 timeLeft < 1”的结构不用变。',
      '如果写死重复次数，6 秒和 10 秒就会对不上。',
      '运行后确认 timeLeft 最高到过 6，最后是 0。',
    ],
    transfer: '课堂迁移关改成 6 秒；练习检验孩子是否只改起点而不改结束条件，写死次数会在这里露出来。',
    initialLevel: 'transferShort',
    evaluate: l05('transferShort', 'full'),
  },
  {
    kind: 'creative',
    title: '我的倒计时时长',
    scenario: '为一场自己的小游戏设计倒计时时长（1～20 秒）。',
    goal: '自己决定倒计时起点（1～20 秒），让倒计时数到 0 时只广播一次“游戏结束”，广播后得分不再变化；用什么结束方式由你决定。',
    minutes: [15, 30],
    hints: [
      '先选一个时长，例如 8 秒或 15 秒，把 timeLeft 的起点设为它。',
      '可以用“重复执行直到 timeLeft < 1”，也可以自己设计判断方式，只要真的在 0 秒结束。',
      '运行后看起点、终点和广播次数；机器不评价你用哪种写法。',
    ],
    transfer: '创作练习把时长与写法交给孩子决定，只客观验证“从正数数到 0、广播一次、结束后分数稳定”。',
    initialLevel: 'solve',
    evaluate: l05Creative,
  },
]

export const G2_U3_L05_PRACTICE: WorkspacePracticeLevel = {
  lessonId: 'G2-U3-L05',
  unitId: U3,
  track: 'G2',
  exercises: L05_EXERCISES.map((spec) => ({
    ...spec,
    id: `G2-U3-L05/${spec.kind}`,
    lessonId: 'G2-U3-L05',
    unitId: U3,
    track: 'G2',
    engine: 'workspace',
    allowedBlocks: [],
    starterBlocks: [],
    openEnded: spec.kind === 'creative',
    sourceLessonId: 'G2-U3-L05',
  })) as unknown as WorkspacePracticeLevel['exercises'],
}

/* ------------------------------------------------------------------ L06 */

function l06(levelId: LevelIdL06, mode: 'full' | 'stage') {
  return (trace: unknown, seenLevelId: string): PracticeVerdict => {
    const level = levelOf(L06_LEVELS, seenLevelId)
    if (!level) return { passed: false, detail: '练习关卡对不上，这一次不判定。' }
    const judgment = judgeL06(trace as TraceL06, L06_LEVELS[level])
    return mode === 'full' ? verdictOf(judgment) : stageVerdict(judgment)
  }
}

const L06_EXERCISES: Array<Omit<WorkspacePracticeExercise, 'id' | 'lessonId' | 'unitId' | 'track' | 'engine' | 'sourceLessonId' | 'allowedBlocks' | 'starterBlocks' | 'openEnded'>> = [
  {
    kind: 'basic',
    title: '完整接力一局',
    scenario: '把随机落果、篮子接球、碰撞记分和结束条件组合起来，完整跑一局。',
    goal: '搭出接力程序：水果随机出生、下落到地面，碰到篮子才加 1 分、每颗只算一次，接满 5 颗或时间到时结束。',
    minutes: [5, 10],
    hints: [
      '先让水果随机出生并一直下落，再接上“如果〈碰到篮子？〉”记分。',
      '一颗水果只能算一次，得分后让它隐藏或回到顶部再出生。',
      '结束条件可以是接满 5 颗，也可以是倒计时归零；两种都要能真的结束。',
    ],
    transfer: '课堂流程有示范；练习要求从空白脚本独立组合完整接力，机器按真实 VM 的规则逐颗核对。',
    initialLevel: 'solve',
    evaluate: l06('solve', 'full'),
  },
  {
    kind: 'advanced',
    title: '更快的接力',
    scenario: '水果落得更快了，接力程序要仍然接得住。',
    goal: '在水果每帧下落 16 的情况下，仍然做到随机出生、碰到篮子才记分、每颗只算一次，并按结束条件结束一局。',
    minutes: [10, 15],
    hints: [
      '速度快了，检查“碰到篮子？”的时机更关键；不要只在落地后检查一次。',
      '记分后要让这颗水果离开，不然下一帧还会碰到篮子。',
      '运行后看每一颗水果是不是只加一次分，落地后有没有继续加分。',
    ],
    transfer: '课堂迁移关改了水果速度；练习要求孩子在更快的节奏下仍然保证“每颗一次、落地不加分”的规则。',
    initialLevel: 'transferFast',
    evaluate: l06('transferFast', 'full'),
  },
  {
    kind: 'creative',
    title: '我的接力规则',
    scenario: '为一场自己的接力赛设计结束方式：接满目标或时间到都可以。',
    goal: '自己设计一局能按结束条件结束的接力赛；机器只验证这局真的结束、显示的结果和实际接住次数一致，玩法风格由你决定。',
    minutes: [15, 30],
    hints: [
      '先决定这局怎么结束：接满几颗，或倒计时多少秒。',
      '把结束条件和记分连起来；结束时舞台要显示结果。',
      '运行后用鼠标移动篮子接球，看看这局会不会按你定的方式结束。',
    ],
    transfer: '创作练习只验证“游戏按结束条件结束、结果与真实得分一致”，接球方式、节奏和玩法由孩子决定。',
    initialLevel: 'solve',
    evaluate: l06('solve', 'stage'),
  },
]

export const G2_U3_L06_PRACTICE: WorkspacePracticeLevel = {
  lessonId: 'G2-U3-L06',
  unitId: U3,
  track: 'G2',
  exercises: L06_EXERCISES.map((spec) => ({
    ...spec,
    id: `G2-U3-L06/${spec.kind}`,
    lessonId: 'G2-U3-L06',
    unitId: U3,
    track: 'G2',
    engine: 'workspace',
    allowedBlocks: [],
    starterBlocks: [],
    openEnded: spec.kind === 'creative',
    sourceLessonId: 'G2-U3-L06',
  })) as unknown as WorkspacePracticeLevel['exercises'],
}

export const G2_U3_WORKSPACE_PRACTICE: Record<string, WorkspacePracticeLevel> = {
  'G2-U3-L02': G2_U3_L02_PRACTICE,
  'G2-U3-L03': G2_U3_L03_PRACTICE,
  'G2-U3-L04': G2_U3_L04_PRACTICE,
  'G2-U3-L05': G2_U3_L05_PRACTICE,
  'G2-U3-L06': G2_U3_L06_PRACTICE,
}

/** Unit project: the whole U3 relay, judged by the real L06 VM rules. */
export const G2_U3_PROJECT: UnitPracticeProject = {
  id: 'G2-U3/project',
  unitId: U3,
  track: 'G2',
  title: '水果接力挑战赛',
  theme: '把 U3 学到的随机落果、篮子移动、碰撞记分和结束条件组合成一场完整的接力赛。',
  knowledge: [
    '用随机数决定水果出生的位置',
    '用循环让水果持续下落、让篮子跟随指针',
    '用“碰到篮子？”判断碰撞并在条件里记分',
    '每颗水果只能算一次分',
    '用接满目标或倒计时作为结束条件',
  ],
  goals: [
    '水果每次从随机位置出生并下落',
    '只有碰到篮子的水果才得分，每颗只算一次',
    '得分与真实接住次数一致',
    '游戏按接满目标或倒计时结束，并显示结果',
  ],
  engine: 'workspace',
  allowedBlocks: [],
  starterBlocks: [],
  suggestions: [
    '先写一张玩法卡：一局多长、接几颗算赢、时间到怎么显示结果。',
    '先让一颗水果完整走一遍：出生、下落、碰到篮子、记分、离开。',
    '再接上结束条件和结果展示；卡住时回看 L06 的课堂任务。',
  ],
  objectiveAcceptance: [
    '真实 Scratch VM 运行后，水果出生位置来自随机积木且一局里不止一个位置',
    '每次得分都发生在“碰到篮子？”为真的一刻，落地后的水果不再加分',
    '最终显示的得分与实际接住次数一致',
    '游戏按接满目标或倒计时结束，并导出为可继续编辑的 .sb3',
  ],
  creativeExtensions: ['换一套水果造型', '改成双人轮流接球', '加一条自己的获胜提示'],
  showcase: '完成的作品保存在本机作品中心，可重新打开继续编辑；玩法风格与展示由课堂人工环节完成。',
  sourceLessonId: 'G2-U3-L06',
  workspaceLevelId: 'solve',
  workspaceEvaluate: l06('solve', 'full'),
}
