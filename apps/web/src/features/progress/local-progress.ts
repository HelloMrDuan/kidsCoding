import { isConcreteGuestOwner, isKnownOwner } from '@/features/lessons/legacy-draft-claim'

import type { SnapshotBlock } from './project-snapshot'

export const GUEST_PROGRESS_STORAGE_KEY = 'kc-progress'
/**
 * `kc-progress` is browser-global, so it carries a claimant stamp: the
 * confirmed guest identity that first read it (`guest:<kc_guest_id>`; a
 * bare `guest` stamp is a historical value written before the id cookie
 * existed and is adopted by the first concrete guest).
 *
 * Owner-scoped writes (PR #573 review, P1-2):
 * - every resolved owner writes its own `kids-progress-owner-v1:<owner>:kc-progress`;
 *   guest:B's completion therefore can never overwrite guest:A's envelope;
 * - the legacy browser-global envelope is only the migration source for its
 *   claimant (the same stamp every reader checks);
 * - a concrete guest that claims the stamp also mirrors its own writes to the
 *   legacy key, so the old read path keeps working for that claimant only.
 * Reads never delete another guest's progress (fail closed, not destroy).
 */
export const GUEST_PROGRESS_OWNER_STORAGE_KEY = 'kc-progress-owner-v1'
const OWNER_SCOPED_PREFIX = 'kids-progress-owner-v1:'
const CHANGE_EVENT = 'kc-progress-change'

export type GuestProgress = {
  completedLessonIds: string[]
  currentLessonId: string
  stars: number
  badgeIds: string[]
  cardIds: string[]
  streakDays: number
  completedProjectIds: string[]
  /** OPS-082: G0/G1/G2/G3 真实完成登记（与作品保存分开统计）。 */
  completedCourseIds: string[]
  projectSnapshots: Array<{
    lessonId: string
    updatedAt: string
    /** TQ-012: say blocks may carry the chosen preset `line`; older entries have `type` only. */
    blocks: SnapshotBlock[]
  }>
}

export const defaultGuestProgress: GuestProgress = {
  completedLessonIds: [],
  currentLessonId: 'lesson-01-forest-hello',
  stars: 0,
  badgeIds: [],
  cardIds: [],
  streakDays: 1,
  completedProjectIds: [],
  completedCourseIds: [],
  projectSnapshots: [],
}

/** The owner-scoped envelope key. Never the browser-global legacy key. */
export function progressStorageKeyFor(owner: string): string {
  return `${OWNER_SCOPED_PREFIX}${encodeURIComponent(owner)}:${GUEST_PROGRESS_STORAGE_KEY}`
}

// Normal progress reads/writes accept only a concrete owner, via the
// shared identity validation: bare `guest`, empty suffixes and malformed
// ids are rejected. The bare `guest` survives only as a historical
// claim-stamp value that a concrete guest may adopt.
function isGuestProgressOwner(owner: string): boolean {
  return isConcreteGuestOwner(owner)
}

function isKnownProgressOwner(owner: string | null | undefined): owner is string {
  return isKnownOwner(owner)
}

/** OPS-057-style deletion marker: clearing progress must not let the
 * legacy envelope resurrect it on the next read. Owner-scoped; the
 * historical original is preserved. Saving new progress clears it. */
function progressDeletedKeyFor(owner: string): string {
  return `${OWNER_SCOPED_PREFIX}${encodeURIComponent(owner)}:${GUEST_PROGRESS_STORAGE_KEY}-deleted-v1`
}

function isProgressDeleted(owner: string): boolean {
  try {
    return window.localStorage.getItem(progressDeletedKeyFor(owner)) !== null
  } catch {
    // Marker read error is not "no marker": fail closed.
    return true
  }
}

type EnvelopeCacheEntry = { raw: string | null; snapshot: GuestProgress }

/**
 * One cache per storage key: `useSyncExternalStore` requires a stable
 * snapshot between renders, and A's scoped read must not poison B's read.
 */
const envelopeCache = new Map<string, EnvelopeCacheEntry>()

