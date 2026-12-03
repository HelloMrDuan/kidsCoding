/**
 * RELEASE-105 G1-U3 runtime regression tests (real simulation, no presets).
 */
import { describe, expect, it } from 'vitest'

import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import { G1_U3_LESSONS } from './g1-u3-story-lessons'
import { judgeStory } from './story-goals'
import type { StoryLesson, StoryStep } from './story-model'

const start: ProgramBlock = { type: 'when_start' }
const clicked: ProgramBlock = { type: 'when_clicked' }
const openChest: ProgramBlock = { type: 'story_open_chest' }
const pickKey: ProgramBlock = { type: 'story_pick_key' }
const openDoor: ProgramBlock = { type: 'story_open_door' }
const pickStar: ProgramBlock = { type: 'story_pick_star' }
const applyMode: ProgramBlock = { type: 'story_apply_scene_mode' }
const changeX = (dx: number): ProgramBlock => ({ type: 'story_change_x', fields: { DX: String(dx) } })
const setRotation = (deg: number): ProgramBlock => ({ type: 'story_set_rotation', fields: { DEG: String(deg) } })
const move = (steps: number): ProgramBlock => ({ type: 'story_move_forward', fields: { STEPS: String(steps) } })
const setVar = (name: string, value: string): ProgramBlock =>
  ({ type: 'story_set_var', fields: { VAR: name, VALUE: value } })
const scene = (id: string): ProgramBlock => ({ type: 'story_switch_scene', fields: { SCENE: id } })
const say = (line: string): ProgramBlock => ({ type: 'say_line', line })
const branch = (condition: string, body: ProgramBlock[], elseBody: ProgramBlock[]): ProgramBlock =>
  ({ type: 'story_if', fields: { CONDITION: condition }, body, elseBody })

const lesson = (id: string): StoryLesson => {
  const found = G1_U3_LESSONS.find((item) => item.id === id)
  if (!found) throw new Error(`missing ${id}`)
  return found
}
const stepAt = (id: string, index: number): StoryStep => {
  const step = lesson(id).steps[index]
  if (!step) throw new Error(`missing ${id} step ${index}`)
  return step
}
const judge = (id: string, index: number, program: ProgramBlock[], clicks?: string[]) =>
  judgeStory(lesson(id), stepAt(id, index), program, clicks ? { clicks } : {})

describe('G1-U3 L01 click chest', () => {
  it('fails when one click opens the chest twice, then passes after removing the duplicate', () => {
    const broken = judge('G1-U3-L01', 0, [clicked, openChest, openChest], ['chest-main'])
    expect(broken.passed).toBe(false)
    expect(broken.failure).toBe('chest_reopened')

    const fixed = judge('G1-U3-L01', 0, [clicked, openChest], ['chest-main'])
    expect(fixed.passed).toBe(true)
    expect(fixed.sim.final.chestOpen).toBe(true)
  })

  it('does not pass on an unclicked run', () => {
    const result = judge('G1-U3-L01', 1, [clicked, openChest])
    expect(result.passed).toBe(false)
    expect(result.failure).toBe('not_clicked')
    expect(result.sim.requiresClick).toBe(true)
    expect(result.sim.clicks).toHaveLength(0)
  })
})

describe('G1-U3 L02 key then door', () => {
  it('fails when the door runs before the key and passes in key order', () => {
    const broken = judge('G1-U3-L02', 0, [start, openDoor, pickKey])
    expect(broken.passed).toBe(false)
    expect(broken.failure).toBe('door_before_key')
    expect(broken.sim.final.doorOpen).toBe(false)

    const fixed = judge('G1-U3-L02', 0, [start, pickKey, openDoor])
    expect(fixed.passed).toBe(true)
    expect(fixed.sim.final.variables.hasKey).toBe(true)
    expect(fixed.sim.final.doorOpen).toBe(true)
  })
})

describe('G1-U3 L03 stars and score', () => {
  it('needs a real third pickup for score 3', () => {
    const broken = judge('G1-U3-L03', 0, [start, pickStar, changeX(40), pickStar])
    expect(broken.passed).toBe(false)
    expect(broken.sim.final.variables.score).toBe(2)

    const fixed = judge('G1-U3-L03', 0, [start, pickStar, changeX(40), pickStar, changeX(40), pickStar])
    expect(fixed.passed).toBe(true)
    expect(fixed.sim.final.variables.score).toBe(3)
  })
})

