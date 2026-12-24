import { createHash } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { speakableText } from '@/features/lessons/voice/speakable-text'

import manifest from '../public/audio/coach/manifest.json'
import { buildAudioSourcePlan } from './ops-059-audio-source'
import recorded from './ops-059-audio-source-ops097-recorded.json'

const previousPlan = buildAudioSourcePlan({ include: ['ops-095'] })
const prospectivePlan = buildAudioSourcePlan({ include: ['ops-095', 'ops-097'] })
const families = [
  'workspace-classroom-hint',
  'workspace-practice-hint',
  'workspace-project-hint',
]
const hints = prospectivePlan.entries.filter((entry) => entry.family && families.includes(entry.family))
const hintKeys = (lessonIds: string[]) => lessonIds.flatMap((id) => [1, 2, 3].map((n) => `${id}/hint-${n}`))

// IDs correspond to the previously audited direct classroom and learner routes.
const lessons = ['G2-U3-L02', 'G2-U3-L03', 'G2-U3-L04', 'G2-U3-L05', 'G2-U3-L06']
const practiceIds = lessons.flatMap((lesson) => ['basic', 'advanced', 'creative'].map((kind) => `${lesson}-practice-${kind}`))

describe('OPS-097 Workspace hint enumeration', () => {
  it('lists every scoped classroom, practice and unit project hint under its runtime key', () => {
    const expected = [...hintKeys(lessons), ...hintKeys(practiceIds), ...hintKeys(['G2-U3-project'])]
    expect(hints.map(({ audioKey }) => audioKey).sort()).toEqual(expected.sort())
    for (const hint of hints) {
      expect(hint).toMatchObject({ speaker: 'xiaoxiao', category: 'hint' })
      expect(hint.text).toBeTruthy()
      expect(hint.text).toBe(speakableText(hint.text))
    }
  })

  it('preserves the composed plan and integrates exactly the reviewed keys and hashes', () => {
    expect(prospectivePlan.entries).toEqual(previousPlan.entries)
    expect(buildAudioSourcePlan().entries).toHaveLength(3872) // 3870 historical occurrences + 2 P0-U2-L01 recordings
    expect(manifest.summary).toMatchObject({ occurrences: 3872, uniqueClips: 3442, missingClips: 0 })
    expect(recorded.entries).toHaveLength(303)
    expect(new Set(recorded.entries.map((entry) => entry.hash)).size).toBe(301)
    expect(createHash('sha256').update(JSON.stringify(recorded.entries)).digest('hex'))
      .toBe('114d45e1835bfb5ac4fac70a47e51b0d53a699ddeab2d8600273d13955a8968a')
    const byKey = new Map(manifest.entries.map((entry) => [entry.audioKey, entry]))
    for (const { audioKey, hash } of recorded.entries) {
      expect(byKey.get(audioKey)).toMatchObject({ hash, available: true })
    }
  })
})
