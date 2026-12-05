/**
 * G2-U4 六节课判定规则测试。
 *
 * 用与 runner 输出完全同构的轨迹对象，分别验证：
 * - 学生按课程意图完成的轨迹必须通过；
 * - 初始缺陷（漏复位、反馈相同、升级没生效、胜负同时出现等）必须被
 *   真实事件挡住，不能靠“积木存在”混过去。
 *
 * 真实 VM 产生的轨迹由浏览器测试（Playwright）另外验证。
 */

import { describe, expect, it } from 'vitest'

import { L01 } from '../lessons/l01'
import { L02 } from '../lessons/l02'
import { L03 } from '../lessons/l03'
import { L04 } from '../lessons/l04'
import { L05 } from '../lessons/l05'
import { L06 } from '../lessons/l06'
import { LOSE_CAPTION, RULE_LINES, WIN_CAPTION } from './games'
import type { U4Trace, U4VarChange, U4VarSet } from './runner'
import type { U4LessonSpec, U4LevelSpec } from './types'

function trace(over: Partial<U4Trace>): U4Trace {
  return {
    levelId: 'test',
    runId: 1,
    seed: 1,
    framesRun: 700,
    endReason: 'finished',
    error: null,
    flags: [],
    mouseEvents: [],
    varSets: [],
    varChanges: [],
    says: [],
    broadcasts: [],
    touches: [],
    motions: [],
    clones: [],
    sizes: {},
    finalVars: {},
    finalTargets: [],
    ...over,
  }
}

function set(frame: number, target: string, varName: string, value: string | number): U4VarSet {
  return { frame, target, varId: `v-${varName}`, varName, value }
}

function change(frame: number, target: string, varName: string, by: number, after: number): U4VarChange {
  return { frame, target, varId: `v-${varName}`, varName, by, after }
}

function level(lesson: U4LessonSpec, id: string): U4LevelSpec {
  const found = lesson.levels.find((item) => item.id === id)
  if (!found) throw new Error(`${lesson.id} 缺关卡 ${id}`)
  return found
}

