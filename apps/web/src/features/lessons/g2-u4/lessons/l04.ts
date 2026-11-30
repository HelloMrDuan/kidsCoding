/**
 * G2-U4-L04《给游戏加难度》
 *
 * 得分到 3 时进入第二关：关卡变量变为 2，速度变量从 6 提到 12。
 * 水果真实按“速度”下落，判定直接比对 VM 里每一次 change y 的参数，
 * 不靠读积木文字。第三关是“升级后速度没变”的真实修复任务。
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
  multiply,
  repeat,
  setVar,
  setY,
  show,
  varOf,
  wait,
  waitUntil,
} from '../shared/project'
import { startGateSprite, VAR } from '../shared/games'
import {
  broadcastsFrom,
  check,
  fmt,
  observationOf,
  setsBy,
  toJudgment,
} from '../shared/judge-kit'
import type { BlockNode, SpriteSpec } from '../shared/project'
import type { U4LessonSpec, U4LevelSpec } from '../shared/types'

const MANAGER = '关卡管理员'

function driver(): BlockNode[] {
  return [
    flag(),
    waitUntil(eq(varOf(VAR.start), 1)),
    repeat(4, [wait(0.8), changeVar(VAR.score, 1)]),
  ]
}

function faller(): SpriteSpec {
  return {
    name: '水果',
    costume: 'fruit',
    x: 0,
    y: 170,
    scripts: [
      {
        x: 0,
        y: 0,
        blocks: [
          flag(),
          waitUntil(eq(varOf(VAR.start), 1)),
          forever([
            setY(170),
            show(),
            repeat(60, [changeYBy(multiply(-1, varOf(VAR.speed)))]),
            hide(),
            wait(0.2),
          ]),
        ],
      },
    ],
  }
}

function manager(blocks: BlockNode[], withInit = true): SpriteSpec {
  const body: BlockNode[] = withInit
    ? [flag(), setVar(VAR.level, 1), setVar(VAR.speed, 6), ...blocks]
    : [flag(), ...blocks]
  return {
    name: MANAGER,
    costume: 'sign',
    x: -205,
    y: 130,
    size: 60,
    scripts: [{ x: 0, y: 0, blocks: body }],
  }
}

function transition(level: number, speed: number | null, message: boolean): BlockNode {
  const go: BlockNode[] = [setVar(VAR.level, level)]
  if (speed !== null) go.push(setVar(VAR.speed, speed))
  if (message) go.push(broadcast('第二关'))
  return ifThen(and(gt(varOf(VAR.score), 2), eq(varOf(VAR.level), 1)), go)
}

function starter(student: SpriteSpec) {
  return {
    agent: 'KidsCoding G2-U4-L04',
    stageCostume: 'backdrop' as const,
    variables: [
      { name: VAR.score, value: 0 },
      { name: VAR.start, value: 0 },
      { name: VAR.level, value: 1 },
      { name: VAR.speed, value: 6 },
    ],
    monitors: [VAR.score, VAR.level, VAR.speed],
    stageScripts: [{ x: 400, y: 0, blocks: driver() }],
    sprites: [student, faller(), startGateSprite(1)],
  }
}

function judgeL04(trace: Parameters<U4LevelSpec['judge']>[0]) {
  const fall = trace.motions.filter((m) => m.target === '水果' && m.op === 'changeyby')
  const levelSet = setsBy(trace, MANAGER, VAR.level)
  const changeFrame = levelSet.find((s) => Number(s.value) === 2)?.frame ?? Infinity
  const before = fall.filter((m) => m.frame <= changeFrame)
  const after = fall.filter((m) => m.frame > changeFrame)
  const hadSlow = before.some((m) => Math.round(m.arg) === -6)
  const hadFast = after.some((m) => Math.round(m.arg) === -12)
  const broadcasts = broadcastsFrom(trace, MANAGER)
  const speedSets = setsBy(trace, MANAGER, VAR.speed)
  const checks = [
    check(
      'engine-score',
      'stage',
      '真实游戏把得分推到 3 以上',
      trace.varChanges.some((c) => c.varName === VAR.score && c.target === 'Stage'),
      `结束时得分=${fmt(trace.finalVars[VAR.score])}`,
    ),
    check(
      'level-two',
      'task',
      '得分到 3 后关卡变量变成 2，速度变成 12',
      Number(trace.finalVars[VAR.level]) === 2 && Number(trace.finalVars[VAR.speed]) === 12,
      `结束时关卡=${fmt(trace.finalVars[VAR.level])}、速度=${fmt(trace.finalVars[VAR.speed])}`,
    ),
    check(
      'broadcast',
      'task',
      '进入第二关时广播一次“第二关”',
      broadcasts.length === 1 && broadcasts[0].name === '第二关',
      `关卡管理员广播：${broadcasts.map((b) => b.name).join(' → ') || '没有'}`,
    ),
    check(
      'real-slow',
      'stage',
      '第一关水果真实按速度 6 下落',
      hadSlow,
      hadSlow ? `第一关真实下落参数：${[...new Set(before.map((m) => Math.round(m.arg)))].join('、')}` : '第一关没有看到 -6 步的下落',
    ),
    check(
      'real-fast',
      'knowledge',
      '第二关水果真实按速度 12 下落，确实更快',
      hadFast,
      hadFast
        ? `第二关真实下落参数：${[...new Set(after.map((m) => Math.round(m.arg)))].join('、')}`
        : '第二关没有看到 -12 步的下落；只改积木文字不算通过',
    ),
    check(
      'authored',
      'knowledge',
      '关卡和速度由“关卡管理员”的积木设置',
      speedSets.some((s) => Number(s.value) === 12) && levelSet.some((s) => Number(s.value) === 2),
      `关卡管理员设置速度：${speedSets.map((s) => fmt(s.value)).join('、') || '没有'}；设置关卡：${levelSet.map((s) => fmt(s.value)).join('、') || '没有'}`,
    ),
  ]
  return toJudgment(
    checks,
    observationOf(trace, [
      `关卡变化帧：${changeFrame === Infinity ? '没有' : changeFrame}`,
      `水果真实下落参数（前→后）：${[...new Set(fall.map((m) => Math.round(m.arg)))].join('、') || '没有'}`,
      `广播：${broadcasts.map((b) => b.name).join('、') || '没有'}`,
    ]),
    '第二关真的更快了：关卡和速度一起变化，水果的真实步长从 6 变成 12。',
    '还没通过：先看关卡和速度两个变量，再看水果的真实下落步长有没有变。',
  )
}

const levels: U4LevelSpec[] = [
  {
    id: 'l1',
    title: '第一关 · 让速度真的变快',
    kind: 'apply',
    task: '进入第二关的广播和关卡变量已经有了，补上速度的变化。',
    step: '在“关卡管理员”的“如果”分支里，广播前加一块“将速度设为 12”。',
    question: '先猜一猜：只把关卡改成 2、不改速度，水果会变快吗？',
    hints: [
      '先看进入第二关的分支里已经改了哪个变量，还缺哪个。',
      '水果的下落积木用的是“速度”变量，不是关卡变量。',
      '第一关速度是 6；第二关要让它更大，例如 12。',
    ],
    starter: starter(manager([forever([transition(2, null, true)])])),
    maxFrames: 340,
    judge: judgeL04,
  },
  {
    id: 'l2',
    title: '第二关 · 自己写升级规则',
    kind: 'solo',
    task: '第一关速度是 6。得分到 3 时进入第二关，把关卡和速度都升级。',
    step: '在“关卡管理员”的绿旗脚本里加重复执行：如果得分 > 2 且关卡 = 1，就把关卡设为 2、速度设为 12，并广播“第二关”。',
    question: '先猜一猜：升级条件放在绿旗脚本里，水果的下落会立刻变快吗？',
    hints: [
      '初始状态：关卡 1、速度 6，这两块已经在脚本开头。',
      '升级判断要放在“重复执行”里，才能一直检查得分。',
      '广播“第二关”让其他角色知道升级了；变量才是水果真正读取的。',
    ],
    starter: starter(manager([])),
    maxFrames: 340,
    judge: judgeL04,
  },
  {
    id: 'l3',
    title: '第三关 · 修复没有生效的升级',
    kind: 'debug',
    task: '升级后水果没有变快，也没有广播。先原样运行，再修好这两处。',
    step: '先点检查看真实结果，再核对速度的值和广播有没有发出去。',
    question: '先猜一猜：速度被设成 2，水果会比第一关快还是慢？',
    hints: [
      '先看第二关分支把速度设成了多少，再和第一关的 6 比一比。',
      '升级后还要让其他角色知道，检查广播积木有没有接上。',
      '速度要大于 6；广播名字要和之前约定的一致。',
    ],
    starter: starter(manager([forever([transition(2, 2, false)])])),
    maxFrames: 340,
    judge: judgeL04,
  },
]

export const L04: U4LessonSpec = {
  id: 'G2-U4-L04',
  slug: 'g2-u4-l04',
  title: '给游戏加难度',
  subtitle: '用关卡变量让第二关真的更难',
  intro: '同一个关卡玩三次就腻了。设计师要让得分到 3 后进入第二关，水果落得更快，并且让其他角色知道升级发生了。',
  goals: [
    '理解关卡变量与速度变量的分工',
    '用条件判断在合适的时机升级',
    '让水果真实读取速度变量',
    '发现并修复“升级没有生效”的问题',
  ],
  brief: '得分到 3 时，“关卡管理员”把关卡设为 2、速度设为 12，并广播“第二关”。水果下落时读取的是速度变量。',
  backHref: '/learn',
  guide: {
    title: '变量驱动难度',
    body: [
      '关卡记住现在第几关，速度决定水果每帧下落多少。',
      '升级要有条件，不然一开局就变难。',
      '判定看真实运行：水果每一步的落点参数变了，才算真的变快。',
    ],
  },
  levels,
}
