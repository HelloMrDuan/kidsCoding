/**
 * 课后练习草稿：按 owner 分键，与课程草稿、课程进度、星星/卡片完全分开。
 * 只保存孩子真实写过的程序、所选目标与真实通过记录；审美和同伴反馈不在这里伪造。
 */
import { isConcreteGuestOwner, isKnownOwner, legacyDraftClaimable } from '@/features/lessons/legacy-draft-claim'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import type { PortfolioWork } from '@/features/progress/portfolio-works'

import type { PracticeExercise, PracticeKind, UnitPracticeProject } from './practice-model'

export const PRACTICE_DRAFT_PREFIX = 'kids-post-practice-v1'
export const PRACTICE_CHANGED_EVENT = 'kids-practice-changed'
/**
 * Claim stamp for practice archives written before owner isolation: the bare
 * `guest` envelopes (`kids-post-practice-v1:guest:<exercise>`) and the old
 * scratch-g2 lab drafts (browser-global IndexedDB, keyed by lesson only).
 *
 * The policy is the one already reviewed for classroom drafts and progress
 * (PR #573), not a new site-wide identity system:
 * - only a confirmed guest may adopt ownerless practice data;
 * - an unstamped browser is claimed by the first confirmed guest that reads it;
 * - a bare `guest` claim is adopted by the concrete `guest:<id>` cookie;
 * - a concrete claim belongs to that guest only;
 * - a signed-in account (`user:<id>`) never inherits browser-guest practice data;
 * - an unknown / unresolved identity reads nothing and writes nothing.
 * Claiming only writes this stamp. Historical archives are never deleted,
 * rewritten or copied by the claim itself.
 */
export const PRACTICE_OWNER_STORAGE_KEY = 'kc-practice-draft-owner-v1'
const LEGACY_PRACTICE_OWNER = 'guest'
const MAX_BLOCKS = 80
const MAX_BYTES = 64 * 1024

function notifyPracticeChanged() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event(PRACTICE_CHANGED_EVENT))
  }
}

export type PracticeDraft = {
  version: 1
  exerciseId: string
  lessonId: string
  unitId: string
  kind: PracticeKind | 'project'
  title: string
  blocks: ProgramBlock[]
  /** Event practice: one program per character (flat blocks stay empty). */
  scripts?: Record<string, ProgramBlock[]>
  goal?: { x: number; y: number }
  /** Story practice: which child-selected goal version the saved program passed. */
  goalId?: string
  /** Scratch practice: the real .sb3 draft lives in the existing G2 IndexedDB store. */
  /** Workspace practice: the real .sb3 draft lives under the independent practice draft key. */
  engine?: 'scratch' | 'workspace'
  archiveKey?: string
  passed: boolean
  savedAt: string
  /** Creative/project only: the child's own title or one-line explanation. */
  workTitle?: string
}

function sanitizeExerciseId(exerciseId: string): string {
  return exerciseId.replace(/[^A-Za-z0-9_-]+/g, '_')
}

/**
 * The practice envelope key for a confirmed owner, or `null` when the identity
 * is still unresolved. `null` is not a guest fallback: callers must fail
 * closed instead of writing a bare `guest` key that would belong to whoever
 * opened this browser first.
 */
export function practiceDraftKey(owner: string | null | undefined, exerciseId: string): string | null {
  if (!isKnownOwner(owner)) return null
  return `${PRACTICE_DRAFT_PREFIX}:${owner}:${sanitizeExerciseId(exerciseId)}`
}

/** Envelope key used before practice drafts were scoped by owner. */
function legacyPracticeDraftKey(exerciseId: string): string {
  return `${PRACTICE_DRAFT_PREFIX}:${LEGACY_PRACTICE_OWNER}:${sanitizeExerciseId(exerciseId)}`
}

type ReadableStorage = Pick<Storage, 'getItem'>
type ClaimStorage = Pick<Storage, 'getItem' | 'setItem'>

