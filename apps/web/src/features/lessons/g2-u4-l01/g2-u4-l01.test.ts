// G2-U4-L01 单元测试：契约、积木模型、编译出的 Scratch 工程、三层判定、课堂状态与草稿。
// 真实 VM 的行为在 judge.vm.test.ts（Node + 真实 scratch-vm）与 E2E（真实 Chrome + 渲染器）验证。

import { describe, expect, it } from 'vitest'
import { compileProject, L01_ASSETS, LIVES_VARIABLE_ID, SCORE_VARIABLE_ID, START_VARIABLE_ID, TIME_VARIABLE_ID } from './compile'
import { L01_ACTIVITY_NOTE, L01_CONTRACT, validateL01Contract } from './contract'
import { judgeRun, predictionOutcome, type RunTrace } from './judge'
import { L01_LEVELS, L01_PARAMS, L01_RULE_LINES } from './params'
import { BUGGY_PROGRAM, DEMO_PROGRAM, EMPTY_PROGRAM, programFingerprint, validateProgram } from './program'
import { alternatives, buggyProgram, referenceProgram } from './reference'
import {
  editProgram, exploreDone, fromDraft, initialState, isLevelPassed, loadDraft, nextLevel, programFor, recordRun, saveDraft, toDraft,
} from './state'
import { syntheticTrace } from './testing/fake-vm-port'

describe('契约与参数', () => {
  it('契约合法：标题、五条目标、三条提示、变量主题、教学定向', () => {
    expect(validateL01Contract(L01_CONTRACT)).toEqual([])
    expect(L01_CONTRACT.lessonId).toBe('G2-U4-L01')
    expect(L01_CONTRACT.title).toBe('游戏规则说明书')
    expect(L01_CONTRACT.goal5).toHaveLength(5)
    expect(L01_CONTRACT.hints).toHaveLength(3)
    expect(L01_CONTRACT.judging.scopeLabel).toBe('教学定向')
    expect(L01_ACTIVITY_NOTE).toContain('不等于已经掌握')
  })

  it('四条规则固定且带顺序，数值来自同一个参数文件', () => {
    expect(L01_RULE_LINES).toEqual(['移动篮子接水果', '接到水果得 1 分', '漏接扣 1 条命', '生命到 0 就结束'])
    expect(L01_PARAMS.winTarget).toBe(5)
    expect(L01_PARAMS.startLives).toBe(3)
    expect(L01_PARAMS.timeLimitSeconds).toBe(20)
    expect(L01_LEVELS.explore.layer).toBe(1)
    expect(L01_LEVELS.solve.layer).toBe(2)
    expect(L01_LEVELS.transferFix.layer).toBe(3)
  })
})

describe('学生程序模型', () => {
  it('参考做法与坏脚本都是合法程序', () => {
    expect(validateProgram(DEMO_PROGRAM)).toEqual([])
    expect(validateProgram(BUGGY_PROGRAM)).toEqual([])
    expect(DEMO_PROGRAM.scripts[0].body).toHaveLength(6)
    expect(programFor(initialState(), 'explore')).toEqual(DEMO_PROGRAM)
    expect(programFor(initialState(), 'transferFix')).toEqual(BUGGY_PROGRAM)
  })

  it('拒绝未知积木、越界规则句、太多脚本和超量积木', () => {
    expect(validateProgram({ scripts: [{ hat: 'flag', body: [{ t: 'jump' }] }] }).length).toBe(1)
    expect(validateProgram({ scripts: [{ hat: 'flag', body: [{ t: 'say', line: 9 }] }] }).length).toBe(1)
    expect(validateProgram({ scripts: [{ hat: 'flag', body: [] }, { hat: 'flag', body: [] }] }).some(e => e.includes('1 条脚本'))).toBe(true)
    const many = { scripts: [{ hat: 'flag' as const, body: Array.from({ length: 9 }, () => ({ t: 'waitclick' as const })) }] }
    expect(validateProgram(many).some(e => e.includes('积木最多'))).toBe(true)
    expect(validateProgram({ scripts: [] })).toEqual([])
  })

  it('程序指纹包含散落积木，任何编辑都会改变', () => {
    const loose = { scripts: [{ hat: null, body: [{ t: 'say' as const, line: 0 }] }] }
    expect(programFingerprint(loose)).not.toBe(programFingerprint(EMPTY_PROGRAM))
    expect(programFingerprint(DEMO_PROGRAM)).toBe(programFingerprint(referenceProgram()))
  })
})

