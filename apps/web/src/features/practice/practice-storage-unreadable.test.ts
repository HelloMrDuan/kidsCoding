import { describe, expect, it, vi } from 'vitest'

import { adoptLegacyPracticeArchive } from './g2-legacy-practice-migration'
import {
  PRACTICE_DRAFT_PREFIX,
  PRACTICE_OWNER_STORAGE_KEY,
  claimPracticeLegacyExclusive,
  collectPracticeWorks,
  collectPracticeWorksState,
  practiceDraftKey,
  practiceLegacyClaimState,
  readPracticeDraft,
  readPracticeDraftState,
  savePracticeDraft,
} from './practice-storage'

/**
 * OPS-088 handover rule 6: a failed archive read must never pass for
 * "nothing saved". These cases pin the three outcomes apart and check that a
 * failure never falls back to older data, writes a claim, or copies anything.
 */

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial))
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value) },
    removeItem: (key: string) => { map.delete(key) },
    clear: () => { map.clear() },
    key: (index: number) => [...map.keys()][index] ?? null,
    get length() { return map.size },
  }
}

/** Same storage, but `getItem` throws for the keys `fails` selects (denied / broken storage). */
function failingReads(storage: ReturnType<typeof memoryStorage>, fails: (key: string) => boolean) {
  return {
    ...storage,
    getItem: (key: string) => {
      if (fails(key)) throw new DOMException('denied', 'SecurityError')
      return storage.getItem(key)
    },
    key: storage.key,
    get length() { return storage.length },
  }
}

const EXERCISE = 'G1-U2-L03/basic'
const LEGACY_KEY = `${PRACTICE_DRAFT_PREFIX}:guest:G1-U2-L03_basic`
const GUEST = 'guest:kid-a'

const draft = (passed: boolean, exerciseId = EXERCISE) => ({
  exerciseId,
  lessonId: 'G1-U2-L03',
  unitId: 'G1-U2',
  kind: 'basic' as const,
  title: '三段送到邮筒',
  blocks: [{ type: 'when_start' }],
  passed,
})

function envelope(passed: boolean, exerciseId = EXERCISE): string {
  const scratch = memoryStorage()
  savePracticeDraft(scratch as unknown as Storage, GUEST, draft(passed, exerciseId))
  return [...scratch.map.values()][0]
}

describe('a practice read failure is never reported as "no saved work" (OPS-088 rule 6)', () => {
  it('separates found, missing and unreadable envelopes', () => {
    const storage = memoryStorage()
    expect(readPracticeDraftState(storage, GUEST, EXERCISE)).toEqual({ status: 'missing' })
    savePracticeDraft(storage as unknown as Storage, GUEST, draft(true))
    const read = readPracticeDraftState(storage, GUEST, EXERCISE)
    expect(read.status).toBe('found')
    expect(read.status === 'found' && read.draft.passed).toBe(true)
  })

  it('reports a throwing storage as unreadable, not missing', () => {
    const storage = failingReads(memoryStorage(), () => true)
    expect(readPracticeDraftState(storage, GUEST, EXERCISE)).toEqual({ status: 'unreadable', reason: 'storage' })
    // The display-only wrapper still answers null, which is why writers use the state form.
    expect(readPracticeDraft(storage, GUEST, EXERCISE)).toBeNull()
  })

  it('reports a corrupt own envelope as unreadable and never falls back to the legacy copy', () => {
    const key = practiceDraftKey(GUEST, EXERCISE)!
    const storage = memoryStorage({ [key]: '{"version":1,"exerciseId":', [LEGACY_KEY]: envelope(false) })
    expect(readPracticeDraftState(storage, GUEST, EXERCISE)).toEqual({ status: 'unreadable', reason: 'invalid' })
    expect(storage.getItem(key)).toBe('{"version":1,"exerciseId":')
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
  })

  it('treats an envelope from an unknown version as unreadable rather than absent', () => {
    const key = practiceDraftKey(GUEST, EXERCISE)!
    const future = JSON.stringify({ ...JSON.parse(envelope(true)), version: 2 })
    const storage = memoryStorage({ [key]: future })
    expect(readPracticeDraftState(storage, GUEST, EXERCISE)).toEqual({ status: 'unreadable', reason: 'invalid' })
    expect(storage.getItem(key)).toBe(future)
  })

  it('reports a corrupt legacy envelope as unreadable without claiming it', () => {
    const storage = memoryStorage({ [LEGACY_KEY]: 'not json' })
    expect(readPracticeDraftState(storage, GUEST, EXERCISE)).toEqual({ status: 'unreadable', reason: 'invalid' })
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
    expect(storage.getItem(LEGACY_KEY)).toBe('not json')
  })

  it('does not read or claim legacy data when the claim stamp cannot be read', () => {
    const base = memoryStorage({ [LEGACY_KEY]: envelope(true) })
    const setItem = vi.spyOn(base, 'setItem')
    const storage = { ...failingReads(base, (key) => key === PRACTICE_OWNER_STORAGE_KEY), setItem: base.setItem }
    expect(readPracticeDraftState(storage, GUEST, EXERCISE)).toEqual({ status: 'unreadable', reason: 'storage' })
    expect(setItem).not.toHaveBeenCalled()
  })

  it('still adopts a readable legacy envelope for the first confirmed guest', async () => {
    const storage = memoryStorage({ [LEGACY_KEY]: envelope(true) })
    // Strict release: the synchronous read adopts only after the async
    // exclusive claim has stamped this guest (fake storage, so claim
    // against it directly instead of window.localStorage).
    await claimPracticeLegacyExclusive(storage, GUEST)
    const read = readPracticeDraftState(storage, GUEST, EXERCISE)
    expect(read.status).toBe('found')
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBe(GUEST)
    expect(storage.getItem(LEGACY_KEY)).not.toBeNull()
  })

  it('gives the strict claim state for copy and adopt paths', () => {
    expect(practiceLegacyClaimState(memoryStorage(), GUEST)).toBe('claimable')
    expect(practiceLegacyClaimState(memoryStorage({ [PRACTICE_OWNER_STORAGE_KEY]: 'guest:kid-b' }), GUEST)).toBe('not-claimable')
    expect(practiceLegacyClaimState(memoryStorage(), 'user:u-1')).toBe('not-claimable')
    expect(practiceLegacyClaimState(memoryStorage(), null)).toBe('not-claimable')
    expect(practiceLegacyClaimState(failingReads(memoryStorage(), () => true), GUEST)).toBe('unreadable')
  })
})

