// 真实 Scratch VM（Node，无渲染器）行为测试。
// 边界：Node 没有渲染器，sensing_touchingobject 恒为 false，所以这里**不测碰撞记分**——
// 只测不依赖碰撞的真实行为：四句规则的真实执行顺序、等待鼠标点击、点击后“开始”=1、
// 开局变量复位、水果只在开始后出生、倒计时/生命归零结束、毛病程序的“没等点击就开局”。
// 碰撞与接住记分的真实证据在浏览器 E2E（真实 Chrome + 真实渲染器）。

import { describe, expect, it } from 'vitest'
import { judgeRun } from './judge'
import { L01_LEVELS, L01_PARAMS, L01_RULE_LINES } from './params'
import { EMPTY_PROGRAM } from './program'
import { buggyProgram, referenceProgram } from './reference'
import { runProgramInRealVm } from './testing/node-vm-runner'

const TIMEOUT = 60000

describe('真实 VM：规则说明书与开局（参考做法，Node 无渲染器）', () => {
  it('四句规则先执行，点击后“开始”=1，水果才开始出生；无渲染器时漏接扣命直至生命归零', async () => {
    const trace = await runProgramInRealVm(referenceProgram(L01_LEVELS.solve), 'solve')
    expect(trace.endedBy).toBe('finished')
    expect(trace.says.map(s => s.text)).toEqual([...L01_RULE_LINES])
    expect(trace.clickFrame).not.toBeNull()
    expect(trace.startSets).toEqual([{ frame: trace.clickFrame, value: 1 }])
    expect(trace.says.every(s => s.frame < (trace.clickFrame as number))).toBe(true)
    expect(trace.spawns.length).toBeGreaterThan(0)
    expect(trace.spawns.every(s => s.frame >= (trace.clickFrame as number))).toBe(true)
    expect(trace.misses.length).toBeGreaterThan(0)
    expect(trace.catches).toEqual([]) // 无渲染器：检查恒 false，这正是一次的已知边界
    expect(trace.resets).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'kcl1_score', value: 0 }),
      expect.objectContaining({ id: 'kcl1_time', value: L01_PARAMS.timeLimitSeconds }),
      expect.objectContaining({ id: 'kcl1_lives', value: L01_PARAMS.startLives }),
      expect.objectContaining({ id: 'kcl1_start', value: 0 }),
    ]))
    expect(trace.endReason).toBe('livesOut')
    expect(trace.finalLives).toBe(0)
    expect(trace.finalStart).toBe(1)
    const j = judgeRun(trace, L01_LEVELS.solve)
    expect(j.status).toBe('judged')
    if (j.status === 'judged') {
      expect(j.stage.passed).toBe(true)
      expect(j.task.passed).toBe(true)
      expect(j.knowledge.passed).toBe(true)
      expect(j.passed).toBe(true)
    }
  }, TIMEOUT)

  it('没点击就一直等：倒计时结束后舞台不满足“开始=1”，不判定为通过', async () => {
    const trace = await runProgramInRealVm(referenceProgram(L01_LEVELS.solve), 'solve', { clickAtFrame: null })
    expect(trace.clickFrame).toBeNull()
    expect(trace.startSets).toEqual([])
    expect(trace.spawns).toEqual([])
    expect(trace.endReason).toBe('timeup')
    const j = judgeRun(trace, L01_LEVELS.solve)
    expect(j.status).toBe('judged')
    if (j.status === 'judged') {
      expect(j.task.passed).toBe(false)
      expect(j.knowledge.passed).toBe(false)
    }
  }, TIMEOUT)

  it('同一程序两次运行的说、点击、出生序列逐字一致（带种子可复现）', async () => {
    const a = await runProgramInRealVm(referenceProgram(L01_LEVELS.solve), 'solve')
    const b = await runProgramInRealVm(referenceProgram(L01_LEVELS.solve), 'solve')
    expect(b.says).toEqual(a.says)
    expect(b.clickFrame).toBe(a.clickFrame)
    expect(b.spawns).toEqual(a.spawns)
    expect(b.framesRun).toBe(a.framesRun)
  }, TIMEOUT)

  it('篮子跟随指针：把鼠标放到舞台 x=120，篮子就到 120', async () => {
    const trace = await runProgramInRealVm(referenceProgram(L01_LEVELS.solve), 'solve', {
      frameCap: 90,
      onFrame: (_f, vm) => {
        vm.postIOData('mouse', { x: 360, y: 180, canvasWidth: 480, canvasHeight: 360 })
      },
    })
    expect(Math.abs(trace.basketX - 120)).toBeLessThanOrEqual(1)
  }, TIMEOUT)

  it('倒计时按虚拟秒走：空程序也在约 620 帧归零', async () => {
    const trace = await runProgramInRealVm(EMPTY_PROGRAM, 'solve', { clickAtFrame: null })
    expect(trace.endReason).toBe('timeup')
    expect(trace.timeupFrame).not.toBeNull()
    expect(trace.timeupFrame!).toBeGreaterThanOrEqual(590)
    expect(trace.timeupFrame!).toBeLessThanOrEqual(660)
    expect(trace.spawns).toEqual([])
  }, TIMEOUT)
})

describe('真实 VM：毛病程序与空程序（负例）', () => {
  it('毛病程序：“开始”早于点击，规则还没说完就开局，任务层失败', async () => {
    const trace = await runProgramInRealVm(buggyProgram(L01_LEVELS.transferFix), 'transferFix')
    expect(trace.startSets[0].frame).toBeLessThan(trace.clickFrame as number)
    expect(trace.spawns.some(s => s.frame < (trace.clickFrame as number))).toBe(true)
    expect(trace.says.some(s => s.frame >= (trace.clickFrame as number))).toBe(true)
    const j = judgeRun(trace, L01_LEVELS.transferFix)
    expect(j.status).toBe('judged')
    if (j.status === 'judged') {
      expect(j.task.passed).toBe(false)
      expect(j.task.line).toContain('点击之前')
    }
  }, TIMEOUT)

  it('空程序：没有规则也没有开始，知识层失败', async () => {
    const trace = await runProgramInRealVm(EMPTY_PROGRAM, 'solve', { clickAtFrame: 5 })
    const j = judgeRun(trace, L01_LEVELS.solve)
    expect(j.status).toBe('judged')
    if (j.status === 'judged') {
      expect(j.knowledge.passed).toBe(false)
      expect(j.task.passed).toBe(false)
    }
  }, TIMEOUT)

  it('运行中停止：endedBy=stopped，不判定', async () => {
    const trace = await runProgramInRealVm(referenceProgram(L01_LEVELS.solve), 'solve', {
      onFrame: f => f >= 10,
    })
    expect(trace.endedBy).toBe('stopped')
    expect(judgeRun(trace, L01_LEVELS.solve).status).toBe('not-judged')
  }, TIMEOUT)
})