describe('编译成真实 Scratch 工程', () => {
  it('三个对象、四个舞台变量、课程预置游戏脚本与学生的开局脚本互不混淆', () => {
    const project = compileProject(DEMO_PROGRAM, L01_LEVELS.solve)
    expect(project.targets).toHaveLength(3)
    const [stage, basket, fruit] = project.targets
    expect(stage.isStage).toBe(true)
    const sv = stage.variables as Record<string, [string, unknown]>
    expect(Object.keys(sv).sort()).toEqual([SCORE_VARIABLE_ID, TIME_VARIABLE_ID, LIVES_VARIABLE_ID, START_VARIABLE_ID].sort())
    expect(sv[SCORE_VARIABLE_ID][1]).toBe(0)
    expect(sv[TIME_VARIABLE_ID][1]).toBe(20)
    expect(sv[LIVES_VARIABLE_ID][1]).toBe(3)
    expect(sv[START_VARIABLE_ID][1]).toBe(0)
    expect(Object.keys(stage.blocks)).toHaveLength(13)
    expect(basket.name).toBe('篮子')
    expect(fruit.name).toBe('水果')
    expect(basket.costumes[0].assetId).toBe(L01_ASSETS.basket)
    expect(fruit.costumes[0].assetId).toBe(L01_ASSETS.fruit)
    const student = Object.keys(fruit.blocks).filter(id => id.startsWith('ui'))
    const game = Object.keys(fruit.blocks).filter(id => id.startsWith('fg'))
    expect(student).toHaveLength(8) // 绿旗 + 四句说 + 等待 + 鼠标条件 + 开始
    expect(game).toHaveLength(22)
    expect(fruit.blocks.ui1.opcode).toBe('event_whenflagclicked')
    expect(fruit.blocks.ui6.opcode).toBe('control_wait_until')
    expect(fruit.blocks.ui7.opcode).toBe('sensing_mousedown')
    expect(fruit.blocks.ui8.opcode).toBe('data_setvariableto')
    expect(fruit.blocks.ui8.fields.VARIABLE).toEqual(['开始', START_VARIABLE_ID])
  })

  it('不合法的程序绝不送进 VM', () => {
    expect(() => compileProject({ scripts: [{ hat: 'flag', body: [{ t: 'say', line: 99 }] }] }, L01_LEVELS.solve)).toThrow('程序不合法')
  })
})

