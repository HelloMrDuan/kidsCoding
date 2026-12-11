import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { readGuestProgress, writeGuestProgress, progressStorageKeyFor } from '@/features/progress/local-progress'
import { removePracticeDraft, readPracticeDraft } from '@/features/practice/practice-storage'

import { loadCourseProject, removeCourseProject, saveCourseProject } from './golden-scratch/course-project-store'
import { loadCourseDraft as loadU4Draft, saveCourseDraft as saveU4Draft } from './g2-u4/shared/storage'
import {
  claimLegacyDraftsExclusive,
  isKnownOwner,
  LESSON_DRAFT_OWNER_STORAGE_KEY,
} from './legacy-draft-claim'
import { preclaimLegacyArchives } from './legacy-preclaim'
import { readOwnerScoped, removeOwnerScoped, writeOwnerScoped } from './owner-scoped-storage'
import { scopedLessonDraftKey } from './scoped-draft-key'
import { loadDraft, saveDraft } from './workspace/workspace-draft'

const A = 'guest:11111111-1111-4111-8111-111111111111'
const B = 'guest:22222222-2222-4222-8222-222222222222'
const USER = 'user:alice'

beforeEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('OPS-091 HOLD evidence 1/2: exclusive claim', () => {
  it('concurrent A/B claim of the same legacy archive: exactly one succeeds', async () => {
    const results = await Promise.all([
      claimLegacyDraftsExclusive(A),
      claimLegacyDraftsExclusive(B),
    ])
    expect(results.filter(Boolean)).toHaveLength(1)
    const winner = results[0] ? A : B
    expect(window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)).toBe(winner)
    // The loser stays locked out afterwards.
    await expect(claimLegacyDraftsExclusive(winner === A ? B : A)).resolves.toBe(false)
    await expect(claimLegacyDraftsExclusive(USER)).resolves.toBe(false)
  })

  it('stamp write failure: claim fails and legacy data is unreadable', async () => {
    window.localStorage.setItem('kids-example-v1:L01', 'legacy-work')
    const realSet = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === LESSON_DRAFT_OWNER_STORAGE_KEY) throw new Error('quota')
      return realSet.call(this, key, value)
    })
    await expect(claimLegacyDraftsExclusive(A)).resolves.toBe(false)
    expect(readOwnerScoped(A, 'kids-example-v1:L01')).toBeNull()
    expect(window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)).toBeNull()
  })
})

