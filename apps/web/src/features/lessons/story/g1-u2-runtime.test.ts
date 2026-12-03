import { describe, expect, it } from 'vitest'

import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import { G1_U2_LESSONS } from './g1-u2-story-lessons'
import { judgeStory } from './story-goals'
import type { StoryLesson, StoryStep } from './story-model'
import { getStoryLesson, listStoryLessons } from './story-registry'

const lesson = (id: string): StoryLesson => {
  const found = G1_U2_LESSONS.find((item) => item.id === id)
  if (!found) throw new Error(`missing ${id}`)
  return found
}

function stepOf(value: StoryLesson, index: number): StoryStep {
  const step = value.steps[index]
  if (!step) throw new Error(`missing step ${index}`)
  return step
}

const setX = (x: number): ProgramBlock => ({ type: 'story_set_x', fields: { X: String(x) } })
const setY = (y: number): ProgramBlock => ({ type: 'story_set_y', fields: { Y: String(y) } })
const changeX = (dx: number): ProgramBlock => ({ type: 'story_change_x', fields: { DX: String(dx) } })
const changeY = (dy: number): ProgramBlock => ({ type: 'story_change_y', fields: { DY: String(dy) } })
const speed = (value: number): ProgramBlock => ({ type: 'story_set_speed', fields: { SPEED: String(value) } })
const move = (steps: number): ProgramBlock => ({ type: 'story_move_forward', fields: { STEPS: String(steps) } })
const turn = (deg: 90 | -90): ProgramBlock => ({ type: 'story_turn', fields: { DEG: String(deg) } })
const wait = (ms: number): ProgramBlock => ({ type: 'story_wait', fields: { MS: String(ms) } })
const announce = (line: string): ProgramBlock => ({ type: 'story_announce', line })
const start = { type: 'when_start' }

describe('G1-U2 coordinate and motion lessons', () => {
  it('L01: set y before x misses (60,0); x-then-y passes', () => {
    const value = lesson('G1-U2-L01')
    const fail = judgeStory(value, stepOf(value, 0), stepOf(value, 0).starterBlocks)
    expect(fail.passed).toBe(false)
    expect(fail.failure).toBe('up_before_right')

    const pass = judgeStory(value, stepOf(value, 1), [start, setX(0), setY(0), setX(60), setY(40)])
    expect(pass.passed).toBe(true)
    expect(pass.sim.final.actors.fox.x).toBe(60)
    expect(pass.sim.final.actors.fox.y).toBe(40)
  })

  it('L02: positive x misses the left-side treasure; -80,20 passes', () => {
    const value = lesson('G1-U2-L02')
    const fail = judgeStory(value, stepOf(value, 0), stepOf(value, 0).starterBlocks)
    expect(fail.passed).toBe(false)
    expect(fail.failure).toBe('wrong_position')

    const pass = judgeStory(value, stepOf(value, 1), [start, setY(20), setX(-80)])
    expect(pass.passed).toBe(true)
    expect(pass.sim.final.actors.rabbit.x).toBe(-80)
    expect(pass.sim.final.actors.rabbit.y).toBe(20)
  })

  it('L03: three relative moves must be right/up/right', () => {
    const value = lesson('G1-U2-L03')
    const fail = judgeStory(value, stepOf(value, 0), stepOf(value, 0).starterBlocks)
    expect(fail.passed).toBe(false)
    const pass = judgeStory(value, stepOf(value, 1), [start, changeX(80), changeY(40), changeX(20)])
    expect(pass.passed).toBe(true)
    expect(pass.sim.final.actors.fox.x).toBe(100)
    expect(pass.sim.final.actors.fox.y).toBe(40)
  })

  it('L04: equal speeds fail; speed 4 vs 2 makes half-time movement', () => {
    const value = lesson('G1-U2-L04')
    const fail = judgeStory(value, stepOf(value, 0), stepOf(value, 0).starterBlocks)
    expect(fail.passed).toBe(false)
    expect(fail.failure).toBe('same_speed')

    const program: ProgramBlock[] = [
      start,
      { type: 'story_parallel', body: [speed(4), move(80)], bodyB: [speed(2), move(80)] },
      announce('race-result'),
    ]
    const pass = judgeStory(value, stepOf(value, 0), program)
    expect(pass.passed).toBe(true)
    const moves = pass.sim.events.filter((event) => event.type === 'move')
    const foxMove = moves.find((event) => event.actor === 'fox')!
    const rabbitMove = moves.find((event) => event.actor === 'rabbit')!
    expect(foxMove.t).toBeLessThan(rabbitMove.t)
    expect(pass.sim.final.actors.fox.x).toBe(0)
    expect(pass.sim.final.actors.rabbit.x).toBe(0)
  })

  it('L05: three turns leave the rabbit facing south; the fourth returns east', () => {
    const value = lesson('G1-U2-L05')
    const fail = judgeStory(value, stepOf(value, 0), stepOf(value, 0).starterBlocks)
    expect(fail.passed).toBe(false)
    expect(fail.sim.final.actors.rabbit.rotation).toBe(270)

    const corrected = [...stepOf(value, 0).starterBlocks, turn(90)]
    const pass = judgeStory(value, stepOf(value, 0), corrected)
    expect(pass.passed).toBe(true)
    expect(pass.sim.final.actors.rabbit.rotation).toBe(0)
    expect(pass.sim.final.actors.rabbit.x).toBeCloseTo(0, 6)
    expect(pass.sim.final.actors.rabbit.y).toBeCloseTo(20, 6)
  })

  it('L06: result before the finish fails; waiting and finishing first passes', () => {
    const value = lesson('G1-U2-L06')
    const fail = judgeStory(value, stepOf(value, 0), stepOf(value, 0).starterBlocks)
    expect(fail.passed).toBe(false)
    expect(fail.failure).toBe('result_before_finish')

    const pass = judgeStory(value, stepOf(value, 0), [
      start, announce('race-start'), move(40), wait(1000), move(40), announce('race-result'),
    ])
    expect(pass.passed).toBe(true)
    expect(pass.sim.final.actors.rabbit.x).toBe(80)
  })

  it('registers all six U2 lessons on the shared story registry', () => {
    for (const item of G1_U2_LESSONS) {
      expect(getStoryLesson(item.id)?.id).toBe(item.id)
      expect(item.steps).toHaveLength(5)
      expect(item.steps.map((step) => step.kind)).toEqual(['error', 'guided', 'practice', 'creative', 'review'])
    }
    expect(listStoryLessons().filter((item) => item.unit === 'G1-U2')).toHaveLength(6)
  })
})
