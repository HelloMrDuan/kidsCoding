import { describe, expect, it } from 'vitest'

import { buildEventCoach } from '@/features/lessons/event-v3/event-v3-coach'
import { buildGridCoach } from '@/features/lessons/grid-v3/grid-v3-coach'
import { practiceHintStepCoach } from '@/features/lessons/workspace/practice-hint-coach'

import type { EventPracticeExercise, GridPracticeExercise, PracticeExercise, StoryPracticeExercise } from './practice-model'
import { listPracticeLessons, listUnitPracticeProjects } from './practice-registry'
import { selectPracticeRunner } from './practice-runner-select'
import {
  eventPracticeLesson,
  gridPracticeLesson,
  practiceHintCoachFor,
  practiceHints,
  practiceLessonId,
  practiceStudioLesson,
} from './practice-v3'
import { dialoguePracticeLesson } from './practice-v3-dialogue'
import { storyPracticeLesson } from './practice-v3-story'
import { projectAsPracticeExercise } from './unit-project-exercise'

/**
 * OPS-088 迁移缺失整改：V3 公共工作台的三级提示数据契约。
 *
 * - 全部 288 道练习与 16 个单元项目：三层提示都是非空、互不相同的原文。
 * - 走 V3 公共工作台的练习与项目（Grid / Event / 故事 / 对白）：任务栏提示卡
 *   拿到的三层就是 practiceHints(exercise) 原文，不改写、不追加、不混入其他关卡；
 *   派生课只有一关，不堆叠其他关卡的任务与提示。
 */
const exercises = listPracticeLessons().flatMap((level) => level.exercises)
const projects = listUnitPracticeProjects().map((project) => projectAsPracticeExercise(project))

type V3Entry = { exercise: PracticeExercise; project: boolean; runner: string }

const v3Entries: V3Entry[] = [
  ...exercises.map((exercise) => ({ exercise, project: false })),
  ...projects.map((exercise) => ({ exercise, project: true })),
].flatMap(({ exercise, project }) => {
  const runner = selectPracticeRunner(exercise, project).runner
  return runner === 'GridPracticeRunner' || runner === 'EventPracticeRunner' || runner === 'StoryV3PracticeRunner'
    ? [{ exercise, project, runner }]
    : []
})

/** 任务栏提示卡在真实插槽里拿到的教练模型。 */
function cardCoach(entry: V3Entry) {
  if (entry.runner === 'GridPracticeRunner') {
    const lesson = gridPracticeLesson(entry.exercise as GridPracticeExercise)
    expect(lesson.steps, entry.exercise.id).toHaveLength(1)
    return buildGridCoach(lesson, lesson.steps[0], 0)
  }
  if (entry.runner === 'EventPracticeRunner') {
    const lesson = eventPracticeLesson(entry.exercise as EventPracticeExercise)
    expect(lesson.steps, entry.exercise.id).toHaveLength(1)
    return buildEventCoach(lesson, lesson.steps[0], 0)
  }
  const story = entry.exercise as StoryPracticeExercise
  const lesson = story.dialogueExpected ? dialoguePracticeLesson(story) : storyPracticeLesson(story)
  expect(lesson, story.id).not.toBeNull()
  expect(lesson!.steps, story.id).toHaveLength(1)
  return practiceHintStepCoach(practiceHintCoachFor(story))
}

describe('OPS-088 练习三级提示数据契约', () => {
  it('288 道练习与 16 个单元项目都有三层非空、互不相同的提示原文', () => {
    expect(exercises).toHaveLength(288)
    expect(projects).toHaveLength(16)
    for (const item of [...exercises, ...projects]) {
      expect(item.hints.length, item.id).toBeGreaterThanOrEqual(3)
      const tiers = item.hints.slice(0, 3)
      for (const hint of tiers) {
        expect(typeof hint, item.id).toBe('string')
        expect(hint.trim().length, item.id).toBeGreaterThan(0)
      }
      expect(new Set(tiers.map((hint) => hint.trim())).size, item.id).toBe(3)
    }
  })

  it('V3 公共工作台覆盖 141 道练习与 8 个单元项目（Grid 48、Event 24、故事与对白 69；G0/G1 项目各 4）', () => {
    const count = (runner: string, project: boolean) =>
      v3Entries.filter((entry) => entry.runner === runner && entry.project === project).length
    expect(count('GridPracticeRunner', false)).toBe(48)
    expect(count('EventPracticeRunner', false)).toBe(24)
    expect(count('StoryV3PracticeRunner', false)).toBe(69)
    expect(v3Entries.filter((entry) => entry.project).map((entry) => entry.exercise.id).sort()).toEqual([
      'G0-U1/project', 'G0-U2/project', 'G0-U3/project', 'G0-U4/project',
      'G1-U1/project', 'G1-U2/project', 'G1-U3/project', 'G1-U4/project',
    ])
    expect(v3Entries.filter((entry) => (entry.exercise as StoryPracticeExercise).dialogueExpected).map((entry) => entry.exercise.id))
      .toEqual(['G1-U1-L02/basic', 'G1-U1-L02/advanced', 'G1-U1-L02/creative'])
  })

  it('每道 V3 练习与项目的任务栏提示卡就是 practiceHints 原文三层，第一关种类为学一学/想一想', () => {
    for (const entry of v3Entries) {
      const coach = cardCoach(entry)
      const expected = practiceHints(entry.exercise as Parameters<typeof practiceHints>[0])
      expect(coach.hints, entry.exercise.id).toEqual(expected)
      expect(['learn', 'review'], entry.exercise.id).toContain(coach.kind)
    }
  })

  it('工作台合同里的提示同为这份原文，派生课 id 与课堂课程 id 不同', () => {
    for (const entry of v3Entries) {
      const exercise = entry.exercise as Parameters<typeof practiceHints>[0]
      const lessonId = practiceLessonId(exercise)
      expect(lessonId, exercise.id).not.toBe(exercise.lessonId)
      const studio = practiceStudioLesson(exercise, lessonId, entry.project ? 'project' : 'exercise')
      expect(studio.hints, exercise.id).toEqual(practiceHints(exercise))
      expect(studio.taskPanelMode, exercise.id).toBe('slot')
    }
  })
})
