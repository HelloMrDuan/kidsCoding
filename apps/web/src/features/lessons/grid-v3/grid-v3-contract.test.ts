import { describe, expect, it } from 'vitest'

import { g0u1GridLessons } from '@/content/curriculum/g0-u1-grid-lessons'
import { g0u3LoopLessons } from '@/content/curriculum/g0-u3-loop-lessons'
import { g0u3EventLessons } from '@/content/curriculum/g0-u3-event-loop-lessons'
import { g0u4ConditionLessons } from '@/content/curriculum/g0-u4-condition-lessons'
import { V3_CURRENT_STEP_NOTE, V3_GENERIC_HINTS } from '../workspace/step-coach'
import { validateLessonContract } from '../workspace/lesson-contract'
import {
  buildGridContract,
  buildGridGoal5,
  buildGridHelp,
  buildGridScopeGap,
  buildGridStudioLesson,
  gridStepKindLabel,
} from './grid-v3-contract'
import { GRID_V3_LESSON_IDS, getGridV3Lesson, isGridV3LessonId } from './grid-v3-lessons'

const L01 = g0u1GridLessons['G0-U1-L01']
const L05 = g0u1GridLessons['G0-U1-L05']

describe('grid-v3 lesson registry (batch 1 + batch 3 + OPS-060 grid lessons)', () => {
  it('registers the six G0-U1, four G0-U3 and six G0-U4 lessons, in curriculum order', () => {
    expect(GRID_V3_LESSON_IDS).toEqual([
      'G0-U1-L01',
      'G0-U1-L02',
      'G0-U1-L03',
      'G0-U1-L04',
      'G0-U1-L05',
      'G0-U1-L06',
      'G0-U3-L01',
      'G0-U3-L02',
      'G0-U3-L03',
      'G0-U3-L05',
      'G0-U4-L01',
      'G0-U4-L02',
      'G0-U4-L03',
      'G0-U4-L04',
      'G0-U4-L05',
      'G0-U4-L06',
    ])
    expect(Object.keys(g0u1GridLessons)).toHaveLength(6)
    for (const id of GRID_V3_LESSON_IDS) {
      expect(getGridV3Lesson(id)).toBe(g0u1GridLessons[id] ?? g0u3LoopLessons[id] ?? g0u4ConditionLessons[id])
    }
  })

  it('never claims lessons outside the registry (G0-U2 / G0-U3 event lessons / launch lessons)', () => {
    expect(isGridV3LessonId('G0-U2-L01')).toBe(false)
    // G0-U3-L04、G0-U3-L06（OPS-055）都是事件课，走 event-v3，不归网格注册表。
    expect(getGridV3Lesson('G0-U3-L04')).toBeNull()
    expect(getGridV3Lesson('G0-U3-L06')).toBeNull()
    expect(getGridV3Lesson('lesson-01-forest-hello')).toBeNull()
  })

  it('computes unit position and previous lesson per unit, across engines', () => {
    // G0-U3-L01 是 G0-U3 第一课：不把 G0-U1-L06 当上一课。
    expect(buildGridGoal5(getGridV3Lesson('G0-U3-L01')!)[3]).toContain('无前置课节')
    // G0-U3-L05 的上一课是 L04 萤火虫事件课（走 event-v3），序号按单元算。
    const l05 = buildGridGoal5(getGridV3Lesson('G0-U3-L05')!)[3]
    expect(l05).toContain(`上一课《${g0u3EventLessons['G0-U3-L04'].title}》`)
    expect(l05).toContain('的第 5 课')
  })
})

describe('grid-v3 contract', () => {
  it.each(GRID_V3_LESSON_IDS)('%s passes validateLessonContract with zero errors', (id) => {
    const lesson = getGridV3Lesson(id)!
    const contract = buildGridContract(lesson)
    expect(validateLessonContract(contract)).toEqual([])
    expect(contract.engine).toBe('slot')
    expect(contract.lessonId).toBe(lesson.id)
    expect(contract.title).toBe(lesson.title)
    expect(contract.draftKey).toBe(`kidscoding-draft:${lesson.id}`)
    expect(contract.judging.scopeLabel).toBe('教学定向')
    // 关进度由插槽实时渲染：外壳的静态 progress 会在切关后说谎。
    expect(contract.progress).toBeUndefined()
    expect(contract.goal5).toHaveLength(5)
    // OPS-058：任务面板由插槽当前关卡片独占，外壳不再渲染整课方法清单。
    expect(contract.taskPanelMode).toBe('slot')
  })

  it('derives goal5 from the lesson data verbatim, ending at the current step only', () => {
    const goal5 = buildGridGoal5(L05)
    expect(goal5[0]).toBe(`今天学什么：${L05.concept}。`)
    expect(goal5[1]).toBe(`要解决什么问题：${L05.steps[0].predict}`)
    expect(goal5[2]).toBe(`学完能做什么：${L05.objectives[0]}`)
    expect(goal5[3]).toContain('上一课《')
    expect(goal5[3]).toContain('G0 森林寻路单元的第 5 课')
    expect(goal5[4]).toBe(V3_CURRENT_STEP_NOTE)
    // 第一课如实写“无前置课节”。
    expect(buildGridGoal5(L01)[3]).toContain('无前置课节')
  })

  it('never spreads later step titles or a whole-lesson checklist into the contract', () => {
    const contract = buildGridContract(L05)
    const whole = [contract.step, ...contract.goal5, contract.brief, ...contract.hints].join('\n')
    for (const step of L05.steps.slice(1)) {
      expect(whole).not.toContain(step.title)
    }
    expect(whole).not.toMatch(/走完 \d+ 关/)
    expect(whole).not.toMatch(/第 \d+ 关（/)
    expect(contract.structuredHints).toBeUndefined()
    expect(contract.methodSteps).toBeUndefined()
    expect(contract.activities).toBeUndefined()
  })

  it('gives only three generic whole-workspace hints, not per-step answers', () => {
    const contract = buildGridContract(L05)
    expect(contract.hints).toEqual([...V3_GENERIC_HINTS])
    for (const step of L05.steps) {
      for (const hint of step.hints) expect(contract.hints).not.toContain(hint)
    }
  })

  it('keeps the real step kinds available for labels', () => {
    expect(gridStepKindLabel(L05.steps[0])).toBe('错误实验')
    expect(gridStepKindLabel(L05.steps[4])).toBe('创意改造')
  })

  it('states the trial scope gap and never claims a formal grade', () => {
    expect(buildGridScopeGap(L05)).toContain('实验课（trial）')
    expect(buildGridScopeGap(L05)).toContain('只保存在这台设备的浏览器里')
    expect(buildGridScopeGap(L05)).toContain(L05.concept)
    expect(buildGridStudioLesson(L05).backHref).toBe(`/learn/catalog/${L05.id}`)
  })

  it('builds a generic help drawer without replaying every step', () => {
    const help = buildGridHelp(L05)
    expect(help.title).toBe(`${L05.title} · 玩法帮助`)
    expect(help.body[0]).toContain('按“运行”')
    expect(help.body).toHaveLength(3)
    for (const step of L05.steps) expect(help.body.join('\n')).not.toContain(step.title)
    for (const line of help.body) expect(line.length).toBeGreaterThan(0)
  })
})
