import { describe, expect, it } from 'vitest'

import { getPracticeExerciseById, getUnitPracticeProject, listPracticeLessons, listUnitPracticeProjects } from './practice-registry'
import { selectPracticeRunner } from './practice-runner-select'
import { projectAsPracticeExercise } from './unit-project-exercise'

/**
 * OPS-088：练习中心与单元项目页共用同一套运行器选择。
 * 期望值取自改动前两处分派的实际结果（%TEMP%/ops088-inventory.json 盘点快照）。
 */
const EXERCISE_RUNNER_COUNTS = {
  GridPracticeRunner: 48,
  EventPracticeRunner: 24,
  StoryPracticeRunner: 3,
  SharedStoryPracticeRunner: 69,
  ScratchPracticeRunner: 36,
  G2GoldenPracticeRunner: 3,
  WorkspacePracticeRunner: 15,
  U4PracticeRunner: 18,
  G3PracticeRunner: 72,
}

const PROJECT_RUNNERS: Record<string, string> = {
  'G0-U1/project': 'GridPracticeRunner',
  'G0-U2/project': 'EventPracticeRunner',
  'G0-U3/project': 'GridPracticeRunner',
  'G0-U4/project': 'GridPracticeRunner',
  'G1-U1/project': 'SharedStoryPracticeRunner',
  'G1-U2/project': 'SharedStoryPracticeRunner',
  'G1-U3/project': 'SharedStoryPracticeRunner',
  'G1-U4/project': 'SharedStoryPracticeRunner',
  'G2-U1/project': 'ScratchPracticeRunner',
  'G2-U2/project': 'ScratchPracticeRunner',
  'G2-U3/project': 'WorkspacePracticeRunner',
  'G2-U4/project': 'U4PracticeRunner',
  'G3-U1/project': 'G3PracticeRunner',
  'G3-U2/project': 'G3PracticeRunner',
  'G3-U3/project': 'G3PracticeRunner',
  'G3-U4/project': 'G3PracticeRunner',
}

describe('selectPracticeRunner（练习中心 / 单元项目共用分派）', () => {
  const exercises = listPracticeLessons().flatMap((level) => level.exercises)

  it('288 道练习的运行器与改动前练习中心分派一致', () => {
    expect(exercises).toHaveLength(288)
    const counts: Record<string, number> = {}
    for (const exercise of exercises) {
      const choice = selectPracticeRunner(exercise, false)
      expect(choice.runner, exercise.id).not.toBeNull()
      if (choice.runner) expect(choice.exercise).toBe(exercise)
      counts[String(choice.runner)] = (counts[String(choice.runner)] ?? 0) + 1
    }
    expect(counts).toEqual(EXERCISE_RUNNER_COUNTS)
  })

  it('黄金课堂专用运行器只用于登记的那一节', () => {
    const byRunner = (runner: string) => [...new Set(exercises.filter((item) => selectPracticeRunner(item, false).runner === runner).map((item) => item.lessonId))]
    expect(byRunner('StoryPracticeRunner')).toEqual(['G1-U1-L01'])
    expect(byRunner('G2GoldenPracticeRunner')).toEqual(['G2-U1-L03'])
  })

  it('16 个单元项目的运行器与改动前单元项目页分派一致', () => {
    const projects = listUnitPracticeProjects()
    expect(projects.map((project) => project.id).sort()).toEqual(Object.keys(PROJECT_RUNNERS).sort())
    for (const project of projects) {
      const exercise = projectAsPracticeExercise(project)
      expect(exercise.id).toBe(project.id)
      expect(selectPracticeRunner(exercise, true).runner, project.id).toBe(PROJECT_RUNNERS[project.id])
    }
  })

  it('项目带 g2-golden 平台时走 G2 黄金运行器（此前单元项目页缺这一支）', () => {
    const project = getUnitPracticeProject('G2-U1')!
    const exercise = projectAsPracticeExercise({ ...project, platform: 'g2-golden' })
    expect(selectPracticeRunner(exercise, true).runner).toBe('G2GoldenPracticeRunner')
  })

  it('项目模式下故事练习一律走共享故事运行器（G1-U1-L01 专用运行器没有项目模式）', () => {
    const l01 = getPracticeExerciseById('G1-U1-L01/creative')!
    expect(selectPracticeRunner(l01, false).runner).toBe('StoryPracticeRunner')
    expect(selectPracticeRunner(l01, true).runner).toBe('SharedStoryPracticeRunner')
  })
})