describe('L01 游戏规则说明书', () => {
  const judge = level(L01, 'l1').judge

  it('四变量每轮复位、规则说全、水果真实得分时通过', () => {
    const varSets: U4VarSet[] = []
    const says: U4Trace['says'] = []
    for (const start of [0, 330]) {
      varSets.push(
        set(start + 1, '说明书', '得分', 0),
        set(start + 2, '说明书', '时间', 8),
        set(start + 3, '说明书', '生命', 3),
        set(start + 4, '说明书', '开始', 0),
        set(start + (start === 0 ? 20 : 350), '说明书', '开始', 1),
      )
      RULE_LINES.forEach((text, index) => says.push({ frame: start + 5 + index, target: '说明书', text }))
    }
    const result = judge(
      trace({
        flags: [{ frame: 0 }, { frame: 330 }],
        varSets,
        says,
        varChanges: [
          change(30, '水果', '得分', 1, 1),
          change(40, '水果', '得分', 1, 2),
          change(360, '水果', '得分', 1, 1),
        ],
        finalVars: { 得分: 1, 时间: 0, 生命: 3, 开始: 1 },
      }),
      { form: {} },
    )
    expect(result.checks.map((c) => `${c.id}:${c.pass}`)).toEqual([
      'student-authored:true',
      'resets-round-1:true',
      'resets-round-2:true',
      'rules-order:true',
      'engine-ran:true',
      'restart-runs:true',
    ])
    expect(result.passed).toBe(true)
  })

  it('第二轮漏掉得分/时间复位时不能通过', () => {
    const varSets: U4VarSet[] = []
    const says: U4Trace['says'] = []
    for (const start of [0, 330]) {
      varSets.push(
        set(start + 1, '说明书', '生命', 3),
        set(start + 2, '说明书', '开始', 0),
        set(start + (start === 0 ? 20 : 350), '说明书', '开始', 1),
      )
      if (start === 0) {
        varSets.push(set(1, '说明书', '得分', 0), set(2, '说明书', '时间', 8))
      }
      RULE_LINES.forEach((text, index) => says.push({ frame: start + 5 + index, target: '说明书', text }))
    }
    const result = judge(
      trace({
        flags: [{ frame: 0 }, { frame: 330 }],
        varSets,
        says,
        varChanges: [change(30, '水果', '得分', 1, 1), change(360, '水果', '得分', 1, 2)],
      }),
      { form: {} },
    )
    expect(result.passed).toBe(false)
    expect(result.checks.find((c) => c.id === 'resets-round-2')?.pass).toBe(false)
    expect(result.checks.find((c) => c.id === 'student-authored')?.pass).toBe(false)
  })

  it('规则没按顺序说完时不能通过', () => {
    const varSets: U4VarSet[] = []
    const says: U4Trace['says'] = []
    for (const start of [0, 330]) {
      varSets.push(
        set(start + 1, '说明书', '得分', 0),
        set(start + 2, '说明书', '时间', 8),
        set(start + 3, '说明书', '生命', 3),
        set(start + 4, '说明书', '开始', 0),
        set(start + (start === 0 ? 20 : 350), '说明书', '开始', 1),
      )
      says.push(
        { frame: start + 5, target: '说明书', text: RULE_LINES[1] },
        { frame: start + 6, target: '说明书', text: RULE_LINES[0] },
        { frame: start + 7, target: '说明书', text: RULE_LINES[2] },
        { frame: start + 8, target: '说明书', text: RULE_LINES[3] },
      )
    }
    const result = judge(
      trace({
        flags: [{ frame: 0 }, { frame: 330 }],
        varSets,
        says,
        varChanges: [change(30, '水果', '得分', 1, 1), change(360, '水果', '得分', 1, 2)],
      }),
      { form: {} },
    )
    expect(result.checks.find((c) => c.id === 'rules-order')?.pass).toBe(false)
    expect(result.passed).toBe(false)
  })
})

describe('L02 设计三种障碍', () => {
  const judge = level(L02, 'l1').judge

  function passTrace(): U4Trace {
    return trace({
      flags: [{ frame: 0 }],
      framesRun: 320,
      broadcasts: [
        { frame: 100, target: '猫咪', name: '碰到石头' },
        { frame: 150, target: '猫咪', name: '碰到小鸟' },
        { frame: 200, target: '猫咪', name: '碰到火堆' },
      ],
      says: [
        { frame: 101, target: '提示员', text: '石头挡住啦，下次绕开！' },
        { frame: 151, target: '提示员', text: '小鸟飞过，小心躲开！' },
        { frame: 201, target: '提示员', text: '火焰好烫，快点跑！' },
      ],
      varChanges: [
        change(101, '提示员', '生命', -1, 2),
        change(151, '提示员', '生命', -1, 1),
        change(201, '提示员', '生命', -1, 0),
      ],
      finalVars: { 生命: 0, 石头已碰: 1, 小鸟已碰: 1, 火已碰: 1 },
      finalTargets: [{ name: '猫咪', x: 120, y: 0, visible: true, size: 100, isClone: false }],
    })
  }

  it('三种障碍顺序触发、反馈不同、各扣一条命时通过', () => {
    const result = judge(passTrace(), { form: {} })
    expect(result.passed).toBe(true)
    expect(result.checks.every((c) => c.pass)).toBe(true)
  })

  it('三条分支广播同一条消息时不能通过', () => {
    const bad = passTrace()
    bad.broadcasts = [
      { frame: 100, target: '猫咪', name: '碰到石头' },
      { frame: 150, target: '猫咪', name: '碰到石头' },
      { frame: 200, target: '猫咪', name: '碰到石头' },
    ]
    bad.says = [
      { frame: 101, target: '提示员', text: '石头挡住啦，下次绕开！' },
      { frame: 151, target: '提示员', text: '石头挡住啦，下次绕开！' },
      { frame: 201, target: '提示员', text: '石头挡住啦，下次绕开！' },
    ]
    const result = judge(bad, { form: {} })
    expect(result.passed).toBe(false)
    expect(result.checks.find((c) => c.id === 'three-broadcasts')?.pass).toBe(false)
    expect(result.checks.find((c) => c.id === 'distinct-feedback')?.pass).toBe(false)
  })

  it('同一种障碍连续触发（没有状态守卫）时不能通过', () => {
    const bad = passTrace()
    bad.broadcasts = [
      { frame: 100, target: '猫咪', name: '碰到石头' },
      { frame: 101, target: '猫咪', name: '碰到石头' },
      { frame: 150, target: '猫咪', name: '碰到小鸟' },
    ]
    bad.finalVars = { 生命: 1, 石头已碰: 1, 小鸟已碰: 1, 火已碰: 0 }
    const result = judge(bad, { form: {} })
    expect(result.checks.find((c) => c.id === 'three-broadcasts')?.pass).toBe(false)
    expect(result.checks.find((c) => c.id === 'guards')?.pass).toBe(false)
  })
})

