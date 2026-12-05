import { describe, expect, it } from 'vitest'

import { G1_U1_L01_STORY_LESSON } from '@/content/curriculum/g1-u1-story-lessons'
import { judgeStoryProgram } from '@/features/lessons/story/g1-u1-l01-judging'

import { evaluateStoryPractice, G1_U1_PRACTICE } from './g1-u1-practice'
import { starterIsAnswer, type StoryPracticeExercise } from './practice-model'

const level = G1_U1_PRACTICE['G1-U1-L01']
const exercises = level.exercises as StoryPracticeExercise[]

describe('G1-U1-L01 post-lesson practice', () => {
  it('covers the one G1 lesson available on main with three exercises', () => {
    expect(Object.keys(G1_U1_PRACTICE)).toEqual(['G1-U1-L01'])
    expect(exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
    expect(exercises.map((exercise) => exercise.id)).toEqual([
      'G1-U1-L01/basic',
      'G1-U1-L01/advanced',
      'G1-U1-L01/creative',
    ])
    const stepIds = new Set(G1_U1_L01_STORY_LESSON.steps.map((step) => step.id))
    for (const exercise of exercises) {
      expect(exercise.sourceLessonId).toBe(G1_U1_L01_STORY_LESSON.id)
      expect(stepIds.has(exercise.sourceStepId), `${exercise.id} source step`).toBe(true)
    }
  })

  it('runs every accepted program through the real L01 story judge', () => {
    for (const exercise of exercises) {
      for (const goal of exercise.goals!) {
        expect(goal.solutions.length, `${exercise.id}/${goal.id} solutions`).toBeGreaterThan(0)
        goal.solutions.forEach((solution, index) => {
          const check = evaluateStoryPractice(exercise, solution, goal.id)
          expect(check.passed, `${exercise.id}/${goal.id} solution ${index}: ${check.failure}`).toBe(true)
          expect(check.failure).toBeNull()
        })
      }
    }
  })

  it('reproduces every counterexample failure exactly', () => {
    for (const exercise of exercises) {
      for (const counter of exercise.counterExamples) {
        const goalId = counter.goalId ?? exercise.goals![0].id
        const check = evaluateStoryPractice(exercise, counter.program, goalId)
        expect(check.passed, `${exercise.id} counterexample passed unexpectedly`).toBe(false)
        expect(check.failure, `${exercise.id} counterexample`).toBe(counter.failure)
      }
    }
  })

  it('still uses the classroom judge failures, not a parallel judge', () => {
    const wrongOrder = judgeStoryProgram([{ type: 'when_start' }, { type: 'move_right' }, { type: 'say_line', line: 'opening' }])
    expect(wrongOrder.failure).toBe('say_after_move')
    const moveOnly = judgeStoryProgram([{ type: 'when_start' }, { type: 'move_right' }])
    expect(moveOnly.failure).toBe('move_only')
  })

  it('gives three hidden hints and never preloads a complete answer', () => {
    for (const exercise of exercises) {
      expect(exercise.hints).toHaveLength(3)
      expect(exercise.hints.every((hint) => hint.length > 0)).toBe(true)
      expect(starterIsAnswer(exercise), `${exercise.id} starter is an answer`).toBe(false)
      expect(exercise.allowedBlocks).toEqual(['when_start', 'say_line', 'move_right', 'switch_character'])
    }
  })

  it('offers different creative versions with real, distinct goals', () => {
    const creative = exercises.find((exercise) => exercise.kind === 'creative')!
    expect(creative.goals!.map((goal) => goal.id)).toEqual(['fox-solo', 'audience-duet'])
    expect(creative.goals![0].solutions).not.toEqual(creative.goals![1].solutions)
    const solo = evaluateStoryPractice(creative, creative.goals![0].solutions[0], 'fox-solo')
    const duet = evaluateStoryPractice(creative, creative.goals![1].solutions[0], 'audience-duet')
    expect(solo.passed).toBe(true)
    expect(duet.passed).toBe(true)
    expect(solo.result.foxPosition).toBeGreaterThanOrEqual(300)
    expect(duet.result.audiencePosition).toBeGreaterThanOrEqual(100)
    expect(duet.result.hasExtension).toBe(true)
  })
})
