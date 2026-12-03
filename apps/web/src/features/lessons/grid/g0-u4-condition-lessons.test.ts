import { describe, expect, it } from 'vitest'

import { g0u4ConditionLessonList } from '@/content/curriculum/g0-u4-condition-lessons'
import { runGridProgram, type GridFailure, type GridLevel } from '@/features/lessons/grid/grid-engine'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { branchDepth, sanitizeProgram } from '@/features/lessons/blockly/program-tree'

const blocks = (program: Array<string | ProgramBlock>): ProgramBlock[] =>
  program.map((block) => (typeof block === 'string' ? { type: block } : block))

const flat = (...types: string[]): ProgramBlock[] => types.map((type) => ({ type }))

const run = (level: GridLevel, program: Array<string | ProgramBlock>) =>
  runGridProgram(level, blocks(program))

describe('G0-U4 condition curriculum', () => {
  it('registers all six lessons in order', () => {
    expect(g0u4ConditionLessonList.map((lesson) => lesson.id)).toEqual([
      'G0-U4-L01',
      'G0-U4-L02',
      'G0-U4-L03',
      'G0-U4-L04',
      'G0-U4-L05',
      'G0-U4-L06',
    ])
    for (const lesson of g0u4ConditionLessonList) {
      expect(lesson.steps).toHaveLength(5)
      expect(lesson.steps.map((step) => step.kind)).toEqual([
        'error-lab',
        'guided',
        'practice-a',
        'practice-b',
        'creative',
      ])
    }
  })

  for (const lesson of g0u4ConditionLessonList) {
    for (const step of lesson.steps) {
      it(`${lesson.id}/${step.id}: every solution passes`, () => {
        for (const solution of step.solutions) {
          const outcome = run(step.level, solution)
          expect(outcome.passed, `${lesson.id}/${step.id}: ${JSON.stringify(solution)} -> ${outcome.failure}`).toBe(true)
        }
      })

      it(`${lesson.id}/${step.id}: every counterexample fails with its declared code`, () => {
        for (const counter of step.counterExamples) {
          const outcome = run(step.level, counter.program)
          expect(outcome.passed, `${lesson.id}/${step.id}: counter passed: ${JSON.stringify(counter.program)}`).toBe(false)
          expect(outcome.failure, `${lesson.id}/${step.id}: ${JSON.stringify(counter.program)}`).toBe(counter.failure)
        }
      })
    }
  }

  it('a repeat around an if re-evaluates on every round', () => {
    const level: GridLevel = {
      cols: 4,
      rows: 1,
      start: { x: 0, y: 0, facing: 'right' },
      goal: { x: 3, y: 0 },
      water: [{ x: 1, y: 0 }],
    }
    const program: ProgramBlock[] = [
      { type: 'when_start' },
      {
        type: 'repeat_times',
        times: 2,
        body: [
          { type: 'if_else', condition: 'front_clear', then: [{ type: 'move_forward' }], else: [{ type: 'jump_forward' }] },
        ],
      },
    ]
    const outcome = runGridProgram(level, program)
    expect(outcome.passed).toBe(true)
    expect(outcome.frames.some((frame) => frame.action === 'jump_forward')).toBe(true)
  })

  it('counts each pinecone once and rejects a repeat pick', () => {
    const level: GridLevel = {
      cols: 3,
      rows: 1,
      start: { x: 0, y: 0, facing: 'right' },
      goal: { x: 2, y: 0 },
      pinecones: [{ x: 1, y: 0 }],
      needPinecones: 1,
    }
    const twice = runGridProgram(level, [
      { type: 'when_start' },
      { type: 'move_forward' },
      { type: 'pick_pinecone' },
      { type: 'pick_pinecone' },
    ])
    expect(twice.failure).toBe<GridFailure>('pinecone_twice')
    expect(runGridProgram(level, [{ type: 'when_start' }, { type: 'move_forward' }, { type: 'pick_pinecone' }, { type: 'move_forward' }]).passed).toBe(true)
  })

  it('the bridge and signal state really gate movement', () => {
    const bridge: GridLevel = {
      cols: 4,
      rows: 1,
      start: { x: 0, y: 0, facing: 'right' },
      goal: { x: 3, y: 0 },
      water: [{ x: 1, y: 0 }, { x: 2, y: 0 }],
      bridge: [{ x: 1, y: 0 }, { x: 2, y: 0 }],
      lever: { x: 0, y: 0 },
    }
    expect(runGridProgram(bridge, blocks(['when_start', 'move_forward'])).failure).toBe('bridge_closed')
    expect(runGridProgram(bridge, blocks(['when_start', 'pull_lever', 'move_forward', 'move_forward', 'move_forward'])).passed).toBe(true)

    const signal: GridLevel = {
      cols: 4,
      rows: 1,
      start: { x: 0, y: 0, facing: 'right' },
      goal: { x: 3, y: 0 },
      crosswalk: [{ x: 1, y: 0 }],
      signalButton: { x: 0, y: 0 },
      signal: 'red',
    }
    expect(runGridProgram(signal, blocks(['when_start', 'move_forward'])).failure).toBe('red_light')
    expect(runGridProgram(signal, blocks(['when_start', 'press_signal', 'move_forward', 'move_forward', 'move_forward'])).passed).toBe(true)
  })

  it('keeps the classic G0-U1 engine path unchanged', () => {
    const level: GridLevel = { cols: 3, rows: 1, start: { x: 0, y: 0, facing: 'right' }, goal: { x: 2, y: 0 } }
    expect(runGridProgram(level, flat('when_start', 'move_forward', 'move_forward')).passed).toBe(true)
    expect(runGridProgram(level, flat('when_start', 'move_forward')).failure).toBe('not_at_goal')
  })

  it('sanitizes condition and nested branches from an untrusted draft', () => {
    const known = new Set(['when_start', 'if_else', 'repeat_times', 'move_forward', 'pick_pinecone'])
    const sanitized = sanitizeProgram(
      [
        { type: 'when_start' },
        {
          type: 'if_else',
          condition: 'pinecone_here',
          then: [{ type: 'pick_pinecone' }],
          else: [
            { type: 'repeat_times', times: 2, body: [{ type: 'move_forward' }] },
            { type: 'if_else', condition: 'not_a_real_condition', then: [{ type: 'move_forward' }] },
          ],
        },
        { type: 'not_in_toolbox' },
      ],
      known,
      40,
    )
    expect(sanitized).toHaveLength(2)
    const branch = sanitized[1]
    expect(branch.condition).toBe('pinecone_here')
    expect(branch.then).toEqual([{ type: 'pick_pinecone' }])
    expect(branch.else?.[0]).toEqual({ type: 'repeat_times', times: 2, body: [{ type: 'move_forward' }] })
    expect(branch.else?.[1].condition).toBe('front_clear')
    expect(branchDepth(sanitized)).toBeLessThanOrEqual(2)
  })
})