describe('L03 制作胜负提示', () => {
  const judge = level(L03, 'l1').judge

  function passTrace(): U4Trace {
    return trace({
      flags: [{ frame: 0 }, { frame: 300 }],
      framesRun: 560,
      broadcasts: [
        { frame: 91, target: '裁判', name: '失败' },
        { frame: 391, target: '裁判', name: '胜利' },
      ],
      says: [
        { frame: 92, target: '字幕员', text: LOSE_CAPTION },
        { frame: 392, target: '字幕员', text: WIN_CAPTION },
      ],
      varSets: [set(90, '裁判', '状态', 2), set(390, '裁判', '状态', 1)],
      varChanges: [
        change(30, 'Stage', '生命', -1, 2),
        change(60, 'Stage', '生命', -1, 0),
        change(330, 'Stage', '得分', 1, 5),
        change(390, 'Stage', '生命', -1, 2),
      ],
      finalVars: { 得分: 5, 生命: 2, 状态: 1 },
    })
  }

  it('两轮各只有一个结局、状态唯一时通过', () => {
    const result = judge(passTrace(), { form: {} })
    expect(result.passed).toBe(true)
  })

  it('同一轮胜利和失败同时出现时不能通过', () => {
    const bad = passTrace()
    bad.broadcasts = [
      { frame: 91, target: '裁判', name: '失败' },
      { frame: 95, target: '裁判', name: '胜利' },
      { frame: 391, target: '裁判', name: '胜利' },
    ]
    bad.says = [
      { frame: 92, target: '字幕员', text: LOSE_CAPTION },
      { frame: 96, target: '字幕员', text: WIN_CAPTION },
      { frame: 392, target: '字幕员', text: WIN_CAPTION },
    ]
    const result = judge(bad, { form: {} })
    expect(result.passed).toBe(false)
    expect(result.checks.find((c) => c.id === 'round-lose')?.pass).toBe(false)
  })

  it('没有用状态变量保证唯一结局时不能通过', () => {
    const bad = passTrace()
    bad.varSets = []
    const result = judge(bad, { form: {} })
    expect(result.checks.find((c) => c.id === 'status-unique')?.pass).toBe(false)
    expect(result.passed).toBe(false)
  })
})

