/**
 * G2-U4-L02《设计三种障碍》
 *
 * 猫咪从左边走过石头、小鸟、定时火焰。学生要给“猫咪”写侦测脚本：
 * 碰到每种障碍只触发一次，并广播三条不同的消息，让提示员给出三种
 * 不同反馈。第三关的三条分支都广播同一条消息，是真实的“反馈无差异”
 * 修复任务。
 */

import {
  and,
  broadcast,
  changeVar,
  changeYBy,
  eq,
  flag,
  forever,
  gt,
  hide,
  ifThen,
  say,
  setVar,
  setY,
  show,
  touching,
  varOf,
  wait,
  waitUntil,
  whenBroadcast,
  yPosition,
} from '../shared/project'
import { catWalkerSprite, startGateSprite, VAR } from '../shared/games'
import {
  broadcastsFrom,
  check,
  fmt,
  observationOf,
  quoteList,
  saysFrom,
  toJudgment,
} from '../shared/judge-kit'
import type { BlockNode, ScriptSpec, SpriteSpec } from '../shared/project'
import type { U4LessonSpec, U4LevelSpec } from '../shared/types'

const CAT = '猫咪'
const HINT = '提示员'
const STONE = '石头'
const BIRD = '小鸟'
const FIRE = '火堆'
const TO_STONE = '碰到石头'
const TO_BIRD = '碰到小鸟'
const TO_FIRE = '碰到火堆'
const GUARD = { [STONE]: '石头已碰', [BIRD]: '小鸟已碰', [FIRE]: '火已碰' } as const
const FEEDBACK = {
  [TO_STONE]: '石头挡住啦，下次绕开！',
  [TO_BIRD]: '小鸟飞过，小心躲开！',
  [TO_FIRE]: '火焰好烫，快点跑！',
} as const

function branch(who: string, message: string, guarded = true): BlockNode {
  const guard = GUARD[who as keyof typeof GUARD]
  const go = [setVar(guard, 1), broadcast(message)]
  return ifThen(guarded ? and(eq(varOf(guard), 0), touching(who)) : touching(who), go)
}

function detection(blocks: BlockNode[]): ScriptSpec {
  return {
    x: 0,
    y: 220,
    blocks: [flag(), forever(blocks)],
  }
}

function hintSprite(): SpriteSpec {
  return {
    name: HINT,
    costume: 'sign',
    x: 0,
    y: 130,
    size: 80,
    scripts: (Object.keys(FEEDBACK) as (keyof typeof FEEDBACK)[]).map((message, index) => ({
      x: 0,
      y: index * 160,
      blocks: [whenBroadcast(message), say(FEEDBACK[message]), wait(2), changeVar(VAR.lives, -1)],
    })),
  }
}

function obstacles(): SpriteSpec[] {
  return [
    { name: STONE, costume: 'stone', x: -120, y: 0, scripts: [] },
    {
      name: BIRD,
      costume: 'bird',
      x: -40,
      y: 0,
      scripts: [
        {
          x: 0,
          y: 0,
          blocks: [flag(), forever([changeYBy(1), ifThen(gt(yPosition(), 24), [setY(-24)])])],
        },
      ],
    },
    {
      name: FIRE,
      costume: 'fire',
      x: 60,
      y: 0,
      visible: false,
      scripts: [
        {
          x: 0,
          y: 0,
          blocks: [flag(), hide(), waitUntil(eq(varOf(VAR.start), 1)), wait(4), show(), wait(1), hide()],
        },
      ],
    },
  ]
}

function startSprite(): SpriteSpec {
  const base = startGateSprite(2)
  return {
    ...base,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [
          flag(),
          setVar(VAR.start, 0),
          setVar('石头已碰', 0),
          setVar('小鸟已碰', 0),
          setVar('火已碰', 0),
          wait(2),
          setVar(VAR.start, 1),
        ],
      },
    ],
  }
}

function starter(blocks: BlockNode[]) {
  return {
    agent: 'KidsCoding G2-U4-L02',
    stageCostume: 'backdrop' as const,
    variables: [
      { name: VAR.start, value: 0 },
      { name: VAR.lives, value: 3 },
      { name: '石头已碰', value: 0 },
      { name: '小鸟已碰', value: 0 },
      { name: '火已碰', value: 0 },
    ],
    stageScripts: [],
    sprites: [
      catWalkerSprite([detection(blocks)]),
      ...obstacles(),
      hintSprite(),
      startSprite(),
    ],
  }
}

