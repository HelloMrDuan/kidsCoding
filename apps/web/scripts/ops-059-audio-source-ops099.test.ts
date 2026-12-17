import { describe, expect, it } from 'vitest'

import { buildAudioSourcePlan } from './ops-059-audio-source'
import { enumerateOps099StoryHints } from './ops-059-audio-source-ops099'
import recorded from './ops-059-audio-source-ops099-recorded.json'

describe('OPS-099 G1 L01/L02 hint coverage', () => {
  it('enumerates 42 hint occurrences (2 lessons x 7 steps x 3 tiers), 6 unique texts', () => {
    const hints = enumerateOps099StoryHints()
    expect(hints).toHaveLength(42)
    expect(new Set(hints.map((h) => h.text)).size).toBe(6)
    for (const lessonId of ['G1-U1-L01', 'G1-U1-L02']) {
      expect(hints.filter((h) => h.lessonId === lessonId)).toHaveLength(21)
    }
    expect(hints.every((h) => h.category === 'hint' && h.speaker === 'xiaoxiao')).toBe(true)
  })

  it('opt-in plan includes hints; default plan includes only recorded hints', () => {
    const optIn = buildAudioSourcePlan({ include: ['ops-099'] })
    expect(optIn.entries.filter((e) => e.family === 'ops-099-story-hints')).toHaveLength(42)
    const def = buildAudioSourcePlan()
    expect(def.entries.filter((e) => e.family === 'ops-099-story-hints')).toHaveLength(recorded.entries.length)
  })
})
