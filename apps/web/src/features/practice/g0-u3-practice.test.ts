import { describe, expect, it } from 'vitest'

import { toEventScripts } from '@/content/curriculum/g0-u2-event-lessons'
import { checkEventGoal } from '@/features/lessons/event/event-engine'
import { runGridProgram } from '@/features/lessons/grid/grid-engine'

import { G0_U3_EVENT_PRACTICE, G0_U3_GRID_PRACTICE, G0_U3_PROJECT } from './g0-u3-practice'
import { resolveEventPracticeGoal, type EventPracticeExercise, type GridPracticeExercise } from './practice-model'

function gridLevel(exercise: GridPracticeExercise, choiceIndex?: number) {
  const choice = choiceIndex === undefined ? undefined : exercise.goalChoices?.[choiceIndex]
  const level = choice?.level ?? exercise.level
  return choice ? { ...level, goal: choice.cell } : level
}

function expectGridSolutions(exercise: GridPracticeExercise) {
  if (exercise.goalChoices) {
    expect(exercise.solutions.length).toBe(exercise.goalChoices.length)
    exercise.goalChoices.forEach((_, index) => {
      const run = runGridProgram(gridLevel(exercise, index), exercise.solutions[index])
      expect(run.passed, `${exercise.id} choice ${index}: ${run.message}`).toBe(true)
    })
    return
  }
  exercise.solutions.forEach((solution) => {
    const run = runGridProgram(gridLevel(exercise), solution)
    expect(run.passed, `${exercise.id}: ${run.message}`).toBe(true)
  })
}

function expectEventSolutions(exercise: EventPracticeExercise) {
  if (exercise.choices) {
    expect(exercise.solutions.length).toBe(exercise.choices.length)
    exercise.choices.forEach((choice, index) => {
      const goal = resolveEventPracticeGoal(exercise, choice.target)
      const check = checkEventGoal(exercise.level, toEventScripts(exercise.solutions[index]), goal.expectations, goal.probes)
      expect(check.passed, `${exercise.id} ${choice.target}: ${check.failure}`).toBe(true)
    })
    return
  }
  exercise.solutions.forEach((solution) => {
    const goal = resolveEventPracticeGoal(exercise)
    const check = checkEventGoal(exercise.level, toEventScripts(solution), goal.expectations, goal.probes)
    expect(check.passed, `${exercise.id}: ${check.failure}`).toBe(true)
  })
}

describe('G0-U3 post-lesson practice', () => {
  it('covers all six G0-U3 lessons with three exercises each', () => {
    expect(Object.keys(G0_U3_GRID_PRACTICE).sort()).toEqual(['G0-U3-L01', 'G0-U3-L02', 'G0-U3-L03', 'G0-U3-L05'])
    expect(Object.keys(G0_U3_EVENT_PRACTICE).sort()).toEqual(['G0-U3-L04', 'G0-U3-L06'])
    for (const level of [...Object.values(G0_U3_GRID_PRACTICE), ...Object.values(G0_U3_EVENT_PRACTICE)]) {
      expect(level.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
      expect(level.exercises.map((exercise) => exercise.id)).toEqual([
        `${level.lessonId}/basic`,
        `${level.lessonId}/advanced`,
        `${level.lessonId}/creative`,
      ])
    }
  })

  it('judges every grid solution on the level the child actually sees', () => {
    for (const level of Object.values(G0_U3_GRID_PRACTICE)) {
      for (const exercise of level.exercises) expectGridSolutions(exercise)
    }
    expectGridSolutions(G0_U3_PROJECT_EXERCISE())
  })

  it('judges every event solution with the real event engine', () => {
    for (const level of Object.values(G0_U3_EVENT_PRACTICE)) {
      for (const exercise of level.exercises) expectEventSolutions(exercise)
    }
  })

  it('reproduces every grid counterexample failure exactly', () => {
    for (const level of Object.values(G0_U3_GRID_PRACTICE)) {
      for (const exercise of level.exercises) {
        for (const counter of exercise.counterExamples) {
          const run = runGridProgram(exercise.level, counter.program)
          expect(run.passed, `${exercise.id} counterexample passed unexpectedly`).toBe(false)
          expect(run.failure, `${exercise.id} counterexample`).toBe(counter.failure)
        }
      }
    }
    for (const counter of G0_U3_PROJECT.counterExamples ?? []) {
      expect(runGridProgram(G0_U3_PROJECT.level!, counter.program).failure).toBe(counter.failure)
    }
  })

  it('reproduces every event counterexample failure exactly', () => {
    for (const level of Object.values(G0_U3_EVENT_PRACTICE)) {
      for (const exercise of level.exercises) {
        const target = exercise.choices?.[0]?.target
        const goal = resolveEventPracticeGoal(exercise, target)
        for (const counter of exercise.counterExamples) {
          const check = checkEventGoal(exercise.level, toEventScripts(counter.scripts), goal.expectations, goal.probes)
          expect(check.passed, `${exercise.id} counterexample passed unexpectedly`).toBe(false)
          expect(check.failure, `${exercise.id} counterexample`).toBe(counter.failure)
        }
      }
    }
  })

  it('never preloads a complete answer and gives three hints', () => {
    for (const level of [...Object.values(G0_U3_GRID_PRACTICE), ...Object.values(G0_U3_EVENT_PRACTICE)]) {
      for (const exercise of level.exercises) {
        expect(exercise.hints).toHaveLength(3)
        expect(exercise.hints.every((hint) => hint.length > 0)).toBe(true)
        if (exercise.engine === 'grid') {
          for (const solution of exercise.solutions) expect(exercise.starterBlocks).not.toEqual(solution)
        } else {
          const starter = toEventScripts(exercise.starterScripts ?? {})
          for (const solution of exercise.solutions) expect(starter).not.toEqual(toEventScripts(solution))
        }
      }
    }
  })
})

/** The unit project shares the grid runner shape; test it as one more exercise. */
function G0_U3_PROJECT_EXERCISE(): GridPracticeExercise {
  return {
    id: G0_U3_PROJECT.id,
    lessonId: G0_U3_PROJECT.unitId,
    unitId: G0_U3_PROJECT.unitId,
    track: G0_U3_PROJECT.track,
    kind: 'creative',
    engine: 'grid',
    title: G0_U3_PROJECT.title,
    scenario: G0_U3_PROJECT.theme,
    goal: G0_U3_PROJECT.goals.join('；'),
    minutes: [20, 40],
    hints: G0_U3_PROJECT.suggestions,
    allowedBlocks: G0_U3_PROJECT.allowedBlocks,
    starterBlocks: G0_U3_PROJECT.starterBlocks,
    transfer: 'unit project',
    level: G0_U3_PROJECT.level!,
    solutions: G0_U3_PROJECT.solutions ?? [],
    counterExamples: G0_U3_PROJECT.counterExamples ?? [],
  }
}