export function readPracticeClaim(storage: ReadableStorage): string | null {
  try {
    return storage.getItem(PRACTICE_OWNER_STORAGE_KEY)
  } catch {
    return null
  }
}

/**
 * Whether this owner may read the ownerless practice archives, under the same
 * policy reviewed for classroom drafts (PR #573): guests only, and only when
 * the browser is unstamped, stamped for them, or stamped by a bare `guest`
 * that their concrete id adopts. Signed-in accounts and unknown identities
 * never qualify.
 */
export function practiceLegacyClaimable(
  storage: ReadableStorage,
  owner: string | null | undefined,
): owner is string {
  if (!isKnownOwner(owner) || !isConcreteGuestOwner(owner)) return false
  return legacyDraftClaimable(owner, readPracticeClaim(storage))
}

/**
 * Writes the claim stamp only; historical envelopes stay where they are.
 * A concrete claim cannot be overwritten by another guest; a bare `guest`
 * claim is upgraded to the concrete id that proves it.
 */
export function claimPracticeLegacy(storage: ClaimStorage, owner: string): boolean {
  if (!isConcreteGuestOwner(owner)) return false
  try {
    const stamped = storage.getItem(PRACTICE_OWNER_STORAGE_KEY)
    if (stamped === owner) return true
    if (stamped && stamped !== LEGACY_PRACTICE_OWNER) return false
    storage.setItem(PRACTICE_OWNER_STORAGE_KEY, owner)
    return storage.getItem(PRACTICE_OWNER_STORAGE_KEY) === owner
  } catch {
    // Stamp write failed: historical data must not be released.
    return false
  }
}

/**
 * The bare `guest` owner shares its key shape with the pre-isolation legacy
 * envelope (`...:guest:<exercise>`), so once a concrete `guest:<id>` has
 * claimed this browser the bare owner must not read, overwrite or delete that
 * envelope. `null` identities are already rejected before this check.
 */
function bareGuestDisplaced(storage: ReadableStorage, owner: string | null | undefined): boolean {
  if (owner !== LEGACY_PRACTICE_OWNER) return false
  const stamped = readPracticeClaim(storage)
  return typeof stamped === 'string' && stamped.startsWith('guest:')
}

/**
 * Whether a historical bare-`guest` practice envelope actually exists.
 * The async pre-claim only stamps then, so an empty browser never
 * occupies the practice claim. (Scratch practice archives in
 * IndexedDB claim on demand at their async migration entrance.)
 */
export function hasLegacyPracticeArchives(
  storage: Pick<Storage, 'length' | 'key'>,
): boolean {
  const legacyPrefix = `${PRACTICE_DRAFT_PREFIX}:${LEGACY_PRACTICE_OWNER}:`
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (!key?.startsWith(legacyPrefix)) continue
      // Scoped guest keys (`...:guest:<id>:<exercise>`) and deletion
      // markers (`...:deleted-v1`) are not historical envelopes;
      // sanitized exercise ids never contain `:`.
      if (key.slice(legacyPrefix.length).includes(':')) continue
      return true
    }
  } catch {
    return false
  }
  return false
}

const PRACTICE_CLAIM_LOCK = 'kidscoding-practice-legacy-claim-v1'

/**
 * Exclusive claim confirmation for async entrances: the stamp sequence
 * runs under a cross-tab Web Lock so two guests cannot both adopt the
 * same practice archive. False means historical data must not be
 * copied or released.
 */
export async function claimPracticeLegacyExclusive(
  storage: ClaimStorage,
  owner: string,
): Promise<boolean> {
  if (!isConcreteGuestOwner(owner)) return false
  if (readPracticeClaim(storage) === owner) return true
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (locks && typeof locks.request === 'function') {
    try {
      return await locks.request(PRACTICE_CLAIM_LOCK, async () => claimPracticeLegacy(storage, owner))
    } catch {
      return false
    }
  }
  // No Web Locks: first claim cannot be exclusive across tabs; fail
  // closed rather than degrade to the racy synchronous claim.
  return false
}

