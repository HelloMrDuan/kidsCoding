// 三层结果：舞台结果 / 任务结果 / 知识证据（另附一条固定的“理解情况”说明）。
// 输入是真实 Scratch VM（带真实渲染器）运行出来的 RunTrace（由沙箱观察 VM 得到），本模块是纯函数，
// 不运行任何积木，不模拟碰撞，也不自己掷随机数：只看行为。
//
// 三层分工（见 TEACHING-PLAN 第四节）：
//   · 舞台结果 = 这一局是否真的按规则结束（接满 / 倒计时归零 / 生命归零），并且舞台变量与真实事件对得上；
//   · 任务结果 = 四条规则按说明书顺序说完、等待点击发生在规则之后与开始之前，点击前没有水果移动或得分；
//   · 知识证据 = 开局时得分/时间/生命/开始由真实“将变量设为”复位，且“开始”只在点击后设为 1 一次。

import type { LevelParams } from './params'
import { L01_PARAMS, L01_RULE_LINES } from './params'

/** 一次真实的 looks_say（水果角色上的学生脚本）。 */
export type SayEvent = { frame: number; text: string }
/** 一次真实的 data_setvariableto（水果角色上，只允许把“开始”设为 1）。 */
export type StartSetEvent = { frame: number; value: number }
/** 一次真实的 data_setvariableto（舞台，开局复位四个变量）。 */
export type ResetEvent = { frame: number; id: string | null; value: number }
export type RandomEvent = { frame: number; value: number }
export type SpawnEvent = { frame: number; x: number }
export type Check = { frame: number; result: boolean }
/** 一次真实的 data_changevariableby（得分 +1 / 生命 -1）。 */
export type CatchEvent = { frame: number; by: number }
export type HideEvent = { frame: number }

export type RunTrace = {
  levelId: string
  /** 同一个页面里每次运行递增，用于丢弃过期的运行结果。 */
  runId: number
  /** 运行时的程序指纹。 */
  fingerprint: string
  /** finished：按结束条件收尾；stopped：被学生停止；frameCap：超过帧上限；error：沙箱或 VM 出错。 */
  endedBy: 'finished' | 'stopped' | 'frameCap' | 'error'
  error?: string
  framesRun: number
  /** win：接满目标；timeup：倒计时归零；livesOut：生命归零；null：没有按规则结束。 */
  endReason: 'win' | 'timeup' | 'livesOut' | null
  winFrame: number | null
  timeupFrame: number | null
  livesOutFrame: number | null
  /** 按发生顺序记录。 */
  says: SayEvent[]
  /** “鼠标被按下”第一次为真的帧；null 表示整局都没有点击。 */
  clickFrame: number | null
  startSets: StartSetEvent[]
  resets: ResetEvent[]
  randoms: RandomEvent[]
  spawns: SpawnEvent[]
  checks: Check[]
  catches: CatchEvent[]
  misses: CatchEvent[]
  hides: HideEvent[]
  /** 结束时舞台四个变量的真实值。 */
  finalScore: number
  finalTimeLeft: number
  finalLives: number
  finalStart: number
  fruitVisible: boolean
  basketX: number
}

export type Layer = { passed: boolean; line: string }

/** 系统无法判断学生是否理解的固定说明：每一次判定都展示，不因任务通过而省略。 */
export const UNDERSTANDING_NOTE =
  '理解情况：系统只能看到这一次运行的行为，看不出你是否明白“变量为什么要在每局开始时复位”——需要进一步解释或练习（比如说一说上一局的分数如果留下来，新一局会发生什么）。'

export type RunJudgment =
  | { status: 'judged'; stage: Layer; task: Layer; knowledge: Layer; understanding: string; passed: boolean; conclusion: string; level: LevelParams }
  | { status: 'not-judged'; reason: string }

function firstFrame(frames: number[]): number | null {
  return frames.length ? Math.min(...frames) : null
}

