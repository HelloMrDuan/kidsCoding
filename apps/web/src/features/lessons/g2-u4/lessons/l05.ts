/**
 * G2-U4-L05《试玩记录与修复》
 *
 * 真实的“重开后保留旧分数和旧计时”缺陷：开始按钮脚本漏了两处初始化。
 * 第一关要求孩子先原样运行、把复现步骤写进试玩记录；第二关修好初始化；
 * 第三关的初值本身写错，要求按规则值修正后做两轮回归。
 */

import {
  changeVar,
  eq,
  flag,
  mouseDown,
  repeat,
  say,
  setVar,
  varOf,
  wait,
  waitUntil,
} from '../shared/project'
import { timerScript, VAR } from '../shared/games'
import {
  check,
  fmt,
  observationOf,
  resetComplete,
  roundsOf,
  setsBy,
  toJudgment,
} from '../shared/judge-kit'
import { formComplete, FORMS } from '../shared/forms'
import type { BlockNode } from '../shared/project'
import type { U4LessonSpec, U4LevelSpec } from '../shared/types'

const BUTTON = '开始按钮'
const TIME_LIMIT = 6

const EVENTS = [
  { frame: 20, type: 'mouse' as const, down: true },
  { frame: 24, type: 'mouse' as const, down: false },
  { frame: 330, type: 'flag' as const },
  { frame: 350, type: 'mouse' as const, down: true },
  { frame: 354, type: 'mouse' as const, down: false },
]

function studentScript(resets: BlockNode[]): BlockNode[] {
  return [
    flag(),
    ...resets,
    say('点一下开始按钮'),
    waitUntil(mouseDown()),
    setVar(VAR.start, 1),
  ]
}

function starter(resets: BlockNode[]) {
  return {
    agent: 'KidsCoding G2-U4-L05',
    stageCostume: 'backdrop' as const,
    variables: [
      { name: VAR.score, value: 0 },
      { name: VAR.time, value: TIME_LIMIT },
      { name: VAR.lives, value: 3 },
      { name: VAR.start, value: 0 },
    ],
    monitors: [VAR.score, VAR.time, VAR.lives],
    stageScripts: [
      timerScript(TIME_LIMIT),
      {
        x: 400,
        y: 240,
        blocks: [
          flag(),
          waitUntil(eq(varOf(VAR.start), 1)),
          repeat(4, [wait(0.4), changeVar(VAR.score, 1)]),
        ],
      },
    ],
    sprites: [
      {
        name: BUTTON,
        costume: 'sign' as const,
        x: -190,
        y: 130,
        size: 70,
        scripts: [{ x: 0, y: 0, blocks: studentScript(resets) }],
      },
    ],
  }
}

const EXPECTED = { 得分: 0, 时间: TIME_LIMIT, 生命: 3, 开始: 0 }

function scoreChangesIn(trace: Parameters<U4LevelSpec['judge']>[0], start: number, end: number) {
  return trace.varChanges.filter(
    (c) => c.varName === VAR.score && c.target === 'Stage' && c.frame >= start && c.frame < end,
  )
}

function judgeReproduce(trace: Parameters<U4LevelSpec['judge']>[0], context: Parameters<U4LevelSpec['judge']>[1]) {
  const missingForm = formComplete('testRecord', context.form)
  const rounds = roundsOf(trace)
  const round1 = rounds[0]
  const round2 = rounds[1]
  const r2 = round2 ? resetComplete(trace, BUTTON, round2, EXPECTED) : null
  const bugVisible =
    !!r2 && !r2.ok && r2.missing.some((m) => m.startsWith('得分')) && r2.missing.some((m) => m.startsWith('时间'))
  const checks = [
    check(
      'record',
      'task',
      '试玩记录写了复现步骤、预期和实际',
      missingForm.length === 0,
      missingForm.length === 0 ? FORMS.testRecord.map((f) => f.label).join('、') + ' 都已填写' : `还没写：${missingForm.join('、')}`,
    ),
    check(
      'two-rounds',
      'stage',
      '真的玩了第一轮，又点绿旗重新开始了一轮',
      rounds.length >= 2,
      `真实轮数：${rounds.length}`,
    ),
    check(
      'first-round-ran',
      'stage',
      '第一轮游戏真实运行并加了分',
      !!round1 && scoreChangesIn(trace, round1.start, round1.end).length > 0,
      round1 ? `第一轮得分变化 ${scoreChangesIn(trace, round1.start, round1.end).length} 次` : '没有第一轮记录',
    ),
    check(
      'bug-reproduced',
      'knowledge',
      '第二轮开始前，得分和时间没有复位（问题被复现）',
      bugVisible,
      bugVisible
        ? `第二轮缺少：${r2?.missing.join('、')}——旧值被带进了新一轮`
        : '没有复现出旧值残留：如果已经改过积木，请点“恢复初始”再原样检查一次',
    ),
  ]
  return toJudgment(
    checks,
    observationOf(trace, [
      `真实轮数：${rounds.length}`,
      `第二轮开始时开始按钮脚本设置的初值：${r2?.detail ?? '没有第二轮'}`,
      `结束得分/时间：${fmt(trace.finalVars[VAR.score])}/${fmt(trace.finalVars[VAR.time])}`,
    ]),
    '你复现并记录了这个缺陷：重新开始时，旧的得分和时间没有被复位。',
    '还没通过：先在记录表里写清楚看到的现象，再原样检查一次；不要急着改积木。',
  )
}

