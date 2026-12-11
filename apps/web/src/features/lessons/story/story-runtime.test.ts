import { describe, expect, it } from 'vitest'

import { G1_U1_REST_LESSONS } from './g1-u1-story-lessons-rest'
import { StoryLessonRunAdapter } from './story-run-adapter'
import { coerceStoryDraft, emptyStoryDraft, programForStep } from './story-draft'
import { judgeStory } from './story-goals'
import type { StoryLesson } from './story-model'

const lesson = (id: string): StoryLesson => {
  const found = G1_U1_REST_LESSONS.find((item) => item.id === id)
  if (!found) throw new Error(`missing ${id}`)
  return found
}

const blocks = (...types: Array<string | [string, Record<string, string | number> | undefined]>) =>
  types.map((item) =>
    typeof item === 'string' ? { type: item } : { type: item[0], ...(item[1] ? { fields: item[1] } : {}) },
  )

const scene = (value: string) => ['story_switch_scene', { SCENE: value }] as const
const move = (steps: number) => ['story_move_forward', { STEPS: steps }] as const
const say = (line: string) => ({ type: 'say_line', line })
const subtitle = (line: string) => ({ type: 'story_subtitle', line })
const enter = (side: string) => ['story_enter', { SIDE: side }] as const
const exit = (side: string) => ['story_exit', { SIDE: side }] as const