function judgeL02(trace: Parameters<U4LevelSpec['judge']>[0]) {
  const sent = broadcastsFrom(trace, CAT)
  const names = sent.map((s) => s.name)
  const expectedOrder = [TO_STONE, TO_BIRD, TO_FIRE]
  const exactlyOnce =
    names.length === 3 && expectedOrder.every((name) => names.filter((n) => n === name).length === 1)
  const orderOk =
    exactlyOnce && expectedOrder.every((name, index) => names[index] === name)
  const feedback = saysFrom(trace, HINT)
  const lines = feedback.map((s) => s.text)
  const lives = trace.varChanges.filter((c) => c.target === HINT && c.varName === VAR.lives)
  const guards = expectedOrder.map((_, index) => Object.values(GUARD)[index])
  const guardOk = guards.every((name) => Number(trace.finalVars[name]) === 1)
  const cat = trace.finalTargets.find((t) => t.name === CAT && !t.isClone)
  const checks = [
    check(
      'cat-crossed',
      'stage',
      '猫咪真实走过三种障碍的位置',
      !!cat && cat.x >= 100,
      cat ? `猫咪最后停在 x=${Math.round(cat.x)}` : '作品里找不到“猫咪”角色',
    ),
    check(
      'three-broadcasts',
      'task',
      '三种障碍各触发一次，并且按石头、小鸟、火焰的顺序',
      orderOk,
      orderOk
        ? `按顺序触发：${expectedOrder.join(' → ')}`
        : `真实广播：${names.length > 0 ? names.join(' → ') : '（没有）'}；要求每种恰好一次`,
    ),
    check(
      'distinct-feedback',
      'task',
      '提示员给出三条不同的反馈',
      lines.length === 3 && new Set(lines).size === 3,
      lines.length === 0 ? '没有看到任何提示' : `真实反馈：${quoteList(lines)}`,
    ),
    check(
      'lives-three',
      'task',
      '三种障碍各扣一条命，且只扣一次',
      lives.length === 3 && lives.every((l) => l.by === -1),
      `提示员扣命 ${lives.length} 次，结束生命=${fmt(trace.finalVars[VAR.lives])}`,
    ),
    check(
      'guards',
      'knowledge',
      '用变量记住“已经碰过”，每种障碍只触发一次',
      guardOk,
      guardOk
        ? '三个状态变量都真实变为 1'
        : `状态变量：${guards.map((g) => `${g}=${fmt(trace.finalVars[g])}`).join('、')}`,
    ),
  ]
  return toJudgment(
    checks,
    observationOf(trace, [
      `猫咪触发的广播：${names.join(' → ') || '没有'}`,
      `提示员的反馈：${lines.join(' / ') || '没有'}`,
      `生命变化：${lives.map((l) => `${l.by}@${l.frame}`).join('、') || '没有'}`,
    ]),
    '三种障碍都有了自己的触发条件和反馈，猫咪每碰一种只提醒一次。',
    '还没通过：先原样运行看看三条分支是不是都真的触发了，再对照提示改一改。',
  )
}

const levels: U4LevelSpec[] = [
  {
    id: 'l1',
    title: '第一关 · 补上两种障碍',
    kind: 'apply',
    task: '石头已经会触发提示了。给小鸟和火焰各补一条“如果碰到……就……”分支。',
    step: '选中“猫咪”，在已有的重复执行里再接两条“如果”，条件用“碰到 小鸟 / 火堆”，别忘了先把对应的“已碰”设为 0 再广播。',
    question: '先猜一猜：如果“如果碰到”里少了记录状态的变量，会发生什么？',
    hints: [
      '看已有的石头分支怎样同时做两件事：先记录，再广播。',
      '小鸟和火焰各用一条“如果”，条件分别选“碰到 小鸟”和“碰到 火堆”。',
      '每条分支里都要把自己的“已碰”变量设为 1，才会只提醒一次。',
    ],
    starter: starter([branch(STONE, TO_STONE)]),
    maxFrames: 320,
    judge: judgeL02,
  },
  {
    id: 'l2',
    title: '第二关 · 自己设计三种障碍',
    kind: 'solo',
    task: '三种障碍的侦测都由你来接：石头、小鸟、火焰各触发一次不同提示。',
    step: '在“猫咪”的重复执行里放三条“如果”，每条先判断“已碰 = 0”，再记录并广播不同的消息。',
    question: '先猜一猜：三条广播如果都叫同一个名字，提示员会说出几种话？',
    hints: [
      '三条分支的结构相同，区别是障碍、状态变量和广播消息。',
      '消息名要和提示员能收到的三条对上：石头、小鸟、火堆各一条。',
      '把“已碰设为 1”放在广播之前，同一种障碍就不会连续触发。',
    ],
    starter: starter([]),
    maxFrames: 320,
    judge: judgeL02,
  },
  {
    id: 'l3',
    title: '第三关 · 修复没有区别的反馈',
    kind: 'debug',
    task: '三种障碍现在说同样的话。先原样运行，再让每种障碍触发自己的提示。',
    step: '先点检查看真实结果，再逐条把分支的广播消息改成三种不同名字，并补上“已碰”判断。',
    question: '先猜一猜：三条分支都广播“碰到石头”，提示员会重复几次？',
    hints: [
      '先看每条分支广播的消息名，是不是三条都一模一样。',
      '石头、小鸟、火堆应该各有一条自己的消息，提示员才分得清。',
      '改消息名的同时检查“已碰”状态，否则同一种障碍会连说很多次。',
    ],
    starter: starter([
      branch(STONE, TO_STONE, false),
      branch(BIRD, TO_STONE, false),
      branch(FIRE, TO_STONE, false),
    ]),
    maxFrames: 320,
    judge: judgeL02,
  },
]

export const L02: U4LessonSpec = {
  id: 'G2-U4-L02',
  slug: 'g2-u4-l02',
  title: '设计三种障碍',
  subtitle: '让每种障碍都有不同的触发与反馈',
  intro: '猫咪闯关会遇到石头、小鸟和定时火焰。每种障碍都要有清楚的判断和不一样的提示，玩家才知道自己碰到了什么。',
  goals: [
    '用“碰到”条件判断三种不同的障碍',
    '用变量记住障碍是否已经触发',
    '用不同的广播让提示员给出不同反馈',
    '发现并修复“三种障碍反馈一样”的问题',
  ],
  brief: '“猫咪”一边向右走，一边检查自己碰到了什么。三种障碍各有一次触发机会，提示员收到三条不同广播后说三种不同的话。',
  backHref: '/learn',
  guide: {
    title: '一次就好',
    body: [
      '碰到障碍会持续很多帧；用“已碰”变量挡住重复触发。',
      '广播是给其他角色听的消息，名字不同，反应才能不同。',
      '先让猫咪走完全程，再看提示员的记录判断哪里出了问题。',
    ],
  },
  levels,
}