describe('G1-U3 L04 collision stop', () => {
  it('only stops when the route really hits the rock', () => {
    const offRoute = judge('G1-U3-L04', 0, [start, setRotation(90), move(40)])
    expect(offRoute.passed).toBe(false)
    expect(offRoute.sim.events.some((event) => event.type === 'collide')).toBe(false)

    const collided = judge('G1-U3-L04', 0, [start, setRotation(0), move(40)])
    expect(collided.passed).toBe(true)
    expect(collided.sim.final.actors.fox.speed).toBe(0)
  })

  it('walks two short segments and collides on the second', () => {
    const twoSegments = judge('G1-U3-L04', 2, [start, setRotation(0), move(20), move(20)])
    expect(twoSegments.passed).toBe(true)
    expect(twoSegments.sim.final.actors.fox.speed).toBe(0)
  })
})

describe('G1-U3 L05 day/night toggle (two real clicks)', () => {
  const toggle = (elseValue: 'day' | 'night'): ProgramBlock[] => [
    clicked,
    branch('scene_night', [setVar('sceneMode', 'day')], [setVar('sceneMode', elseValue)]),
    applyMode,
  ]

  it('requires both real clicks before judging', () => {
    const oneClick = judge('G1-U3-L05', 0, toggle('night'), ['button-main'])
    expect(oneClick.passed).toBe(false)
    expect(oneClick.failure).toBe('not_clicked')
    // One execution still flipped to night, but the level needs the return.
    expect(oneClick.sim.final.scene).toBe('night_forest')
  })

  it('goes night on the first click and back to day on the second', () => {
    const result = judge('G1-U3-L05', 0, toggle('night'), ['button-main', 'button-main'])
    expect(result.passed).toBe(true)
    expect(result.sim.clicks).toEqual(['button-main', 'button-main'])
    expect(result.sim.final.variables.sceneMode).toBe('day')
    expect(result.sim.final.scene).toBe('forest')
    expect(result.sim.events.some((event) =>
      (event.type === 'scene' || event.type === 'scene_mode') && event.value === 'night_forest')).toBe(true)
  })

  it('rejects a program whose else branch never turns night on', () => {
    const stuckDay = judge('G1-U3-L05', 0, toggle('day'), ['button-main', 'button-main'])
    expect(stuckDay.passed).toBe(false)
    expect(stuckDay.failure).toBe('never_night')
  })
})

describe('G1-U3 L06 story branch', () => {
  const story = (choice: string): ProgramBlock[] => [
    start,
    setVar('choice', choice),
    branch('choice_river',
      [scene('riverbank'), say('river-line')],
      [scene('cave'), say('hill-line')]),
  ]

  it('river choice runs the then branch', () => {
    const broken = judge('G1-U3-L06', 0, story('hill'))
    expect(broken.passed).toBe(false)
    expect(broken.sim.final.scene).toBe('cave')

    const fixed = judge('G1-U3-L06', 0, story('river'))
    expect(fixed.passed).toBe(true)
    expect(fixed.sim.final.scene).toBe('riverbank')
  })

  it('hill choice takes the else branch in the practice level', () => {
    const result = judge('G1-U3-L06', 2, story('hill'))
    expect(result.passed).toBe(true)
    expect(result.sim.events.some((event) =>
      event.type === 'branch' && event.value === 'choice_river' && event.text === 'else')).toBe(true)
  })
})

describe('G1-U3 registry', () => {
  it('registers six five-step lessons in order', () => {
    expect(G1_U3_LESSONS).toHaveLength(6)
    expect(G1_U3_LESSONS.map((item) => item.id)).toEqual([
      'G1-U3-L01', 'G1-U3-L02', 'G1-U3-L03', 'G1-U3-L04', 'G1-U3-L05', 'G1-U3-L06',
    ])
    for (const item of G1_U3_LESSONS) {
      expect(item.steps).toHaveLength(5)
      expect(item.steps.map((step) => step.kind)).toEqual(['error', 'guided', 'practice', 'creative', 'review'])
    }
  })
})