describe('OPS-091 HOLD evidence 7: bare-guest historical archives recover for the claimant only', () => {
  it('bare-guest scoped owner-scoped value', async () => {
    window.localStorage.setItem(scopedLessonDraftKey('guest', 'kids-example-v1:L01'), 'bare-work')
    expect(readOwnerScoped(USER, 'kids-example-v1:L01')).toBeNull()
    await preclaimLegacyArchives(A)
    expect(readOwnerScoped(A, 'kids-example-v1:L01')).toBe('bare-work')
    expect(readOwnerScoped(B, 'kids-example-v1:L01')).toBeNull()
    // Original preserved.
    expect(window.localStorage.getItem(scopedLessonDraftKey('guest', 'kids-example-v1:L01'))).toBe('bare-work')
  })

  it('bare-guest scoped workspace draft', async () => {
    const lessonId = 'G1-U1-L01'
    const envelope = JSON.stringify({ lessonId, savedAt: '2026-01-01T00:00:00.000Z', script: { stepIndex: 2 } })
    window.localStorage.setItem(scopedLessonDraftKey('guest', `kidscoding-draft:${lessonId}`), envelope)
    expect(loadDraft(window.localStorage, lessonId, USER).data).toBeNull()
    await preclaimLegacyArchives(A)
    expect(loadDraft(window.localStorage, lessonId, A).data).toEqual({ stepIndex: 2 })
    expect(loadDraft(window.localStorage, lessonId, B).data).toBeNull()
    // Saving copies into the claimant namespace; bare original stays.
    saveDraft(window.localStorage, lessonId, { stepIndex: 3 }, A)
    expect(window.localStorage.getItem(scopedLessonDraftKey('guest', `kidscoding-draft:${lessonId}`))).toBe(envelope)
  })

  it('bare-guest scoped progress envelope', async () => {
    const progress = {
      currentLessonId: 'G1-U1-L01',
      completedLessonIds: ['G1-U1-L01'],
      completedProjectIds: [],
      projectSnapshots: [],
    }
    window.localStorage.setItem(progressStorageKeyFor('guest'), JSON.stringify(progress))
    expect(readGuestProgress(USER).completedLessonIds).toEqual([])
    await preclaimLegacyArchives(A)
    expect(readGuestProgress(A).completedLessonIds).toEqual(['G1-U1-L01'])
    expect(readGuestProgress(B).completedLessonIds).toEqual([])
  })

  it('bare-guest composite golden course project, deletion does not resurrect', async () => {
    const project = {
      archive: new Uint8Array([1, 2, 3]).buffer,
      stepIndex: 1,
      observed: false,
      achievementEarned: false,
      verified: false,
      revision: 0,
    }
    // Seed the historical bare key directly, as base wrote it.
    await saveCourseProject('guest:seed', 'G2-U1-L01', project).catch(() => undefined)
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kidscoding-scratch-course-projects', 1)
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite')
      tx.objectStore('projects').put({ ...project, revision: 1 }, ['guest', 'G2-U1-L01'])
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()

    expect(await loadCourseProject(USER, 'G2-U1-L01')).toBeUndefined()
    const recovered = await loadCourseProject(A, 'G2-U1-L01')
    expect(recovered?.stepIndex).toBe(1)
    expect(await loadCourseProject(B, 'G2-U1-L01')).toBeUndefined()

    await removeCourseProject(A, 'G2-U1-L01')
    expect(await loadCourseProject(A, 'G2-U1-L01')).toBeUndefined()
  })

  it('bare-guest composite G2-U4 course draft', async () => {
    const draft = { lastLevel: 'l1', levels: {}, revision: 1 }
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('kidscoding-g2-u4-course', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('courses')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('courses', 'readwrite')
      tx.objectStore('courses').put(draft, ['guest', 'G2-U4-L01'])
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()

    expect(await loadU4Draft(USER, 'G2-U4-L01')).toBeUndefined()
    const recovered = await loadU4Draft(A, 'G2-U4-L01')
    expect(recovered?.lastLevel).toBe('l1')
    // Materialisation preserves the bare record's revision, and the
    // page saves with that restored revision as its base.
    expect(recovered?.revision).toBe(1)
    expect(await loadU4Draft(B, 'G2-U4-L01')).toBeUndefined()
    // Claimant save copies into its own namespace.
    await saveU4Draft(A, 'G2-U4-L01', { ...draft, lastLevel: 'l2' }, recovered?.revision ?? 0)
    expect((await loadU4Draft(A, 'G2-U4-L01'))?.lastLevel).toBe('l2')
  })
})

describe('OPS-091 HOLD evidence 6/8: other-owner deletion and malformed owners', () => {
  it('another owner deleting cannot affect the original or the claimant', async () => {
    window.localStorage.setItem('kids-example-v1:L01', 'legacy-work')
    await preclaimLegacyArchives(A)
    expect(readOwnerScoped(A, 'kids-example-v1:L01')).toBe('legacy-work')
    removeOwnerScoped(B, 'kids-example-v1:L01')
    removeOwnerScoped(USER, 'kids-example-v1:L01')
    expect(window.localStorage.getItem('kids-example-v1:L01')).toBe('legacy-work')
    expect(readOwnerScoped(A, 'kids-example-v1:L01')).toBe('legacy-work')

    const legacyKey = 'kids-post-practice-v1:guest:G1-U2-L03_basic'
    window.localStorage.setItem(legacyKey, JSON.stringify({
      version: 1, exerciseId: 'G1-U2-L03/basic', lessonId: 'G1-U2-L03', unitId: 'G1-U2',
      kind: 'basic', title: 't', passed: true, blocks: [{ type: 'when_start' }], savedAt: '2026-01-02T03:04:05.000Z',
    }))
    // Practice claim is a separate stamp; A claims, B deletes, A unaffected.
    await preclaimLegacyArchives(A)
    expect(readPracticeDraft(window.localStorage, A, 'G1-U2-L03/basic')?.passed).toBe(true)
    removePracticeDraft(window.localStorage, B, 'G1-U2-L03/basic')
    expect(window.localStorage.getItem(legacyKey)).not.toBeNull()
    expect(readPracticeDraft(window.localStorage, A, 'G1-U2-L03/basic')?.passed).toBe(true)
  })

  it('normal entries reject bare guest, empty suffix and malformed owners', async () => {
    for (const bad of ['guest', 'guest:', 'user:', 'guest:bad id', 'user:../x', '', 'someone', null, undefined]) {
      expect(isKnownOwner(bad)).toBe(false)
      expect(writeOwnerScoped(bad, 'kids-example-v1:L01', 'x')).toBe(false)
      expect(readOwnerScoped(bad, 'kids-example-v1:L01')).toBeNull()
      expect(() => writeGuestProgress({
        currentLessonId: 'G1-U1-L01', completedLessonIds: [], completedProjectIds: [], projectSnapshots: [], stars: 0, badgeIds: [], cardIds: [], streakDays: 0,
      }, bad)).toThrow()
      await expect(loadCourseProject(bad as string, 'G2-U1-L01')).rejects.toThrow()
    }
    expect(window.localStorage.getItem('kids-example-v1:L01')).toBeNull()
  })
})

describe('OPS-091 HOLD round 2: strict synchronous entrances and pre-claim', () => {
  it('a synchronous entrance without pre-claim releases nothing and writes no stamp', () => {
    window.localStorage.setItem('kids-example-v1:L01', 'legacy-work')
    expect(readOwnerScoped(A, 'kids-example-v1:L01')).toBeNull()
    expect(readOwnerScoped(B, 'kids-example-v1:L01')).toBeNull()
    expect(window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)).toBeNull()
    expect(window.localStorage.getItem('kids-example-v1:L01')).toBe('legacy-work')
  })

  it('concurrent pre-claims by two owners: exactly one wins the archive', async () => {
    window.localStorage.setItem('kids-example-v1:L01', 'legacy-work')
    await Promise.all([preclaimLegacyArchives(A), preclaimLegacyArchives(B)])
    const winner = window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)
    expect([A, B]).toContain(winner)
    const loser = winner === A ? B : A
    expect(readOwnerScoped(winner as string, 'kids-example-v1:L01')).toBe('legacy-work')
    expect(readOwnerScoped(loser, 'kids-example-v1:L01')).toBeNull()
    expect(window.localStorage.getItem('kids-example-v1:L01')).toBe('legacy-work')
  })
})
