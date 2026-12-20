import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  COMPLETION_EXCEPTION_IDS,
  openCourseIds,
  studioCompletionReady,
  recordCourseCompletion,
  reconcileHistoricalCompletions,
  summarizeCourseCompletion,
  unifiedCompletedIds,
  launchProgressSummary,
  hasRecordedCompletion,
} from './course-completion'
import { resetGuestSnapshotQueueForTests } from './guest-snapshot-queue'
import { readGuestProgress, writeGuestProgress, defaultGuestProgress } from './local-progress'
import { saveDraftToLocal } from '@/features/lessons/workspace/workspace-draft'
import { scopedLessonDraftKey } from '@/features/lessons/scoped-draft-key'
import { emptyEventDraft } from '@/features/lessons/event-v3/event-v3-draft'
import { getEventV3Lesson } from '@/features/lessons/event-v3/event-v3-lessons'
import { gridDraftKey } from '@/features/lessons/grid/grid-draft'
import { emptyGridDraft } from '@/features/lessons/grid-v3/grid-v3-draft'
import { getGridV3Lesson } from '@/features/lessons/grid-v3/grid-v3-lessons'
import { legacyDeletedKey } from '@/features/lessons/legacy-draft-claim'
import { emptyStoryDraft } from '@/features/lessons/story/story-draft'
import { getOriginalLesson, getStoryLesson } from '@/features/lessons/story/story-registry'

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

/** 合法真实完成草稿：课堂内部校验通过 + 全部关 passed + finished。 */
function completedGridDraft(lessonId: string) {
  const lesson = getGridV3Lesson(lessonId)!
  const draft = emptyGridDraft(lesson)
  draft.passed = lesson.steps.map((step) => step.id)
  draft.observed = lesson.steps.filter((step) => step.kind === 'error-lab').map((step) => step.id)
  draft.creative = Object.fromEntries(
    lesson.steps.filter((step) => step.creative).map((step) => [step.id, { goal: step.creative!.goalChoices[0] }]),
  )
  draft.stepIndex = lesson.steps.length - 1
  draft.finished = true
  return draft
}

function completedEventDraft(lessonId: string) {
  const lesson = getEventV3Lesson(lessonId)!
  const draft = emptyEventDraft(lesson)
  draft.passed = lesson.steps.map((step) => step.id)
  draft.observed = lesson.steps.filter((step) => step.errorLab).map((step) => step.id)
  draft.creative = Object.fromEntries(
    lesson.steps.filter((step) => step.creative).map((step) => [step.id, { target: step.creative!.choices[0] }]),
  )
  draft.stepIndex = lesson.steps.length - 1
  draft.finished = true
  return draft
}

function completedStoryDraft(lessonId: string) {
  const lesson = getStoryLesson(lessonId)!
  const draft = emptyStoryDraft(lesson)
  draft.passed = lesson.steps.map((step) => step.id)
  draft.stepIndex = lesson.steps.length - 1
  draft.finished = true
  return draft
}

function completedL02Draft() {
  const lesson = getOriginalLesson('G1-U1-L02')!
  return {
    version: 1,
    lessonId: 'G1-U1-L02',
    stepIndex: lesson.steps.length - 1,
    programs: Object.fromEntries(lesson.steps.map((step) => [step.id, []])),
    passed: lesson.steps.map((step) => step.id),
    mistakes: [],
    observed: [],
    finished: true,
  }
}

