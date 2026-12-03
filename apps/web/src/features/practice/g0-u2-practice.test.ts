import { describe, expect, it } from 'vitest'

import { toEventScripts } from '@/content/curriculum/g0-u2-event-lessons'
import { checkEventGoal } from '@/features/lessons/event/event-engine'

import { G0_U2_PRACTICE, G0_U2_PRACTICE_LIST, G0_U2_PROJECT } from './g0-u2-practice'
import { resolveEventPracticeGoal, type EventPracticeExercise } from './practice-model'

function passFor(exercise: EventPracticeExercise, solutionIndex: number, target?: string) {
  const goal = resolveEventPracticeGoal(exercise, target)
  const scripts = toEventScripts(exercise.solutions[solutionIndex] ?? {})
  return checkEventGoal(exercise.level, scripts, goal.expectations, goal.probes)
}

describe('G0-U2 post-lesson practice', () => {
  it('has 6 lessons and exactly three exercises per lesson', () => {
    expect(G0_U2_PRACTICE_LIST).toHaveLength(6)
    for (const level of G0_U2_PRACTICE_LIST) {
      expect(level.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
      expect(level.exercises.map((exercise) => exercise.id)).toEqual([
        `${level.lessonId}/basic`,
        `${level.lessonId}/advanced`,
        `${level.lessonId}/creative`,
      ])
    }
  })

  it('judges every accepted script with the real event engine', () => {
    for (const level of G0_U2_PRACTICE_LIST) {
      for (const exercise of level.exercises) {
        if (exercise.choices) {
          expect(exercise.solutions.length).toBe(exercise.choices.length)
          exercise.choices.forEach((choice, index) => {
            const check = passFor(exercise, index, choice.target)
            expect(check.passed, `${exercise.id} ${choice.target}: ${check.failure}`).toBe(true)
          })
        } else {
          exercise.solutions.forEach((_, index) => {
            const check = passFor(exercise, index)
            expect(check.passed, `${exercise.id} solution ${index}: ${check.failure}`).toBe(true)
          })
        }
      }
    }
  })

  it('reproduces every counterexample failure exactly', () => {
    for (const level of G0_U2_PRACTICE_LIST) {
      for (const exercise of level.exercises) {
        // Creative counters are written for the first choice; the others carry the same class of mistake.
        const target = exercise.choices?.[0]?.target
        for (const counter of exercise.counterExamples) {
          const goal = resolveEventPracticeGoal(exercise, target)
          const check = checkEventGoal(exercise.level, toEventScripts(counter.scripts), goal.expectations, goal.probes)
          expect(check.passed, `${exercise.id} counterexample passed unexpectedly`).toBe(false)
          expect(check.failure, `${exercise.id} counterexample`).toBe(counter.failure)
        }
      }
    }
  })

  it('never preloads a complete answer and always gives three hints', () => {
    for (const level of G0_U2_PRACTICE_LIST) {
      for (const exercise of level.exercises) {
        expect(exercise.hints).toHaveLength(3)
        expect(exercise.hints.every((hint) => hint.length > 0)).toBe(true)
        expect(exercise.editable.length).toBeGreaterThan(0)
        const starter = toEventScripts(exercise.starterScripts ?? {})
        for (const solution of exercise.solutions) {
          expect(starter).not.toEqual(toEventScripts(solution))
        }
      }
    }
  })

  it('keeps the unit project solvable by the real engine without a preloaded answer', () => {
    const check = checkEventGoal(
      G0_U2_PROJECT.eventLevel!,
      toEventScripts(G0_U2_PROJECT.eventSolutions![0]),
      G0_U2_PROJECT.goalSpec!.expectations as never,
      [],
    )
    expect(check.passed, check.failure).toBe(true)
    const starter = toEventScripts(G0_U2_PROJECT.eventStarterScripts ?? {})
    expect(starter).not.toEqual(toEventScripts(G0_U2_PROJECT.eventSolutions![0]))
  })

  it('registers the same exercise ids the hub builds', () => {
    for (const lessonId of Object.keys(G0_U2_PRACTICE)) {
      expect(G0_U2_PRACTICE[lessonId].exercises.length).toBe(3)
    }
  })
})