function readEnvelope(key: string): GuestProgress | null {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(key)
  } catch {
    return null
  }

  const cached = envelopeCache.get(key)
  if (cached && cached.raw === raw) {
    return raw === null ? null : cached.snapshot
  }

  if (raw === null) {
    envelopeCache.set(key, { raw: null, snapshot: defaultGuestProgress })
    return null
  }

  try {
    const snapshot = { ...defaultGuestProgress, ...(JSON.parse(raw) as Partial<GuestProgress>) } as GuestProgress
    envelopeCache.set(key, { raw, snapshot })
    return snapshot
  } catch {
    // OPS-046：损坏的进度键不得让读取抛错。损坏值不可恢复，丢弃它并
    // 回到默认进度（fail-closed，不伪造任何进度），避免同一损坏键在
    // 每次刷新后都再抛一次。损坏的 legacy 键同时释放认领戳，否则它的
    // 认领人会永远读到默认进度、且后续访客也无法认领这份历史数据。
    try {
      window.localStorage.removeItem(key)
      if (key === GUEST_PROGRESS_STORAGE_KEY) {
        window.localStorage.removeItem(GUEST_PROGRESS_OWNER_STORAGE_KEY)
      }
    } catch {
      /* ignore */
    }
    envelopeCache.set(key, { raw: null, snapshot: defaultGuestProgress })
    return null
  }
}

function readClaimStamp(): string | null {
  try {
    return window.localStorage.getItem(GUEST_PROGRESS_OWNER_STORAGE_KEY)
  } catch {
    return null
  }
}

/**
 * Policy (PR #573 review):
 * - unstamped legacy progress is claimed by the first confirmed guest that
 *   reads it; existing guest data therefore stays available;
 * - a stamp of the bare `guest` (written before the id cookie is minted on
 *   first sync) is adopted and rewritten by the concrete `guest:<id>`;
 * - a concrete `guest:<id>` stamp is readable only by that same id, so
 *   guest:A → guest:B in one browser reads nothing of A's;
 * - the bare `guest` never reads a concrete guest's claimed envelope, and a
 *   user-stamped envelope is never guest data. Unknown ≠ adoptable.
 */
/** Confirm the exclusive claim; false means the legacy envelope must
 * not be released (another claimant, or the stamp write failed). */
function claimLegacyEnvelope(owner: string): boolean {
  if (!isGuestProgressOwner(owner)) return false
  try {
    const stamped = readClaimStamp()
    if (stamped === owner) return true
    if (stamped && stamped !== 'guest') return false
    window.localStorage.setItem(GUEST_PROGRESS_OWNER_STORAGE_KEY, owner)
    return readClaimStamp() === owner
  } catch {
    return false
  }
}

/**
 * Whether a historical progress envelope actually exists (the
 * browser-global legacy key or its bare-`guest` scoped form). The
 * async pre-claim only stamps then, so an empty browser never
 * occupies the progress claim.
 */
export function hasLegacyProgressArchive(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(GUEST_PROGRESS_STORAGE_KEY) !== null
      || window.localStorage.getItem(progressStorageKeyFor('guest')) !== null
  } catch {
    return false
  }
}

const PROGRESS_CLAIM_LOCK = 'kidscoding-progress-legacy-claim-v1'

/**
 * Exclusive first claim for the progress domain, run by the async
 * pre-claim under a cross-tab Web Lock. Already-stamped owners pass
 * without a lock; without Web Locks a first claim fails closed instead
 * of degrading to the racy synchronous claim.
 */
export async function claimProgressLegacyExclusive(owner: string): Promise<boolean> {
  if (!isGuestProgressOwner(owner) || typeof window === 'undefined') return false
  if (readClaimStamp() === owner) return true
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (locks && typeof locks.request === 'function') {
    try {
      return await locks.request(PROGRESS_CLAIM_LOCK, async () => claimLegacyEnvelope(owner))
    } catch {
      return false
    }
  }
  return false
}

