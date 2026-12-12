import { describe, expect, it, vi } from 'vitest'

import { adoptLegacyPracticeArchive, type LegacyPracticeMigrationDeps } from './g2-legacy-practice-migration'
import { PRACTICE_OWNER_STORAGE_KEY } from './practice-storage'

const ARCHIVE_KEY = 'G2-U1-L01-basic'
const LEGACY = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]).buffer

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial))
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value) },
    removeItem: (key: string) => { map.delete(key) },
  }
}

function deps(
  storage: ReturnType<typeof memoryStorage>,
  options: { existing?: boolean; legacy?: ArrayBuffer | null } = {},
): LegacyPracticeMigrationDeps & {
  loadProject: ReturnType<typeof vi.fn>
  saveProject: ReturnType<typeof vi.fn>
  readLegacyArchive: ReturnType<typeof vi.fn>
} {
  return {
    storage,
    loadProject: vi.fn(async () => (options.existing ? { revision: 1 } : undefined)),
    saveProject: vi.fn(async () => 1),
    readLegacyArchive: vi.fn(async () => (options.legacy === undefined ? LEGACY : options.legacy)),
  }
}

describe('legacy G2 practice migration policy (OPS-088 / #647)', () => {
  it('does nothing for an unresolved identity', async () => {
    for (const owner of [null, undefined]) {
      const d = deps(memoryStorage())
      await expect(adoptLegacyPracticeArchive(owner, ARCHIVE_KEY, d)).resolves.toBe('skipped-unknown-owner')
      expect(d.loadProject).not.toHaveBeenCalled()
      expect(d.saveProject).not.toHaveBeenCalled()
      expect(d.readLegacyArchive).not.toHaveBeenCalled()
      expect(d.storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
    }
  })

  it('never copies browser-guest archives into a signed-in account', async () => {
    const d = deps(memoryStorage())
    await expect(adoptLegacyPracticeArchive('user:u-1', ARCHIVE_KEY, d)).resolves.toBe('skipped-account-owner')
    expect(d.loadProject).not.toHaveBeenCalled()
    expect(d.saveProject).not.toHaveBeenCalled()
    expect(d.storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
  })

  it('respects a claim already held by another guest', async () => {
    const d = deps(memoryStorage({ [PRACTICE_OWNER_STORAGE_KEY]: 'guest:kid-a' }))
    await expect(adoptLegacyPracticeArchive('guest:kid-b', ARCHIVE_KEY, d)).resolves.toBe('skipped-claimed-by-other')
    expect(d.loadProject).not.toHaveBeenCalled()
    expect(d.saveProject).not.toHaveBeenCalled()
  })

  it('never overwrites an existing unified project', async () => {
    const d = deps(memoryStorage(), { existing: true })
    await expect(adoptLegacyPracticeArchive('guest:kid-a', ARCHIVE_KEY, d)).resolves.toBe('skipped-existing')
    expect(d.readLegacyArchive).not.toHaveBeenCalled()
    expect(d.saveProject).not.toHaveBeenCalled()
  })

  it('reports no legacy archive without writing anything', async () => {
    const d = deps(memoryStorage(), { legacy: null })
    await expect(adoptLegacyPracticeArchive('guest:kid-a', ARCHIVE_KEY, d)).resolves.toBe('skipped-no-legacy')
    expect(d.saveProject).not.toHaveBeenCalled()
    expect(d.storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBeNull()
  })

  it('copies the old archive once and claims by stamp only', async () => {
    const d = deps(memoryStorage())
    await expect(adoptLegacyPracticeArchive('guest:kid-a', ARCHIVE_KEY, d)).resolves.toBe('copied')
    expect(d.saveProject).toHaveBeenCalledWith('guest:kid-a', ARCHIVE_KEY, {
      archive: LEGACY,
      stepIndex: 0,
      observed: false,
      achievementEarned: false,
      verified: false,
      revision: 0,
    })
    expect(d.storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBe('guest:kid-a')
    // The helper has no delete dependency at all: the old archive stays.
  })

  it('fails closed when the copy throws; the confirmed claim stays with the same guest for retry', async () => {
    const d = deps(memoryStorage())
    d.saveProject.mockRejectedValueOnce(new Error('quota'))
    await expect(adoptLegacyPracticeArchive('guest:kid-a', ARCHIVE_KEY, d)).resolves.toBe('failed')
    // P1-02: the claim is confirmed before any copy, so a failed copy
    // leaves the stamp with kid-a (retryable by kid-a, never kid-b).
    expect(d.storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBe('guest:kid-a')
    await expect(adoptLegacyPracticeArchive('guest:kid-b', ARCHIVE_KEY, d)).resolves.toBe('skipped-claimed-by-other')
  })

  it('lets a concrete id adopt the bare guest claim', async () => {
    const storage = memoryStorage({ [PRACTICE_OWNER_STORAGE_KEY]: 'guest' })
    const d = deps(storage)
    await expect(adoptLegacyPracticeArchive('guest:kid-a', ARCHIVE_KEY, d)).resolves.toBe('copied')
    expect(storage.getItem(PRACTICE_OWNER_STORAGE_KEY)).toBe('guest:kid-a')
  })
})
