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

describe('OPS-077: hint routes the child is told to follow must really pass', () => {
  const block = (type: string): ProgramBlock => ({ type })
  const program = (...types: string[]): ProgramBlock[] => [{ type: 'when_start' }, ...types.map(block)]
  const exerciseById = (id: string) =>
    G0_U1_PRACTICE_LIST.flatMap((level) => level.exercises).find((exercise) => exercise.id === id)!

  it('L01/creative: the hint route to the farthest friend ends on that friend (was 1 short)', () => {
    const exercise = exerciseById('G0-U1-L01/creative')
    expect(exercise.hints[2]).toContain('再向右 3 格')
    // R2, D1, R3, U1: (0,0) -> (2,0) -> (2,1) -> (5,1) -> (5,0) 小鹿家，绕开 (3,0) 的水洼。
    const run = runGridProgram(levelFor(exercise, { x: 5, y: 0 }), program('move_right_cell', 'move_right_cell', 'move_down', 'move_right_cell', 'move_right_cell', 'move_right_cell', 'move_up'))
    expect(run.passed, run.message).toBe(true)
  })

  it('L05/advanced + creative: the hint route opens the door from beside it, not on it', () => {
    for (const id of ['G0-U1-L05/advanced', 'G0-U1-L05/creative']) {
      const exercise = exerciseById(id)
      expect(exercise.hints[2]).toContain('右 1 格，开门')
      // R1 捡钥匙，U1，R1 到门旁再开门，R2，U1 到 (4,0)。
      const run = runGridProgram(
        exercise.level,
        program('move_right_cell', 'pick_key', 'move_up', 'move_right_cell', 'open_door', 'move_right_cell', 'move_right_cell', 'move_up'),
      )
      expect(run.passed, `${id}: ${run.message}`).toBe(true)
      // The old hint walked one more cell onto the locked door itself and never got to open it.
      const old = runGridProgram(
        exercise.level,
        program('move_right_cell', 'pick_key', 'move_up', 'move_right_cell', 'move_right_cell', 'open_door', 'move_right_cell', 'move_up'),
      )
      expect(old.passed).toBe(false)
      expect(old.failure).toBe('door_locked')
    }
  })

  it('L06/creative: the hint route to the farthest treehouse stays off the puddle', () => {
    const exercise = exerciseById('G0-U1-L06/creative')
    expect(exercise.hints[2]).toContain('向右 2 格，再向上 1 格、向右 3 格、向上 1 格')
    // D2, R2, U1, R3, U1: (0,0) -> (0,2) -> (2,2) -> (2,1) -> (5,1) -> (5,0)，不踩 (3,2) 的水洼。
    const run = runGridProgram(levelFor(exercise, { x: 5, y: 0 }), program('move_down', 'move_down', 'move_right_cell', 'move_right_cell', 'move_up', 'move_right_cell', 'move_right_cell', 'move_right_cell', 'move_up'))
    expect(run.passed, run.message).toBe(true)
  })

  it('L06/basic: the scenario names the real start corner (top-left, y = 0 is the top row)', () => {
    const exercise = exerciseById('G0-U1-L06/basic')
    expect(exercise.level.start).toEqual({ x: 0, y: 0, facing: 'right' })
    expect(exercise.scenario).toContain('从左上角走到右下角的树洞')
  })
})
