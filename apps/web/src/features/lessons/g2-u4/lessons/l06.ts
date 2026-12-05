/**
 * G2-U4-L06《发布个人第一款游戏》
 *
 * 综合验收：同一个作品里，规则说明、变量复位、胜负广播、重开和发布
 * 信息都要成立。真实运行两轮，每轮都必须从干净的变量开始，并且只
 * 宣布一次胜利。
 */

import {
  and,
  broadcast,
  changeVar,
  eq,
  flag,
  forever,
  gt,
  ifThen,
  lt,
  mouseDown,
  repeat,
  say,
  setVar,
  varOf,
  wait,
  waitUntil,
} from '../shared/project'
import { captionSprite, RULE_LINES, VAR, WIN_CAPTION } from '../shared/games'
import {
  broadcastsFrom,
  check,
  fmt,
  observationOf,
  resetComplete,
  roundsOf,
  saysFrom,
  setsBy,
  toJudgment,
} from '../shared/judge-kit'
import { formComplete, FORMS } from '../shared/forms'
import type { BlockNode, SpriteSpec } from '../shared/project'
import type { U4LessonSpec, U4LevelSpec } from '../shared/types'

const PUBLISHER = '发布员'
const SUBTITLE = '字幕员'

const EVENTS = [
  { frame: 20, type: 'mouse' as const, down: true },
  { frame: 24, type: 'mouse' as const, down: false },
  { frame: 380, type: 'flag' as const },
  { frame: 400, type: 'mouse' as const, down: true },
  { frame: 404, type: 'mouse' as const, down: false },
]

function driver(): BlockNode[] {
  return [
    flag(),
    waitUntil(eq(varOf(VAR.start), 1)),
    repeat(5, [wait(0.4), changeVar(VAR.score, 1)]),
    repeat(4, [wait(0.3), changeVar(VAR.lives, -1)]),
  ]
}

function publisher(blocks: BlockNode[]): SpriteSpec {
  return {
    name: PUBLISHER,
    costume: 'star',
    x: -210,
    y: 130,
    size: 60,
    scripts: [{ x: 0, y: 0, blocks }],
  }
}

function refereeLoop(): BlockNode {
  return forever([
    ifThen(and(gt(varOf(VAR.score), 4), eq(varOf(VAR.status), 0)), [
      setVar(VAR.status, 1),
      broadcast('胜利'),
    ]),
    ifThen(and(lt(varOf(VAR.lives), 1), eq(varOf(VAR.status), 0)), [
      setVar(VAR.status, 2),
      broadcast('失败'),
    ]),
  ])
}

function script(resets: BlockNode[], withReferee: boolean): BlockNode[] {
  return [
    flag(),
    ...resets,
    ...RULE_LINES.map((line) => say(line)),
    waitUntil(mouseDown()),
    setVar(VAR.start, 1),
    ...(withReferee ? [refereeLoop()] : []),
  ]
}

function starter(resets: BlockNode[], withReferee: boolean) {
  return {
    agent: 'KidsCoding G2-U4-L06',
    stageCostume: 'backdrop' as const,
    variables: [
      { name: VAR.score, value: 0 },
      { name: VAR.lives, value: 3 },
      { name: VAR.status, value: 0 },
      { name: VAR.start, value: 0 },
    ],
    monitors: [VAR.score, VAR.lives, VAR.status],
    stageScripts: [{ x: 400, y: 0, blocks: driver() }],
    sprites: [publisher(script(resets, withReferee)), captionSprite()],
  }
}

function judgeCapstone(requireForm: boolean) {
  return (trace: Parameters<U4LevelSpec['judge']>[0], context: Parameters<U4LevelSpec['judge']>[1]) => {
    const rounds = roundsOf(trace)
    const expected = { 得分: 0, 生命: 3, 状态: 0, 开始: 0 }
    const resets = rounds.map((round) => resetComplete(trace, PUBLISHER, round, expected))
    const perRound = rounds.map((round) => {
      const sent = broadcastsFrom(trace, PUBLISHER).filter(
        (b) => b.frame >= round.start && b.frame < round.end,
      )
      const captions = saysFrom(trace, SUBTITLE)
        .filter((s) => s.frame >= round.start && s.frame < round.end)
        .map((s) => s.text)
      return { sent, captions }
    })
    const missingForm = requireForm ? formComplete('publish', context.form) : []
    const bothWins =
      rounds.length >= 2 &&
      perRound.every((r) => r.sent.length === 1 && r.sent[0].name === '胜利') &&
      perRound.every((r) => r.captions.length === 1 && r.captions[0] === WIN_CAPTION)
    const scoreRounds = rounds.map((round) =>
      trace.varChanges.filter(
        (c) => c.varName === VAR.score && c.frame >= round.start && c.frame < round.end,
      ),
    )
    const checks = [
      check(
        'two-rounds',
        'stage',
        '游戏完整跑了两轮，每轮都真实加过分',
        rounds.length >= 2 && scoreRounds.every((rows) => rows.length > 0),
        `真实轮数：${rounds.length}；每轮得分变化：${scoreRounds.map((r) => r.length).join(' / ')} 次`,
      ),
      check(
        'reset-both',
        'task',
        '每轮开始前四个变量都复位',
        resets.length >= 2 && resets.every((r) => r.ok),
        resets.map((r) => r.detail).join('；') || '没有复位记录',
      ),
      check(
        'win-once-each-round',
        'task',
        '每轮只宣布一次胜利，字幕也只显示一次',
        bothWins,
        perRound
          .map((r, index) => `第 ${index + 1} 轮广播：${r.sent.map((b) => b.name).join('、') || '没有'}；字幕：${r.captions.join(' / ') || '没有'}`)
          .join('；'),
      ),
      check(
        'status-unique',
        'knowledge',
        '每轮由发布员把状态设为 1，重开后状态能重新使用',
        rounds.length >= 2 &&
          rounds.every((round) =>
            setsBy(trace, PUBLISHER, VAR.status).some(
              (s) => s.frame >= round.start && s.frame < round.end && Number(s.value) === 1,
            ),
          ),
        `状态变化：${setsBy(trace, PUBLISHER, VAR.status).map((s) => `${fmt(s.value)}@${s.frame}`).join('、') || '没有'}`,
      ),
      check(
        'publish-info',
        'task',
        '发布信息写完整：名称、操作、胜利、失败',
        missingForm.length === 0,
        missingForm.length === 0
          ? requireForm
            ? FORMS.publish.map((f) => f.label).join('、') + ' 都已填写'
            : '本关不要求填写发布表'
          : `还没写：${missingForm.join('、')}`,
      ),
    ]
    return toJudgment(
      checks,
      observationOf(trace, [
        `真实轮数：${rounds.length}`,
        `每轮广播：${perRound.map((r) => r.sent.map((b) => b.name).join('、') || '没有').join(' / ')}`,
        `结束时状态=${fmt(trace.finalVars[VAR.status])}、得分=${fmt(trace.finalVars[VAR.score])}`,
      ]),
      '作品可以发布了：完整玩一局、能重开、胜负清楚，发布信息也写完整了。',
      '还没通过：先按“操作、得分、胜负、重玩”逐项看检查结果。',
    )
  }
}

