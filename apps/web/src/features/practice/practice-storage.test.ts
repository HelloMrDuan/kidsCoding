import { describe, expect, it } from 'vitest'

import {
  PRACTICE_DRAFT_PREFIX,
  claimPracticeLegacyExclusive,
  PRACTICE_OWNER_STORAGE_KEY,
  collectPracticeWorks,
  parsePracticeDraft,
  practiceDraftKey,
  readPracticeDraft,
  removePracticeDraft,
  savePracticeDraft,
} from './practice-storage'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value) },
    removeItem: (key: string) => { map.delete(key) },
    clear: () => { map.clear() },
    key: (index: number) => [...map.keys()][index] ?? null,
    get length() { return map.size },
  }
}

const base = {
  exerciseId: 'G1-U2-L03/basic',
  lessonId: 'G1-U2-L03',
  unitId: 'G1-U2',
  kind: 'basic' as const,
  title: '三段送到邮筒',
  passed: false,
}

describe('practice draft storage keeps story block choices', () => {
  it('round-trips dropdown fields, condition and every story branch', () => {
    const storage = memoryStorage()
    const blocks = [
      { type: 'when_start' },
      { type: 'story_change_x', fields: { DX: '40' } },
      {
        type: 'story_parallel',
        body: [{ type: 'story_move', fields: { STEPS: 2 } }],
        bodyB: [{ type: 'say_line', line: 'hello' }],
      },
      {
        type: 'story_if',
        condition: 'has_key',
        then: [{ type: 'story_open_door', fields: { OPEN: true } }],
        elseBody: [{ type: 'story_turn', fields: { ANGLE: -90 } }],
      },
      { type: 'if_else', condition: 'front_clear', then: [{ type: 'go_forward' }], else: [{ type: 'turn_left' }] },
    ]
    savePracticeDraft(storage, 'guest:kid-a', { ...base, blocks })

    const restored = parsePracticeDraft(storage.getItem(practiceDraftKey('guest:kid-a', base.exerciseId)!))
    expect(restored?.blocks).toEqual(blocks)
  })

  it('old flat drafts without fields still parse', () => {
    const raw = JSON.stringify({
      version: 1,
      ...base,
      blocks: [{ type: 'when_start' }, { type: 'say_line', line: 'hello' }],
      savedAt: new Date().toISOString(),
    })
    expect(parsePracticeDraft(raw)?.blocks).toEqual([{ type: 'when_start' }, { type: 'say_line', line: 'hello' }])
  })

  it('rejects a malformed field map instead of dropping it silently', () => {
    const raw = JSON.stringify({
      version: 1,
      ...base,
      blocks: [{ type: 'story_change_x', fields: { DX: { nested: true } } }],
      savedAt: new Date().toISOString(),
    })
    expect(parsePracticeDraft(raw)).toBeNull()
  })
})

