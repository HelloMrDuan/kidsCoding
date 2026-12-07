/**
 * OPS-078 G1 story workbench regressions (2026-12-04 acceptance findings).
 *
 * ④ clear-keeps-hat · ⑤ L05 line checks · ⑦ scene-change hold · ⑨ turn
 * labels · ⑩ tuner count · ⑮ exit wording · ⑯ U4-L06 goal text.
 * Labels (①), step switching (③), the dialogue default (②), the
 * predict/review gates (⑧⑪⑫) and the starter snapshot (⑬⑭) are covered
 * where they live: tq009, the L01/L02 slot and run-adapter tests, and
 * read-aloud.test.tsx.
 */
import * as Blockly from 'blockly'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearWorkspaceKeepHat } from '@/features/lessons/blockly/blockly-workspace'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { registerKidsBlocks } from '@/features/lessons/blockly/register-kids-blocks'
import { G1_U1_REST_LESSONS } from './g1-u1-story-lessons-rest'
import { G1_U2_LESSONS } from './g1-u2-story-lessons'
import { G1_U3_LESSONS } from './g1-u3-story-lessons'
import { G1_U4_LESSONS } from './g1-u4-story-lessons'
import type { StoryDraft } from './story-draft'
import { STORY_FIELD_SPECS } from './story-field-specs'
import { judgeStory } from './story-goals'
import { flattenProgram } from './story-lesson-slot'
import type { StoryLesson } from './story-model'
import { StoryLessonRunAdapter } from './story-run-adapter'
import { simulateStory } from './story-runtime'

const lesson = (lessons: StoryLesson[], id: string): StoryLesson => {
  const found = lessons.find((item) => item.id === id)
  if (!found) throw new Error(`missing ${id}`)
  return found
}

const start: ProgramBlock = { type: 'when_start' }
const scene = (value: string): ProgramBlock => ({ type: 'story_switch_scene', fields: { SCENE: value } })
const say = (line: string): ProgramBlock => ({ type: 'say_line', line })
const subtitle = (line: string): ProgramBlock => ({ type: 'story_subtitle', line })
const narrate = (line: string): ProgramBlock => ({ type: 'story_narrate', line })
const announce = (line: string): ProgramBlock => ({ type: 'story_announce', line })