function tryClaim(storage: { getItem: Storage['getItem']; setItem?: Storage['setItem'] }, owner: string): boolean {
  // Strict synchronous release: never write the stamp here (a
  // synchronous read-modify-write is not atomic across tabs). First
  // claims happen through the async Web-Lock pre-claim; until the stamp
  // names this owner, historical envelopes stay unread.
  return readPracticeClaim(storage) === owner
}

/**
 * OPS-057-style deletion marker for a migrated practice envelope.
 * Deleting records the marker and preserves the historical original;
 * the legacy fallback and the portfolio scan honour it, so the work
 * cannot resurrect. Saving new work clears it.
 */
function practiceDeletedKey(owner: string, exerciseId: string): string {
  return `${PRACTICE_DRAFT_PREFIX}:${owner}:${sanitizeExerciseId(exerciseId)}:deleted-v1`
}

function isPracticeDeleted(storage: ReadableStorage, owner: string, exerciseId: string): boolean {
  try {
    return storage.getItem(practiceDeletedKey(owner, exerciseId)) !== null
  } catch {
    // Marker read error is not "no marker": fail closed.
    return true
  }
}

const MAX_BLOCK_DEPTH = 5
const MAX_FIELDS = 16
const FIELD_KEY = /^[A-Za-z0-9_]{1,40}$/

/**
 * Story blocks (scene / coordinate / rotation / speed / variable...) carry
 * dropdown choices in `fields`. Older flat drafts have none and keep parsing;
 * a malformed field map rejects the whole draft instead of silently changing
 * the saved program.
 */
function cleanFields(value: unknown): Record<string, string | number | boolean> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const entries = Object.entries(value as Record<string, unknown>)
  if (entries.length > MAX_FIELDS) return null
  const out: Record<string, string | number | boolean> = {}
  for (const [key, raw] of entries) {
    if (!FIELD_KEY.test(key)) return null
    if (typeof raw === 'string') {
      if (raw.length > 80) return null
      out[key] = raw
    } else if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) return null
      out[key] = raw
    } else if (typeof raw === 'boolean') {
      out[key] = raw
    } else {
      return null
    }
  }
  return out
}

function cleanBlocks(value: unknown, depth = 0, count = { total: 0 }): ProgramBlock[] | null {
  if (!Array.isArray(value) || value.length > MAX_BLOCKS || depth > MAX_BLOCK_DEPTH) return null
  const out: ProgramBlock[] = []
  for (const item of value) {
    count.total += 1
    if (count.total > MAX_BLOCKS) return null
    if (!item || typeof item !== 'object') return null
    const block = item as Record<string, unknown>
    if (typeof block.type !== 'string' || block.type.length === 0 || block.type.length > 40) return null
    const next: ProgramBlock = { type: block.type }
    if (block.disconnected === true) next.disconnected = true
    if (typeof block.line === 'string' && block.line.length <= 80) next.line = block.line
    if (typeof block.times === 'number' && Number.isInteger(block.times)) next.times = block.times
    if (typeof block.condition === 'string' && block.condition.length <= 40) next.condition = block.condition
    if (block.fields !== undefined) {
      const fields = cleanFields(block.fields)
      if (!fields) return null
      next.fields = fields
    }
    for (const branch of ['body', 'then', 'else', 'elseBody', 'bodyB'] as const) {
      if (block[branch] === undefined) continue
      const children = cleanBlocks(block[branch], depth + 1, count)
      if (!children) return null
      next[branch] = children
    }
    out.push(next)
  }
  return out
}

function cleanScripts(value: unknown): Record<string, ProgramBlock[]> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const out: Record<string, ProgramBlock[]> = {}
  for (const [actor, blocks] of Object.entries(value)) {
    if (!/^[a-z_]{1,20}$/.test(actor)) return null
    const clean = cleanBlocks(blocks)
    if (!clean) return null
    out[actor] = clean
  }
  return out
}