describe('collectPracticeWorks routes unit projects to the unit page (OPS-067)', () => {
  const unitIds = [
    'G0-U1', 'G0-U2', 'G0-U3', 'G0-U4',
    'G1-U1', 'G1-U2', 'G1-U3', 'G1-U4',
    'G2-U1', 'G2-U2', 'G2-U3', 'G2-U4',
    'G3-U1', 'G3-U2', 'G3-U3', 'G3-U4',
  ]

  it('routes a legacy scratch unit-project draft saved as creative to the unit page', () => {
    const storage = memoryStorage()
    savePracticeDraft(storage, 'guest:kid-a', {
      exerciseId: 'G2-U2/project',
      lessonId: 'G2-U2',
      unitId: 'G2-U2',
      kind: 'creative',
      title: '我的动画音乐短片',
      blocks: [],
      engine: 'scratch',
      archiveKey: 'G2-U2-project',
      passed: true,
    })
    const works = collectPracticeWorks(storage, 'guest:kid-a')
    expect(works).toHaveLength(1)
    expect(works[0]?.href).toBe('/learn/practice/unit/G2-U2')
    expect(works[0]?.meta).toContain('单元项目')
  })

  it('routes a new kind project draft to the unit page', () => {
    const storage = memoryStorage()
    savePracticeDraft(storage, 'guest:kid-a', {
      exerciseId: 'G0-U1/project',
      lessonId: 'G0-U1',
      unitId: 'G0-U1',
      kind: 'project',
      title: '森林邮局',
      blocks: [{ type: 'when_start' }],
      passed: true,
    })
    expect(collectPracticeWorks(storage, 'guest:kid-a')[0]?.href).toBe('/learn/practice/unit/G0-U1')
  })

  it('keeps ordinary lesson exercises on the lesson practice page', () => {
    const storage = memoryStorage()
    savePracticeDraft(storage, 'guest:kid-a', { ...base, blocks: [{ type: 'when_start' }] })
    expect(collectPracticeWorks(storage, 'guest:kid-a')[0]?.href)
      .toBe('/learn/practice/G1-U2-L03?exercise=G1-U2-L03%2Fbasic')
  })

  it('routes all 16 legacy unit-project drafts to their unit pages, never to a lesson page', () => {
    const storage = memoryStorage()
    for (const unitId of unitIds) {
      savePracticeDraft(storage, 'guest:kid-a', {
        exerciseId: `${unitId}/project`,
        lessonId: unitId,
        unitId,
        kind: 'creative',
        title: `单元项目 ${unitId}`,
        blocks: [{ type: 'when_start' }],
        passed: false,
      })
    }
    const works = collectPracticeWorks(storage, 'guest:kid-a')
    expect(works).toHaveLength(16)
    for (const unitId of unitIds) {
      const work = works.find((item) => item.lessonId === unitId)
      expect(work?.href).toBe(`/learn/practice/unit/${unitId}`)
    }
  })
})

