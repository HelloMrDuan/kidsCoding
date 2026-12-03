import { describe, expect, it } from 'vitest'

import { runGridProgram } from '@/features/lessons/grid/grid-engine'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { G0_U1_PRACTICE_LIST, G0_U1_PROJECT } from './g0-u1-practice'
import { starterIsAnswer, type GridPracticeExercise } from './practice-model'

function levelFor(exercise: GridPracticeExercise, goal?: { x: number; y: number }) {
  return goal ? { ...exercise.level, goal } : exercise.level
}

function expectPass(exercise: GridPracticeExercise, goal?: { x: number; y: number }) {
  for (const solution of exercise.solutions) {
    const run = runGridProgram(levelFor(exercise, goal), solution)
    expect(run.passed, `${exercise.id} solution failed: ${run.message}`).toBe(true)
  }
}

describe('G0-U1 post-lesson practice', () => {
  it('has exactly three exercises per lesson, one of each kind', () => {
    expect(G0_U1_PRACTICE_LIST).toHaveLength(6)
    for (const level of G0_U1_PRACTICE_LIST) {
      expect(level.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
      expect(level.exercises.map((exercise) => exercise.id)).toEqual([
        `${level.lessonId}/basic`,
        `${level.lessonId}/advanced`,
        `${level.lessonId}/creative`,
      ])
    }
  })

  it('judges every claimed solution with the real grid engine', () => {
    for (const level of G0_U1_PRACTICE_LIST) {
      for (const exercise of level.exercises) {
        expectPass(exercise)
        if (exercise.goalChoices) {
          for (const choice of exercise.goalChoices) {
            // Every offered goal must be reachable; exact routes stay open.
            const any = exercise.solutions.some((solution) => runGridProgram(levelFor(exercise, choice.cell), solution).passed)
            if (!any) {
              // Creative routes can differ per goal; probe with a breadth-first route.
              expect(findRoute(exercise, choice.cell), `${exercise.id} ${choice.label}`).not.toBeNull()
            }
          }
        }
      }
    }
  })

  it('reproduces every counterexample failure exactly', () => {
    for (const level of G0_U1_PRACTICE_LIST) {
      for (const exercise of level.exercises) {
        for (const counter of exercise.counterExamples) {
          const run = runGridProgram(exercise.level, counter.program)
          expect(run.passed, `${exercise.id} counterexample passed unexpectedly`).toBe(false)
          expect(run.failure, `${exercise.id} counterexample`).toBe(counter.failure)
        }
      }
    }
  })

  it('never preloads a complete answer, and always gives three hints', () => {
    for (const level of G0_U1_PRACTICE_LIST) {
      for (const exercise of level.exercises) {
        expect(exercise.hints).toHaveLength(3)
        expect(exercise.hints.every((hint) => hint.length > 0)).toBe(true)
        expect(starterIsAnswer(exercise)).toBe(false)
        expect(exercise.starterBlocks.length).toBeLessThan(Math.max(...exercise.solutions.map((item) => item.length)) + 1)
      }
    }
  })

  it('keeps the unit project objectively solvable without a preloaded answer', () => {
    for (const solution of G0_U1_PROJECT.solutions ?? []) {
      const run = runGridProgram(G0_U1_PROJECT.level!, solution)
      expect(run.passed, run.message).toBe(true)
      expect(run.frames.some((frame) => frame.action === 'pick_key')).toBe(true)
      expect(run.frames.some((frame) => frame.action === 'open_door')).toBe(true)
    }
    expect(G0_U1_PROJECT.starterBlocks).not.toEqual(G0_U1_PROJECT.solutions?.[0])
    for (const counter of G0_U1_PROJECT.counterExamples ?? []) {
      expect(runGridProgram(G0_U1_PROJECT.level!, counter.program).failure).toBe(counter.failure)
    }
  })
})

/** Independent reachability check for open creative goal choices. */
function findRoute(exercise: GridPracticeExercise, goal: { x: number; y: number }): ProgramBlock[] | null {
  const level = levelFor(exercise, goal)
  const blocks = [level.start.x + level.start.y * level.cols]
  const queue: Array<{ x: number; y: number; path: ProgramBlock[] }> = [
    { x: level.start.x, y: level.start.y, path: [{ type: 'when_start' }] },
  ]
  const seen = new Set(blocks)
  while (queue.length) {
    const current = queue.shift()!
    if (current.x === goal.x && current.y === goal.y) return current.path
    for (const [type, dx, dy] of [
      ['move_right_cell', 1, 0],
      ['move_left', -1, 0],
      ['move_up', 0, -1],
      ['move_down', 0, 1],
    ] as const) {
      const x = current.x + dx
      const y = current.y + dy
      const key = x + y * level.cols
      if (x < 0 || y < 0 || x >= level.cols || y >= level.rows || seen.has(key)) continue
      if (level.rocks?.some((cell) => cell.x === x && cell.y === y)) continue
      if (level.water?.some((cell) => cell.x === x && cell.y === y)) continue
      if (level.door && level.door.x === x && level.door.y === y) continue
      seen.add(key)
      queue.push({ x, y, path: [...current.path, { type }] })
    }
  }
  return null
}
