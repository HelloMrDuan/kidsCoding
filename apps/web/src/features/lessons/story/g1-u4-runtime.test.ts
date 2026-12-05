/**
 * RELEASE-105 G1-U4 runtime regression tests (real simulation, no presets).
 */
import { describe, expect, it } from 'vitest'

import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import { G1_U4_LESSONS } from './g1-u4-story-lessons'
import { judgeStory } from './story-goals'
import type { StoryLesson, StoryStep } from './story-model'

const start: ProgramBlock = { type: 'when_start' }
const subtitle = (line: string): ProgramBlock => ({ type: 'story_subtitle', line })
const announce = (line: string): ProgramBlock => ({ type: 'story_announce', line })
const say = (line: string): ProgramBlock => ({ type: 'say_line', line })
const scene = (id: string): ProgramBlock => ({ type: 'story_switch_scene', fields: { SCENE: id } })
const enter = (side = 'left'): ProgramBlock => ({ type: 'story_enter', fields: { SIDE: side } })
const exitBlock = (side = 'right'): ProgramBlock => ({ type: 'story_exit', fields: { SIDE: side } })
const switchActor: ProgramBlock = { type: 'switch_character' }
const move = (steps: number): ProgramBlock => ({ type: 'story_move_forward', fields: { STEPS: String(steps) } })
const wait = (ms: number): ProgramBlock => ({ type: 'story_wait', fields: { MS: String(ms) } })

const lesson = (id: string): StoryLesson => {
  const found = G1_U4_LESSONS.find((item) => item.id === id)
  if (!found) throw new Error(`missing ${id}`)
  return found
}
const stepAt = (id: string, index: number): StoryStep => {
  const step = lesson(id).steps[index]
  if (!step) throw new Error(`missing ${id} step ${index}`)
  return step
}
const judge = (id: string, index: number, program: ProgramBlock[]) =>
  judgeStory(lesson(id), stepAt(id, index), program)

describe('G1-U4 L01 plan three acts', () => {
  it('fails when the third act never returns to the forest, then passes with it', () => {
    const broken = judge('G1-U4-L01', 0, [
      start, subtitle('act-one'), scene('forest'), say('act1-line'),
      scene('treehouse'), say('act2-line'),
    ])
    expect(broken.passed).toBe(false)
    expect(broken.failure).toBe('incomplete_acts')
    expect(broken.sim.final.scene).toBe('treehouse')

    const fixed = judge('G1-U4-L01', 0, [
      start, subtitle('act-one'), scene('forest'), say('act1-line'),
      scene('treehouse'), say('act2-line'), scene('forest'), say('act3-line'),
    ])
    expect(fixed.passed).toBe(true)
    expect(fixed.sim.final.scene).toBe('forest')
  })

  it('guided adds the third line; creative requires the closing announcement', () => {
    const guided = [
      start, subtitle('act-one'), scene('forest'), say('act1-line'),
      scene('treehouse'), say('act2-line'), scene('forest'), say('act3-line'),
    ]
    expect(judge('G1-U4-L01', 1, guided).passed).toBe(true)
    expect(judge('G1-U4-L01', 3, guided).passed).toBe(false)
    expect(judge('G1-U4-L01', 3, [...guided, announce('acts-done')]).passed).toBe(true)
  })
})

describe('G1-U4 L02 storyboard scenes', () => {
  it('fails on the wrong second backdrop and passes after the real fix', () => {
    const broken = judge('G1-U4-L02', 0, [
      start, scene('forest'), subtitle('sketch-1'),
      scene('cave'), subtitle('sketch-2'),
      scene('riverbank'), subtitle('sketch-3'),
    ])
    expect(broken.passed).toBe(false)
    expect(broken.failure).toBe('wrong_scene_order')

    const fixed = judge('G1-U4-L02', 0, [
      start, subtitle('sketch-1'), scene('forest'),
      subtitle('sketch-2'), scene('treehouse'),
      subtitle('sketch-3'), scene('riverbank'),
    ])
    expect(fixed.passed).toBe(true)
  })

  it('guided passes after adding the third caption before its backdrop', () => {
    const guided = [
      start, subtitle('sketch-1'), scene('forest'),
      subtitle('sketch-2'), scene('treehouse'),
      subtitle('sketch-3'), scene('riverbank'),
    ]
    expect(judge('G1-U4-L02', 1, guided).passed).toBe(true)
  })
})

