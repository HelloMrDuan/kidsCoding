import { describe, expect, it } from 'vitest'

import { G2_LEGACY_GOLDEN_PRACTICE_LESSONS } from './g2-golden-lessons'
import type { StoryPracticeExercise } from './practice-model'
import { getPracticeExerciseById, getUnitPracticeProject, listPracticeLessons, listUnitPracticeProjects } from './practice-registry'
import { selectPracticeRunner } from './practice-runner-select'
import { dialoguePracticeLesson } from './practice-v3-dialogue'
import { storyPracticeLesson } from './practice-v3-story'
import { projectAsPracticeExercise } from './unit-project-exercise'

/**
 * OPS-088：练习中心与单元项目页共用同一套运行器选择。
 * 期望值取自改动前两处分派的实际结果（%TEMP%/ops088-inventory.json 盘点快照），
 * 有意的变化只有两项：
 * - G1 故事练习 / 项目迁入 V3 故事工作台：原 SharedStoryPracticeRunner 69 道
 *   全部改走 StoryV3PracticeRunner（66 道故事类 + G1-U1-L02 对话类 3 道，对话类挂
 *   课堂同一套轮流说话插槽 / 舞台 / 运行适配器），共享故事运行器不再承接任何练习；
 * - G2 旧 scratch-g2 实验台练习迁入 golden 工作台：11 节 × 3 道 = 33 道
 *   ScratchPracticeRunner → G2GoldenPracticeRunner（原 36 / 3 → 3 / 36），
 *   G2-U1 / G2-U2 单元项目同样改走 G2GoldenPracticeRunner；
 *   G2-U2-L02 课堂尚未迁移（OPS-090），3 道练习仍走旧实验台。
 */
const EXERCISE_RUNNER_COUNTS = {
  GridPracticeRunner: 48,
  EventPracticeRunner: 24,
  StoryPracticeRunner: 3,
  StoryV3PracticeRunner: 69,
  ScratchPracticeRunner: 3,
  G2GoldenPracticeRunner: 36,
  WorkspacePracticeRunner: 15,
  U4PracticeRunner: 18,
  G3PracticeRunner: 72,
}

const PROJECT_RUNNERS: Record<string, string> = {
  'G0-U1/project': 'GridPracticeRunner',
  'G0-U2/project': 'EventPracticeRunner',
  'G0-U3/project': 'GridPracticeRunner',
  'G0-U4/project': 'GridPracticeRunner',
  'G1-U1/project': 'StoryV3PracticeRunner',
  'G1-U2/project': 'StoryV3PracticeRunner',
  'G1-U3/project': 'StoryV3PracticeRunner',
  'G1-U4/project': 'StoryV3PracticeRunner',
  'G2-U1/project': 'G2GoldenPracticeRunner',
  'G2-U2/project': 'G2GoldenPracticeRunner',
  'G2-U3/project': 'WorkspacePracticeRunner',
  'G2-U4/project': 'U4PracticeRunner',
  'G3-U1/project': 'G3PracticeRunner',
  'G3-U2/project': 'G3PracticeRunner',
  'G3-U3/project': 'G3PracticeRunner',
  'G3-U4/project': 'G3PracticeRunner',
}

describe('selectPracticeRunner（练习中心 / 单元项目共用分派）', () => {
  const exercises = listPracticeLessons().flatMap((level) => level.exercises)
  const byRunner = (runner: string) => [...new Set(exercises.filter((item) => selectPracticeRunner(item, false).runner === runner).map((item) => item.lessonId))]

  it('288 道练习的运行器与改动前练习中心分派一致（仅 G1 故事练习迁入 V3、G2 旧实验台练习迁入 golden）', () => {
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

  it('黄金课堂专用运行器只用于登记的课节', () => {
    expect(byRunner('StoryPracticeRunner')).toEqual(['G1-U1-L01'])
    expect(byRunner('G2GoldenPracticeRunner').sort()).toEqual(['G2-U1-L03', ...G2_LEGACY_GOLDEN_PRACTICE_LESSONS].sort())
  })

  it('旧 scratch-g2 实验台只剩课堂尚未迁移的 G2-U2-L02（OPS-090）', () => {
    expect(byRunner('ScratchPracticeRunner')).toEqual(['G2-U2-L02'])
    expect(G2_LEGACY_GOLDEN_PRACTICE_LESSONS).not.toContain('G2-U2-L02')
  })

  it('V3 故事工作台的练习都能派生单关课；G1-U1-L02 对话类派生轮流说话练习课；共享故事运行器不再承接练习', () => {
    const v3 = exercises.filter((item) => selectPracticeRunner(item, false).runner === 'StoryV3PracticeRunner')
    const dialogue = v3.filter((item) => (item as StoryPracticeExercise).dialogueExpected)
    expect(dialogue.map((item) => item.id)).toEqual(['G1-U1-L02/basic', 'G1-U1-L02/advanced', 'G1-U1-L02/creative'])
    for (const exercise of v3) {
      const story = exercise as StoryPracticeExercise
      if (story.dialogueExpected) {
        expect(storyPracticeLesson(story), exercise.id).toBeNull()
        expect(dialoguePracticeLesson(story), exercise.id).not.toBeNull()
      } else {
        expect(storyPracticeLesson(story), exercise.id).not.toBeNull()
        expect(dialoguePracticeLesson(story), exercise.id).toBeNull()
      }
    }
    expect(exercises.filter((item) => selectPracticeRunner(item, false).runner === 'SharedStoryPracticeRunner')).toEqual([])
  })

  it('16 个单元项目的运行器与改动前单元项目页分派一致（仅 G1 故事项目迁入 V3、G2-U1/U2 项目迁入 golden）', () => {
    const projects = listUnitPracticeProjects()
    expect(projects.map((project) => project.id).sort()).toEqual(Object.keys(PROJECT_RUNNERS).sort())
    for (const project of projects) {
      const exercise = projectAsPracticeExercise(project)
      expect(exercise.id).toBe(project.id)
      const runner = selectPracticeRunner(exercise, true).runner
      expect(runner, project.id).toBe(PROJECT_RUNNERS[project.id])
      if (runner === 'StoryV3PracticeRunner') {
        expect(storyPracticeLesson(exercise as StoryPracticeExercise), project.id).not.toBeNull()
      }
    }
  })

  it('项目带 g2-golden 平台时走 G2 黄金运行器（此前单元项目页缺这一支）', () => {
    const project = getUnitPracticeProject('G2-U1')!
    const exercise = projectAsPracticeExercise({ ...project, platform: 'g2-golden' })
    expect(selectPracticeRunner(exercise, true).runner).toBe('G2GoldenPracticeRunner')
  })

  it('项目模式下 G1-U1-L01 练习不走专用运行器（它没有项目模式）', () => {
    const l01 = getPracticeExerciseById('G1-U1-L01/creative')!
    expect(selectPracticeRunner(l01, false).runner).toBe('StoryPracticeRunner')
    expect(selectPracticeRunner(l01, true).runner).toBe('SharedStoryPracticeRunner')
  })
})