describe('三层判定（合成轨迹，只验证判定规则）', () => {
  const level = L01_LEVELS.solve
  const program = DEMO_PROGRAM
  const trace = (over: Parameters<typeof syntheticTrace>[3] = {}) => syntheticTrace('solve', program, 1, over)

  it('四句规则 → 点击 → 开始，变量复位，正常结束：三层通过', () => {
    const t = trace()
    const j = judgeRun(t, level)
    expect(j.status).toBe('judged')
    if (j.status !== 'judged') return
    expect(j.stage.passed).toBe(true)
    expect(j.task.passed).toBe(true)
    expect(j.knowledge.passed).toBe(true)
    expect(j.passed).toBe(true)
    expect(j.understanding).toContain('需要进一步解释或练习')
  })

  it('规则顺序错、少说一句、点击之后还说：任务不通过', () => {
    const wrongOrder = trace({ says: [
      { frame: 1, text: L01_RULE_LINES[1] }, { frame: 2, text: L01_RULE_LINES[0] },
      { frame: 3, text: L01_RULE_LINES[2] }, { frame: 4, text: L01_RULE_LINES[3] },
    ] })
    expect((judgeRun(wrongOrder, level) as Extract<ReturnType<typeof judgeRun>, { status: 'judged' }>).task.passed).toBe(false)

    const missing = trace({ says: L01_RULE_LINES.slice(0, 3).map((text, i) => ({ frame: 1 + i, text })) })
    expect((judgeRun(missing, level) as Extract<ReturnType<typeof judgeRun>, { status: 'judged' }>).task.passed).toBe(false)

    const late = trace({ says: [...L01_RULE_LINES.map((text, i) => ({ frame: 1 + i, text })), { frame: 9, text: '生命到 0 就结束' }] })
    expect((judgeRun(late, level) as Extract<ReturnType<typeof judgeRun>, { status: 'judged' }>).task.passed).toBe(false)
  })

  it('开始发生在点击之前：任务与知识都不通过（没等同伴确认就开局）', () => {
    const t = trace({ clickFrame: 8, startSets: [{ frame: 3, value: 1 }] })
    const j = judgeRun(t, level)
    expect(j.status).toBe('judged')
    if (j.status !== 'judged') return
    expect(j.task.passed).toBe(false)
    expect(j.knowledge.passed).toBe(false)
    expect(j.task.line).toContain('点击之前')
  })

  it('没有点击、开始被设多次、点击前得分：都不通过', () => {
    const noClick = trace({ clickFrame: null, startSets: [] })
    const j1 = judgeRun(noClick, level)
    expect(j1.status).toBe('judged')
    if (j1.status === 'judged') expect(j1.task.passed).toBe(false)

    const twice = trace({ startSets: [{ frame: 5, value: 1 }, { frame: 6, value: 1 }] })
    const j2 = judgeRun(twice, level)
    if (j2.status === 'judged') expect(j2.task.passed).toBe(false)

    const earlyCatch = trace({ catches: [{ frame: 2, by: 1 }], finalScore: 1 })
    const j3 = judgeRun(earlyCatch, level)
    if (j3.status === 'judged') expect(j3.task.passed).toBe(false)
  })

  it('变量复位缺失或数值不对：知识证据不通过', () => {
    const noReset = trace({ resets: [] })
    const j = judgeRun(noReset, level)
    if (j.status === 'judged') expect(j.knowledge.passed).toBe(false)

    const badTime = trace({ resets: [
      { frame: 1, id: 'kcl1_score', value: 0 }, { frame: 1, id: 'kcl1_time', value: 99 },
      { frame: 1, id: 'kcl1_lives', value: 3 }, { frame: 1, id: 'kcl1_start', value: 0 },
    ] })
    const j2 = judgeRun(badTime, level)
    if (j2.status === 'judged') expect(j2.knowledge.passed).toBe(false)
  })

  it('生命归零也算正常结束；得分与生命必须和真实事件一致', () => {
    const livesOut = trace({
      catches: [], misses: [{ frame: 40, by: -1 }, { frame: 80, by: -1 }, { frame: 120, by: -1 }],
      checks: [], hides: [], endReason: 'livesOut', finalScore: 0, finalLives: 0, finalTimeLeft: 11,
    })
    const j = judgeRun(livesOut, level)
    expect(j.status).toBe('judged')
    if (j.status === 'judged') {
      expect(j.stage.passed).toBe(true)
      expect(j.stage.line).toContain('生命归零')
      expect(j.task.passed).toBe(true)
    }
    const mismatch = judgeRun({ ...livesOut, finalLives: 2 }, level)
    if (mismatch.status === 'judged') expect(mismatch.stage.passed).toBe(false)
  })

  it('停止、出错、超帧不判定', () => {
    for (const endedBy of ['stopped', 'error', 'frameCap'] as const) {
      expect(judgeRun({ ...trace(), endedBy }, level).status).toBe('not-judged')
    }
  })

  it('预测对照只报告本次运行事实', () => {
    const o = predictionOutcome(trace())
    expect(o.saysBeforeClick).toBe(4)
    expect(o.catchesBeforeClick).toBe(0)
    expect(o.saidAllBeforeClick).toBe(true)
    expect(o.clickFrame).toBe(5)
  })
})

