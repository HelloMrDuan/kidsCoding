/**
 * G2-U4 真实 VM 运行判定测试（Node + npm 版 scratch-vm）。
 *
 * 与浏览器运行器同构的虚拟时钟、事件注入和原语观测；这里覆盖不依赖
 * 渲染器碰撞的 L03–L06：
 * - 初始缺陷工程在真实执行里确实不能通过；
 * - 按课程意图完成的作品在真实执行里确实通过（不是静态数积木）。
 *
 * L01/L02 的“碰到”依赖真实包围盒，由 Playwright 在真实 Chrome 中验证。
 */

import { describe, expect, it } from 'vitest'

import { L03 } from '../lessons/l03'
import { L04 } from '../lessons/l04'
import { L05 } from '../lessons/l05'
import { L06 } from '../lessons/l06'
import { captionSprite, startGateSprite, timerScript, VAR } from './games'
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
  ifElse,
  ifThen,
  lt,
  mouseDown,
  multiply,
  repeat,
  say,
  setVar,
  setY,
  show,
  varOf,
  wait,
  waitUntil,
} from './project'
import type { BlockNode, ScriptSpec, SpriteSpec } from './project'
import type { U4LessonSpec, U4LevelSpec } from './types'
import { runProjectInNode } from './vm-harness'

function level(lesson: U4LessonSpec, id: string): U4LevelSpec {
  const found = lesson.levels.find((item) => item.id === id)
  if (!found) throw new Error(`${lesson.id} 缺关卡 ${id}`)
  return found
}

async function runLevel(lesson: U4LessonSpec, id: string, form: Record<string, string> = {}) {
  const spec = level(lesson, id)
  const sb3 = await import('./project').then((mod) => mod.buildSb3(spec.starter))
  const trace = await runProjectInNode(sb3, {
    levelId: spec.id,
    events: spec.events,
    maxFrames: spec.maxFrames,
    seed: spec.seed,
  })
  return { trace, judgment: spec.judge(trace, { form }) }
}

const LOSE_FIRST: BlockNode[] = [
  repeat(4, [wait(0.5), changeVar(VAR.lives, -1)]),
  repeat(5, [wait(0.4), changeVar(VAR.score, 1)]),
]
const WIN_FIRST: BlockNode[] = [
  repeat(5, [wait(0.5), changeVar(VAR.score, 1)]),
  repeat(4, [wait(0.4), changeVar(VAR.lives, -1)]),
]

function refereeBranch(condition: BlockNode, status: number, message: string): BlockNode {
  return ifThen(condition, [setVar(VAR.status, status), broadcast(message)])
}

describe('L03 真实运行：胜负提示', () => {
  it('初始工程（只有胜利分支）在真实运行中不能通过', async () => {
    const { trace, judgment } = await runLevel(L03, 'l1')
    expect(trace.endReason).toBe('frameCap')
    expect(trace.varChanges.some((c) => c.varName === '生命')).toBe(true)
    expect(judgment.passed).toBe(false)
    expect(judgment.checks.find((c) => c.id === 'round-lose')?.pass).toBe(false)
  })

  it('两轮守卫裁判在真实运行中通过', async () => {
    const driver: BlockNode[] = [
      flag(),
      changeVar('轮次', 1),
      setVar(VAR.score, 0),
      setVar(VAR.lives, 3),
      setVar(VAR.status, 0),
      setVar(VAR.start, 0),
      wait(1),
      setVar(VAR.start, 1),
      ifElse(eq(varOf('轮次'), 1), LOSE_FIRST, WIN_FIRST),
    ]
    const referee: SpriteSpec = {
      name: '裁判',
      costume: 'star',
      x: -210,
      y: 130,
      size: 60,
      scripts: [
        {
          x: 0,
          y: 0,
          blocks: [
            flag(),
            forever([
              refereeBranch(and(gt(varOf(VAR.score), 4), eq(varOf(VAR.status), 0)), 1, '胜利'),
              refereeBranch(and(lt(varOf(VAR.lives), 1), eq(varOf(VAR.status), 0)), 2, '失败'),
            ]),
          ],
        },
      ],
    }
    const sb3 = await import('./project').then((mod) =>
      mod.buildSb3({
        agent: 'test-L03',
        stageCostume: 'backdrop',
        variables: [
          { name: VAR.score, value: 0 },
          { name: VAR.lives, value: 3 },
          { name: VAR.status, value: 0 },
          { name: VAR.start, value: 0 },
          { name: '轮次', value: 0 },
        ],
        monitors: [VAR.score, VAR.lives, VAR.status],
        stageScripts: [{ x: 400, y: 0, blocks: driver }],
        sprites: [referee, captionSprite()],
      }),
    )
    const trace = await runProjectInNode(sb3, {
      levelId: 'solve',
      events: [{ frame: 300, type: 'flag' }],
      maxFrames: 560,
    })
    const judgment = level(L03, 'l1').judge(trace, { form: {} })
    expect(trace.broadcasts.filter((b) => b.target === '裁判').map((b) => b.name)).toEqual(['失败', '胜利'])
    expect(judgment.passed).toBe(true)
  })
})