describe('practice archives fail closed and never leak between owners (OPS-088 / #647)', () => {
  const legacyKey = `${PRACTICE_DRAFT_PREFIX}:guest:G1-U2-L03_basic`
  const scopedA = `${PRACTICE_DRAFT_PREFIX}:guest:kid-a:G1-U2-L03_basic`

  function legacyRaw(overrides: Record<string, unknown> = {}) {
    return JSON.stringify({
      version: 1,
      ...base,
      blocks: [{ type: 'when_start' }],
      passed: true,
      savedAt: '2026-01-02T03:04:05.000Z',
      ...overrides,
    })
  }

  it('never writes a bare guest key when the identity is unresolved', () => {
    const storage = memoryStorage()
    expect(practiceDraftKey(null, base.exerciseId)).toBeNull()
    expect(practiceDraftKey(undefined, base.exerciseId)).toBeNull()

    expect(() => savePracticeDraft(storage, null, { ...base, blocks: [] })).toThrow('practice owner unavailable')
    expect(() => savePracticeDraft(storage, undefined, { ...base, blocks: [] })).toThrow('practice owner unavailable')
    expect(storage.length).toBe(0)

    expect(readPracticeDraft(storage, null, base.exerciseId)).toBeNull()
    expect(collectPracticeWorks(storage, null)).toEqual([])
    removePracticeDraft(storage, null, base.exerciseId)
    expect(storage.length).toBe(0)
  })

  it('lets the first confirmed guest read a pre-isolation draft by stamp only, without deleting it', async () => {
    const storage = memoryStorage()
    storage.setItem(legacyKey, legacyRaw())

    // Strict sync reads never claim; first claim is the async
    // Web-Lock claim against this storage (pre-claim in production).
    await claimPracticeLegacyExclusive(storage, 'guest:kid-a')
    const read = readPracticeDraft(storage, 'guest:kid-a', base.exerciseId)
    expect(read?.passed).toBe(true)
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBe('guest:kid-a')
    expect(storage.getItem(legacyKey)).toBe(legacyRaw())
    // Claiming is a stamp, not a copy or a rewrite.
    expect(storage.getItem(scopedA)).toBeNull()
  })

  it('keeps the claim for that guest only and shows nothing to the next guest', async () => {
    const storage = memoryStorage()
    storage.setItem(legacyKey, legacyRaw())
    await claimPracticeLegacyExclusive(storage, 'guest:kid-a')
    expect(readPracticeDraft(storage, 'guest:kid-a', base.exerciseId)?.passed).toBe(true)

    expect(readPracticeDraft(storage, 'guest:kid-b', base.exerciseId)).toBeNull()
    expect(collectPracticeWorks(storage, 'guest:kid-b')).toEqual([])
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBe('guest:kid-a')
    expect(storage.getItem(legacyKey)).toBe(legacyRaw())
  })

  it('adopts a bare guest claim when the concrete guest id arrives', async () => {
    const storage = memoryStorage()
    storage.setItem(legacyKey, legacyRaw())
    storage.setItem(PRACTICE_OWNER_STORAGE_KEY, 'guest')

    await claimPracticeLegacyExclusive(storage, 'guest:kid-a')
    expect(readPracticeDraft(storage, 'guest:kid-a', base.exerciseId)?.passed).toBe(true)
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBe('guest:kid-a')
  })

  it('never lets a signed-in account inherit browser-guest practice work', () => {
    const storage = memoryStorage()
    storage.setItem(legacyKey, legacyRaw())

    expect(readPracticeDraft(storage, 'user:u-1', base.exerciseId)).toBeNull()
    expect(collectPracticeWorks(storage, 'user:u-1')).toEqual([])
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()

    // The account still saves under its own scoped key; the legacy copy stays.
    savePracticeDraft(storage, 'user:u-1', { ...base, blocks: [{ type: 'when_start' }] })
    expect(collectPracticeWorks(storage, 'user:u-1')).toHaveLength(1)
    expect(storage.getItem(legacyKey)).toBe(legacyRaw())
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
  })

  it('keeps one guest\'s scoped envelope out of another guest\'s legacy scan', () => {
    const storage = memoryStorage()
    savePracticeDraft(storage, 'guest:kid-a', { ...base, blocks: [{ type: 'when_start' }] })

    expect(collectPracticeWorks(storage, 'guest:kid-b')).toEqual([])
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
  })

  it('lists an adopted legacy draft once and keeps the legacy envelope', async () => {
    const storage = memoryStorage()
    storage.setItem(legacyKey, legacyRaw())

    await claimPracticeLegacyExclusive(storage, 'guest:kid-a')
    const first = collectPracticeWorks(storage, 'guest:kid-a')
    expect(first).toHaveLength(1)
    expect(first[0]?.href).toBe('/learn/practice/G1-U2-L03?exercise=G1-U2-L03%2Fbasic')
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBe('guest:kid-a')

    expect(collectPracticeWorks(storage, 'guest:kid-a')).toHaveLength(1)
    expect(storage.getItem(legacyKey)).toBe(legacyRaw())
  })

  it('prefers the scoped draft when both scoped and legacy copies exist', async () => {
    const storage = memoryStorage()
    savePracticeDraft(storage, 'guest:kid-a', {
      ...base,
      title: '新作品',
      blocks: [{ type: 'when_start' }],
      savedAt: '2026-02-01T00:00:00.000Z',
    })
    storage.setItem(legacyKey, legacyRaw({ title: '旧作品' }))
    // Claim first so the legacy copy is actually visible and the
    // scoped-over-legacy preference is what dedupes the two.
    await claimPracticeLegacyExclusive(storage, 'guest:kid-a')

    const works = collectPracticeWorks(storage, 'guest:kid-a')
    expect(works).toHaveLength(1)
    expect(works[0]?.title).toBe('新作品')
  })

  it('deletion marks the legacy copy for the claimant only and preserves the original (P1-03)', async () => {
    const storage = memoryStorage()
    storage.setItem(legacyKey, legacyRaw())
    await claimPracticeLegacyExclusive(storage, 'guest:kid-a')
    readPracticeDraft(storage, 'guest:kid-a', base.exerciseId)

    removePracticeDraft(storage, 'guest:kid-a', base.exerciseId)
    // Original preserved, but never resurrects for kid-a.
    expect(storage.getItem(legacyKey)).toBe(legacyRaw())
    expect(readPracticeDraft(storage, 'guest:kid-a', base.exerciseId)).toBeNull()
    expect(collectPracticeWorks(storage, 'guest:kid-a')).toEqual([])

    // Another owner's deletion cannot affect the original or claimant.
    removePracticeDraft(storage, 'guest:kid-b', base.exerciseId)
    expect(storage.getItem(legacyKey)).toBe(legacyRaw())
  })

  it('keeps the bare guest from reading, overwriting or deleting a claimed envelope', async () => {
    const storage = memoryStorage()
    storage.setItem(legacyKey, legacyRaw())
    await claimPracticeLegacyExclusive(storage, 'guest:kid-a')
    expect(readPracticeDraft(storage, 'guest:kid-a', base.exerciseId)?.passed).toBe(true)

    // The bare owner shares this key shape but no longer owns the claim.
    expect(readPracticeDraft(storage, 'guest', base.exerciseId)).toBeNull()
    expect(() => savePracticeDraft(storage, 'guest', { ...base, title: '覆盖', blocks: [] }))
      .toThrow('practice owner unavailable')
    removePracticeDraft(storage, 'guest', base.exerciseId)
    expect(collectPracticeWorks(storage, 'guest')).toEqual([])

    expect(storage.getItem(legacyKey)).toBe(legacyRaw())
    expect(readPracticeDraft(storage, 'guest:kid-a', base.exerciseId)?.passed).toBe(true)
  })

  it('keeps a concrete guest\'s scoped envelope out of the bare guest scan', () => {
    const storage = memoryStorage()
    savePracticeDraft(storage, 'guest:kid-a', { ...base, blocks: [{ type: 'when_start' }] })
    // Saving does not claim; the bare owner must still not see this envelope.
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
    expect(collectPracticeWorks(storage, 'guest')).toEqual([])
    expect(readPracticeDraft(storage, 'guest', base.exerciseId)).toBeNull()
  })
})