beforeEach(async () => {
  resetGuestSnapshotQueueForTests()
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

  // OPS-106: a guest formal-course completion writes back to the guest
  // snapshot (completedLessonIds carries it) so bind-account can merge
  // it with stars; a signed-in completion does not touch /api/guest.
  it('guest completion writes back to guest snapshot; user completion does not', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ synced: true }),
    })
    vi.stubGlobal('fetch', fetchImpl)
    try {
      expect(recordCourseCompletion(OWNER, 'G0-U1-L01')).toBe(true)
      await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalled())
      expect(fetchImpl.mock.calls[0][0]).toBe('/api/guest')
      const body = JSON.parse(fetchImpl.mock.calls[0][1].body)
      expect(body.progress.completedLessonIds).toContain('G0-U1-L01')
      fetchImpl.mockClear()
      expect(recordCourseCompletion('user:account-123', 'G0-U1-L02')).toBe(true)
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(fetchImpl).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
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

  it('SYS-101: launch and formal lessons are independent, no cross-recognition', () => {
    const base = { ...defaultGuestProgress, completedLessonIds: [] as string[], completedCourseIds: [] as string[] }
    expect(summarizeCourseCompletion(base).done).toBe(0)
    // 单独完成 lesson-01 计 1，不互认 G0-U1-L01
    const onlyLaunch = { ...base, completedLessonIds: ['lesson-01-forest-hello'] }
    expect(summarizeCourseCompletion(onlyLaunch).done).toBe(1)
    expect(unifiedCompletedIds(onlyLaunch)).not.toContain('G0-U1-L01')
    expect(launchProgressSummary(onlyLaunch)).toMatchObject({ done: 1, total: 12 })
    // 单独完成 G0-U1-L01 计 1，不互认 lesson-01，启蒙地图进度为 0
    const onlyFormal = { ...base, completedCourseIds: ['G0-U1-L01'] }
    expect(summarizeCourseCompletion(onlyFormal).done).toBe(1)
    expect(unifiedCompletedIds(onlyFormal)).not.toContain('lesson-01-forest-hello')
    expect(launchProgressSummary(onlyFormal).done).toBe(0)
    // 均完成计 2，不吞真实记录
    const both = { ...base, completedLessonIds: ['lesson-01-forest-hello'], completedCourseIds: ['G0-U1-L01'] }
    expect(summarizeCourseCompletion(both).done).toBe(2)
    expect(launchProgressSummary(both).done).toBe(1)
    // 27 节混合进度（启蒙+正式）如实计 27
    const ids27 = openCourseIds().filter((id) => id !== 'G2-U2-L02').slice(0, 27)
    const p27 = { ...base, completedLessonIds: ids27.filter((id) => id.startsWith('lesson-')), completedCourseIds: ids27.filter((id) => !id.startsWith('lesson-')) }
    expect(summarizeCourseCompletion(p27).done).toBe(27)
    // 整单元（启蒙 unit-1 三节）
    const unit = { ...base, completedLessonIds: ['lesson-01-forest-hello', 'lesson-02-forest-greeting', 'lesson-03-forest-story'] }
    expect(summarizeCourseCompletion(unit).done).toBe(3)
    expect(launchProgressSummary(unit).done).toBe(3)
    // 历史迁移：旧字段 launch id 保留计入
    expect(summarizeCourseCompletion(onlyLaunch).completedIds).toContain('lesson-01-forest-hello')
    // G2-U2-L02 例外不变：登记拒绝、统计不计
    expect(recordCourseCompletion(OWNER, 'G2-U2-L02')).toBe(false)
    expect(summarizeCourseCompletion({ ...base, completedCourseIds: ['G2-U2-L02'] }).done).toBe(0)
    // owner 隔离
    writeGuestProgress({ ...defaultGuestProgress, completedLessonIds: ['lesson-01-forest-hello'] }, OWNER)
    expect(summarizeCourseCompletion(readGuestProgress(OTHER)).done).toBe(0)
    expect(summarizeCourseCompletion(readGuestProgress(OWNER)).done).toBe(1)
  })

  it('reconciles historical V3 finished drafts (grid + G1 story) via real saveDraft, same owner only', async () => {
    // P1-02/HOLD 收口 2: 测试数据由真实 saveDraft 生成，且是课堂内部
    // 校验合法的真实完成草稿（全部关 passed），不用 passed:[] 冒充。
    expect(saveDraftToLocal('G0-U1-L01', completedGridDraft('G0-U1-L01'), OWNER).ok).toBe(true)
    expect(saveDraftToLocal('G1-U1-L03', completedStoryDraft('G1-U1-L03'), OWNER).ok).toBe(true)
    expect(saveDraftToLocal('G0-U1-L02', completedGridDraft('G0-U1-L02'), OTHER).ok).toBe(true)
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
      lessonId: 'G1-U1-L02', savedAt: '2026-01-01T00:00:00.000Z', script: completedL02Draft(),
    }))
    // 相似 owner（子串关系）：旧子串扫描会误认，精确分键不得认。
    const similar = 'guest:11111111-1111-4111-8111-1111111111111'
    expect(saveDraftToLocal('G0-U1-L03', completedGridDraft('G0-U1-L03'), similar).ok).toBe(true)
    // 练习草稿 finished 不是正式完成。
    expect(saveDraftToLocal('G2-U1-L03-basic', { finished: true }, OWNER).ok).toBe(true)
    // 只保存未完成（作品/草稿）不计数。
    expect(saveDraftToLocal('G0-U1-L04', { ...completedGridDraft('G0-U1-L04'), finished: false }, OWNER).ok).toBe(true)
    // finished:true 但 passed 未覆盖全部关（passed:[] 冒充）不认。
    expect(saveDraftToLocal('G0-U2-L01', { ...completedEventDraft('G0-U2-L01'), passed: [] }, OWNER).ok).toBe(true)
    expect(saveDraftToLocal('G1-U1-L04', { ...completedStoryDraft('G1-U1-L04'), passed: [] }, OWNER).ok).toBe(true)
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

  it('legacy Grid/Event raw archives: formal parse path, claim + deletion boundaries', async () => {
    // 旧版 Grid 原始存档（owner 分键旧键，全部关 passed）经正式
    // importLegacyGridDraft 解析识别。
    const grid = completedGridDraft('G0-U1-L01')
    window.localStorage.setItem(gridDraftKey('G0-U1-L01', OWNER), JSON.stringify({
      stepIndex: grid.stepIndex, programs: grid.programs, passed: grid.passed,
      observed: grid.observed, creative: grid.creative, savedAt: null,
    }))
    // 未分键旧 Event 存档无认领戳：不认（#655 认领边界，扫描不写戳）。
    const event = completedEventDraft('G0-U2-L01')
    window.localStorage.setItem('kids-event-lesson-v1:G0-U2-L01', JSON.stringify({
      stepIndex: event.stepIndex, programs: event.programs, passed: event.passed,
      observed: event.observed, creative: event.creative, savedAt: null,
    }))
    // 删除标记存在时旧存档不复活。
    const grid2 = completedGridDraft('G0-U1-L02')
    window.localStorage.setItem(gridDraftKey('G0-U1-L02', OWNER), JSON.stringify({
      stepIndex: grid2.stepIndex, programs: grid2.programs, passed: grid2.passed,
      observed: grid2.observed, creative: grid2.creative, savedAt: null,
    }))
    window.localStorage.setItem(legacyDeletedKey(OWNER, 'kidscoding-draft:G0-U1-L02'), '1')
    writeGuestProgress({ ...defaultGuestProgress }, OWNER)
    const fresh = await reconcileHistoricalCompletions(OWNER)
    expect(fresh).toEqual(['G0-U1-L01'])
  })

  it('corrupt current draft never falls back to a completed legacy archive', async () => {
    // 旧版 Grid 原始存档已完成，但当前正式草稿损坏：读取 reason 非空，
    // 必须 fail-closed，不得回退旧档案登记。
    const corruptLegacy = completedGridDraft('G0-U1-L01')
    window.localStorage.setItem(gridDraftKey('G0-U1-L01', OWNER), JSON.stringify({
      stepIndex: corruptLegacy.stepIndex, programs: corruptLegacy.programs,
      passed: corruptLegacy.passed, observed: corruptLegacy.observed,
      creative: corruptLegacy.creative, savedAt: null,
    }))
    window.localStorage.setItem(
      scopedLessonDraftKey(OWNER, 'kidscoding-draft:G0-U1-L01'),
      '{not-json',
    )
    // Event 同口径：当前草稿异课节信封（reason 非空）+ 旧档案已完成，
    // 同样不得登记。
    const eventLegacy = completedEventDraft('G0-U2-L01')
    window.localStorage.setItem(scopedLessonDraftKey(OWNER, 'kids-event-lesson-v1:G0-U2-L01'), JSON.stringify({
      stepIndex: eventLegacy.stepIndex, programs: eventLegacy.programs,
      passed: eventLegacy.passed, observed: eventLegacy.observed,
      creative: eventLegacy.creative, savedAt: null,
    }))
    window.localStorage.setItem(
      scopedLessonDraftKey(OWNER, 'kidscoding-draft:G0-U2-L01'),
      JSON.stringify({ lessonId: 'G0-U2-L02', savedAt: '2026-01-01T00:00:00.000Z', script: { finished: true }, version: 1 }),
    )
    // 正向保留：当前草稿确实不存在（reason=null）时，旧档案完成照常登记。
    const absentLegacy = completedGridDraft('G0-U1-L02')
    window.localStorage.setItem(gridDraftKey('G0-U1-L02', OWNER), JSON.stringify({
      stepIndex: absentLegacy.stepIndex, programs: absentLegacy.programs,
      passed: absentLegacy.passed, observed: absentLegacy.observed,
      creative: absentLegacy.creative, savedAt: null,
    }))
    writeGuestProgress({ ...defaultGuestProgress }, OWNER)
    const fresh = await reconcileHistoricalCompletions(OWNER)
    expect(fresh).toEqual(['G0-U1-L02'])
    expect(readGuestProgress(OWNER).completedCourseIds).toEqual(['G0-U1-L02'])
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

describe('OPS-100 重玩完成态兼容升级前用户', () => {
  it('finished=false 但统一进度有真实记录 → 已完成；跨账号不读', () => {
    writeGuestProgress({ ...defaultGuestProgress, completedCourseIds: ['G1-U1-L01'] }, OWNER)
    expect(hasRecordedCompletion(OWNER, 'G1-U1-L01')).toBe(true)
    expect(hasRecordedCompletion(OTHER, 'G1-U1-L01')).toBe(false)
    expect(hasRecordedCompletion(null, 'G1-U1-L01')).toBe(false)
    expect(hasRecordedCompletion(OWNER, 'G1-U1-L02')).toBe(false)
  })
})