describe('G1-U1 configurable story runtime', () => {
  it('L03: runs forest → move → night, and diagnoses the reversed starter', () => {
    const value = lesson('G1-U1-L03')
    const correct = [
      { type: 'when_start' },
      ...blocks(scene('forest'), move(40), scene('night_forest')),
    ]
    const pass = judgeStory(value, value.steps[1], correct)
    expect(pass.passed).toBe(true)
    expect(pass.sim.frames[0].state.scene).toBe('forest')
    expect(pass.sim.final.scene).toBe('night_forest')

    const fail = judgeStory(value, value.steps[0], value.steps[0].starterBlocks)
    expect(fail.passed).toBe(false)
    expect(fail.failure).toBe('wrong_start_scene')
  })

  it('L03 practice opens on its own snow backdrop and still rejects forest-first', () => {
    const value = lesson('G1-U1-L03')
    const practice = value.steps.find((step) => step.id === 'scene-practice')!
    // OPS-085: the level promises “开场雪山”; the lesson default is forest, so
    // the runtime must seed the level's own start scene. Before this override
    // the goal was unsatisfiable (frames[0] was always forest).
    const correct = [...practice.starterBlocks, ...blocks(scene('forest'))]
    const pass = judgeStory(value, practice, correct)
    expect(pass.passed).toBe(true)
    expect(pass.sim.frames[0].state.scene).toBe('snow_mountain')

    const forestFirst = [
      { type: 'when_start' },
      ...blocks(scene('forest'), move(40), scene('snow_mountain')),
    ]
    expect(judgeStory(value, practice, forestFirst).failure).toBe('wrong_start_scene')
    // Other levels of the same lesson keep the lesson default.
    expect(judgeStory(value, value.steps[1], value.steps[1].starterBlocks).sim.frames[0].state.scene).toBe('forest')
  })

  it('L04: enter before say before exit; wrong starter reports wrong order', () => {
    const value = lesson('G1-U1-L04')
    const correct = [
      { type: 'when_start' },
      ...blocks(enter('left')),
      say('fox-hello'),
      ...blocks(exit('right')),
    ]
    const pass = judgeStory(value, value.steps[1], correct)
    expect(pass.passed).toBe(true)
    expect(pass.sim.final.actors.fox.visible).toBe(false)

    const fail = judgeStory(value, value.steps[0], value.steps[0].starterBlocks)
    expect(fail.passed).toBe(false)
    expect(fail.failure).toBe('wrong_enter_exit_order')
  })

  it('L05: subtitle must appear before the first line', () => {
    const value = lesson('G1-U1-L05')
    const correct = [
      { type: 'when_start' },
      subtitle('title-forest'),
      say('fox-welcome'),
    ]
    expect(judgeStory(value, value.steps[1], correct).passed).toBe(true)
    const reversed = [
      { type: 'when_start' },
      say('fox-welcome'),
      subtitle('title-forest'),
    ]
    expect(judgeStory(value, value.steps[0], reversed).failure).toBe('subtitle_after_dialogue')
  })

  it('L06: four-part story needs both actors, a night turn and an ending announcement', () => {
    const value = lesson('G1-U1-L06')
    const story = [
      { type: 'when_start' },
      ...blocks(scene('forest')),
      say('fox-open'),
      { type: 'switch_character' },
      say('rabbit-meet'),
      ...blocks(scene('night_forest')),
      { type: 'story_announce', line: 'end-happy' },
    ]
    const pass = judgeStory(value, value.steps[1], story)
    expect(pass.passed).toBe(true)
    expect(pass.sim.final.variables).toBeDefined()

    const partial = judgeStory(value, value.steps[0], value.steps[0].starterBlocks)
    expect(partial.passed).toBe(false)
  })

  it('keeps two actors on independent timelines inside story_parallel', () => {
    const value = lesson('G1-U1-L06')
    const program = [
      { type: 'when_start' },
      {
        type: 'story_parallel',
        body: [{ type: 'story_set_speed', fields: { SPEED: 4 } }, { type: 'story_move_forward', fields: { STEPS: 40 } }],
        bodyB: [{ type: 'story_set_speed', fields: { SPEED: 1 } }, { type: 'story_move_forward', fields: { STEPS: 40 } }],
      },
    ]
    const result = judgeStory(value, value.steps[1], program)
    const moves = result.sim.events.filter((event) => event.type === 'move')
    expect(moves).toHaveLength(2)
    expect(result.sim.final.actors.fox.speed).toBe(4)
    expect(result.sim.final.actors.rabbit.speed).toBe(1)
    // Both lanes start together, so the faster actor's move ends sooner.
    const foxMove = moves.find((event) => event.actor === 'fox')!
    const rabbitMove = moves.find((event) => event.actor === 'rabbit')!
    expect(foxMove.t).toBeLessThan(rabbitMove.t)
  })

  it('validates a stored draft even when the shell calls the validator detached', () => {
    const value = lesson('G1-U1-L03')
    const draft = emptyStoryDraft(value)
    draft.stepIndex = 1
    draft.passed = [value.steps[0].id]
    const adapter = new StoryLessonRunAdapter(value)
    const validate = adapter.validateDraft
    expect(validate(draft)).toBe(true)
    expect(validate({ ...draft, lessonId: 'G1-U1-L04' })).toBe(false)
  })

  it('runs the starter until the child saves a program for that step', () => {
    const value = lesson('G1-U1-L03')
    const draft = emptyStoryDraft(value)
    expect(programForStep(draft, value.steps[0])).toBe(value.steps[0].starterBlocks)
    const own = [{ type: 'when_start' }]
    draft.programs[value.steps[0].id] = own
    expect(programForStep(draft, value.steps[0])).toBe(own)
  })

  it('round-trips story drafts and rejects another lesson', () => {
    const value = lesson('G1-U1-L03')
    const draft = emptyStoryDraft(value)
    draft.programs['scene-guided'] = [{ type: 'when_start' }, { type: 'story_switch_scene', fields: { SCENE: 'forest' } }]
    const parsed = coerceStoryDraft(draft, value)
    expect(parsed?.programs['scene-guided']).toEqual(draft.programs['scene-guided'])
    expect(coerceStoryDraft({ ...draft, lessonId: 'G1-U1-L04' }, value)).toBeNull()
    expect(coerceStoryDraft({ ...draft, stepIndex: 99 }, value)).toBeNull()
  })
})
