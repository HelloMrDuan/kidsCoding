/**
 * G2-U4-L01《游戏规则说明书》
 *
 * 三关都围绕同一个真实接水果游戏，但学生要亲手写“说明书”角色里的
 * 变量初始化与开始条件：得分、时间、生命、开始四个变量必须在每一轮
 * 开始时由学生脚本真实复位。第三关是初值写错的真实修复任务。
 */

import { flag, mouseDown, say, setVar, waitUntil } from '../shared/project'
import {
  basketSprite,
  fruitSprite,
  RULE_LINES,
  timerScript,
  VAR,
} from '../shared/games'
import {
  check,
  fmt,
  inWindow,
  observationOf,
  resetComplete,
  roundsOf,
  saysFrom,
  setsBy,
  toJudgment,
} from '../shared/judge-kit'
import type { U4LessonSpec, U4LevelSpec } from '../shared/types'
import type { BlockNode } from '../shared/project'

const STUDENT = '说明书'
const TIME_LIMIT = 8

const SMALL_EVENTS = [
  { frame: 20, type: 'mouse' as const, down: true },
  { frame: 26, type: 'mouse' as const, down: false },
  { frame: 330, type: 'flag' as const },
  { frame: 350, type: 'mouse' as const, down: true },
  { frame: 356, type: 'mouse' as const, down: false },
]

function says(): BlockNode[] {
  return RULE_LINES.map((line) => say(line))
}

function studentScript(resets: BlockNode[]): BlockNode[] {
  return [
    flag(),
    ...resets,
    ...says(),
    waitUntil(mouseDown()),
    setVar(VAR.start, 1),
  ]
}

function starter(resets: BlockNode[]) {
  return {
    agent: 'KidsCoding G2-U4-L01',
    stageCostume: 'backdrop' as const,
    variables: [
      { name: VAR.score, value: 0 },
      { name: VAR.time, value: TIME_LIMIT },
      { name: VAR.lives, value: 3 },
      { name: VAR.start, value: 0 },
      { name: VAR.speed, value: 6 },
    ],
    monitors: [VAR.score, VAR.time, VAR.lives],
    stageScripts: [
      timerScript(TIME_LIMIT),
      { x: 400, y: 260, blocks: [flag(), setVar(VAR.speed, 6)] },
    ],
    sprites: [
      {
        name: STUDENT,
        costume: 'sign' as const,
        x: -210,
        y: 120,
        size: 60,
        scripts: [{ x: 0, y: 0, blocks: studentScript(resets) }],
      },
      basketSprite(),
      fruitSprite(),
    ],
  }
}

const EXPECTED = { 得分: 0, 时间: TIME_LIMIT, 生命: 3, 开始: 0 }

function judgeL01(trace: Parameters<U4LevelSpec['judge']>[0]) {
  const rounds = roundsOf(trace)
  const resets = rounds.map((round) => resetComplete(trace, STUDENT, round, EXPECTED))
  const firstStart = setsBy(trace, STUDENT, VAR.start).find((s) => Number(s.value) === 1)
  const said = inWindow(saysFrom(trace, STUDENT), 0, firstStart ? firstStart.frame + 1 : trace.framesRun + 1)
    .map((s) => s.text)
    .filter((text) => (RULE_LINES as readonly string[]).includes(text))
  const rulesInOrder =
    said.length === RULE_LINES.length && RULE_LINES.every((line, index) => said[index] === line)
  const needed = Math.min(rounds.length, 2)
  const studentAuthorized = (['得分', '时间', '生命', '开始'] as const).every(
    (name) => setsBy(trace, STUDENT, name).length >= needed,
  )
  const engineScores = trace.varChanges.filter((c) => c.target === '水果' && c.varName === VAR.score)
  const engineRan = engineScores.length > 0
  const restarted = engineScores.some((c) => rounds.length > 1 && c.frame >= (rounds[1]?.start ?? Infinity))
  const checks = [
    check(
      'student-authored',
      'knowledge',
      '四个初值都来自“说明书”里你写的积木',
      studentAuthorized,
      studentAuthorized
        ? '得分、时间、生命、开始的复位记录都来自“说明书”角色'
        : `“说明书”里的复位次数还不完整：${(['得分', '时间', '生命', '开始'] as const)
            .map((name) => `${name} ${setsBy(trace, STUDENT, name).length} 次`)
            .join('、')}`,
    ),
    check(
      'resets-round-1',
      'task',
      '第一轮开始时四个变量复位到规则初值',
      resets[0]?.ok === true,
      resets[0]?.detail ?? '没有第一轮记录',
    ),
    check(
      'resets-round-2',
      'task',
      '重新点绿旗后四个变量再次复位',
      rounds.length > 1 && resets[1]?.ok === true,
      rounds.length > 1 ? (resets[1]?.detail ?? '没有第二轮记录') : '这次运行里没有重新点绿旗',
    ),
    check(
      'rules-order',
      'task',
      '四条规则按顺序说完后才开始游戏',
      rulesInOrder,
      rulesInOrder ? `按顺序说：${RULE_LINES.join(' → ')}` : `真实说出的规则：${said.join(' → ') || '（没有说完）'}`,
    ),
    check(
      'engine-ran',
      'stage',
      '真实游戏在开始后真的运行、得分由水果脚本增加',
      engineRan,
      engineRan ? `水果在第 ${engineScores[0].frame} 帧第一次加分` : '没有观察到水果得分；检查“开始”是否被设为 1',
    ),
    check(
      'restart-runs',
      'stage',
      '第二轮的得分从复位后的 0 重新累计',
      rounds.length > 1 && restarted,
      restarted ? '第二轮开始后水果再次得分' : '第二轮没有再看到游戏运行',
    ),
  ]
  return toJudgment(
    checks,
    observationOf(trace, [
      `轮数：${rounds.length}`,
      `开始=1 的时刻：${setsBy(trace, STUDENT, VAR.start).filter((s) => Number(s.value) === 1).map((s) => s.frame).join('、') || '没有'}`,
      `结束时的得分/时间/生命：${fmt(trace.finalVars[VAR.score])}/${fmt(trace.finalVars[VAR.time])}/${fmt(trace.finalVars[VAR.lives])}`,
    ]),
    '说明书完成：四个变量由你的积木复位，规则按顺序说完，游戏真实跑了两轮。',
    '还没通过：看下面哪一项没做到，改一改“说明书”里的积木，再检查一次。',
  )
}