function writeEnvelope(key: string, next: GuestProgress) {
  const raw = JSON.stringify(next)
  // The write itself may throw (quota): callers must see that before any
  // cache/event claims success.
  window.localStorage.setItem(key, raw)
  envelopeCache.set(key, { raw, snapshot: next })
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/**
 * The child's progress for the resolved owner.
 *
 * - `owner === undefined` / `null` / unknown fails closed to the default
 *   progress (R4: no caller may read the browser-global envelope).
 * - a resolved owner reads its own scoped envelope first; only its claimant
 *   may fall back to the legacy browser-global envelope.
 * - signed-in accounts never inherit the browser guest's progress.
 */
export function readGuestProgress(owner?: string | null): GuestProgress {
  if (typeof window === 'undefined') {
    return defaultGuestProgress
  }

  if (!isKnownProgressOwner(owner)) {
    return defaultGuestProgress
  }

  const scoped = readEnvelope(progressStorageKeyFor(owner))
  if (scoped) {
    return scoped
  }

  if (!isGuestProgressOwner(owner)) {
    return defaultGuestProgress
  }

  if (isProgressDeleted(owner)) {
    return defaultGuestProgress
  }

  // Strict synchronous release: never write the claim stamp here (a
  // synchronous read-modify-write is not atomic across tabs). First
  // claims happen through claimProgressLegacyExclusive in the async
  // pre-claim; until the stamp names this owner the historical
  // envelope stays unread.
  if (readClaimStamp() !== owner) {
    return defaultGuestProgress
  }

  // Bare-`guest` scoped envelope (pre-cookie) first, then the global
  // historical envelope; both behind the confirmed exclusive claim.
  const legacy = readEnvelope(progressStorageKeyFor('guest'))
    ?? readEnvelope(GUEST_PROGRESS_STORAGE_KEY)
  if (!legacy) {
    return defaultGuestProgress
  }
  return legacy
}

/**
 * Persist progress for the resolved owner.
 *
 * - a resolved owner writes its own scoped key only; two guests switching
 *   in one browser can never overwrite each other, and the legacy
 *   browser-global envelope is preserved untouched (copy-only claim).
 * - an unresolved owner (`undefined`/`null`/unknown) refuses to write.
 */
export function writeGuestProgress(next: GuestProgress, owner?: string | null) {
  if (typeof window === 'undefined') {
    return
  }

  if (!isKnownProgressOwner(owner)) {
    throw new Error('progress owner unavailable')
  }

  writeEnvelope(progressStorageKeyFor(owner), next)
  try {
    window.localStorage.removeItem(progressDeletedKeyFor(owner))
  } catch {
    /* A stale marker only blocks the legacy fallback. */
  }
  // Saving never claims: first claims are exclusive async pre-claims
  // only, so a write path cannot stamp (or steal) the legacy envelope.
}

export function clearGuestProgress(owner?: string | null): boolean {
  if (typeof window === 'undefined') {
    return false
  }

  if (!isKnownProgressOwner(owner)) {
    return false
  }

  // Record the deletion marker FIRST and confirm it landed before
  // removing the scoped envelope, so the legacy fallback cannot
  // resurrect the cleared progress. The legacy original and its claim
  // stamp are preserved, so clearing one guest can never hand the
  // historical envelope to the next visitor. A failed marker write
  // aborts the clear and reports failure instead of success.
  const markerKey = progressDeletedKeyFor(owner)
  try {
    window.localStorage.setItem(
      markerKey,
      JSON.stringify({ deletedAt: new Date().toISOString() }),
    )
    if (window.localStorage.getItem(markerKey) === null) return false
  } catch {
    return false
  }
  try {
    window.localStorage.removeItem(progressStorageKeyFor(owner))
  } catch {
    // Marker landed but the scoped envelope could not be removed:
    // report failure rather than claiming a completed clear.
    envelopeCache.delete(progressStorageKeyFor(owner))
    window.dispatchEvent(new Event(CHANGE_EVENT))
    return false
  }
  envelopeCache.delete(progressStorageKeyFor(owner))
  window.dispatchEvent(new Event(CHANGE_EVENT))
  return true
}

export function subscribeGuestProgress(onChange: () => void) {
  if (typeof window === 'undefined') {
    return () => {}
  }

  const handleChange = () => {
    onChange()
  }

  window.addEventListener('storage', handleChange)
  window.addEventListener(CHANGE_EVENT, handleChange)

  return () => {
    window.removeEventListener('storage', handleChange)
    window.removeEventListener(CHANGE_EVENT, handleChange)
  }
}