describe('L04 给游戏加难度', () => {
  const judge = level(L04, 'l1').judge

  function passTrace(): U4Trace {
    return trace({
      flags: [{ frame: 0 }],
      framesRun: 340,
      motions: [
        { frame: 10, target: '水果', op: 'changeyby', x: 0, y: 160, arg: -6 },
        { frame: 20, target: '水果', op: 'changeyby', x: 0, y: 100, arg: -6 },
        { frame: 120, target: '水果', op: 'changeyby', x: 0, y: 60, arg: -12 },
        { frame: 130, target: '水果', op: 'changeyby', x: 0, y: 20, arg: -12 },
      ],
      varSets: [
        set(1, '关卡管理员', '关卡', 1),
        set(2, '关卡管理员', '速度', 6),
        set(100, '关卡管理员', '关卡', 2),
        set(101, '关卡管理员', '速度', 12),
      ],
      broadcasts: [{ frame: 102, target: '关卡管理员', name: '第二关' }],
      varChanges: [
        change(40, 'Stage', '得分', 1, 1),
        change(50, 'Stage', '得分', 1, 2),
        change(60, 'Stage', '得分', 1, 3),
        change(70, 'Stage', '得分', 1, 4),
      ],
      finalVars: { 得分: 4, 关卡: 2, 速度: 12, 开始: 1 },
    })
  }

  it('关卡/速度都升级且水果真实按 6→12 下落时通过', () => {
    const result = judge(passTrace(), { form: {} })
    expect(result.passed).toBe(true)
  })

  it('只改关卡不改速度时不能通过', () => {
    const bad = passTrace()
    bad.varSets = bad.varSets.filter((s) => s.varName !== '速度' || Number(s.value) === 6)
    bad.motions = bad.motions.map((m) => ({ ...m, arg: -6 }))
    bad.finalVars = { 得分: 4, 关卡: 2, 速度: 6, 开始: 1 }
    const result = judge(bad, { form: {} })
    expect(result.passed).toBe(false)
    expect(result.checks.find((c) => c.id === 'real-fast')?.pass).toBe(false)
  })

  it('升级后没有广播时不能通过（即使积木里写了广播）', () => {
    const bad = passTrace()
    bad.broadcasts = []
    const result = judge(bad, { form: {} })
    expect(result.checks.find((c) => c.id === 'broadcast')?.pass).toBe(false)
    expect(result.passed).toBe(false)
  })
})

describe('L05 试玩记录与修复', () => {
  const reproduce = level(L05, 'l1').judge
  const fixed = level(L05, 'l2').judge
  const record = {
    repro: '先玩一轮拿到分数，再点绿旗重新开始。',
    expected: '分数和时间回到初始值。',
    actual: '分数还是上一轮的 4，时间还是 0。',
  }

  function twoRounds(withScoreTime: boolean): U4Trace {
    const varSets: U4VarSet[] = [
      set(1, '开始按钮', '生命', 3),
      set(2, '开始按钮', '开始', 0),
      set(25, '开始按钮', '开始', 1),
      set(331, '开始按钮', '生命', 3),
      set(332, '开始按钮', '开始', 0),
      set(355, '开始按钮', '开始', 1),
    ]
    if (withScoreTime) {
      varSets.push(
        set(1, '开始按钮', '得分', 0),
        set(2, '开始按钮', '时间', 6),
        set(331, '开始按钮', '得分', 0),
        set(332, '开始按钮', '时间', 6),
      )
    }
    return trace({
      flags: [{ frame: 0 }, { frame: 330 }],
      framesRun: 640,
      varSets,
      varChanges: [change(40, 'Stage', '得分', 1, 1), change(380, 'Stage', '得分', 1, 1)],
      finalVars: { 得分: 1, 时间: 0, 生命: 3, 开始: 0 },
    })
  }

  it('原样运行时必须能复现“旧得分/旧计时残留”', () => {
    const result = reproduce(twoRounds(false), { form: record })
    expect(result.passed).toBe(true)
    expect(result.checks.find((c) => c.id === 'bug-reproduced')?.pass).toBe(true)
  })

  it('没写试玩记录时第一关不能通过', () => {
    const result = reproduce(twoRounds(false), { form: {} })
    expect(result.checks.find((c) => c.id === 'record')?.pass).toBe(false)
    expect(result.passed).toBe(false)
  })

  it('修好两轮复位后第二关通过', () => {
    const result = fixed(twoRounds(true), { form: {} })
    expect(result.passed).toBe(true)
    expect(result.checks.find((c) => c.id === 'reset-round-2')?.pass).toBe(true)
  })

  it('只补了得分、时间仍是旧值时不能通过', () => {
    const bad = twoRounds(true)
    bad.varSets = bad.varSets.filter((s) => !(s.varName === '时间' && Number(s.value) === 6))
    const result = fixed(bad, { form: {} })
    expect(result.checks.find((c) => c.id === 'reset-round-1')?.pass).toBe(false)
    expect(result.passed).toBe(false)
  })
})