describe('L04 真实运行：关卡升级', () => {
  it('修复前的工程（速度 2、无广播）在真实运行中不能通过', async () => {
    const { trace, judgment } = await runLevel(L04, 'l3')
    expect(trace.motions.some((m) => m.op === 'changeyby' && Math.round(m.arg) === -2)).toBe(true)
    expect(judgment.passed).toBe(false)
    expect(judgment.checks.find((c) => c.id === 'real-fast')?.pass).toBe(false)
    expect(judgment.checks.find((c) => c.id === 'broadcast')?.pass).toBe(false)
  })

  it('速度 6→12 的真实升级在运行中通过', async () => {
    const driver: BlockNode[] = [
      flag(),
      waitUntil(eq(varOf(VAR.start), 1)),
      repeat(4, [wait(0.8), changeVar(VAR.score, 1)]),
    ]
    const faller: SpriteSpec = {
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
    const manager: SpriteSpec = {
      name: '关卡管理员',
      costume: 'sign',
      x: -205,
      y: 130,
      size: 60,
      scripts: [
        {
          x: 0,
          y: 0,
          blocks: [
            flag(),
            setVar(VAR.level, 1),
            setVar(VAR.speed, 6),
            forever([
              ifThen(and(gt(varOf(VAR.score), 2), eq(varOf(VAR.level), 1)), [
                setVar(VAR.level, 2),
                setVar(VAR.speed, 12),
                broadcast('第二关'),
              ]),
            ]),
          ],
        },
      ],
    }
    const sb3 = await import('./project').then((mod) =>
      mod.buildSb3({
        agent: 'test-L04',
        stageCostume: 'backdrop',
        variables: [
          { name: VAR.score, value: 0 },
          { name: VAR.start, value: 0 },
          { name: VAR.level, value: 1 },
          { name: VAR.speed, value: 6 },
        ],
        monitors: [VAR.score, VAR.level, VAR.speed],
        stageScripts: [{ x: 400, y: 0, blocks: driver }],
        sprites: [manager, faller, startGateSprite(1)],
      }),
    )
    const trace = await runProjectInNode(sb3, { levelId: 'solve', maxFrames: 340 })
    const judgment = level(L04, 'l1').judge(trace, { form: {} })
    const args = trace.motions.filter((m) => m.target === '水果' && m.op === 'changeyby').map((m) => Math.round(m.arg))
    expect(args).toContain(-6)
    expect(args).toContain(-12)
    expect(Number(trace.finalVars[VAR.level])).toBe(2)
    expect(Number(trace.finalVars[VAR.speed])).toBe(12)
    expect(judgment.passed).toBe(true)
  })
})

describe('L05 真实运行：复现与修复', () => {
  const record = {
    repro: '先玩一轮拿到分数，再点绿旗重新开始。',
    expected: '分数和时间回到初始值。',
    actual: '分数还是上一轮的 4。',
  }

  it('初始缺陷工程真实复现旧值残留，第一关带记录通过', async () => {
    const { trace, judgment } = await runLevel(L05, 'l1', record)
    expect(trace.flags.length).toBe(2)
    expect(judgment.passed).toBe(true)
    expect(judgment.checks.find((c) => c.id === 'bug-reproduced')?.pass).toBe(true)
  })

  it('初始工程在第二关（要求修好）不能通过', async () => {
    const { judgment } = await runLevel(L05, 'l2')
    expect(judgment.passed).toBe(false)
    expect(judgment.checks.find((c) => c.id === 'reset-round-2')?.pass).toBe(false)
  })

  it('补齐四个复位后第二关真实通过', async () => {
    const button: SpriteSpec = {
      name: '开始按钮',
      costume: 'sign',
      x: -190,
      y: 130,
      size: 70,
      scripts: [
        {
          x: 0,
          y: 0,
          blocks: [
            flag(),
            setVar(VAR.score, 0),
            setVar(VAR.time, 6),
            setVar(VAR.lives, 3),
            setVar(VAR.start, 0),
            say('点一下开始按钮'),
            waitUntil(mouseDown()),
            setVar(VAR.start, 1),
          ],
        },
      ],
    }
    const stage: ScriptSpec = {
      x: 400,
      y: 240,
      blocks: [flag(), waitUntil(eq(varOf(VAR.start), 1)), repeat(4, [wait(0.4), changeVar(VAR.score, 1)])],
    }
    const sb3 = await import('./project').then((mod) =>
      mod.buildSb3({
        agent: 'test-L05',
        stageCostume: 'backdrop',
        variables: [
          { name: VAR.score, value: 0 },
          { name: VAR.time, value: 6 },
          { name: VAR.lives, value: 3 },
          { name: VAR.start, value: 0 },
        ],
        monitors: [VAR.score, VAR.time, VAR.lives],
        stageScripts: [timerScript(6), stage],
        sprites: [button],
      }),
    )
    const trace = await runProjectInNode(sb3, {
      levelId: 'solve',
      events: level(L05, 'l2').events,
      maxFrames: 640,
    })
    const judgment = level(L05, 'l2').judge(trace, { form: {} })
    expect(judgment.passed).toBe(true)
    expect(judgment.checks.find((c) => c.id === 'reset-round-2')?.pass).toBe(true)
  })
})

describe('L06 真实运行：发布验收', () => {
  const publishForm = {
    name: '接水果大冒险',
    controls: '移动鼠标控制篮子接住水果。',
    win: '得到 5 分就胜利。',
    lose: '生命用完就失败。',
  }

  it('初始工程（没有裁判）真实运行不能通过', async () => {
    const { trace, judgment } = await runLevel(L06, 'l1')
    expect(trace.varChanges.some((c) => c.varName === VAR.score)).toBe(true)
    expect(judgment.passed).toBe(false)
    expect(judgment.checks.find((c) => c.id === 'win-once-each-round')?.pass).toBe(false)
  })

  it('复位不完整的第二关初始工程真实运行不能通过', async () => {
    const { judgment } = await runLevel(L06, 'l2', publishForm)
    expect(judgment.passed).toBe(false)
    expect(judgment.checks.find((c) => c.id === 'reset-both')?.pass).toBe(false)
  })

  it('完整作品两轮各宣布一次胜利，真实运行通过', async () => {
    const driver: BlockNode[] = [
      flag(),
      waitUntil(eq(varOf(VAR.start), 1)),
      repeat(5, [wait(0.4), changeVar(VAR.score, 1)]),
      repeat(4, [wait(0.3), changeVar(VAR.lives, -1)]),
    ]
    const publisher: SpriteSpec = {
      name: '发布员',
      costume: 'star',
      x: -210,
      y: 130,
      size: 60,
      scripts: [
        {
          x: 0,
          y: 0,
          blocks: [
            flag(),
            setVar(VAR.score, 0),
            setVar(VAR.lives, 3),
            setVar(VAR.status, 0),
            setVar(VAR.start, 0),
            say('移动篮子接水果'),
            say('接到水果得 1 分'),
            say('漏接扣 1 条生命'),
            say('生命到 0 就结束'),
            waitUntil(mouseDown()),
            setVar(VAR.start, 1),
            forever([
              ifThen(and(gt(varOf(VAR.score), 4), eq(varOf(VAR.status), 0)), [
                setVar(VAR.status, 1),
                broadcast('胜利'),
              ]),
              ifThen(and(lt(varOf(VAR.lives), 1), eq(varOf(VAR.status), 0)), [
                setVar(VAR.status, 2),
                broadcast('失败'),
              ]),
            ]),
          ],
        },
      ],
    }
    const sb3 = await import('./project').then((mod) =>
      mod.buildSb3({
        agent: 'test-L06',
        stageCostume: 'backdrop',
        variables: [
          { name: VAR.score, value: 0 },
          { name: VAR.lives, value: 3 },
          { name: VAR.status, value: 0 },
          { name: VAR.start, value: 0 },
        ],
        monitors: [VAR.score, VAR.lives, VAR.status],
        stageScripts: [{ x: 400, y: 0, blocks: driver }],
        sprites: [publisher, captionSprite()],
      }),
    )
    const trace = await runProjectInNode(sb3, {
      levelId: 'solve',
      events: level(L06, 'l2').events,
      maxFrames: 740,
    })
    const judgment = level(L06, 'l2').judge(trace, { form: publishForm })
    expect(trace.flags.length).toBe(2)
    expect(trace.broadcasts.filter((b) => b.target === '发布员').map((b) => b.name)).toEqual(['胜利', '胜利'])
    expect(judgment.passed).toBe(true)
  }, 30000)
})
