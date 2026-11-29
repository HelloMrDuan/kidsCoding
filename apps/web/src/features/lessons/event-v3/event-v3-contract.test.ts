import { describe, expect, it } from 'vitest'

import { g0u2EventLessons } from '@/content/curriculum/g0-u2-event-lessons'
import { g0u3EventLessons } from '@/content/curriculum/g0-u3-event-loop-lessons'
import { g0u3LoopLessons } from '@/content/curriculum/g0-u3-loop-lessons'
import { validateLessonContract } from '../workspace/lesson-contract'
import { V3_CURRENT_STEP_NOTE, V3_GENERIC_HINTS } from '../workspace/step-coach'
import {
  buildEventContract,
  buildEventGoal5,
  buildEventHelp,
  buildEventScopeGap,
  buildEventStudioLesson,
  eventStepKindLabel,
} from './event-v3-contract'
import {
  EVENT_V3_LESSON_IDS,
  eventV3Route,
  getEventV3Lesson,
  getPreviousEventV3Lesson,
  isEventV3LessonId,
} from './event-v3-lessons'

const L01 = g0u2EventLessons['G0-U2-L01']
const L02 = g0u2EventLessons['G0-U2-L02']

describe('event-v3 lesson registry (batch 2 + G0-U3-L04 + G0-U3-L06)', () => {
  it('registers the six G0-U2 lessons, G0-U3-L04 and G0-U3-L06 (OPS-055), in curriculum order', () => {
    expect(EVENT_V3_LESSON_IDS).toEqual([
      'G0-U2-L01',
      'G0-U2-L02',
      'G0-U2-L03',
      'G0-U2-L04',
      'G0-U2-L05',
      'G0-U2-L06',
      'G0-U3-L04',
      'G0-U3-L06',
    ])
    expect(Object.keys(g0u2EventLessons)).toEqual([...EVENT_V3_LESSON_IDS.slice(0, 6)])
    for (const id of EVENT_V3_LESSON_IDS) {
      expect(getEventV3Lesson(id)).toBe(g0u2EventLessons[id] ?? g0u3EventLessons[id])
    }
    expect(eventV3Route('G0-U2-L03')).toBe('/studio/blockly/event/G0-U2-L03')
  })

  it('never claims lessons outside this batch (G0-U1 / G0-U3 event+loop / launch lessons)', () => {
    expect(isEventV3LessonId('G0-U1-L01')).toBe(false)
    expect(isEventV3LessonId('G0-U3-L01')).toBe(false)
    expect(getEventV3Lesson('G0-U3-L02')).toBeNull()
    expect(getEventV3Lesson('lesson-01-forest-hello')).toBeNull()
    expect(getPreviousEventV3Lesson('G0-U2-L01')).toBeNull()
    expect(getPreviousEventV3Lesson('G0-U2-L02')).toBe(L01)
    expect(getPreviousEventV3Lesson('G0-U3-L01')).toBeNull()
    // 注册表里 G0-U3-L04 紧跟 G0-U2-L06，但不同单元，不算上一课。
    expect(getPreviousEventV3Lesson('G0-U3-L04')).toBeNull()
    // 同单元的上一节事件课是 L04（本函数只看事件课）；页面上的“上一课”按单元算，是 L05 网格课（见下）。
    expect(getPreviousEventV3Lesson('G0-U3-L06')).toBe(g0u3EventLessons['G0-U3-L04'])
  })

  it('G0-U3-L04 goal5 links to the previous lesson in its own unit (L03 grid lesson)', () => {
    const line = buildEventGoal5(getEventV3Lesson('G0-U3-L04')!)[3]
    expect(line).toContain(`上一课《${g0u3LoopLessons['G0-U3-L03'].title}》`)
    expect(line).toContain('的第 4 课')
  })

  it('G0-U3-L06 goal5 links to the previous lesson in its own unit (L05 grid lesson)', () => {
    const line = buildEventGoal5(getEventV3Lesson('G0-U3-L06')!)[3]
    expect(line).toContain(`上一课《${g0u3LoopLessons['G0-U3-L05'].title}》`)
    expect(line).toContain('的第 6 课')
  })
})