describe('L06 发布个人第一款游戏', () => {
  const l1Judge = level(L06, 'l1').judge
  const l2Judge = level(L06, 'l2').judge
  const publishForm = {
    name: '接水果大冒险',
    controls: '移动鼠标控制篮子接住水果。',
    win: '得到 5 分就胜利。',
    lose: '生命用完就失败。',
  }

  function twoWinningRounds(): U4Trace {
    const varSets: U4VarSet[] = []
    const broadcasts: U4Trace['broadcasts'] = []
    const says: U4Trace['says'] = []
    const varChanges: U4VarChange[] = []
    for (const start of [0, 380]) {
      varSets.push(
        set(start + 1, '发布员', '得分', 0),
        set(start + 2, '发布员', '生命', 3),
        set(start + 3, '发布员', '状态', 0),
        set(start + 4, '发布员', '开始', 0),
        set(start + 25, '发布员', '开始', 1),
        set(start + 60, '发布员', '状态', 1),
      )
      broadcasts.push({ frame: start + 61, target: '发布员', name: '胜利' })
      says.push({ frame: start + 62, target: '字幕员', text: WIN_CAPTION })
      varChanges.push(
        change(start + 30, 'Stage', '得分', 1, 1),
        change(start + 40, 'Stage', '得分', 1, 3),
        change(start + 50, 'Stage', '得分', 1, 5),
      )
    }
    return trace({
      flags: [{ frame: 0 }, { frame: 380 }],
      framesRun: 740,
      varSets,
      broadcasts,
      says,
      varChanges,
      finalVars: { 得分: 5, 生命: 3, 状态: 1, 开始: 1 },
    })
  }

  it('两轮都复位、各宣布一次胜利时第一关通过（不要求发布表）', () => {
    const result = l1Judge(twoWinningRounds(), { form: {} })
    expect(result.passed).toBe(true)
  })

  it('第二轮“开始”没有复位时不能通过', () => {
    const bad = twoWinningRounds()
    bad.varSets = bad.varSets.filter(
      (s) => !(s.frame >= 380 && s.frame < 390 && s.varName === '开始' && Number(s.value) === 0),
    )
    const result = l1Judge(bad, { form: {} })
    expect(result.passed).toBe(false)
    expect(result.checks.find((c) => c.id === 'reset-both')?.pass).toBe(false)
  })

  it('第二轮没有重新宣布胜利时不能通过', () => {
    const bad = twoWinningRounds()
    bad.broadcasts = bad.broadcasts.filter((b) => b.frame < 380)
    bad.says = bad.says.filter((s) => s.frame < 380)
    const result = l1Judge(bad, { form: {} })
    expect(result.checks.find((c) => c.id === 'win-once-each-round')?.pass).toBe(false)
  })

  it('第二关缺发布信息时不能通过，写完整后通过', () => {
    const missing = l2Judge(twoWinningRounds(), { form: { name: '接水果大冒险' } })
    expect(missing.checks.find((c) => c.id === 'publish-info')?.pass).toBe(false)
    expect(missing.passed).toBe(false)

    const complete = l2Judge(twoWinningRounds(), { form: publishForm })
    expect(complete.passed).toBe(true)
  })
})