describe('课堂状态与草稿', () => {
  const program = referenceProgram(L01_LEVELS.solve)

  it('探索关固定演示，其他关可编辑；通过只认当前指纹', () => {
    let s = initialState()
    expect(programFor(s, 'explore')).toEqual(DEMO_PROGRAM)
    s = editProgram(s, 'solve', program)
    expect(programFor(s, 'solve')).toEqual(program)
    expect(isLevelPassed(s, 'solve')).toBe(false)
    s = recordRun(s, syntheticTrace('solve', program, 1))
    expect(isLevelPassed(s, 'solve')).toBe(true)
    s = editProgram(s, 'solve', { scripts: [{ hat: 'flag', body: [] }] })
    expect(isLevelPassed(s, 'solve')).toBe(false)
  })

  it('探索关需要两个预测都写，并且真实运行过', () => {
    let s = initialState()
    s = { ...s, predictions: { explore: { points: '0' } } }
    expect(exploreDone(s)).toBe(false)
    s = { ...s, predictions: { explore: { points: '0', order: '规则先说完' } } }
    expect(exploreDone(s)).toBe(false)
    s = recordRun(s, syntheticTrace('explore', DEMO_PROGRAM, 1))
    expect(exploreDone(s)).toBe(true)
  })

  it('过期轨迹（指纹不符 / 未知关卡）不落账', () => {
    const s = editProgram(initialState(), 'solve', program)
    const stale = syntheticTrace('solve', EMPTY_PROGRAM, 1)
    expect(recordRun(s, stale)).toBe(s)
    const unknown = { ...syntheticTrace('solve', program, 1), levelId: 'nope' as never }
    expect(recordRun(s, unknown)).toBe(s)
  })

  it('草稿往返只含作品数据；损坏草稿拒绝恢复', () => {
    let s = editProgram(initialState(), 'solve', program)
    s = { ...s, levelId: 'solve', predictions: { explore: { points: '0', order: '规则先说完' } } }
    const round = fromDraft(toDraft(s))
    expect(round).not.toBeNull()
    expect(round?.programs.solve).toEqual(program)
    expect(round?.predictions.explore?.order).toBe('规则先说完')
    expect(fromDraft({ version: 1, levelId: 'solve', programs: { solve: { scripts: [{ hat: 'flag', body: [{ t: 'jump' }] }] } } })).toBeNull()

    const mem = new Map<string, string>()
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) }, removeItem: (k: string) => { mem.delete(k) } }
    expect(saveDraft(storage, s)).toEqual({ ok: true })
    expect(loadDraft(storage).state?.levelId).toBe('solve')
    mem.set(L01_CONTRACT.draftKey, '{"lessonId":"OTHER","script":{"version":1}}')
    expect(loadDraft(storage).reason).toContain('其他课节')
  })

  it('关卡顺序固定为探索 → 独立解决 → 迁移修复', () => {
    expect(nextLevel('explore')).toBe('solve')
    expect(nextLevel('solve')).toBe('transferFix')
    expect(nextLevel('transferFix')).toBeNull()
  })
})

describe('参考做法与毛病程序', () => {
  it('参考做法合法并能通过判定；毛病程序的开始早于点击', () => {
    expect(validateProgram(buggyProgram())).toEqual([])
    for (const alt of alternatives()) expect(validateProgram(alt.program)).toEqual([])
    const buggy = buggyProgram()
    expect(buggy.scripts[0].body.map(b => b.t)).toEqual(['say', 'start', 'say', 'waitclick', 'say', 'say'])
  })

  it('judgeRun 对缺点击的坏脚本不通过', () => {
    const t: RunTrace = syntheticTrace('transferFix', buggyProgram(), 1, {
      clickFrame: 9, startSets: [{ frame: 2, value: 1 }],
      says: L01_RULE_LINES.map((text, i) => ({ frame: i === 0 ? 1 : i === 1 ? 4 : i === 2 ? 10 : 12, text })),
    })
    const j = judgeRun(t, L01_LEVELS.transferFix)
    expect(j.status).toBe('judged')
    if (j.status === 'judged') {
      expect(j.task.passed).toBe(false)
      expect(j.task.line).toContain('点击之前')
    }
  })
})