describe('the practice works scan says when it is incomplete (OPS-088 rule 6)', () => {
  const ok = practiceDraftKey(GUEST, 'G1-U2-L03/basic')!
  const bad = practiceDraftKey(GUEST, 'G1-U2-L03/advanced')!

  it('counts corrupt envelopes instead of silently dropping them', () => {
    const storage = memoryStorage({ [ok]: envelope(true), [bad]: '{broken' })
    const scan = collectPracticeWorksState(storage, GUEST)
    expect(scan.works.map((work) => work.id)).toEqual(['practice:G1-U2-L03/basic'])
    expect(scan.unreadable).toBe(1)
    expect(scan.complete).toBe(true)
    expect(storage.getItem(bad)).toBe('{broken')
    expect(collectPracticeWorks(storage, GUEST)).toHaveLength(1)
  })

  it('marks the scan incomplete when one envelope read throws', () => {
    const storage = failingReads(memoryStorage({ [ok]: envelope(true), [bad]: envelope(false, 'G1-U2-L03/advanced') }), (key) => key === bad)
    const scan = collectPracticeWorksState(storage, GUEST)
    expect(scan.complete).toBe(false)
    expect(scan.works).toHaveLength(1)
  })

  it('marks the scan incomplete when enumerating storage throws part-way', () => {
    const base = memoryStorage({ [ok]: envelope(true) })
    const storage = { ...base, getItem: base.getItem, key: () => { throw new DOMException('denied', 'SecurityError') }, get length() { return 1 } }
    const scan = collectPracticeWorksState(storage, GUEST)
    expect(scan.complete).toBe(false)
    expect(scan.works).toEqual([])
  })

  it('marks the scan incomplete and adopts nothing when the claim stamp cannot be read', () => {
    const base = memoryStorage({ [LEGACY_KEY]: envelope(true) })
    const storage = failingReads(base, (key) => key === PRACTICE_OWNER_STORAGE_KEY)
    const scan = collectPracticeWorksState(storage, GUEST)
    expect(scan.complete).toBe(false)
    expect(scan.works).toEqual([])
    expect(base.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
  })

  it('reports a clean scan as complete', () => {
    const scan = collectPracticeWorksState(memoryStorage({ [ok]: envelope(true) }), GUEST)
    expect(scan).toMatchObject({ complete: true, unreadable: 0 })
    expect(scan.works).toHaveLength(1)
  })
})

describe('legacy G2 migration fails closed on any read failure (OPS-088 rule 6)', () => {
  const ARCHIVE_KEY = 'G2-U1-L03-basic'
  const LEGACY = new Uint8Array([0x50, 0x4b, 0x03, 0x04]).buffer

  function deps(storage: { getItem: Storage['getItem']; setItem?: Storage['setItem'] }, overrides: {
    loadProject?: () => Promise<unknown>
    readLegacyArchive?: () => Promise<ArrayBuffer | null>
  } = {}) {
    return {
      storage,
      loadProject: vi.fn(overrides.loadProject ?? (async () => undefined)),
      saveProject: vi.fn(async () => 1),
      readLegacyArchive: vi.fn(overrides.readLegacyArchive ?? (async () => LEGACY)),
    }
  }

  it('fails, and touches nothing, when the claim stamp cannot be read', async () => {
    const d = deps(failingReads(memoryStorage(), () => true))
    await expect(adoptLegacyPracticeArchive(GUEST, ARCHIVE_KEY, d)).resolves.toBe('failed')
    expect(d.loadProject).not.toHaveBeenCalled()
    expect(d.readLegacyArchive).not.toHaveBeenCalled()
    expect(d.saveProject).not.toHaveBeenCalled()
  })

  it('fails without copying or stamping when the old lab archive cannot be read', async () => {
    const storage = memoryStorage()
    const d = deps(storage, { readLegacyArchive: async () => { throw new Error('草稿读取失败') } })
    await expect(adoptLegacyPracticeArchive(GUEST, ARCHIVE_KEY, d)).resolves.toBe('failed')
    expect(d.saveProject).not.toHaveBeenCalled()
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
  })

  it('fails without reading or copying when the unified project store cannot be read', async () => {
    const storage = memoryStorage()
    const d = deps(storage, { loadProject: async () => { throw new Error('本机作品库正在被其他窗口占用。') } })
    await expect(adoptLegacyPracticeArchive(GUEST, ARCHIVE_KEY, d)).resolves.toBe('failed')
    expect(d.readLegacyArchive).not.toHaveBeenCalled()
    expect(d.saveProject).not.toHaveBeenCalled()
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
  })
})