function judgeFixed(trace: Parameters<U4LevelSpec['judge']>[0]) {
  const rounds = roundsOf(trace)
  const resets = rounds.map((round) => resetComplete(trace, BUTTON, round, EXPECTED))
  const both = rounds.length >= 2
  const ranAgain =
    both &&
    scoreChangesIn(trace, rounds[0].start, rounds[0].end).length > 0 &&
    scoreChangesIn(trace, rounds[1].start, rounds[1].end).length > 0
  const checks = [
    check(
      'two-rounds',
      'stage',
      '两轮都真实运行了',
      both && ranAgain,
      `真实轮数：${rounds.length}；两轮都加过分：${ranAgain ? '是' : '否'}`,
    ),
    check(
      'reset-round-1',
      'task',
      '第一轮四个变量复位到规则初值',
      resets[0]?.ok === true,
      resets[0]?.detail ?? '没有第一轮记录',
    ),
    check(
      'reset-round-2',
      'task',
      '重新开始后四个变量再次复位，旧分数和旧计时没有留下',
      resets[1]?.ok === true,
      resets[1]?.detail ?? '没有第二轮记录',
    ),
    check(
      'authored',
      'knowledge',
      '复位来自“开始按钮”里你写的积木',
      setsBy(trace, BUTTON, VAR.score).some((s) => Number(s.value) === 0) &&
        setsBy(trace, BUTTON, VAR.time).some((s) => Number(s.value) === TIME_LIMIT),
      `开始按钮设置得分 ${setsBy(trace, BUTTON, VAR.score).map((s) => fmt(s.value)).join('、') || '没有'}；设置时间 ${setsBy(trace, BUTTON, VAR.time).map((s) => fmt(s.value)).join('、') || '没有'}`,
    ),
  ]
  return toJudgment(
    checks,
    observationOf(trace, [
      `真实轮数：${rounds.length}`,
      `复位记录：${resets.map((r) => r.detail).join('；') || '没有'}`,
      `结束时得分/时间：${fmt(trace.finalVars[VAR.score])}/${fmt(trace.finalVars[VAR.time])}`,
    ]),
    '修好了：两轮开始时得分归 0、时间回到 6、生命回到 3、开始归 0。',
    '还没通过：对照检查记录，看看第二轮开始前哪一个变量还没有复位。',
  )
}

const levels: U4LevelSpec[] = [
  {
    id: 'l1',
    title: '第一关 · 复现并记录问题',
    kind: 'debug',
    task: '先不要改积木：原样检查一次，把看到的现象写进试玩记录。',
    step: '先填好右侧的复现步骤、预期、实际；再直接点“检查我的作品”，看第二轮的得分和时间。',
    question: '先猜一猜：第二次点绿旗后，得分会从 0 开始吗？',
    hints: [
      '记录表写的是你看到的事实，不是正确答案。',
      '看检查结果里“第二轮复位”缺了哪两个变量。',
      '这一关不要求修好；先如实记录，下一关再动手。',
    ],
    starter: starter([setVar(VAR.lives, 3), setVar(VAR.start, 0)]),
    events: EVENTS,
    maxFrames: 640,
    form: 'testRecord',
    judge: judgeReproduce,
  },
  {
    id: 'l2',
    title: '第二关 · 修好初始化',
    kind: 'apply',
    task: '把漏掉的得分和时间初始化补进开始按钮脚本。',
    step: '在“开始按钮”的绿旗脚本开头加“将得分设为 0”和“将时间设为 6”，再检查两轮。',
    question: '先猜一猜：初始化放在说“点一下开始按钮”之前还是之后，有区别吗？',
    hints: [
      '对照规则：得分从 0 开始，时间从 6 开始。',
      '两块初始化要和其他复位一起，在点击开始之前完成。',
      '第二轮开始前再点一次检查，看四个变量是不是都回来了。',
    ],
    starter: starter([setVar(VAR.lives, 3), setVar(VAR.start, 0)]),
    events: EVENTS,
    maxFrames: 640,
    judge: judgeFixed,
  },
  {
    id: 'l3',
    title: '第三关 · 修正错误初值',
    kind: 'solo',
    task: '四个变量都设置了，但初值写错。改正后做两轮回归测试。',
    step: '先原样检查，再对照规则把得分、时间、生命、开始的初值逐个改对。',
    question: '先猜一猜：得分从 1 开始，看起来像不像上一轮留下来的分数？',
    hints: [
      '逐块核对“将变量设为”后面的数字，不要一次全改。',
      '规则初值：得分 0、时间 6、生命 3、开始 0。',
      '改完再检查一次；两轮都通过才算修好。',
    ],
    starter: starter([
      setVar(VAR.score, 1),
      setVar(VAR.time, 0),
      setVar(VAR.lives, 3),
      setVar(VAR.start, 0),
    ]),
    events: EVENTS,
    maxFrames: 640,
    judge: judgeFixed,
  },
]

export const L05: U4LessonSpec = {
  id: 'G2-U4-L05',
  slug: 'g2-u4-l05',
  title: '试玩记录与修复',
  subtitle: '先复现问题，再修好初始化，最后回归测试',
  intro: '测试员发现：重新开始后，分数没有清零。好的修复不是猜，而是先记录复现步骤，再找出漏掉的初始化，最后用两轮运行验证。',
  goals: [
    '把看到的问题写成可复现的步骤',
    '找出漏掉的变量初始化',
    '把复位积木放在开始之前',
    '用两轮运行完成回归测试',
  ],
  brief: '“开始按钮”负责每一轮的复位和开始。第一关先原样复现并记录，第二关修好，第三关改正写错的初值。',
  backHref: '/learn',
  guide: {
    title: '测试员的顺序',
    body: [
      '先复现：不改积木，记录看到的现象。',
      '再修复：把所有初始变量放回开始事件下。',
      '最后回归：重新开始两次，确认旧值没有留下。',
    ],
  },
  levels,
}
