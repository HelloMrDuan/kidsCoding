import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'

import {
  openCourseIds,
  recordCourseCompletion,
  reconcileHistoricalCompletions,
  summarizeCourseCompletion,
  unifiedCompletedIds,
} from './course-completion'
import { readGuestProgress, writeGuestProgress, defaultGuestProgress } from './local-progress'

const OWNER = 'guest:11111111-1111-4111-8111-111111111111'
const OTHER = 'guest:22222222-2222-4222-8222-222222222222'

const GOLDEN_DB = 'kidscoding-scratch-course-projects'

function deleteGoldenDb(): Promise<void> {
  return new Promise((resolve) => {
    const deletion = indexedDB.deleteDatabase(GOLDEN_DB)
    deletion.onsuccess = () => resolve()
    deletion.onerror = () => resolve()
    deletion.onblocked = () => resolve()
  })
}

beforeEach(async () => {
  window.localStorage.clear()
  await deleteGoldenDb()
})

describe('OPS-082 unified course completion', () => {
  it('open scope is dynamic: launch + trial routes, not hardcoded 12', () => {
    const open = openCourseIds()
    expect(open.length).toBeGreaterThan(12)
    expect(open).toContain('G1-U1-L01')
    expect(open.some((id) => id.startsWith('G0-'))).toBe(true)
    expect(open.some((id) => id.startsWith('G3-'))).toBe(true)
  })

  it('records completion idempotently, owner-scoped, rejects unknown/practice ids', () => {
    expect(recordCourseCompletion(OWNER, 'G1-U1-L01')).toBe(true)
    expect(recordCourseCompletion(OWNER, 'G1-U1-L01')).toBe(true)
    expect(readGuestProgress(OWNER).completedCourseIds).toEqual(['G1-U1-L01'])
    expect(readGuestProgress(OTHER).completedCourseIds).toEqual([])
    expect(recordCourseCompletion(null, 'G1-U1-L02')).toBe(false)
    expect(recordCourseCompletion('guest', 'G1-U1-L02')).toBe(false)
    expect(recordCourseCompletion(OWNER, 'G2-U1-L03-basic')).toBe(false)
  })

  it('summary unions launch + course completions, dedupes, drafts never count', () => {
    const progress = {
      ...defaultGuestProgress,
      completedLessonIds: ['lesson-01-forest-hello'],
      completedCourseIds: ['G1-U1-L01', 'lesson-01-forest-hello', 'NOT-OPEN'],
      completedProjectIds: ['G2-U1-L01'],
      projectSnapshots: [{ lessonId: 'G2-U1-L01', updatedAt: '2026-01-01', blocks: [] }],
    }
    const summary = summarizeCourseCompletion(progress)
    expect(summary.done).toBe(2)
    expect(summary.total).toBe(openCourseIds().length)
    expect(unifiedCompletedIds(progress)).toContain('G1-U1-L01')
  })

  it('reconciles historical grid finished draft for same owner only', async () => {
    const key = `kids-lesson-owner-v1:${encodeURIComponent(OWNER)}:kids-grid-lesson-v1:G0-U1-L01`
    window.localStorage.setItem(key, JSON.stringify({ finished: true }))
    const otherKey = `kids-lesson-owner-v1:${encodeURIComponent(OTHER)}:kids-grid-lesson-v1:G0-U1-L02`
    window.localStorage.setItem(otherKey, JSON.stringify({ finished: true }))
    writeGuestProgress({ ...defaultGuestProgress }, OWNER)
    const fresh = await reconcileHistoricalCompletions(OWNER)
    expect(fresh).toEqual(['G0-U1-L01'])
    expect(readGuestProgress(OWNER).completedCourseIds).toEqual(['G0-U1-L01'])
    expect(await reconcileHistoricalCompletions(OWNER)).toEqual([])
  })

  it('historical scan never creates the golden database when it does not exist', async () => {
    expect(await reconcileHistoricalCompletions(OWNER)).toEqual([])
    const names = (await indexedDB.databases()).map((entry) => entry.name)
    expect(names).not.toContain(GOLDEN_DB)
  })

  it('historical scan repairs a poisoned empty golden database without a store', async () => {
    // 旧版扫描留下的空库：版本 1、无 object store。
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open(GOLDEN_DB, 1)
      open.onsuccess = () => { open.result.close(); resolve() }
      open.onerror = () => reject(open.error)
    })
    expect(await reconcileHistoricalCompletions(OWNER)).toEqual([])
    // 空库已被删除，作品库下次打开可正常 upgrade 建 store。
    const names = (await indexedDB.databases()).map((entry) => entry.name)
    expect(names).not.toContain(GOLDEN_DB)
    const storeNames = await new Promise<string[]>((resolve, reject) => {
      const open = indexedDB.open(GOLDEN_DB, 1)
      open.onupgradeneeded = () => open.result.createObjectStore('projects')
      open.onsuccess = () => {
        const names = [...open.result.objectStoreNames]
        open.result.close()
        resolve(names)
      }
      open.onerror = () => reject(open.error)
    })
    expect(storeNames).toEqual(['projects'])
  })
})