export function parsePracticeDraft(raw: string | null): PracticeDraft | null {
  if (!raw || raw.length > MAX_BYTES) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return null
    const draft = value as Record<string, unknown>
    if (draft.version !== 1) return null
    if (typeof draft.exerciseId !== 'string' || typeof draft.lessonId !== 'string' || typeof draft.unitId !== 'string') return null
    if (!['basic', 'advanced', 'creative', 'project'].includes(String(draft.kind))) return null
    if (typeof draft.title !== 'string' || typeof draft.savedAt !== 'string' || !Number.isFinite(Date.parse(draft.savedAt))) return null
    const blocks = cleanBlocks(draft.blocks)
    if (!blocks) return null
    const scripts = draft.scripts === undefined ? undefined : cleanScripts(draft.scripts)
    if (draft.scripts !== undefined && !scripts) return null
    const goal = draft.goal && typeof draft.goal === 'object'
      ? draft.goal as Record<string, unknown>
      : null
    const cleanGoal = goal && Number.isInteger(goal.x) && Number.isInteger(goal.y)
      ? { x: goal.x as number, y: goal.y as number }
      : undefined
    const cleanGoalId = typeof draft.goalId === 'string' && /^[a-z0-9-]{1,40}$/.test(draft.goalId)
      ? draft.goalId
      : undefined
    const cleanArchiveKey = typeof draft.archiveKey === 'string' &&
      (
        (draft.engine === 'scratch' && /^(?:G[23]-U\d-L\d{2}-(?:basic|advanced|creative|project)|G[23]-U\d-project)$/.test(draft.archiveKey)) ||
        (draft.engine === 'workspace' && /^[A-Za-z0-9-]{1,80}$/.test(draft.archiveKey))
      )
      ? draft.archiveKey
      : undefined
    if (draft.engine !== undefined && draft.engine !== 'scratch' && draft.engine !== 'workspace') return null
    if ((draft.engine === 'scratch' || draft.engine === 'workspace') && !cleanArchiveKey) return null
    return {
      version: 1,
      exerciseId: draft.exerciseId,
      lessonId: draft.lessonId,
      unitId: draft.unitId,
      kind: draft.kind as PracticeDraft['kind'],
      title: draft.title.slice(0, 120),
      blocks,
      ...(scripts ? { scripts } : {}),
      ...(cleanGoal ? { goal: cleanGoal } : {}),
      ...(cleanGoalId ? { goalId: cleanGoalId } : {}),
      ...(draft.engine === 'scratch' && cleanArchiveKey ? { engine: 'scratch' as const, archiveKey: cleanArchiveKey } : {}),
      ...(draft.engine === 'workspace' && cleanArchiveKey ? { engine: 'workspace' as const, archiveKey: cleanArchiveKey } : {}),
      passed: draft.passed === true,
      savedAt: draft.savedAt,
      ...(typeof draft.workTitle === 'string' ? { workTitle: draft.workTitle.slice(0, 80) } : {}),
    }
  } catch {
    return null
  }
}

/**
 * The result of reading one practice envelope. A read failure is never
 * reported as "no saved work": `unreadable` means something is stored (or the
 * storage itself failed) and callers must not show the starter as if nothing
 * had been saved, nor overwrite the stored envelope automatically.
 * - `storage`: the browser storage threw (denied, unavailable);
 * - `invalid`: an envelope exists but does not parse as a practice draft
 *   (corrupt, or written by a version this page does not understand).
 * `missing` also covers identities that may not own anything here (unknown
 * owner, bare `guest` displaced by a concrete claim): callers gate those first.
 */
export type PracticeDraftRead =
  | { status: 'found'; draft: PracticeDraft }
  | { status: 'missing' }
  | { status: 'unreadable'; reason: 'storage' | 'invalid' }

