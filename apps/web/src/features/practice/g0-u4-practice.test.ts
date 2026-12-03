import { describe, expect, it } from 'vitest'

import { runGridProgram } from '@/features/lessons/grid/grid-engine'

import { G0_U4_PRACTICE, G0_U4_PROJECT } from './g0-u4-practice'
import type { GridPracticeExercise } from './practice-model'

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

describe('G0-U4 post-lesson practice', () => {
  it('covers all six G0-U4 lessons with three exercises each', () => {
    expect(Object.keys(G0_U4_PRACTICE).sort()).toEqual([
      'G0-U4-L01', 'G0-U4-L02', 'G0-U4-L03', 'G0-U4-L04', 'G0-U4-L05', 'G0-U4-L06',
    ])
    for (const level of Object.values(G0_U4_PRACTICE)) {
      expect(level.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
      expect(level.exercises.map((exercise) => exercise.id)).toEqual([
        `${level.lessonId}/basic`,
        `${level.lessonId}/advanced`,
        `${level.lessonId}/creative`,
      ])
    }
  })

  it('judges every grid solution on the level the child actually sees', () => {
    for (const level of Object.values(G0_U4_PRACTICE)) {
      for (const exercise of level.exercises) expectGridSolutions(exercise)
    }
    expectGridSolutions(projectExercise())
  })

  it('reproduces every grid counterexample failure exactly', () => {
    for (const level of Object.values(G0_U4_PRACTICE)) {
      for (const exercise of level.exercises) {
        for (const counter of exercise.counterExamples) {
          const run = runGridProgram(exercise.level, counter.program)
          expect(run.passed, `${exercise.id} counterexample passed unexpectedly`).toBe(false)
          expect(run.failure, `${exercise.id} counterexample`).toBe(counter.failure)
        }
      }
    }
    for (const counter of G0_U4_PROJECT.counterExamples ?? []) {
      expect(runGridProgram(G0_U4_PROJECT.level!, counter.program).failure).toBe(counter.failure)
    }
  })

  it('never preloads a complete answer and gives three hints', () => {
    for (const level of Object.values(G0_U4_PRACTICE)) {
      for (const exercise of level.exercises) {
        expect(exercise.hints).toHaveLength(3)
        expect(exercise.hints.every((hint) => hint.length > 0)).toBe(true)
        for (const solution of exercise.solutions) expect(exercise.starterBlocks).not.toEqual(solution)
      }
    }
  })
})

function projectExercise(): GridPracticeExercise {
  return {
    id: G0_U4_PROJECT.id,
    lessonId: G0_U4_PROJECT.unitId,
    unitId: G0_U4_PROJECT.unitId,
    track: G0_U4_PROJECT.track,
    kind: 'creative',
    engine: 'grid',
    title: G0_U4_PROJECT.title,
    scenario: G0_U4_PROJECT.theme,
    goal: G0_U4_PROJECT.goals.join('；'),
    minutes: [20, 40],
    hints: G0_U4_PROJECT.suggestions,
    allowedBlocks: G0_U4_PROJECT.allowedBlocks,
    starterBlocks: G0_U4_PROJECT.starterBlocks,
    transfer: 'unit project',
    level: G0_U4_PROJECT.level!,
    solutions: G0_U4_PROJECT.solutions ?? [],
    counterExamples: G0_U4_PROJECT.counterExamples ?? [],
  }
}
