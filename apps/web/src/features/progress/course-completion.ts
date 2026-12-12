import { launchLessons } from '@/content/curriculum/launch-lessons'
import { trialIntegrations } from '@/features/curriculum/lesson-maturity'
import { isKnownOwner } from '@/features/lessons/legacy-draft-claim'
import { readOwnerScoped } from '@/features/lessons/owner-scoped-storage'
import { loadDraftFromLocal } from '@/features/lessons/workspace/workspace-draft'

import {
  readGuestProgress,
  writeGuestProgress,
  type GuestProgress,
} from './local-progress'

/**
 * OPS-082 统一学习进度：四条路线（G0/G1/G2/G3）与启蒙主线的真实完成
 * 状态汇入同一登记表 `completedCourseIds`（owner 分键信封内），首页 /
 * 学习地图 / 课程体系 / 家长中心共用同一统计口径。
 *
 * - 开放范围动态计算：启蒙主线 + trialIntegrations 登记的真实可玩课节，
 *   不写死 12/96/432；新路线登记 trial 后自动纳入。
 * - 完成与作品保存分开：只有真实判定通过才登记完成；草稿/作品保存
 *   （projectSnapshots、completedProjectIds）永不冒充完成。
 * - 历史成果识别：golden 作品库中 verified/achievementEarned 的记录、
 *   grid/event 旧草稿 finished 记录，扫描后并入登记表，无须重新学习。
 * - 身份 fail-closed：未知 owner 不读不写；只认当前 owner 的记录，
 *   不跨账号串数据。
 */

/** 实际开放学习范围的课节 id（动态，不写死总数）。 */
export function openCourseIds(): string[] {
  return [...new Set([
    ...launchLessons.map((lesson) => lesson.id),
    ...Object.keys(trialIntegrations),
  ])]
}

/** 统一完成集合：启蒙主线完成 + 四路线登记完成，去重。 */
export function unifiedCompletedIds(
  progress: Pick<GuestProgress, 'completedLessonIds' | 'completedCourseIds'>,
): string[] {
  return [...new Set([
    ...(progress.completedLessonIds ?? []),
    ...(progress.completedCourseIds ?? []),
  ])]
}

export type CourseCompletionSummary = {
  /** 开放范围内已完成数 */
  done: number
  /** 开放范围总数（动态） */
  total: number
  completedIds: string[]
}

export function summarizeCourseCompletion(
  progress: Pick<GuestProgress, 'completedLessonIds' | 'completedCourseIds'>,
): CourseCompletionSummary {
  const open = new Set(openCourseIds())
  const completedIds = unifiedCompletedIds(progress).filter((id) => open.has(id))
  return { done: completedIds.length, total: open.size, completedIds }
}

/**
 * 登记一节课真实完成（判定通过后调用）。幂等；未知 owner 拒绝；
 * 非开放范围 id（如练习 id）不登记，避免污染课程统计。
 */
export function recordCourseCompletion(owner: string | null | undefined, lessonId: string): boolean {
  if (typeof window === 'undefined' || !isKnownOwner(owner)) return false
  if (!openCourseIds().includes(lessonId)) return false
  const progress = readGuestProgress(owner)
  if (unifiedCompletedIds(progress).includes(lessonId)) return true
  try {
    writeGuestProgress(
      { ...progress, completedCourseIds: [...(progress.completedCourseIds ?? []), lessonId] },
      owner,
    )
    return true
  } catch {
    return false
  }
}

const GOLDEN_DB = 'kidscoding-scratch-course-projects'
const GOLDEN_STORE = 'projects'

