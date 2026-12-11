import { describe, expect, it } from 'vitest'

import { draftKeyFor } from './lesson-contract'
import { scopedLessonDraftKey } from '../scoped-draft-key'

const OWNER = 'guest:11111111-1111-4111-8111-111111111111'
const scopedKey = (lessonId: string) => scopedLessonDraftKey(OWNER, draftKeyFor(lessonId))
import {
  DRAFT_MAX_BYTES,
  loadDraft,
  loadDraftForSwitch,
  saveDraft,
  saveDraftForSwitch,
  type StorageLike,
} from './workspace-draft'

function mapStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
    removeItem: (key) => {
      map.delete(key)
    },
  }
}

describe('workspace drafts (owner-scoped kidscoding-draft:{lessonId})', () => {
  it('round-trips save then load under the owner-scoped key', () => {
    const storage = mapStorage()
    const script = [{ type: 'when_start' }, { type: 'ws_move_right', steps: 100 }]
    expect(saveDraft(storage, 'demo-a', script, OWNER)).toEqual({ ok: true })
    expect(storage.map.has(scopedKey('demo-a'))).toBe(true)
    const loaded = loadDraft(storage, 'demo-a', OWNER)
    expect(loaded.reason).toBeNull()
    expect(loaded.data).toEqual(script)
  })

  it('isolates owners and legacy drafts are exclusive-claim only', () => {
    const storage = mapStorage()
    const lesson = 'G1-U1-L01'
    const legacy = [{ type: 'legacy' }]
    const alice = [{ type: 'when_start' }, { type: 'say_line' }]
    const bob = [{ type: 'when_start' }, { type: 'move_right' }]
    // Historical ownerless envelope seeded directly (pre-R4 data).
    storage.map.set(
      draftKeyFor(lesson),
      JSON.stringify({ lessonId: lesson, savedAt: '2026-01-01', script: legacy, version: 1 }),
    )
    saveDraft(storage, lesson, alice, 'user:alice')

    expect(loadDraft(storage, lesson, 'user:bob').data).toBeNull()
    expect(loadDraft(storage, lesson, null).data).toBeNull()
    expect(saveDraft(storage, lesson, bob, null).ok).toBe(false)
    saveDraft(storage, lesson, bob, 'user:bob')

    expect(loadDraft(storage, lesson, 'user:alice').data).toEqual(alice)
    expect(loadDraft(storage, lesson, 'user:bob').data).toEqual(bob)
    // First confirmed guest claims the legacy draft; a second guest and
    // the bare legacy identity never see it, and the original is preserved.
    expect(loadDraft(storage, lesson, OWNER).data).toEqual(legacy)
    expect(
      loadDraft(storage, lesson, 'guest:22222222-2222-4222-8222-222222222222').data,
    ).toBeNull()
    expect(storage.map.has(draftKeyFor(lesson))).toBe(true)
  })

  it('rejects corrupt JSON without overwriting the good draft', () => {
    const storage = mapStorage()
    const script = [{ type: 'when_start' }]
    saveDraft(storage, 'demo-a', script, OWNER)
    storage.map.set(scopedKey('demo-a'), '{bad json')
    const loaded = loadDraft(storage, 'demo-a', OWNER)
    expect(loaded.data).toBeNull()
    expect(loaded.reason).toMatch('损坏')
  })

  it('refuses over-cap saves and never silently truncates', () => {
    const storage = mapStorage()
    const big = 'x'.repeat(DRAFT_MAX_BYTES + 1)
    const result = saveDraft(storage, 'demo-a', big, OWNER)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toMatch('64KB')
    expect(storage.map.has(scopedKey('demo-a'))).toBe(false)
  })

  it('rejects oversized stored payloads on load', () => {
    const storage = mapStorage()
    storage.map.set(scopedKey('demo-a'), `"${'x'.repeat(DRAFT_MAX_BYTES + 1)}"`)
    const loaded = loadDraft(storage, 'demo-a', OWNER)
    expect(loaded.data).toBeNull()
    expect(loaded.reason).toMatch('64KB')
  })

  it('rejects wrong-lesson envelopes', () => {
    const storage = mapStorage()
    storage.map.set(
      draftKeyFor('demo-a'),
      JSON.stringify({ lessonId: 'demo-b', savedAt: '2026-01-01', script: [] }),
    )
    const loaded = loadDraft(storage, 'demo-a', OWNER)
    expect(loaded.data).toBeNull()
    expect(loaded.reason).toMatch('其他课节')
  })

  it('reports save failure when storage throws (fail-closed, no fake saved state)', () => {
    const throwing: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
      removeItem: () => {},
    }
    const result = saveDraft(throwing, 'demo-a', [{ type: 'when_start' }], OWNER)
    expect(result.ok).toBe(false)
  })

  it('accepts envelopes without a version as v1-compatible (pre-versioning drafts)', () => {
    const storage = mapStorage()
    const script = [{ type: 'when_start' }]
    storage.map.set(
      draftKeyFor('demo-a'),
      JSON.stringify({ lessonId: 'demo-a', savedAt: '2026-01-01', script }),
    )
    const loaded = loadDraft(storage, 'demo-a', OWNER)
    expect(loaded.reason).toBeNull()
    expect(loaded.data).toEqual(script)
  })

  it('accepts version 1 envelopes', () => {
    const storage = mapStorage()
    const script = [{ type: 'when_start' }]
    storage.map.set(
      draftKeyFor('demo-a'),
      JSON.stringify({ lessonId: 'demo-a', savedAt: '2026-01-01', script, version: 1 }),
    )
    const loaded = loadDraft(storage, 'demo-a', OWNER)
    expect(loaded.reason).toBeNull()
    expect(loaded.data).toEqual(script)
  })

  it('fail-closes on version 2 envelopes without overwriting the stored draft', () => {
    const storage = mapStorage()
    const script = [{ type: 'when_start' }]
    const raw = JSON.stringify({ lessonId: 'demo-a', savedAt: '2026-01-01', script, version: 2 })
    storage.map.set(scopedKey('demo-a'), raw)
    const loaded = loadDraft(storage, 'demo-a', OWNER)
    expect(loaded.data).toBeNull()
    expect(loaded.reason).toMatch('版本不受支持')
    expect(storage.map.get(scopedKey('demo-a'))).toBe(raw)
  })

  it('fail-closes on illegal version values without overwriting the stored draft', () => {
    const storage = mapStorage()
    const script = [{ type: 'when_start' }]
    const raw = JSON.stringify({ lessonId: 'demo-a', savedAt: '2026-01-01', script, version: 'v1' })
    storage.map.set(scopedKey('demo-a'), raw)
    const loaded = loadDraft(storage, 'demo-a', OWNER)
    expect(loaded.data).toBeNull()
    expect(loaded.reason).toMatch('版本不受支持')
    expect(storage.map.get(scopedKey('demo-a'))).toBe(raw)
  })

  it('keeps lessons isolated across switches: save A, save B, load A intact', () => {
    const storage = mapStorage()
    const scriptA = [{ type: 'when_start' }, { type: 'ws_move_right', steps: 100 }]
    const scriptB = [{ type: 'when_start' }, { type: 'ws_move_left', steps: 20 }]
    expect(saveDraftForSwitch(storage, 'demo-a', scriptA, OWNER)).toEqual({ ok: true })
    expect(saveDraftForSwitch(storage, 'demo-b', scriptB, OWNER)).toEqual({ ok: true })
    expect(loadDraftForSwitch(storage, 'demo-a', OWNER).data).toEqual(scriptA)
    expect(loadDraftForSwitch(storage, 'demo-b', OWNER).data).toEqual(scriptB)
    // Switching back to A after B still yields A, with no B residue.
    expect(loadDraftForSwitch(storage, 'demo-a', OWNER).data).toEqual(scriptA)
  })
})