export function judgeRun(trace: RunTrace, level: LevelParams): RunJudgment {
  if (trace.endedBy === 'stopped') return { status: 'not-judged', reason: '运行被停止，这一次不判定。' }
  if (trace.endedBy === 'error') return { status: 'not-judged', reason: `运行出错：${trace.error ?? '未知原因'}。这一次不判定。` }
  if (trace.endedBy === 'frameCap') return { status: 'not-judged', reason: '运行太久没有结束，这一次不判定。' }

  const scoreSum = trace.catches.reduce((a, s) => a + s.by, 0)
  const missSum = trace.misses.reduce((a, s) => a + s.by, 0)
  const startFrame = trace.startSets.length ? firstFrame(trace.startSets.map(s => s.frame)) : null
  const firstSpawn = firstFrame(trace.spawns.map(s => s.frame))
  const firstCatch = firstFrame(trace.catches.map(s => s.frame))
  const firstMiss = firstFrame(trace.misses.map(s => s.frame))
  const clickFrame = trace.clickFrame
  const saidTexts = trace.says.map(s => s.text)
  const saidAllInOrder = saidTexts.length >= L01_RULE_LINES.length &&
    L01_RULE_LINES.every((text, i) => saidTexts[i] === text)
  const extraSays = saidTexts.slice(L01_RULE_LINES.length)
  const saysAllBeforeClick = clickFrame !== null && trace.says.every(s => s.frame < clickFrame)
  const exactlyOneStart = trace.startSets.length === 1 && trace.startSets[0].value === 1
  const startAfterClick = startFrame !== null && clickFrame !== null && startFrame >= clickFrame
  const startAfterSays = startFrame !== null && trace.says.every(s => s.frame <= startFrame)
  const noActionBeforeStart = firstSpawn === null || (startFrame !== null && firstSpawn >= startFrame)

  // ---- 舞台结果：按规则真的结束，且舞台变量与真实事件一致 ----
  const scoreMatches = trace.finalScore === scoreSum
  const livesMatches = trace.finalLives === L01_PARAMS.startLives + missSum
  const endedProperly =
    (trace.endReason === 'win' && trace.finalScore >= level.winTarget) ||
    (trace.endReason === 'timeup' && trace.finalTimeLeft < 1) ||
    (trace.endReason === 'livesOut' && trace.finalLives < 1)
  let stage: Layer
  if (endedProperly && trace.finalStart === 1 && scoreMatches && livesMatches) {
    const how = trace.endReason === 'win'
      ? `接满 ${level.winTarget} 颗，游戏获胜结束`
      : trace.endReason === 'timeup'
        ? '倒计时结束，游戏正常结束'
        : '生命归零，游戏按规则结束'
    stage = { passed: true, line: `舞台结果：${how}；舞台上得分 ${trace.finalScore}、生命 ${trace.finalLives}，与真实事件一致` }
  } else if (trace.endReason === null) {
    stage = { passed: false, line: '舞台结果：这局没有按规则结束（既没有接满，也没有等到倒计时或生命归零）' }
  } else if (!scoreMatches || !livesMatches) {
    stage = { passed: false, line: `舞台结果：舞台上的得分/生命（${trace.finalScore}/${trace.finalLives}）和真实接住/漏接次数对不上` }
  } else {
    stage = { passed: false, line: '舞台结果：游戏结束了，但结束时“开始”不是 1，或结束条件不成立' }
  }

  // ---- 任务结果：规则顺序与开局时机 ----
  const problems: string[] = []
  if (clickFrame === null) problems.push('整局都没有等到同伴点击')
  if (!saidAllInOrder) problems.push(`四句规则没有按说明书顺序说完（听到的是：${saidTexts.slice(0, 4).join(' / ') || '一句也没有'}）`)
  if (extraSays.length > 0) problems.push(`规则之外还多说了 ${extraSays.length} 句`)
  if (trace.says.length > 0 && clickFrame !== null && !saysAllBeforeClick) problems.push('有规则是在点击之后才说的（规则必须在开局前说完）')
  if (startFrame === null) problems.push('没有把“开始”设为 1，游戏无法开始')
  else {
    if (!exactlyOneStart) problems.push('“开始”必须只设为 1 一次')
    if (!startAfterClick) problems.push('“开始”发生在点击之前（还没等同伴确认就开局）')
    if (!startAfterSays) problems.push('“开始”发生在规则说完之前')
  }
  if (!noActionBeforeStart) problems.push('“开始”之前水果就已经移动了')
  if (clickFrame !== null && firstCatch !== null && firstCatch < clickFrame) problems.push('点击之前就已经得分了')
  if (clickFrame !== null && firstMiss !== null && firstMiss < clickFrame) problems.push('点击之前就已经扣命了')
  const task: Layer = problems.length === 0
    ? {
        passed: true,
        line: '任务结果：四条规则按顺序说完，等待点击发生在规则之后、开始之前，点击前水果没有移动也没有得分',
      }
    : { passed: false, line: `任务结果：本次任务未达标——${problems.join('；')}` }

  // ---- 知识证据：开局变量由真实“将变量设为”复位，“开始”只设为 1 一次 ----
  const resetFrame = firstFrame(trace.resets.map(r => r.frame))
  const resetBeforeStart = resetFrame !== null && startFrame !== null && resetFrame <= startFrame
  const requiredResets = trace.resets.some(r => r.id === 'kcl1_score' && r.value === 0) &&
    trace.resets.some(r => r.id === 'kcl1_time' && r.value === level.timeLimitSeconds) &&
    trace.resets.some(r => r.id === 'kcl1_lives' && r.value === L01_PARAMS.startLives) &&
    trace.resets.some(r => r.id === 'kcl1_start' && r.value === 0)
  let knowledge: Layer
  if (!trace.resets.length) {
    knowledge = { passed: false, line: '知识证据：没有看到舞台在开局时复位变量——得分/生命/时间可能带着上一局的值' }
  } else if (!requiredResets) {
    knowledge = { passed: false, line: '知识证据：开局复位的变量或数值不对——得分应为 0、时间为本关秒数、生命为 3、开始为 0' }
  } else if (!resetBeforeStart) {
    knowledge = { passed: false, line: '知识证据：变量复位发生在“开始”之后，新一局可能已经带着旧值开局' }
  } else if (trace.startSets.length !== 1 || trace.startSets[0].value !== 1 || !startAfterClick) {
    knowledge = { passed: false, line: '知识证据：“开始”必须只在点击之后被真实设为 1 一次' }
  } else if (!noActionBeforeStart) {
    knowledge = { passed: false, line: '知识证据：水果在“开始”还是 0 的时候就动了，说明游戏没有真正等这个变量' }
  } else {
    knowledge = {
      passed: true,
      line: `知识证据：开局由真实“将变量设为”复位（得分 0、时间 ${level.timeLimitSeconds}、生命 ${L01_PARAMS.startLives}、开始 0），点击后“开始”只被设为 1 一次；得分与生命也由真实变量改变积木记录`,
    }
  }

  const passed = stage.passed && task.passed && knowledge.passed
  const failing = [stage.passed ? null : '舞台结果', task.passed ? null : '任务结果', knowledge.passed ? null : '知识证据'].filter(Boolean).join('、')
  const conclusion = passed
    ? '本次运行：规则说明书与开局变量都达标。这只说明这一次运行的行为。'
    : `本次运行：还没达到要求——${failing}未通过。`

  return { status: 'judged', stage, task, knowledge, understanding: UNDERSTANDING_NOTE, passed, conclusion, level }
}

