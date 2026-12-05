import { describe, expect, it } from 'vitest'

import { curriculumTracks } from '@/features/curriculum/full-catalog-access'
import {
  getPracticeExerciseById,
  getUnitPracticeProject,
  listPracticeLessons,
  listUnitPracticeProjects,
} from './practice-registry'

/**
 * 课后练习统一覆盖门禁（OPS-066 引入，覆盖 G0–G3 全部正式课）：
 * 以应用内课程目录（full-catalog-v1.json，经 full-catalog-access 导出）
 * 为实际课程集合，动态校验注册表——不写死课节 / 练习 / 项目数量。
 * 课节台账 docs/roadmap/lesson-task-register.json 的同一集合另有 96 条
 * G0–G3 正式课（每轨 24 节、16 个单元），2026-12-04 人工核对一致；
 * 目录若增减课节，本测试随目录走，台账须同步改。
 */
const PRACTICE_TRACKS = ['G0', 'G1', 'G2', 'G3']

const expectedLessons = curriculumTracks
  .filter((track) => PRACTICE_TRACKS.includes(track.id))
  .flatMap((track) => track.units)
  .flatMap((unit) => unit.lessons.map((lesson) => ({ lessonId: lesson.id, unitId: unit.id })))

const expectedUnitIds = [...new Set(expectedLessons.map((lesson) => lesson.unitId))]

describe('practice coverage gate (G0-G3)', () => {
  it('registers exactly the catalog lessons, one level each', () => {
    const levels = listPracticeLessons()
    const registeredIds = levels.map((level) => level.lessonId)
    expect(new Set(registeredIds).size).toBe(registeredIds.length)
    expect(registeredIds.sort()).toEqual(expectedLessons.map((lesson) => lesson.lessonId).sort())
    for (const level of levels) {
      const expected = expectedLessons.find((lesson) => lesson.lessonId === level.lessonId)
      expect(level.unitId).toBe(expected?.unitId)
      expect(level.track).toBe(level.lessonId.split('-')[0])
    }
  })

  it('registers three exercises per lesson, one of each kind, globally unique ids', () => {
    const levels = listPracticeLessons()
    const allIds: string[] = []
    for (const level of levels) {
      expect(level.exercises.map((exercise) => exercise.kind).sort()).toEqual([
        'advanced',
        'basic',
        'creative',
      ])
      for (const exercise of level.exercises) {
        expect(exercise.lessonId).toBe(level.lessonId)
        expect(exercise.unitId).toBe(level.unitId)
        expect(exercise.id).toBe(`${level.lessonId}/${exercise.kind}`)
        expect(exercise.hints).toHaveLength(3)
        allIds.push(exercise.id)
      }
    }
    expect(new Set(allIds).size).toBe(allIds.length)
    expect(allIds.length).toBe(expectedLessons.length * 3)
    for (const id of allIds) {
      expect(getPracticeExerciseById(id)).not.toBeNull()
    }
  })

  it('registers exactly one unit project per catalog unit, resolvable by unit id', () => {
    const projects = listUnitPracticeProjects()
    const projectUnitIds = projects.map((project) => project.unitId)
    expect(new Set(projectUnitIds).size).toBe(projectUnitIds.length)
    expect(projectUnitIds.sort()).toEqual([...expectedUnitIds].sort())
    for (const unitId of expectedUnitIds) {
      const project = getUnitPracticeProject(unitId)
      expect(project).not.toBeNull()
      expect(project?.unitId).toBe(unitId)
    }
  })
})