function readEnvelope(storage: ReadableStorage, key: string): PracticeDraftRead {
  let raw: string | null
  try {
    raw = storage.getItem(key)
  } catch {
    return { status: 'unreadable', reason: 'storage' }
  }
  if (raw === null) return { status: 'missing' }
  const draft = parsePracticeDraft(raw)
  return draft ? { status: 'found', draft } : { status: 'unreadable', reason: 'invalid' }
}

/**
 * Strict form of `practiceLegacyClaimable` for paths that copy or adopt data:
 * a stamp that cannot be read is `unreadable`, never "unstamped". The policy
 * itself (PR #573, `legacyDraftClaimable`) is unchanged.
 */
export function practiceLegacyClaimState(
  storage: ReadableStorage,
  owner: string | null | undefined,
): 'claimable' | 'not-claimable' | 'unreadable' {
  if (!isKnownOwner(owner) || !isConcreteGuestOwner(owner)) return 'not-claimable'
  let stamped: string | null
  try {
    stamped = storage.getItem(PRACTICE_OWNER_STORAGE_KEY)
  } catch {
    return 'unreadable'
  }
  return legacyDraftClaimable(owner, stamped) ? 'claimable' : 'not-claimable'
}

export function readPracticeDraftState(
  storage: ReadableStorage & { setItem?: Storage['setItem'] },
  owner: string | null | undefined,
  exerciseId: string,
): PracticeDraftRead {
  const key = practiceDraftKey(owner, exerciseId)
  if (!key) return { status: 'missing' }
  if (bareGuestDisplaced(storage, owner)) return { status: 'missing' }
  const own = readEnvelope(storage, key)
  if (own.status !== 'missing') return own

  // A confirmed guest who has not been displaced may still read the envelope
  // written before owner scoping. Reading claims it by stamp only.
  const legacyKey = legacyPracticeDraftKey(exerciseId)
  if (legacyKey === key) return own
  if (isPracticeDeleted(storage, owner as string, exerciseId)) return own
  const claim = practiceLegacyClaimState(storage, owner)
  if (claim === 'unreadable') return { status: 'unreadable', reason: 'storage' }
  if (claim === 'not-claimable') return own
  const legacy = readEnvelope(storage, legacyKey)
  if (legacy.status === 'found' && !tryClaim(storage, owner as string)) {
    // Claim could not be confirmed (racing guest or failed stamp
    // write): the historical envelope stays unread.
    return own
  }
  return legacy
}

/**
 * Convenience form for display-only callers: the saved draft, or `null` when
 * there is none *or it could not be read*. Anything that restores a program or
 * writes an envelope must use `readPracticeDraftState` instead.
 */
export function readPracticeDraft(
  storage: ReadableStorage & { setItem?: Storage['setItem'] },
  owner: string | null | undefined,
  exerciseId: string,
): PracticeDraft | null {
  const read = readPracticeDraftState(storage, owner, exerciseId)
  return read.status === 'found' ? read.draft : null
}

/** Child-facing wording for an unreadable envelope; the stored data is left untouched. */
export const PRACTICE_UNREADABLE_MESSAGE =
  '这台设备上保存的练习记录暂时读不出来。为了不覆盖它，本次不会自动保存；请刷新页面重试，或请家长、老师帮忙查看。'

export function savePracticeDraft(
  storage: Storage,
  owner: string | null | undefined,
  draft: Omit<PracticeDraft, 'version' | 'savedAt'> & { savedAt?: string },
): PracticeDraft {
  const key = practiceDraftKey(owner, draft.exerciseId)
  // Fail closed: an unresolved identity must never overwrite a bare `guest`
  // envelope that may belong to another child on this browser, and the bare
  // owner must not overwrite an envelope a concrete guest has claimed.
  if (!key || bareGuestDisplaced(storage, owner)) throw new Error('practice owner unavailable')
  const value: PracticeDraft = {
    ...draft,
    version: 1,
    savedAt: draft.savedAt ?? new Date().toISOString(),
  }
  storage.setItem(key, JSON.stringify(value))
  try {
    storage.removeItem(practiceDeletedKey(owner as string, draft.exerciseId))
  } catch {
    /* A stale marker only blocks the legacy fallback. */
  }
  notifyPracticeChanged()
  return value
}