describe('practice deletion-marker failure (OPS-091 HOLD closeout)', () => {
  const legacyKey = `${PRACTICE_DRAFT_PREFIX}:guest:G1-U2-L03_basic`
  const legacyRaw = () => JSON.stringify({
    version: 1, ...base, blocks: [{ type: 'when_start' }],
    passed: true, savedAt: '2026-01-02T03:04:05.000Z',
  })

  it('marker write failure aborts the delete, keeps scoped and legacy, reports failure', async () => {
    const storage = memoryStorage()
    storage.setItem(legacyKey, legacyRaw())
    await claimPracticeLegacyExclusive(storage, 'guest:kid-a')
    savePracticeDraft(storage, 'guest:kid-a', { ...base, blocks: [{ type: 'when_start' }] })
    const markerKey = `${practiceDraftKey('guest:kid-a', base.exerciseId)}:deleted-v1`
    const realSet = storage.setItem
    storage.setItem = (key: string, value: string) => {
      if (key === markerKey) throw new Error('quota')
      realSet(key, value)
    }
    expect(removePracticeDraft(storage, 'guest:kid-a', base.exerciseId)).toBe(false)
    // Scoped envelope was not removed, legacy original preserved.
    expect(readPracticeDraft(storage, 'guest:kid-a', base.exerciseId)).not.toBeNull()
    expect(storage.getItem(legacyKey)).toBe(legacyRaw())
    // Once the marker can land, the delete completes and stays deleted.
    storage.setItem = realSet
    expect(removePracticeDraft(storage, 'guest:kid-a', base.exerciseId)).toBe(true)
    expect(readPracticeDraft(storage, 'guest:kid-a', base.exerciseId)).toBeNull()
    expect(storage.getItem(legacyKey)).toBe(legacyRaw())
  })
})