const levels: U4LevelSpec[] = [
  {
    id: 'l1',
    title: '第一关 · 补上胜负裁判',
    kind: 'create',
    task: '开局说明书已经完整。给发布员补上胜利判断，让每轮结束时只宣布一次胜利。',
    step: '在发布员脚本最后加“重复执行”：如果得分 > 4 且状态 = 0，就把状态设为 1 并广播“胜利”。',
    question: '先猜一猜：不加状态判断，胜利广播会发几次？',
    hints: [
      '参照前几课的裁判：先看条件，再设状态，最后广播。',
      '得分目标是 5，所以条件写成“得分 > 4”。',
      '重复执行里要一直检查；状态不是 0 时不再广播。',
    ],
    starter: starter([setVar(VAR.score, 0), setVar(VAR.lives, 3), setVar(VAR.status, 0), setVar(VAR.start, 0)], false),
    events: EVENTS,
    maxFrames: 740,
    judge: judgeCapstone(false),
  },
  {
    id: 'l2',
    title: '第二关 · 修好重开并写发布信息',
    kind: 'apply',
    task: '第二轮没有重新宣布胜利。修好复位，并把发布信息写完整。',
    step: '先检查看第二轮缺了什么；再把得分和状态补进复位；最后填写右侧发布表。',
    question: '先猜一猜：状态上一轮已经是 1，第二轮还会宣布胜利吗？',
    hints: [
      '每一轮开始时，得分和状态都要回到规则初值。',
      '状态回到 0，裁判才会重新判断这一轮的胜负。',
      '发布表要写玩家能照着做的话，不是“很好玩”。',
    ],
    starter: starter([setVar(VAR.lives, 3), setVar(VAR.start, 0)], true),
    events: EVENTS,
    maxFrames: 740,
    form: 'publish',
    judge: judgeCapstone(true),
  },
  {
    id: 'l3',
    title: '第三关 · 发布前最终验收',
    kind: 'solo',
    task: '最后一个缺陷：重开后“开始”没有归零。修好后按操作、得分、胜负、重玩逐项验收。',
    step: '先原样检查，再把“将开始设为 0”补进复位；确认发布表填写完整后做最后一次检查。',
    question: '先猜一猜：开始一直是 1，第二轮的游戏会等你点击再开始吗？',
    hints: [
      '开始状态也要在每一轮开始时复位。',
      '对照检查结果里的第二轮，看看哪个变量没有回到初值。',
      '发布前最后一遍：规则说清、能得分、胜负唯一、能重开。',
    ],
    starter: starter([setVar(VAR.score, 0), setVar(VAR.lives, 3), setVar(VAR.status, 0)], true),
    events: EVENTS,
    maxFrames: 740,
    form: 'publish',
    judge: judgeCapstone(true),
  },
]

export const L06: U4LessonSpec = {
  id: 'G2-U4-L06',
  slug: 'g2-u4-l06',
  title: '发布个人第一款游戏',
  subtitle: '完整、可重开、胜负清楚的游戏才能发布',
  intro: '小小游戏工作室要公开第一款作品。发布前要按操作、得分、胜负、重玩逐项验收，并把玩法说明、测试记录和素材信息整理清楚。',
  goals: [
    '把规则、复位、胜负和重开组合成一个完整作品',
    '保证每一轮都从干净状态开始',
    '写清玩法说明与胜负条件',
    '按验收清单完成发布检查',
  ],
  brief: '“发布员”负责一局的全部流程：复位、说规则、等待点击、判断胜负。真实运行两轮，每轮都要完整、只宣布一次胜利。',
  backHref: '/learn',
  guide: {
    title: '发布前检查',
    body: [
      '操作：玩家按说明就能开始和重开。',
      '得分：玩一局真的能拿到分。',
      '胜负：只出现一个结局，字幕和状态一致。',
      '发布信息：名称、操作、胜利、失败都写清楚。',
    ],
  },
  levels,
}