const levels: U4LevelSpec[] = [
  {
    id: 'l1',
    title: '第一关 · 补上开局初值',
    kind: 'apply',
    task: '在“说明书”的绿旗脚本开头补上“得分”和“时间”的初始化。',
    step: '选中“说明书”角色，把“将变量设为”接到绿旗第一块，再把得分设为 0、时间设为 8。',
    question: '先猜一猜：如果得分和时间没有先归零，第二轮开始时会看到什么？',
    hints: [
      '先看绿旗后面已经接了哪些积木，缺的是哪两个变量。',
      '变量“设为”要放在说规则之前，游戏才会从干净的状态开始。',
      '对照第一关的规则：初值应该和变量面板里显示的目标值一致。',
    ],
    starter: starter([setVar(VAR.lives, 3), setVar(VAR.start, 0)]),
    events: SMALL_EVENTS,
    maxFrames: 660,
    judge: judgeL01,
  },
  {
    id: 'l2',
    title: '第二关 · 自己写完整开局',
    kind: 'solo',
    task: '四个变量都由你初始化：得分 0、时间 8、生命 3、开始 0。',
    step: '在绿旗后面依次接四个“将变量设为”，再接上已有的规则台词和点击开始。',
    question: '先猜一猜：四个初始化积木的先后顺序，会影响游戏结果吗？',
    hints: [
      '四个变量是得分、时间、生命、开始；先想清楚每个变量的初值。',
      '初始化要全部放在说规则之前；开始状态最后再处理。',
      '检查变量面板：第 0 帧时每个变量都应该是规则初值。',
    ],
    starter: starter([]),
    events: SMALL_EVENTS,
    maxFrames: 660,
    judge: judgeL01,
  },
  {
    id: 'l3',
    title: '第三关 · 修好写错的初值',
    kind: 'debug',
    task: '初值写错了，游戏跑不起来。先按原样运行找问题，再改正。',
    step: '先直接点“检查我的作品”看真实结果；然后逐个核对四个初值，把错的改成规则初值。',
    question: '先猜一猜：得分从 1 开始、时间从 0 开始，游戏会正常开始吗？',
    hints: [
      '先原样运行一次，看“时间”是不是一开始就满足结束条件。',
      '对照规则：得分应该从 0 开始，时间应该从 8 开始。',
      '只改初值，不要把后面说规则和开始的积木拆掉。',
    ],
    starter: starter([setVar(VAR.score, 1), setVar(VAR.time, 0), setVar(VAR.lives, 3), setVar(VAR.start, 0)]),
    events: SMALL_EVENTS,
    maxFrames: 660,
    judge: judgeL01,
  },
]

export const L01: U4LessonSpec = {
  id: 'G2-U4-L01',
  slug: 'g2-u4-l01',
  title: '游戏规则说明书',
  subtitle: '用变量把一局游戏的开始状态说清楚',
  intro: '同伴第一次玩你的游戏，不看口头解释也能玩明白：规则要写清，得分、时间、生命和开始状态都要在每一轮开始时归位。',
  goals: [
    '说出变量在游戏里保存了什么',
    '用“将变量设为”初始化得分、时间、生命和开始状态',
    '重新开始时让变量真正复位',
    '让说明书里的规则和真实游戏行为一致',
  ],
  brief: '“说明书”角色的绿旗脚本负责一局游戏的开始：先复位变量，再按顺序说规则，最后等你点击后才真正开始。',
  backHref: '/learn',
  guide: {
    title: '真正的开始',
    body: [
      '变量是游戏记住状态的盒子：得分、时间、生命、开始都在里面。',
      '每一次点绿旗都从干净的盒子开始，同伴才能反复试玩。',
      '规则说完、你点击之后，再把“开始”设为 1，游戏才动起来。',
    ],
  },
  levels,
}