export function removePracticeDraft(storage: Storage, owner: string | null | undefined, exerciseId: string): boolean {
  const key = practiceDraftKey(owner, exerciseId)
  if (!key || bareGuestDisplaced(storage, owner)) return false
  // Explicit delete records an owner-scoped deletion marker FIRST so
  // the legacy fallback cannot resurrect the work, and confirms it
  // landed before the scoped envelope is removed: deleting the scoped
  // copy without a confirmed marker would let the historical original
  // resurrect. The original is preserved, another guest's data is
  // never touched, and migration itself never deletes. A failed
  // marker write aborts the delete and reports failure.
  const markerKey = practiceDeletedKey(owner as string, exerciseId)
  try {
    storage.setItem(
      markerKey,
      JSON.stringify({ exerciseId, deletedAt: new Date().toISOString() }),
    )
    if (storage.getItem(markerKey) === null) return false
  } catch {
    return false
  }
  try {
    storage.removeItem(key)
  } catch {
    // Marker landed but the scoped envelope could not be removed:
    // report failure rather than claiming a completed delete.
    notifyPracticeChanged()
    return false
  }
  notifyPracticeChanged()
  return true
}

export function practiceDraftForExercise(
  storage: Storage,
  owner: string | null | undefined,
  exercise: PracticeExercise,
): PracticeDraft | null {
  return readPracticeDraft(storage, owner, exercise.id)
}

export function draftFromProject(project: UnitPracticeProject, passed: boolean, workTitle?: string): Omit<PracticeDraft, 'version' | 'savedAt'> {
  return {
    exerciseId: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    kind: 'project',
    title: project.title,
    blocks: project.starterBlocks,
    passed,
    ...(workTitle ? { workTitle } : {}),
  }
}

function practiceWorkOf(draft: PracticeDraft): PortfolioWork | null {
  const hasProgram = draft.blocks.length > 0 || Object.values(draft.scripts ?? {}).some((blocks) => blocks.length > 0)
  const isSavedProject = (draft.engine === 'scratch' || draft.engine === 'workspace') && !!draft.archiveKey
  if (!hasProgram && !isSavedProject) return null
  // OPS-067：单元项目草稿在旧版本里曾以 kind 'creative' 保存（scratch /
  // workspace 两个 runner 的 persist 未按 mode 区分），作品中心据此拼出
  // /learn/practice/<unit>?exercise=<unit>%2Fproject 而 404。课节练习的
  // exerciseId 从不以 /project 结尾，故以后缀识别已保存的旧草稿，与新
  // kind 'project' 草稿走同一条单元项目路由。
  const isUnitProject = draft.kind === 'project' || draft.exerciseId.endsWith('/project')
  const kindLabel = isUnitProject || draft.kind === 'project'
    ? '单元项目'
    : { basic: '基础', advanced: '进阶', creative: '创作' }[draft.kind]
  return {
    id: `practice:${draft.exerciseId}`,
    kind: isSavedProject ? 'scratch' : 'blockly',
    lessonId: draft.lessonId,
    title: draft.workTitle || draft.title,
    meta: isSavedProject
      ? `Scratch 课后练习 · ${kindLabel}`
      : isUnitProject ? `单元项目 · ${draft.title}` : `课后练习 · ${kindLabel}`,
    updatedAt: draft.savedAt,
    source: 'local',
    href: isUnitProject ? `/learn/practice/unit/${draft.unitId}` : `/learn/practice/${draft.lessonId}?exercise=${encodeURIComponent(draft.exerciseId)}`,
    cover: { type: 'scene', scene: 'forest', characters: ['fox'] },
    localPassed: draft.passed,
  }
}