describe('OPS-078 (⑦) U3-L05 night scene is held, not flickered past', () => {
  const fixed: ProgramBlock[] = [
    { type: 'when_clicked' },
    {
      type: 'story_if',
      fields: { CONDITION: 'scene_night' },
      body: [{ type: 'story_set_var', fields: { VAR: 'sceneMode', VALUE: 'day' } }],
      elseBody: [{ type: 'story_set_var', fields: { VAR: 'sceneMode', VALUE: 'night' } }],
    },
    { type: 'story_apply_scene_mode' },
  ]

  it('runtime frames include a night_forest frame and end back at day', () => {
    const value = lesson(G1_U3_LESSONS, 'G1-U3-L05')
    const step = value.steps[1]
    const result = judgeStory(value, step, fixed, { clicks: ['button-main', 'button-main'] })
    expect(result.passed).toBe(true)
    const scenes = result.sim.frames.map((frame) => frame.state.scene)
    expect(scenes).toContain('night_forest')
    expect(result.sim.final.scene).toBe('forest')
  })

  it('the first night frame stays on stage for at least 500ms', () => {
    vi.useFakeTimers()
    try {
      const value = lesson(G1_U3_LESSONS, 'G1-U3-L05')
      const step = value.steps[1]
      const draft: StoryDraft = {
        version: 1,
        lessonId: value.id,
        stepIndex: 1,
        programs: { [step.id]: fixed },
        passed: [],
        observed: [],
        mistakes: [],
      }
      const adapter = new StoryLessonRunAdapter(value)
      const states: Array<{ scene: string; frameIndex: number }> = []
      const record = () => {
        const stage = adapter.getStageState()
        states.push({ scene: String(stage.scene ?? ''), frameIndex: Number(stage.frameIndex ?? -1) })
      }
      adapter.runProgram(draft, () => record())
      window.dispatchEvent(new CustomEvent('kc-story-click', { detail: { id: 'button-main' } }))
      window.dispatchEvent(new CustomEvent('kc-story-click', { detail: { id: 'button-main' } }))
      record()
      let nightAt = -1
      for (let t = 0; t < 5000 && nightAt < 0; t += 50) {
        vi.advanceTimersByTime(50)
        record()
        if (states[states.length - 1].scene === 'night_forest') nightAt = states.length - 1
      }
      expect(nightAt).toBeGreaterThanOrEqual(0)
      const nightFrame = states[nightAt].frameIndex
      for (let i = 0; i < 10; i++) {
        vi.advanceTimersByTime(50)
        record()
      }
      const after = states[states.length - 1]
      expect(after.scene).toBe('night_forest')
      expect(after.frameIndex).toBe(nightFrame)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('OPS-078 (⑤) U1-L05 judges the exact lines, not just types in order', () => {
  const value = lesson(G1_U1_REST_LESSONS, 'G1-U1-L05')
  const practice = value.steps[2]
  const creative = value.steps[3]

  it('practice passes only with subtitle title-forest → narration narr-morning → say fox-welcome', () => {
    const correct = [start, subtitle('title-forest'), narrate('narr-morning'), say('fox-welcome')]
    expect(judgeStory(value, practice, correct).passed).toBe(true)
    const wrongSay = [start, subtitle('title-forest'), narrate('narr-morning'), say('title-forest')]
    expect(judgeStory(value, practice, wrongSay).passed).toBe(false)
    const wrongOrder = [start, say('fox-welcome'), subtitle('title-forest'), narrate('narr-morning')]
    expect(judgeStory(value, practice, wrongOrder).passed).toBe(false)
    const wrongNarration = [start, subtitle('title-forest'), narrate('fox-welcome'), say('fox-welcome')]
    expect(judgeStory(value, practice, wrongNarration).passed).toBe(false)
  })

  it('creative passes only with the sub-access accessibility subtitle', () => {
    const correct = [start, subtitle('title-forest'), narrate('narr-morning'), subtitle('sub-access')]
    expect(judgeStory(value, creative, correct).passed).toBe(true)
    const missing = [start, subtitle('title-forest'), narrate('narr-morning')]
    const failed = judgeStory(value, creative, missing)
    expect(failed.passed).toBe(false)
    expect(failed.failure).toBe('missing_subtitle_line')
  })
})

describe('OPS-078 (⑯) U4-L06 step 1 needs the riverbank scene and the ending announcement', () => {
  const value = lesson(G1_U4_LESSONS, 'G1-U4-L06')
  const step = value.steps[0]

  it('riverbank alone (6 events) fails; riverbank plus the ending announcement (7 events) passes', () => {
    const six = [...step.starterBlocks, scene('riverbank')]
    expect(judgeStory(value, step, six).passed).toBe(false)
    const seven = [...step.starterBlocks, scene('riverbank'), announce('premiere-final')]
    expect(judgeStory(value, step, seven).passed).toBe(true)
    expect(step.goalText).toContain('播报')
  })
})

describe('OPS-078 (⑨) turn labels match the counter-clockwise runtime', () => {
  it('turn(90) faces north, so +90 is a left turn', () => {
    const value = lesson(G1_U2_LESSONS, 'G1-U2-L05')
    const step = value.steps[0]
    const sim = simulateStory(value, step, [
      start,
      { type: 'story_turn', fields: { DEG: '90' } },
    ])
    expect(sim.final.actors.rabbit?.rotation).toBe(90)
    const turns = sim.events.filter((event) => event.type === 'turn')
    expect(turns.map((event) => Number(event.value))).toEqual([90])
  })

  it('the tuner and the canvas agree: 90 is left, -90 is right', () => {
    expect(STORY_FIELD_SPECS['story_turn']?.[0].options).toEqual([
      { label: '向左 90°', value: '90' },
      { label: '向右 90°', value: '-90' },
    ])
    registerKidsBlocks()
    const ws = new Blockly.Workspace()
    try {
      const block = ws.newBlock('story_turn')
      const field = block.getField('DEG') as Blockly.FieldDropdown | null
      // Blockly trims the shared ' 90°' suffix from the option text it
      // displays; the values are what must match the tuner: 90 is left,
      // -90 is right.
      expect(field?.getOptions()).toEqual([['向左', '90'], ['向右', '-90']])
    } finally {
      ws.dispose()
    }
  })
})

describe('OPS-078 (⑮) exit wording matches the canvas block', () => {
  it('the tuner says “向哪边” with 左边/右边, like the block text “向 右边”', () => {
    expect(STORY_FIELD_SPECS['story_exit']).toEqual([
      {
        name: 'SIDE',
        label: '向哪边',
        options: [
          { label: '左边', value: 'left' },
          { label: '右边', value: 'right' },
        ],
      },
    ])
    expect(STORY_FIELD_SPECS['story_enter']).toEqual([
      {
        name: 'SIDE',
        label: '从哪边',
        options: [
          { label: '从左边', value: 'left' },
          { label: '从右边', value: 'right' },
        ],
      },
    ])
  })
})

describe('OPS-078 (⑩) the tuner counts nested blocks too', () => {
  it('a 3-block top level with nested lanes counts every block', () => {
    const program: ProgramBlock[] = [
      start,
      {
        type: 'story_parallel',
        body: [{ type: 'story_move_forward', fields: { STEPS: 10 } }],
        bodyB: [{ type: 'story_move_forward', fields: { STEPS: 20 } }],
      },
      say('fox-welcome'),
    ]
    expect(program).toHaveLength(3)
    expect(flattenProgram(program)).toHaveLength(5)
  })
})

describe('OPS-078 (④) clear-and-rebuild keeps the event hat blocks', () => {
  beforeEach(() => {
    registerKidsBlocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps each hat, drops its chain, its nested body and loose blocks', () => {
    const ws = new Blockly.Workspace()
    try {
      const hat = ws.newBlock('when_start')
      const move = ws.newBlock('move_right')
      const branch = ws.newBlock('story_if')
      const link = (upper: Blockly.Block, lower: Blockly.Block) => {
        if (upper.nextConnection && lower.previousConnection) upper.nextConnection.connect(lower.previousConnection)
      }
      link(hat, move)
      link(move, branch)
      const inner = ws.newBlock('move_right')
      const body = branch.getInput('DO')?.connection
      if (body && inner.previousConnection) body.connect(inner.previousConnection)
      const loose = ws.newBlock('say_line')
      expect(ws.getAllBlocks(false)).toHaveLength(5)
      clearWorkspaceKeepHat(ws)
      expect(ws.getAllBlocks(false).map((block) => block.type)).toEqual(['when_start'])
      expect(loose.disposed).toBe(true)
      expect(inner.disposed).toBe(true)
    } finally {
      ws.dispose()
    }
  })

  it('empties a workspace with no hat at all', () => {
    const ws = new Blockly.Workspace()
    try {
      ws.newBlock('move_right')
      ws.newBlock('say_line')
      clearWorkspaceKeepHat(ws)
      expect(ws.getAllBlocks(false)).toHaveLength(0)
    } finally {
      ws.dispose()
    }
  })

  it('keeps an untouched hat with nothing under it', () => {
    const ws = new Blockly.Workspace()
    try {
      ws.newBlock('when_clicked')
      clearWorkspaceKeepHat(ws)
      expect(ws.getAllBlocks(false).map((block) => block.type)).toEqual(['when_clicked'])
    } finally {
      ws.dispose()
    }
  })
})
