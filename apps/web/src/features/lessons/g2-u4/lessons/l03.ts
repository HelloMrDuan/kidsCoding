/**
 * G2-U4-L03《制作胜负提示》
 *
 * 真实游戏驱动两轮：第一轮生命先归零、第二轮得分先到目标。学生给
 * “裁判”写胜负判断：得分到 5 广播胜利，生命到 0 广播失败；用“状态”
 * 变量保证每一轮只出现一个结局。第三关是“胜利和失败同时出现”的
 * 真实修复任务。
 */

import {
  and,
  broadcast,
  changeVar,
  eq,
  flag,
  forever,
  gt,
  ifElse,
  ifThen,
  lt,
  repeat,
  setVar,
  varOf,
  wait,
} from '../shared/project'
import {
  captionSprite,
  LOSE_CAPTION,
  VAR,
  WIN_CAPTION,
} from '../shared/games'
import {
  broadcastsFrom,
  check,
  fmt,
  observationOf,
  roundsOf,
  saysFrom,
  setsBy,
  toJudgment,
  type Round,
} from '../shared/judge-kit'
import type { BlockNode, SpriteSpec } from '../shared/project'
import type { U4LessonSpec, U4LevelSpec } from '../shared/types'

const REF = '裁判'
const SUBTITLE = '字幕员'
const WIN = '胜利'
const LOSE = '失败'

const loseFirst: BlockNode[] = [
  repeat(4, [wait(0.5), changeVar(VAR.lives, -1)]),
  repeat(5, [wait(0.4), changeVar(VAR.score, 1)]),
]
const winFirst: BlockNode[] = [
  repeat(5, [wait(0.5), changeVar(VAR.score, 1)]),
  repeat(4, [wait(0.4), changeVar(VAR.lives, -1)]),
]

function driver(): BlockNode[] {
  return [
    flag(),
    changeVar('轮次', 1),
    setVar(VAR.score, 0),
    setVar(VAR.lives, 3),
    setVar(VAR.status, 0),
    setVar(VAR.start, 0),
    wait(1),
    setVar(VAR.start, 1),
    ifElse(eq(varOf('轮次'), 1), loseFirst, winFirst),
  ]
}

function winBranch(guarded: boolean, setStatus: boolean): BlockNode {
  const condition = guarded ? and(gt(varOf(VAR.score), 4), eq(varOf(VAR.status), 0)) : gt(varOf(VAR.score), 4)
  return ifThen(condition, [...(setStatus ? [setVar(VAR.status, 1)] : []), broadcast(WIN)])
}

function loseBranch(guarded: boolean, setStatus: boolean): BlockNode {
  const condition = guarded ? and(lt(varOf(VAR.lives), 1), eq(varOf(VAR.status), 0)) : lt(varOf(VAR.lives), 1)
  return ifThen(condition, [...(setStatus ? [setVar(VAR.status, 2)] : []), broadcast(LOSE)])
}

function referee(blocks: BlockNode[]): SpriteSpec {
  return {
    name: REF,
    costume: 'star',
    x: -210,
    y: 130,
    size: 60,
    scripts: [{ x: 0, y: 0, blocks: [flag(), forever(blocks)] }],
  }
}

function starter(blocks: BlockNode[]) {
  return {
    agent: 'KidsCoding G2-U4-L03',
    stageCostume: 'backdrop' as const,
    variables: [
      { name: VAR.score, value: 0 },
      { name: VAR.lives, value: 3 },
      { name: VAR.status, value: 0 },
      { name: VAR.start, value: 0 },
      { name: '轮次', value: 0 },
    ],
    monitors: [VAR.score, VAR.lives, VAR.status],
    stageScripts: [{ x: 400, y: 0, blocks: driver() }],
    sprites: [referee(blocks), captionSprite()],
  }
}

type Expectation = { name: string; caption: string; status: number; round: Round }

function expectedRounds(trace: Parameters<U4LevelSpec['judge']>[0]): Expectation[] {
  const rounds = roundsOf(trace)
  const spec = [
    { name: LOSE, caption: LOSE_CAPTION, status: 2 },
    { name: WIN, caption: WIN_CAPTION, status: 1 },
  ]
  return spec.map((item, index) => ({ ...item, round: rounds[index] ?? { index: index + 1, start: 0, end: 0 } }))
}