/**
 * Practice works for one owner plus whether the scan is trustworthy.
 * `complete: false` means storage failed part-way; `unreadable` counts stored
 * envelopes that do not parse. Either way some saved work may be missing from
 * `works`, so callers must say so instead of presenting the list as complete.
 */
export type PracticeWorksScan = {
  works: PortfolioWork[]
  complete: boolean
  unreadable: number
}

export function collectPracticeWorksState(
  storage: Pick<Storage, 'getItem' | 'length' | 'key'> & { setItem?: Storage['setItem'] },
  owner: string | null | undefined,
): PracticeWorksScan {
  // Unresolved identity sees nothing — not another child's bare-`guest` work.
  if (!isKnownOwner(owner)) return { works: [], complete: true, unreadable: 0 }
  if (bareGuestDisplaced(storage, owner)) return { works: [], complete: true, unreadable: 0 }
  const prefix = `${PRACTICE_DRAFT_PREFIX}:${owner}:`
  const works = new Map<string, PortfolioWork>()
  let unreadable = 0
  let complete = true
  const add = (draft: PracticeDraft) => {
    const work = practiceWorkOf(draft)
    if (!work || works.has(work.id)) return false
    works.set(work.id, work)
    return true
  }
  const sorted = () => [...works.values()].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (!key?.startsWith(prefix)) continue
      // The bare `guest` prefix also matches concrete keys
      // (`...:guest:<id>:<exercise>`); sanitized exercise ids never contain
      // `:`, so a colon in the remainder means another guest's envelope.
      if (key.slice(prefix.length).includes(':')) continue
      const read = readEnvelope(storage, key)
      if (read.status === 'found') add(read.draft)
      else if (read.status === 'unreadable') {
        if (read.reason === 'storage') complete = false
        else unreadable += 1
      }
    }

    const claim = practiceLegacyClaimState(storage, owner)
    if (claim === 'unreadable') complete = false
    if (claim === 'claimable') {
      const legacyPrefix = `${PRACTICE_DRAFT_PREFIX}:${LEGACY_PRACTICE_OWNER}:`
      const legacyDrafts: PracticeDraft[] = []
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index)
        if (!key?.startsWith(legacyPrefix)) continue
        // Scoped guest keys (`...:guest:<id>:<exercise>`) also start with the
        // legacy prefix; sanitized exercise ids never contain `:`, so this
        // remainder test keeps other guests' envelopes out of the scan.
        if (key.slice(legacyPrefix.length).includes(':')) continue
        const read = readEnvelope(storage, key)
        if (read.status === 'found') {
          if (!isPracticeDeleted(storage, owner, read.draft.exerciseId)) legacyDrafts.push(read.draft)
        } else if (read.status === 'unreadable') {
          if (read.reason === 'storage') complete = false
          else unreadable += 1
        }
      }
      // Release adopted works only once the exclusive claim is
      // confirmed for this guest; the legacy envelopes stay untouched.
      if (legacyDrafts.length > 0 && tryClaim(storage, owner)) {
        for (const draft of legacyDrafts) add(draft)
      }
    }
  } catch {
    // `length` / `key()` failed part-way: what was read is kept, and the scan
    // is reported incomplete rather than as the whole collection.
    return { works: sorted(), complete: false, unreadable }
  }
  return { works: sorted(), complete, unreadable }
}

/** All readable practice works for one owner, as ordinary portfolio cards. */
export function collectPracticeWorks(
  storage: Pick<Storage, 'getItem' | 'length' | 'key'> & { setItem?: Storage['setItem'] },
  owner: string | null | undefined,
): PortfolioWork[] {
  return collectPracticeWorksState(storage, owner).works
}
