import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'

import {
  COMPLETION_EXCEPTION_IDS,
  openCourseIds,
  studioCompletionReady,
  recordCourseCompletion,
  reconcileHistoricalCompletions,
  summarizeCourseCompletion,
  unifiedCompletedIds,
} from './course-completion'
import { readGuestProgress, writeGuestProgress, defaultGuestProgress } from './local-progress'
import { saveDraftToLocal } from '@/features/lessons/workspace/workspace-draft'
import { scopedLessonDraftKey } from '@/features/lessons/scoped-draft-key'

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

  it('reconciles historical V3 finished drafts (grid + G1 story) via real saveDraft, same owner only', async () => {
    // P1-02: 测试数据由真实 saveDraft 生成（V3 信封 script.finished）。
    expect(saveDraftToLocal('G0-U1-L01', { finished: true, programs: {} }, OWNER).ok).toBe(true)
    expect(saveDraftToLocal('G1-U1-L03', { finished: true, passed: ['a'], programs: {} }, OWNER).ok).toBe(true)
    expect(saveDraftToLocal('G0-U1-L02', { finished: true, programs: {} }, OTHER).ok).toBe(true)
    writeGuestProgress({ ...defaultGuestProgress }, OWNER)
    const fresh = await reconcileHistoricalCompletions(OWNER)
    expect([...fresh].sort()).toEqual(['G0-U1-L01', 'G1-U1-L03'])
    expect([...readGuestProgress(OWNER).completedCourseIds].sort()).toEqual(['G0-U1-L01', 'G1-U1-L03'])
    expect(await reconcileHistoricalCompletions(OWNER)).toEqual([])
  })

  it('historical scan: old-version finished envelope counts, similar owner / practice / work / corrupt do not', async () => {
    // 旧版信封（无 version 字段）finished 经同一正式解析释放。
    const legacyKey = scopedLessonDraftKey(OWNER, 'kidscoding-draft:G1-U1-L02')
    window.localStorage.setItem(legacyKey, JSON.stringify({
      lessonId: 'G1-U1-L02', savedAt: '2026-01-01T00:00:00.000Z', script: { finished: true },
    }))
    // 相似 owner（子串关系）：旧子串扫描会误认，精确分键不得认。
    const similar = 'guest:11111111-1111-4111-8111-1111111111111'
    expect(saveDraftToLocal('G0-U1-L03', { finished: true, programs: {} }, similar).ok).toBe(true)
    // 练习草稿 finished 不是正式完成。
    expect(saveDraftToLocal('G2-U1-L03-basic', { finished: true }, OWNER).ok).toBe(true)
    // 只保存未完成（作品/草稿）不计数。
    expect(saveDraftToLocal('G0-U1-L04', { finished: false, programs: { a: [1] } }, OWNER).ok).toBe(true)
    // 损坏信封不伪造。
    window.localStorage.setItem(
      scopedLessonDraftKey(OWNER, 'kidscoding-draft:G0-U1-L05'),
      '{not-json',
    )
    // 异课节信封（键与信封 lessonId 不一致）不伪造。
    window.localStorage.setItem(
      scopedLessonDraftKey(OWNER, 'kidscoding-draft:G0-U1-L06'),
      JSON.stringify({ lessonId: 'G0-U1-L01', savedAt: '2026-01-01T00:00:00.000Z', script: { finished: true }, version: 1 }),
    )
    writeGuestProgress({ ...defaultGuestProgress }, OWNER)
    const fresh = await reconcileHistoricalCompletions(OWNER)
    expect(fresh).toEqual(['G1-U1-L02'])
  })

  it('historical golden scan skips unpublished (completionPublished:false) records', async () => {
    const { saveCourseProject } = await import('@/features/lessons/golden-scratch/course-project-store')
    const archive = new Uint8Array([1, 2, 3]).buffer
    await saveCourseProject(OWNER, 'G3-U1-L01', {
      archive, stepIndex: 0, observed: true, achievementEarned: true,
      verified: true, completionPublished: false, revision: 0,
    })
    await saveCourseProject(OWNER, 'G3-U1-L02', {
      archive, stepIndex: 0, observed: true, achievementEarned: true,
      verified: true, revision: 0,
    })
    writeGuestProgress({ ...defaultGuestProgress }, OWNER)
    const fresh = await reconcileHistoricalCompletions(OWNER)
    expect(fresh).toEqual(['G3-U1-L02'])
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

  it('102-lesson matrix: A0 registers, G2-U2-L02 exception keeps denominator only', async () => {
    const open = openCourseIds()
    expect(open).toHaveLength(102)
    expect(open).toContain('A0-U1-L01')
    expect(open).toContain('G2-U2-L02')
    expect(COMPLETION_EXCEPTION_IDS.has('G2-U2-L02')).toBe(true)
    // A0 write entry (evaluation.passed) registers for the exact owner.
    expect(recordCourseCompletion(OWNER, 'A0-U1-L01')).toBe(true)
    expect(readGuestProgress(OTHER).completedCourseIds).toEqual([])
    // Exception lesson: no registration, no historical recognition,
    // denominator unchanged, even with a finished draft on disk.
    expect(recordCourseCompletion(OWNER, 'G2-U2-L02')).toBe(false)
    saveDraftToLocal('G2-U2-L02', { finished: true }, OWNER)
    expect(await reconcileHistoricalCompletions(OWNER)).not.toContain('G2-U2-L02')
    const summary = summarizeCourseCompletion(readGuestProgress(OWNER))
    expect(summary.total).toBe(102)
    expect(summary.completedIds).toEqual(['A0-U1-L01'])
    // A stale pre-exception registration never inflates the count.
    const stale = summarizeCourseCompletion({
      ...defaultGuestProgress,
      completedCourseIds: ['G2-U2-L02'],
    })
    expect(stale.done).toBe(0)
    expect(stale.total).toBe(102)
  })

  it('studio completion: all levels judged passed, prediction correctness irrelevant', () => {
    // explore is one of the levels; its prediction is observation-only,
    // so readiness depends solely on judged-passed count + owner lock.
    expect(studioCompletionReady(4, 4, false)).toBe(true)
    expect(studioCompletionReady(3, 4, false)).toBe(false)
    expect(studioCompletionReady(4, 4, true)).toBe(false)
    expect(studioCompletionReady(0, 0, false)).toBe(false)
  })
})
