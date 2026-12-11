import { describe, expect, it } from 'vitest'

import { judgeTurnTakingProgram } from './g1-u1-l02-judging'
import {
  G1_MIGRATED_SNAPSHOT_STEPS,
  G1_MIGRATED_STORY_CASES,
  lessonForCase,
} from './g1-migrated-snapshot-steps'
import type { StoryLesson, StoryStep } from './story-model'
import { judgeStory } from './story-goals'

describe('G1 migrated story examples', () => {
  it('covers 23 lessons with four judged steps each (L02 included)', () => {
    const lessons = new Set(G1_MIGRATED_STORY_CASES.map((item) => item.lessonId))
    expect(lessons.size).toBe(23)
    expect(G1_MIGRATED_STORY_CASES).toHaveLength(92)
    expect(G1_MIGRATED_SNAPSHOT_STEPS).toHaveLength(92)
  })

  it('has one snapshot row per case with a positive and a negative example', () => {
    const keys = G1_MIGRATED_STORY_CASES.map((item) => `${item.lessonId}:${item.stepId}`)
    expect(new Set(keys).size).toBe(keys.length)
    for (const row of G1_MIGRATED_SNAPSHOT_STEPS) {
      expect(row.positiveExamples).toHaveLength(1)
      expect(row.negativeExamples).toHaveLength(1)
      expect(row.positiveExamples[0]).toMatch(/^正例：.+/)
      expect(row.negativeExamples[0]).toMatch(/^反例：.+/)
    }
  })

  for (const item of G1_MIGRATED_STORY_CASES) {
    it(`${item.lessonId}/${item.stepId} runs the documented positive and negative`, () => {
      const lesson = lessonForCase(item)
      expect(lesson, `lesson ${item.lessonId} exists`).toBeTruthy()
      const step = lesson!.steps.find((candidate) => candidate.id === item.stepId)
      expect(step, `step ${item.stepId} exists`).toBeTruthy()

      if (item.model === 'turn-taking') {
        const positive = judgeTurnTakingProgram(item.positive)
        expect(positive.passed, 'positive program passes').toBe(true)
        const negative = judgeTurnTakingProgram(item.negative)
        if (item.negativeFailure === 'no_extension') {
          expect(negative.passed).toBe(true)
          expect(negative.hasExtension).toBe(false)
        } else {
          expect(negative.passed).toBe(false)
          expect(negative.failure).toBe(item.negativeFailure)
        }
        return
      }

      const storyLesson = lesson as StoryLesson
      const storyStep = step as StoryStep
      const options = item.clicks ? { clicks: item.clicks } : {}
      const positive = judgeStory(storyLesson, storyStep, item.positive, options)
      expect(positive.passed, `positive program passes: ${positive.message}`).toBe(true)
      const negative = judgeStory(storyLesson, storyStep, item.negative, options)
      expect(negative.passed).toBe(false)
      expect(negative.failure).toBe(item.negativeFailure)
    })
  }
})
