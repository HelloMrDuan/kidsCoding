import { launchLessons } from '@/content/curriculum/launch-lessons'
import { trialIntegrations } from '@/features/curriculum/lesson-maturity'
import { importLegacyEventDraft, isValidEventDraft } from '@/features/lessons/event-v3/event-v3-draft'
import { getEventV3Lesson } from '@/features/lessons/event-v3/event-v3-lessons'
import { importLegacyGridDraft, isValidGridDraft } from '@/features/lessons/grid-v3/grid-v3-draft'
import { getGridV3Lesson } from '@/features/lessons/grid-v3/grid-v3-lessons'
import { isConcreteGuestOwner, isKnownOwner, legacyDeletedKey } from '@/features/lessons/legacy-draft-claim'
import { readOnboardingSession } from '@/features/onboarding/onboarding-session'
import { readOwnerScoped } from '@/features/lessons/owner-scoped-storage'
import { isValidStoryDraft as isValidStoryL01Draft } from '@/features/lessons/story/g1-u1-l01-draft'
import { isValidStoryDraft as isValidStoryL02Draft } from '@/features/lessons/story/g1-u1-l02-draft'
import { coerceStoryDraft } from '@/features/lessons/story/story-draft'
import { getOriginalLesson, getStoryLesson } from '@/features/lessons/story/story-registry'
import { draftKeyFor } from '@/features/lessons/workspace/lesson-contract'
import { loadDraftFromLocal } from '@/features/lessons/workspace/workspace-draft'

import {
  readGuestProgress,
  writeGuestProgress,
  type GuestProgress,
} from './local-progress'
import { syncGuestSnapshot } from './sync-guest-snapshot'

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
 *
 * 102 节覆盖矩阵（openCourseIds 动态实测，2026-12-12）：
 * 启蒙 launch 12（既有 completedLessonIds）/ G0 grid·event 18 /
 * G1 Story 24 / G2 Golden 12 / G2 Studio L03–L06 4 / G3 Golden 24 /
 * Python P0 6 / A0-U1-L01 1（evaluation.passed：至少 5/6 分类正确
 * 且有理由，不含反例/自创例子/理由质量门禁）/ G2-U2-L02 1。
 * 例外课节 G2-U2-L02：保留在 102 节分母内，暂不能登记完成——
 * Golden 正式入口未开放、无课程完成判定，待 SYS-125 及专项验收后
 * 补齐；在此之前不登记、不历史识别、不伪造通过、不缩小分母。
 * Studio explore 预测仅教学观察/结果对照，不要求预测正确（现有
 * 预测必填规则不变）；完成只看全部关卡真实判定通过。
 */

/** 暂不能登记完成的例外课节（分母保留，见上）。 */
export const COMPLETION_EXCEPTION_IDS: ReadonlySet<string> = new Set(['G2-U2-L02'])

/**
 * Studio 完成登记条件：全部关卡真实判定通过且身份未锁定。
 * explore 预测不参与（仅观察/对照，必填规则在课堂内不变）。
 */
export function studioCompletionReady(
  passedCount: number,
  totalLevels: number,
  ownerLocked: boolean,
): boolean {
  return !ownerLocked && totalLevels > 0 && passedCount === totalLevels
}

/** 实际开放学习范围的课节 id（动态，不写死总数）。 */
export function openCourseIds(): string[] {
  return [...new Set([
    ...launchLessons.map((lesson) => lesson.id),
    ...Object.keys(trialIntegrations),
  ])]
}

/**
 * SYS-101：12 节启蒙课全部独立，bridges 永不自动完成。统一完成集合
 * 仅合并真实完成 ID（completedLessonIds ∪ completedCourseIds），禁止
 * 跨课程互认、禁止吞掉真实完成记录。启蒙地图进度与全课程进度分开
 * 计算：地图推荐只看启蒙课真实完成，全课程统计看开放范围全集。
 */
export function unifiedCompletedIds(
  progress: Pick<GuestProgress, 'completedLessonIds' | 'completedCourseIds'>,
): string[] {
  return [...new Set([
    ...(progress.completedLessonIds ?? []),
    ...(progress.completedCourseIds ?? []),
  ])]
}

/** 启蒙地图进度（仅 launch 12 节真实完成），与全课程统计分开。 */
export function launchProgressSummary(
  progress: Pick<GuestProgress, 'completedLessonIds' | 'completedCourseIds'>,
): CourseCompletionSummary {
  const launch = new Set(launchLessons.map((lesson) => lesson.id))
  const completedIds = unifiedCompletedIds(progress).filter((id) => launch.has(id))
  return { done: completedIds.length, total: launch.size, completedIds }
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
  const completedIds = unifiedCompletedIds(progress).filter(
    (id) => open.has(id) && !COMPLETION_EXCEPTION_IDS.has(id),
  )
  return { done: completedIds.length, total: open.size, completedIds }
}


/**
 * OPS-100：当前 owner 统一进度中是否存在该课真实完成记录。
 * 兼容升级前已重玩用户（draft finished=false、everFinished 未写）：
 * 以真实记录为据显示完成态，不伪造、不跨账号（owner 分键读取）。
 */
export function hasRecordedCompletion(owner: string | null | undefined, lessonId: string): boolean {
  if (typeof window === 'undefined' || !isKnownOwner(owner)) return false
  return unifiedCompletedIds(readGuestProgress(owner)).includes(lessonId)
}

/**
 * 登记一节课真实完成（判定通过后调用）。幂等；未知 owner 拒绝；
 * 非开放范围 id（如练习 id）不登记，避免污染课程统计。
 */