describe('G1-U4 L03 role assignment', () => {
  it('fails when every line is spoken by the fox, then passes with switches', () => {
    const broken = judge('G1-U4-L03', 0, [
      start, say('fox-intro'), say('rabbit-task'), say('bird-task'),
    ])
    expect(broken.passed).toBe(false)
    expect(broken.failure).toBe('role_not_assigned')
    expect(broken.sim.events.filter((event) => event.type === 'say').every((event) => event.actor === 'fox')).toBe(true)

    const fixed = judge('G1-U4-L03', 0, [
      start, say('fox-intro'), switchActor, say('rabbit-task'), switchActor, say('bird-task'),
    ])
    expect(fixed.passed).toBe(true)
    expect(fixed.sim.events.filter((event) => event.type === 'say').map((event) => event.actor))
      .toEqual(['fox', 'rabbit', 'bird'])
  })

  it('creative passes only when the role-list caption is added', () => {
    const program = [
      start, say('fox-intro'), switchActor, say('rabbit-task'), switchActor, say('bird-task'),
    ]
    expect(judge('G1-U4-L03', 2, program).passed).toBe(true)
    expect(judge('G1-U4-L03', 3, program).passed).toBe(false)
    expect(judge('G1-U4-L03', 3, [...program, subtitle('role-list')]).passed).toBe(true)
  })
})

describe('G1-U4 L04 dialogue order', () => {
  it('fails when the rabbit speaks before entering and passes after reordering', () => {
    const broken = judge('G1-U4-L04', 0, [
      start, subtitle('opening-caption'), say('rabbit-hello'), enter('left'), exitBlock('right'),
    ])
    expect(broken.passed).toBe(false)
    expect(broken.failure).toBe('wrong_enter_exit_order')

    const fixed = judge('G1-U4-L04', 0, [
      start, subtitle('opening-caption'), enter('left'), say('rabbit-hello'), exitBlock('right'),
    ])
    expect(fixed.passed).toBe(true)
  })

  it('guided reorders the added line in the middle', () => {
    const guided = [
      start, subtitle('opening-caption'), enter('left'), say('rabbit-hello'), exitBlock('right'),
    ]
    expect(judge('G1-U4-L04', 1, guided).passed).toBe(true)
  })
})

describe('G1-U4 L05 playtest', () => {
  it('fails when the result is announced before the run, then passes after moving it', () => {
    const broken = judge('G1-U4-L05', 0, [start, announce('playtest-result'), move(40), wait(500)])
    expect(broken.passed).toBe(false)
    expect(broken.failure).toBe('result_before_finish')

    const fixed = judge('G1-U4-L05', 0, [start, move(40), wait(500), announce('playtest-result')])
    expect(fixed.passed).toBe(true)
    expect(fixed.sim.final.actors.rabbit.x).toBeGreaterThanOrEqual(40)
  })

  it('practice passes with wait, then move, then the result', () => {
    const program = [start, wait(500), move(40), announce('playtest-result')]
    expect(judge('G1-U4-L05', 2, program).passed).toBe(true)
  })

  it('creative needs a real playtest caption, not a fabricated feedback claim', () => {
    const program = [start, move(40), wait(500), announce('playtest-result')]
    expect(judge('G1-U4-L05', 3, program).passed).toBe(false)
    expect(judge('G1-U4-L05', 3, [...program, subtitle('friend-note')]).passed).toBe(true)
  })
})

describe('G1-U4 L06 premiere', () => {
  it('fails without the riverbank act and passes with the third act and finale', () => {
    const broken = judge('G1-U4-L06', 0, [
      start, subtitle('title-card'), scene('forest'), say('premiere-act1'),
      switchActor, say('premiere-act2'), scene('treehouse'),
    ])
    expect(broken.passed).toBe(false)
    expect(broken.failure).toBe('incomplete_acts')

    const fixed = judge('G1-U4-L06', 0, [
      start, subtitle('title-card'), scene('forest'), say('premiere-act1'),
      switchActor, say('premiere-act2'), scene('treehouse'),
      scene('riverbank'), announce('premiere-final'),
    ])
    expect(fixed.passed).toBe(true)
    expect(fixed.sim.final.scene).toBe('riverbank')
  })

  it('practice builds the complete premiere from blank; creative needs the director note', () => {
    const program = [
      start, subtitle('title-card'), scene('forest'), say('premiere-act1'),
      switchActor, say('premiere-act2'), scene('treehouse'),
      scene('riverbank'), announce('premiere-final'),
    ]
    expect(judge('G1-U4-L06', 2, program).passed).toBe(true)
    expect(judge('G1-U4-L06', 3, program).passed).toBe(false)
    expect(judge('G1-U4-L06', 3, [...program, subtitle('director-note')]).passed).toBe(true)
  })
})

describe('G1-U4 registry', () => {
  it('registers six five-step lessons in order', () => {
    expect(G1_U4_LESSONS).toHaveLength(6)
    expect(G1_U4_LESSONS.map((item) => item.id)).toEqual([
      'G1-U4-L01', 'G1-U4-L02', 'G1-U4-L03', 'G1-U4-L04', 'G1-U4-L05', 'G1-U4-L06',
    ])
    for (const item of G1_U4_LESSONS) {
      expect(item.steps).toHaveLength(5)
      expect(item.steps.map((step) => step.kind)).toEqual(['error', 'guided', 'practice', 'creative', 'review'])
    }
  })
})