function judgeL03(trace: Parameters<U4LevelSpec['judge']>[0]) {
  const found = expectedRounds(trace)
  const twoRounds = found.every((item) => item.round.end > item.round.start)
  const checkRound = (item: Expectation) => {
    const sent = broadcastsFrom(trace, REF).filter(
      (b) => b.frame >= item.round.start && b.frame < item.round.end,
    )
    const names = sent.map((b) => b.name)
    const captions = saysFrom(trace, SUBTITLE)
      .filter((s) => s.frame >= item.round.start && s.frame < item.round.end)
      .map((s) => s.text)
    const statusSets = setsBy(trace, REF, VAR.status).filter(
      (s) => s.frame >= item.round.start && s.frame < item.round.end,
    )
    const oneBroadcast = names.length === 1 && names[0] === item.name
    const oneCaption = captions.length === 1 && captions[0] === item.caption
    const statusOk =
      statusSets.length === 1 && Number(statusSets[0].value) === item.status
    return { names, captions, statusSets, oneBroadcast, oneCaption, statusOk }
  }
  const results = found.map(checkRound)
  const engine = trace.varChanges
  const checks = [
    check(
      'two-rounds',
      'stage',
      '真实游戏跑了两轮：先失败、再胜利',
      twoRounds,
      twoRounds ? '两次点绿旗都真实执行了' : '这次运行里没有完成两轮',
    ),
    check(
      'round-lose',
      'task',
      '第一轮只广播“失败”，字幕只显示失败',
      results[0]?.oneBroadcast === true && results[0]?.oneCaption === true,
      `第一轮广播：${results[0]?.names.join(' → ') || '没有'}；字幕：${results[0]?.captions.join(' / ') || '没有'}`,
    ),
    check(
      'round-win',
      'task',
      '第二轮只广播“胜利”，字幕只显示胜利',
      results[1]?.oneBroadcast === true && results[1]?.oneCaption === true,
      `第二轮广播：${results[1]?.names.join(' → ') || '没有'}；字幕：${results[1]?.captions.join(' / ') || '没有'}`,
    ),
    check(
      'status-unique',
      'knowledge',
      '每一轮都用“状态”记下唯一结局，并且由你的裁判脚本设置',
      results[0]?.statusOk === true && results[1]?.statusOk === true,
      `第一轮状态设置：${results[0]?.statusSets.map((s) => fmt(s.value)).join('、') || '没有'}；第二轮：${results[1]?.statusSets.map((s) => fmt(s.value)).join('、') || '没有'}`,
    ),
    check(
      'engine-changed',
      'stage',
      '得分和生命确实被真实游戏推动',
      engine.some((c) => c.varName === VAR.score) && engine.some((c) => c.varName === VAR.lives),
      `得分变化 ${engine.filter((c) => c.varName === VAR.score).length} 次，生命变化 ${engine.filter((c) => c.varName === VAR.lives).length} 次`,
    ),
  ]
  return toJudgment(
    checks,
    observationOf(trace, [
      `第一轮广播 ${results[0]?.names.join(' → ') || '没有'}`,
      `第二轮广播 ${results[1]?.names.join(' → ') || '没有'}`,
      `结束时状态=${fmt(trace.finalVars[VAR.status])}`,
    ]),
    '两轮都只出现了一个结局，广播、字幕和状态互相对得上。',
    '还没通过：先看每一轮的广播和字幕，再检查状态变量是不是只设置了一次。',
  )
}

const levels: U4LevelSpec[] = [
  {
    id: 'l1',
    title: '第一关 · 补上失败提示',
    kind: 'apply',
    task: '第一轮生命先归零。给裁判补一条“失败”广播。',
    step: '在裁判的重复执行里再接一条“如果 生命 < 1 且 状态 = 0”，先把状态设为 2，再广播“失败”。',
    question: '先猜一猜：第一轮生命先归零，字幕会显示哪一个结局？',
    hints: [
      '已有的胜利分支用了两个条件，失败分支也要检查状态。',
      '生命条件用“生命 < 1”，表示生命已经用完。',
      '状态不是 0 时不要再广播第二种结局。',
    ],
    starter: starter([winBranch(true, true)]),
    events: [{ frame: 300, type: 'flag' }],
    maxFrames: 560,
    judge: judgeL03,
  },
  {
    id: 'l2',
    title: '第二关 · 自己写两种结局',
    kind: 'solo',
    task: '把胜利和失败两个判断都写出来，让两轮各显示一个结局。',
    step: '在裁判的重复执行里放两条“如果”：得分 > 4 广播胜利，生命 < 1 广播失败；两条都先检查状态 = 0。',
    question: '先猜一猜：第一轮失败之后，第二轮还能正常宣布胜利吗？',
    hints: [
      '同一时间只能有一个结局，所以广播前要先看状态。',
      '胜利设状态 1，失败设状态 2；引擎每轮开始会把状态归零。',
      '两轮的状态、广播和字幕要分别对得上。',
    ],
    starter: starter([]),
    events: [{ frame: 300, type: 'flag' }],
    maxFrames: 560,
    judge: judgeL03,
  },
  {
    id: 'l3',
    title: '第三关 · 修复同时出现的结局',
    kind: 'debug',
    task: '现在胜利和失败会一起弹出来。先原样运行，再让每轮只有一个结局。',
    step: '先点检查看真实结果，再给两条广播都加上“状态 = 0”的条件，并在广播前设置唯一的状态值。',
    question: '先猜一猜：生命归零后得分再到 5，屏幕上会看到几条字幕？',
    hints: [
      '先看两条广播前面有没有检查同一个状态变量。',
      '广播前没有设置状态，另一条判断就不知道结局已经定了。',
      '胜利设 1、失败设 2；另一条分支看到状态不是 0 就不要再广播。',
    ],
    starter: starter([winBranch(false, false), loseBranch(false, false)]),
    events: [{ frame: 300, type: 'flag' }],
    maxFrames: 560,
    judge: judgeL03,
  },
]

export const L03: U4LessonSpec = {
  id: 'G2-U4-L03',
  slug: 'g2-u4-l03',
  title: '制作胜负提示',
  subtitle: '一局游戏，只出现一个清楚的结局',
  intro: '玩家最想知道的，是这一局赢了还是输了。裁判要在得分和生命到达条件时广播对应消息，字幕员负责把结局清楚地显示出来。',
  goals: [
    '用变量条件判断胜利与失败',
    '用两条不同广播区分两种结局',
    '用状态变量保证每轮只有一个结局',
    '发现并修复胜负同时出现的问题',
  ],
  brief: '真实游戏会跑两轮：第一轮生命先归零，第二轮得分先到 5。“裁判”负责判断，字幕员负责说出结局。',
  backHref: '/learn',
  guide: {
    title: '结局只能有一个',
    body: [
      '胜利条件是得分到 5，失败条件是生命到 0。',
      '广播前先把状态设成唯一值，另一条分支就不会再抢着宣布结局。',
      '先运行再判断：每一轮的广播、字幕和状态三样要互相对得上。',
    ],
  },
  levels,
}