/** 探索关的预测对照（只描述这一次运行的事实）。 */
export function predictionOutcome(trace: RunTrace): {
  saidAllBeforeClick: boolean
  saysBeforeClick: number
  catchesBeforeClick: number
  firstSpawnFrame: number | null
  clickFrame: number | null
} {
  const click = trace.clickFrame
  return {
    saidAllBeforeClick: click !== null && trace.says.length >= L01_RULE_LINES.length && trace.says.every(s => s.frame < click),
    saysBeforeClick: click === null ? trace.says.length : trace.says.filter(s => s.frame < click).length,
    catchesBeforeClick: click === null ? trace.catches.length : trace.catches.filter(s => s.frame < click).length,
    firstSpawnFrame: firstFrame(trace.spawns.map(s => s.frame)),
    clickFrame: click,
  }
}

/**
 * 结果失效：判定只在“程序指纹、关卡、运行序号”三者都与当前一致时才有效。
 * 编辑脚本、切换关卡、再次运行都会让旧结果作废。
 */
export function isTraceCurrent(
  trace: RunTrace | null,
  current: { fingerprint: string; levelId: string; runId: number },
): boolean {
  return !!trace && trace.fingerprint === current.fingerprint && trace.levelId === current.levelId && trace.runId === current.runId
}

export { L01_PARAMS }