describe('event-v3 contract', () => {
  it.each(EVENT_V3_LESSON_IDS)('%s passes validateLessonContract with zero errors', (id) => {
    const lesson = getEventV3Lesson(id)!
    const contract = buildEventContract(lesson)
    expect(validateLessonContract(contract)).toEqual([])
    expect(contract.engine).toBe('slot')
    expect(contract.lessonId).toBe(lesson.id)
    expect(contract.title).toBe(lesson.title)
    expect(contract.draftKey).toBe(`kidscoding-draft:${lesson.id}`)
    expect(contract.judging.scopeLabel).toBe('教学定向')
    expect(contract.judging.knowledgeRule).toBe(`本课知识点：${lesson.concept}。`)
    // 关进度由插槽实时渲染：外壳的静态 progress 会在切关后说谎。
    expect(contract.progress).toBeUndefined()
    expect(contract.goal5).toHaveLength(5)
    for (const line of contract.goal5) expect(line.length).toBeGreaterThan(0)
    expect(contract.hints).toEqual([...V3_GENERIC_HINTS])
    expect(contract.taskPanelMode).toBe('slot')
    expect(buildEventStudioLesson(lesson).backHref).toBe(`/learn/catalog/${lesson.id}`)
  })

  it('derives goal5 from the lesson data verbatim, ending at the current step only', () => {
    const goal5 = buildEventGoal5(L02)
    expect(goal5[0]).toBe(`今天学什么：${L02.concept}。`)
    expect(goal5[1]).toBe(`要解决什么问题：${L02.steps[0].predict}`)
    expect(goal5[2]).toBe(`学完能做什么：${L02.objectives[0]}`)
    expect(goal5[3]).toContain(`上一课《${L01.title}》`)
    expect(goal5[3]).toContain('G0 森林事件单元的第 2 课（共 6 课）')
    expect(goal5[4]).toBe(V3_CURRENT_STEP_NOTE)
    // 第一课如实写“无前置课节”。
    expect(buildEventGoal5(L01)[3]).toContain('无前置课节')
  })

  it('never spreads later step titles or a whole-lesson checklist into the contract', () => {
    const contract = buildEventContract(L02)
    const whole = [contract.step, ...contract.goal5, contract.brief, ...contract.hints].join('\n')
    for (const step of L02.steps.slice(1)) expect(whole).not.toContain(step.title)
    expect(whole).not.toMatch(/走完 \d+ 关/)
    expect(whole).not.toMatch(/第 \d+ 关（/)
    expect(contract.structuredHints).toBeUndefined()
    expect(contract.methodSteps).toBeUndefined()
    expect(contract.activities).toBeUndefined()
  })

  it('gives only three generic whole-workspace hints, not per-step answers', () => {
    const contract = buildEventContract(L02)
    expect(contract.hints).toEqual([...V3_GENERIC_HINTS])
    for (const step of L02.steps) {
      for (const hint of step.hints) expect(contract.hints).not.toContain(hint)
    }
  })

  it('keeps the real step kinds available for labels', () => {
    expect(eventStepKindLabel(L01.steps[0])).toBe('错误实验')
    expect(eventStepKindLabel(L01.steps[L01.steps.length - 1])).toBe('创意改造')
  })

  it('states the trial scope gap and never claims a formal grade', () => {
    expect(buildEventScopeGap(L01)).toContain('实验课（trial）')
    expect(buildEventScopeGap(L01)).toContain('只保存在这台设备的浏览器里')
    expect(buildEventScopeGap(L01)).toContain(L01.concept)
  })

  it('builds a generic help drawer without replaying every step', () => {
    const help = buildEventHelp(L01)
    expect(help.title).toBe(`${L01.title} · 玩法帮助`)
    expect(help.body[0]).toContain('按“运行检查”')
    expect(help.body).toHaveLength(4)
    for (const step of L01.steps) expect(help.body.join('\n')).not.toContain(step.title)
    for (const line of help.body) expect(line.length).toBeGreaterThan(0)
  })
})
