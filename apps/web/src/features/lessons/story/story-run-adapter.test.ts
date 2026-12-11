import { afterEach, describe, expect, it } from 'vitest'

import { emptyStoryDraft } from './story-draft'
import { getStoryLesson } from './story-registry'
import { StoryLessonRunAdapter } from './story-run-adapter'

const lesson = getStoryLesson('G1-U1-L03')
if (!lesson) throw new Error('G1-U1-L03 must exist in the story registry')
const practiceIndex = lesson.steps.findIndex((step) => step.startScene === 'snow_mountain')
if (practiceIndex < 0) throw new Error('G1-U1-L03 practice level must declare startScene snow_mountain')

const adapters: StoryLessonRunAdapter[] = []

function makeAdapter() {
  const adapter = new StoryLessonRunAdapter(lesson)
  adapters.push(adapter)
  return adapter
}

afterEach(() => {
  for (const adapter of adapters.splice(0)) adapter.stop()
})

describe('OPS-085 StoryLessonRunAdapter per-level start scene', () => {
  it('keeps the lesson default for levels without an override', () => {
    expect(lesson.startScene).toBe('forest')
    const adapter = makeAdapter()
    expect(adapter.getStageState().scene).toBe('forest')
    adapter.setStep(0)
    expect(adapter.getStageState().scene).toBe('forest')
  })

  it('seeds the pre-run stage from the active level and keeps it on reset', () => {
    const adapter = makeAdapter()
    adapter.setStep(practiceIndex)
    expect(adapter.getStageState().scene).toBe('snow_mountain')
    adapter.reset()
    expect(adapter.getStageState().scene).toBe('snow_mountain')
  })

  it('returns to the lesson scene when the child switches back', () => {
    const adapter = makeAdapter()
    adapter.setStep(practiceIndex)
    adapter.reset()
    adapter.setStep(0)
    adapter.reset()
    expect(adapter.getStageState().scene).toBe('forest')
  })

  it('shows the same scene in the pre-run stage and the run first frame', () => {
    const adapter = makeAdapter()
    adapter.setStep(practiceIndex)
    const step = lesson.steps[practiceIndex]
    const draft = {
      ...emptyStoryDraft(lesson),
      stepIndex: practiceIndex,
      programs: { [step.id]: step.starterBlocks },
    }
    const frames: Array<Record<string, number | string | boolean>> = []
    adapter.runProgram(draft, (event) => {
      if (event.kind === 'frame') frames.push(adapter.getStageState())
    })
    // The runtime already seeds frame 0 from step.startScene; the adapter's
    // visible stage, the reset stage and that frame must agree.
    expect(frames.length).toBeGreaterThan(0)
    expect(frames[0].scene).toBe('snow_mountain')
    expect(adapter.getStageState().scene).toBe('snow_mountain')
    adapter.reset()
    expect(adapter.getStageState().scene).toBe('snow_mountain')
  })
})
