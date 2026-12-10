import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { isValidStoryDraft } from '@/features/lessons/story/story-draft'
import { judgeStory } from '@/features/lessons/story/story-goals'
import { StoryLessonRunAdapter } from '@/features/lessons/story/story-run-adapter'
import { programNeedsClick } from '@/features/lessons/story/story-runtime'

import { evaluateG1StoryPractice, G1_STORY_PRACTICE, G1_STORY_PROJECTS, sourceStepFor } from './g1-story-practice'
import type { StoryPracticeExercise } from './practice-model'
import type { PracticeDraft } from './practice-storage'
import { PRACTICE_STEP_ID } from './practice-v3'
import {
  storyDataFromPractice,
  storyEnvelopeFromData,
  storyPracticeConclusion,
  storyPracticeLesson,
  storyPracticeRunAdapter,
  type StoryPracticeRunReport,
} from './practice-v3-story'
import { projectAsPracticeExercise } from './unit-project-exercise'

/** 与 g1-story-practice.test.ts 同一规则：需要点击的程序按源课程第一个宝箱 / 按钮点够次数。 */
function clicksFor(exercise: StoryPracticeExercise, program: ProgramBlock[]): string[] {
  if (!programNeedsClick(program)) return []
  const resolved = sourceStepFor(exercise)
  if (!resolved) return []
  const clickable = resolved.lesson.props.find((prop) => prop.kind === 'chest' || prop.kind === 'button')
  if (!clickable) return []
  const required = exercise.requiredClicks ?? resolved.step.requiredClicks ?? 1
  return Array.from({ length: required }, () => clickable.id)
}

const practiceItems = Object.values(G1_STORY_PRACTICE)
  .flatMap((level) => level.exercises)
  .filter((exercise) => !exercise.dialogueExpected)
const projectItems = Object.values(G1_STORY_PROJECTS)
  .map((project) => projectAsPracticeExercise(project))
  .filter((exercise): exercise is StoryPracticeExercise => exercise.engine === 'story')
const items: StoryPracticeExercise[] = [...practiceItems, ...projectItems]

function programsOf(exercise: StoryPracticeExercise): { label: string; program: ProgramBlock[] }[] {
  return [
    { label: 'starter', program: exercise.starterBlocks },
    ...(exercise.solutions ?? []).map((program, index) => ({ label: `solution ${index}`, program })),
    ...exercise.counterExamples.map((counter, index) => ({ label: `counter ${index}`, program: counter.program })),
  ]
}

const envelope = (blocks: ProgramBlock[], passed: boolean) => ({ blocks, passed }) as unknown as PracticeDraft

describe('OPS-088 G1 故事练习迁入 V3 故事工作台', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('覆盖 66 道故事练习 + 4 个单元项目', () => {
    expect(practiceItems).toHaveLength(66)
    expect(projectItems).toHaveLength(4)
  })

  it('派生课只有一关 guided 练习关，id 与课程 id 不同', () => {
    for (const exercise of items) {
      const lesson = storyPracticeLesson(exercise)
      expect(lesson, exercise.id).not.toBeNull()
      expect(lesson!.id).not.toBe(exercise.sourceLessonId)
      expect(lesson!.id.startsWith('practice-')).toBe(true)
      expect(lesson!.steps).toHaveLength(1)
      expect(lesson!.steps[0].id).toBe(PRACTICE_STEP_ID)
      expect(lesson!.steps[0].kind).toBe('guided')
      expect(lesson!.steps[0].starterBlocks).toEqual(exercise.starterBlocks)
      expect(lesson!.steps[0].allowedBlocks).toEqual(exercise.allowedBlocks)
    }
  })

  it('判定对等：起始程序、全部正例与反例在派生课上的判定与旧练习判定逐条相同', () => {
    let compared = 0
    for (const exercise of items) {
      const lesson = storyPracticeLesson(exercise)!
      for (const { label, program } of programsOf(exercise)) {
        const clicks = clicksFor(exercise, program)
        const before = evaluateG1StoryPractice(exercise, program, clicks)
        const after = judgeStory(lesson, lesson.steps[0], program, { clicks })
        expect(after.passed, `${exercise.id} ${label}`).toBe(before.passed)
        expect(after.failure, `${exercise.id} ${label}`).toBe(before.failure)
        compared += 1
      }
      for (const counter of exercise.counterExamples) {
        expect(judgeStory(lesson, lesson.steps[0], counter.program, { clicks: clicksFor(exercise, counter.program) }).failure, exercise.id)
          .toBe(counter.failure)
      }
    }
    expect(compared).toBeGreaterThan(items.length * 3)
  })

  it('真实运行课堂 StoryLessonRunAdapter：正例通过显示 successText，反例上报原失败码与练习诊断', async () => {
    vi.useFakeTimers()
    let ran = 0
    for (const exercise of items) {
      const lesson = storyPracticeLesson(exercise)!
      const solution = (exercise.solutions ?? []).find((program) => !programNeedsClick(program))
      const counter = exercise.counterExamples.find((item) => !programNeedsClick(item.program))
      for (const [program, expectedFailure] of [
        ...(solution ? [[solution, null] as const] : []),
        ...(counter ? [[counter.program, counter.failure] as const] : []),
      ]) {
        const inner = new StoryLessonRunAdapter(lesson)
        const reports: StoryPracticeRunReport[] = []
        const adapter = storyPracticeRunAdapter(inner, exercise, (report) => reports.push(report), () => {})
        let finished = false
        adapter.runProgram(storyDataFromPractice(lesson, envelope([...program], false)), (event) => {
          if (event.kind === 'finished') finished = true
        })
        vi.runAllTimers()
        expect(finished, `${exercise.id} finished`).toBe(true)
        const judgment = adapter.getJudgmentResult!()
        expect(judgment, exercise.id).not.toBeNull()
        expect(adapter.getJudgmentResult!()).toBe(judgment)
        await Promise.resolve()
        expect(reports, exercise.id).toEqual([{ passed: expectedFailure === null, failure: expectedFailure }])
        expect(judgment!.passed).toBe(expectedFailure === null)
        expect(judgment!.conclusion).toBe(storyPracticeConclusion(exercise, expectedFailure === null, expectedFailure, inner.getJudgmentResult()!.conclusion))
        if (expectedFailure === null) expect(judgment!.conclusion).toBe(exercise.successText)
        inner.stop()
        ran += 1
      }
    }
    expect(ran).toBeGreaterThan(items.length)
  })

  it('练习信封往返：程序与通过记录原样恢复；空信封显示起始程序', () => {
    for (const exercise of items) {
      const lesson = storyPracticeLesson(exercise)!
      const solution = exercise.solutions![0]
      const restored = storyDataFromPractice(lesson, envelope(solution, true))
      expect(isValidStoryDraft(restored, lesson), exercise.id).toBe(true)
      expect(storyEnvelopeFromData(lesson, restored)).toEqual({ blocks: solution, passed: true })
      const empty = storyDataFromPractice(lesson, envelope([], false))
      expect(storyEnvelopeFromData(lesson, empty)).toEqual({ blocks: exercise.starterBlocks, passed: false })
    }
  })
})