/** golden 作品库历史完成：当前 owner 记录 verified 或 achievementEarned。 */
async function scanGoldenCompletions(owner: string): Promise<string[]> {
  if (typeof indexedDB === 'undefined') return []
  // 只读扫描绝不能创建数据库：不存在时直接返回。否则会留下一个无
  // object store 的空库，之后作品库 open(…, 1) 不再触发 upgrade，
  // transaction('projects') 抛错，练习/课堂草稿全部读不出来。
  if (typeof indexedDB.databases === 'function') {
    try {
      const existing = await indexedDB.databases()
      if (!existing.some((entry) => entry.name === GOLDEN_DB)) return []
    } catch { /* 列举失败时走下面的打开路径，upgrade 时补建 store */ }
  }
  const db = await new Promise<IDBDatabase | null>((resolve) => {
    const open = indexedDB.open(GOLDEN_DB, 1)
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains(GOLDEN_STORE)) {
        open.result.createObjectStore(GOLDEN_STORE)
      }
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => resolve(null)
    open.onblocked = () => resolve(null)
  })
  if (!db) return []
  if (!db.objectStoreNames.contains(GOLDEN_STORE)) {
    // 旧版扫描留下的空库（无 store、无任何数据）：删掉修复，
    // 让作品库下次打开时正常建库；删除被占用时不挂起。
    db.close()
    await new Promise<void>((resolve) => {
      const deletion = indexedDB.deleteDatabase(GOLDEN_DB)
      deletion.onsuccess = () => resolve()
      deletion.onerror = () => resolve()
      deletion.onblocked = () => resolve()
    })
    return []
  }
  try {
    const entries = await new Promise<Array<[IDBValidKey, unknown]>>((resolve) => {
      const out: Array<[IDBValidKey, unknown]> = []
      const cursor = db.transaction(GOLDEN_STORE).objectStore(GOLDEN_STORE).openCursor()
      cursor.onsuccess = () => {
        const c = cursor.result
        if (!c) return resolve(out)
        out.push([c.key, c.value])
        c.continue()
      }
      cursor.onerror = () => resolve(out)
    })
    const ids: string[] = []
    for (const [key, value] of entries) {
      if (!Array.isArray(key) || key[0] !== owner || typeof key[1] !== 'string') continue
      if (key[1].startsWith('deleted-v1:')) continue
      const record = value as {
        verified?: unknown
        achievementEarned?: unknown
        finished?: unknown
        completionPublished?: unknown
      }
      // OPS-082 P1-03: a check that persisted verified/earned but whose
      // publish stage was refused (identity switched / verification never
      // returned) is marked completionPublished:false by the editor; the
      // historical scan must not bypass that unpublished judgment boundary.
      // Legacy records without the flag predate the boundary and count.
      if (record?.completionPublished === false) continue
      if (record?.verified === true || record?.achievementEarned === true || record?.finished === true) {
        ids.push(key[1])
      }
    }
    return ids
  } catch {
    return []
  } finally {
    db.close()
  }
}

/**
 * Workspace 草稿历史完成（G0 grid/event、G1 story 等正式课堂）：
 * 复用正式草稿读取/解析机制 `loadDraftFromLocal`——精确 owner 分键、
 * 独占认领戳、删除标记边界全部由该机制 enforce，禁止 owner 子串
 * 匹配。V3 信封 script.finished 与旧版无 version 信封的 finished
 * 都由同一解析路径释放；损坏信封/异课节信封返回 null，不伪造。
 * 只逐课读取开放范围课节，练习 id 草稿永不进入扫描。
 */
function scanWorkspaceDraftCompletions(owner: string, open: Set<string>): string[] {
  const ids: string[] = []
  for (const lessonId of open) {
    const { data } = loadDraftFromLocal(lessonId, owner)
    if (data && typeof data === 'object' && (data as { finished?: unknown }).finished === true) {
      ids.push(lessonId)
    }
  }
  return ids
}

/**
 * Python 多用例实验室历史完成：草稿经 owner 分键存储且持久化了真实
 * 多用例判定 `passed`；只读当前 owner 的精确键。P0-U1-L01 试玩草稿
 * 不持久化判定，不在此识别（完成时由写入口登记）。
 */
function scanPythonCompletions(owner: string, open: Set<string>): string[] {
  const ids: string[] = []
  for (const lessonId of open) {
    if (!lessonId.startsWith('P0-')) continue
    try {
      const raw = readOwnerScoped(owner, `kids-python-local-practice-v1:${lessonId}`)
      if (!raw) continue
      const parsed = JSON.parse(raw) as { passed?: unknown }
      if (parsed?.passed === true) ids.push(lessonId)
    } catch { /* 损坏草稿不伪造完成 */ }
  }
  return ids
}

/**
 * 历史成果识别并并入登记表（幂等）。只扫描当前 owner 的记录；
 * 扫描失败不伪造、不抛错。返回本次新识别的课节 id。
 */
export async function reconcileHistoricalCompletions(
  owner: string | null | undefined,
): Promise<string[]> {
  if (typeof window === 'undefined' || !isKnownOwner(owner)) return []
  const open = new Set(openCourseIds())
  const found = [...new Set([
    ...(await scanGoldenCompletions(owner)),
    ...scanWorkspaceDraftCompletions(owner, open),
    ...scanPythonCompletions(owner, open),
  ])].filter((id) => open.has(id))
  const progress = readGuestProgress(owner)
  const known = new Set(unifiedCompletedIds(progress))
  const fresh = found.filter((id) => !known.has(id))
  if (fresh.length === 0) return []
  try {
    writeGuestProgress(
      { ...progress, completedCourseIds: [...(progress.completedCourseIds ?? []), ...fresh] },
      owner,
    )
    return fresh
  } catch {
    return []
  }
}
