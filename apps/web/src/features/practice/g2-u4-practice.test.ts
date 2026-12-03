/**
 * G2-U4 课后练习数据与练习关卡规格的单元测试。
 *
 * 练习不复制课程和判定：每道题复用对应课堂关卡的 starter、事件注入与
 * 真实 judge，只替换孩子看到的目标、步骤与提示，并使用独立草稿键。
 * 真实浏览器证据在 tests/e2e/ops-063-g2-u4-gui-practice.spec.ts。
 */
import { describe, expect, it } from 'vitest'

import { U4_LESSONS } from '@/features/lessons/g2-u4/lessons'

import { G2_U4_PRACTICE, G2_U4_PROJECT, u4PracticeLesson } from './g2-u4-practice'
import { parsePracticeDraft } from './practice-storage'

const lessonIds = ['G2-U4-L01', 'G2-U4-L02', 'G2-U4-L03', 'G2-U4-L04', 'G2-U4-L05', 'G2-U4-L06']

describe('G2-U4 workspace practice data', () => {
  it('covers six lessons with three exercises each and unique ids / draft keys', () => {
    expect(Object.keys(G2_U4_PRACTICE)).toEqual(lessonIds)
    const ids = new Set<string>()
    const keys = new Set<string>()
    for (const lessonId of lessonIds) {
      const level = G2_U4_PRACTICE[lessonId]
      expect(level.unitId).toBe('G2-U4')
      expect(level.exercises.map((item) => item.kind)).toEqual(['basic', 'advanced', 'creative'])
      for (const exercise of level.exercises) {
        expect(exercise.engine).toBe('u4')
        expect(exercise.lessonId).toBe(lessonId)
        expect(exercise.sourceLessonId).toBe(lessonId)
        expect(exercise.id).toBe(`${lessonId}/${exercise.kind}`)
        expect(exercise.draftId).toBe(`${lessonId}-${exercise.kind}`)
        expect(exercise.goal.length).toBeGreaterThan(10)
        expect(exercise.hints).toHaveLength(3)
        expect(exercise.objectiveCapabilities.length).toBeGreaterThan(0)
        expect(ids.has(exercise.id)).toBe(false)
        ids.add(exercise.id)
        expect(keys.has(exercise.draftId)).toBe(false)
        keys.add(exercise.draftId)
      }
    }
    expect(ids.size).toBe(18)
    expect(keys.size).toBe(18)
  })

  it('reuses the classroom starter, events, seed and real judge for the selected level', () => {
    for (const lessonId of lessonIds) {
      const lesson = U4_LESSONS.find((item) => item.id === lessonId)
      expect(lesson).toBeTruthy()
      for (const exercise of G2_U4_PRACTICE[lessonId].exercises) {
        const source = lesson!.levels.find((item) => item.id === exercise.sourceLevelId)
        expect(source, `${exercise.id} 的来源关卡`).toBeTruthy()
        const built = u4PracticeLesson(exercise)
        expect(built.levels).toHaveLength(1)
        const practiceLevel = built.levels[0]
        expect(practiceLevel.starter).toBe(source!.starter)
        expect(practiceLevel.events).toBe(source!.events)
        expect(practiceLevel.seed).toBe(source!.seed)
        expect(practiceLevel.judge).toBe(source!.judge)
        expect(practiceLevel.form).toBe(source!.form)
        expect(practiceLevel.task).toBe(exercise.goal)
        expect(practiceLevel.hints).toEqual([exercise.hints[0], exercise.hints[1], exercise.hints[2]])
      }
    }
  })

  it('does not reword the classroom task as the practice goal', () => {
    for (const lessonId of lessonIds) {
      const lesson = U4_LESSONS.find((item) => item.id === lessonId)!
      const classroomTasks = new Set(lesson.levels.map((level) => level.task))
      for (const exercise of G2_U4_PRACTICE[lessonId].exercises) {
        expect(classroomTasks.has(exercise.goal)).toBe(false)
        expect(exercise.starterBlocks).toEqual([])
      }
    }
  })

  it('builds an independent one-level practice lesson with its own draft key', () => {
    for (const lessonId of lessonIds) {
      for (const exercise of G2_U4_PRACTICE[lessonId].exercises) {
        const built = u4PracticeLesson(exercise)
        expect(built.id).toBe(exercise.draftId)
        expect(built.levels[0].id).toBe('practice')
        expect(built.title).toBe(exercise.title)
        expect(built.brief).toBe(exercise.scenario)
        expect(built.goals[0]).toBe(exercise.goal)
        expect(built.goals.at(-1)).toContain('不计入正式课程进度')
        expect(built.backHref).toBe(`/learn/${lessonId.toLowerCase()}`)
      }
    }
  })

  it('registers the U4 unit project on the real L06 final level', () => {
    expect(G2_U4_PROJECT.engine).toBe('u4')
    expect(G2_U4_PROJECT.sourceLessonId).toBe('G2-U4-L06')
    expect(G2_U4_PROJECT.u4LevelId).toBe('l3')
    expect(G2_U4_PROJECT.objectiveAcceptance.length).toBeGreaterThan(2)
  })

  it('accepts the U4 practice and project draft keys in the independent envelope', () => {
    const base = {
      version: 1,
      exerciseId: 'G2-U4-L01/basic',
      lessonId: 'G2-U4-L01',
      unitId: 'G2-U4',
      kind: 'basic',
      title: '借给隔壁班的开局',
      blocks: [],
      engine: 'scratch',
      passed: true,
      savedAt: new Date().toISOString(),
    }
    expect(parsePracticeDraft(JSON.stringify({ ...base, archiveKey: 'G2-U4-L01-basic' }))).not.toBeNull()
    expect(parsePracticeDraft(JSON.stringify({ ...base, exerciseId: 'G2-U4/project', kind: 'project', archiveKey: 'G2-U4-project' }))).not.toBeNull()
    expect(parsePracticeDraft(JSON.stringify({ ...base, archiveKey: 'G2-U1-L06-project' }))).not.toBeNull()
  })
})