export function recordCourseCompletion(owner: string | null | undefined, lessonId: string): boolean {
  if (typeof window === 'undefined' || !isKnownOwner(owner)) return false
  if (!openCourseIds().includes(lessonId)) return false
  if (COMPLETION_EXCEPTION_IDS.has(lessonId)) return false
  const progress = readGuestProgress(owner)
  const already = unifiedCompletedIds(progress).includes(lessonId)
  const next = already
    ? progress
    : { ...progress, completedCourseIds: [...(progress.completedCourseIds ?? []), lessonId] }
  try {
    if (!already) writeGuestProgress(next, owner)
  } catch {
    return false
  }
  // OPS-106: guest completions must write back to the guest snapshot,
  // otherwise bind-account merges an empty completedLessonIds and the
  // row is later inserted by cloud sync with stars=0. Fire-and-forget
  // (local save is the real fact); on failure retry once when back
  // online. Already-recorded completions also re-sync so pre-fix
  // guest progress backfills on replay/revisit. Idempotent server-side.
  if (isConcreteGuestOwner(owner)) {
    const push = () =>
      syncGuestSnapshot({ onboarding: readOnboardingSession(owner), progress: next })
    void push().then((result) => {
      if (!result.ok) {
        window.addEventListener('online', () => void push(), { once: true })
      }
    }).catch(() => {})
  }
  return true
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
 * Workspace 草稿历史完成（G0 grid/event、G1 story 正式课堂）：
 * 复用正式草稿读取/解析机制 `loadDraftFromLocal`——精确 owner 分键、
 * 独占认领戳、删除标记边界全部由该机制 enforce，禁止 owner 子串
 * 匹配。完成合法性复用各课堂内部校验，不仅看 finished:true：
 * - Grid/Event：isValid*Draft 严格形状 + finished + passed 覆盖全部关
 *   （与旧课堂导入 finished 语义一致；passed:[] 冒充完成不认）；
 * - Story 通用：coerceStoryDraft 合法 + finished + 末关在 passed
 *   （complete() 只在末关真实通过/反思正确时写 finished）；
 * - G1-U1-L01/L02 专用：各自 isValidStoryDraft + finished + 末关 passed。
 * 旧版 Grid/Event 原始存档（kids-grid/event-lesson-v1 键）经正式
 * importLegacy*Draft 解析路径识别：只读当前 owner 分键旧草稿，或
 * 认领戳与当前 owner 完全一致的未分键旧草稿（#655 认领边界，扫描
 * 从不写戳）；删除标记存在时不复活；新草稿已存在时不以旧存档覆盖
 * 新状态（与课堂一次性导入同口径）。只逐课读取开放范围课节，
 * 练习 id 草稿永不进入扫描。
 */
function legacyArchiveDeleted(owner: string, lessonId: string): boolean {
  try {
    return window.localStorage.getItem(legacyDeletedKey(owner, draftKeyFor(lessonId))) !== null
  } catch {
    return true
  }
}

function workspaceDraftCompleted(owner: string, lessonId: string): boolean {
  const { data, reason } = loadDraftFromLocal(lessonId, owner)
  // reason 非空 = 当前草稿损坏/超限/异课节/版本不支持/读取异常，
  // 与「确实不存在」(data=null, reason=null) 严格区分：异常时不得
  // 回退旧版完成档案，否则会把已损坏的当前状态误升为历史完成。
  if (reason !== null) return false
  const grid = getGridV3Lesson(lessonId)
  if (grid) {
    if (data !== null) {
      return isValidGridDraft(grid, data) && data.finished === true &&
        grid.steps.every((step) => data.passed.includes(step.id))
    }
    if (legacyArchiveDeleted(owner, lessonId)) return false
    const legacy = importLegacyGridDraft(grid, owner)
    return legacy.ok && legacy.data.finished === true
  }
  const event = getEventV3Lesson(lessonId)
  if (event) {
    if (data !== null) {
      return isValidEventDraft(event, data) && data.finished === true &&
        event.steps.every((step) => data.passed.includes(step.id))
    }
    if (legacyArchiveDeleted(owner, lessonId)) return false
    const legacy = importLegacyEventDraft(event, owner)
    return legacy.ok && legacy.data.finished === true
  }
  if (lessonId === 'G1-U1-L01' || lessonId === 'G1-U1-L02') {
    const lesson = getOriginalLesson(lessonId)
    if (!lesson || data === null) return false
    const valid = lessonId === 'G1-U1-L01' ? isValidStoryL01Draft(data) : isValidStoryL02Draft(data)
    if (!valid) return false
    const draft = data as { finished?: unknown; passed: string[] }
    const last = lesson.steps[lesson.steps.length - 1]
    return draft.finished === true && draft.passed.includes(last.id)
  }
  const story = getStoryLesson(lessonId)
  if (story) {
    if (data === null) return false
    const draft = coerceStoryDraft(data, story)
    if (!draft || draft.finished !== true) return false
    const last = story.steps[story.steps.length - 1]
    return draft.passed.includes(last.id)
  }
  return false
}

function scanWorkspaceDraftCompletions(owner: string, open: Set<string>): string[] {
  const ids: string[] = []
  for (const lessonId of open) {
    if (COMPLETION_EXCEPTION_IDS.has(lessonId)) continue
    try {
      if (workspaceDraftCompleted(owner, lessonId)) ids.push(lessonId)
    } catch { /* 单课扫描失败不伪造、不中断其余课节 */ }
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
  ])].filter((id) => open.has(id) && !COMPLETION_EXCEPTION_IDS.has(id))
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
