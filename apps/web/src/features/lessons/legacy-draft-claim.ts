import { LESSON_DRAFT_OWNER_STORAGE_KEY, scopedLessonDraftKey } from './scoped-draft-key'

export { LESSON_DRAFT_OWNER_STORAGE_KEY }

/**
 * Shared claim policy for ownerless lesson drafts written before owner
 * isolation existed (`kidscoding-draft:<lessonId>` from the launch classrooms
 * and `kids-grid-lesson-v1:<lessonId>` from the old G0-U1 grid classroom).
 *
 * This is the policy already reviewed for the classroom entry (PR #573),
 * extracted unchanged so every reader applies the same rules:
 * - unstamped drafts are claimed by the first confirmed guest that reads them;
 * - a bare `guest` claim (pre-cookie) is adopted by the concrete `guest:<id>`;
 * - a concrete claim belongs to that guest only;
 * - a signed-in account (`user:<id>`) never inherits browser-guest drafts;
 * - an unknown / missing owner reads nothing.
 * Claiming only writes the stamp; historical draft keys are never deleted,
 * rewritten or copied.
 *
 * Owner strings come from the one existing identity source,
 * `currentLessonDraftOwner()`.
 *
 * OPS-091 HOLD remediation: normal reads/writes accept only a CONCRETE
 * owner (`guest:<id>` / `user:<id>` with a well-formed id). The bare
 * `guest` string is a historical compatibility value (claim stamps and
 * legacy rows written before the guest cookie existed); it is never a
 * valid caller identity, so every normal storage entry rejects it along
 * with empty suffixes and malformed ids. Async claim entrances confirm
 * the claim under a Web Lock (`claimLegacyDraftsExclusive`) so two
 * guests racing in different tabs cannot both adopt the same archive,
 * and a failed stamp write never releases historical data.
 */

const OWNER_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._~-]*$/

export function isConcreteGuestOwner(owner: string): boolean {
  return owner.startsWith('guest:') && OWNER_ID_PATTERN.test(owner.slice('guest:'.length))
}

export function isConcreteUserOwner(owner: string): boolean {
  return owner.startsWith('user:') && OWNER_ID_PATTERN.test(owner.slice('user:'.length))
}

export function isGuestOwner(owner: string): boolean {
  // Bare `guest` is the historical pre-cookie identity (claim stamps and
  // legacy rows only; identity sources never produce it after R4). Use
  // isConcreteGuestOwner wherever a caller identity is being validated.
  return owner === 'guest' || isConcreteGuestOwner(owner)
}

export function isUserOwner(owner: string): boolean {
  return isConcreteUserOwner(owner)
}

/** A caller identity usable for normal reads/writes: concrete guest or user. */
export function isKnownOwner(owner: string | null | undefined): owner is string {
  return typeof owner === 'string' && (isConcreteGuestOwner(owner) || isConcreteUserOwner(owner))
}

export function legacyDraftClaimable(owner: string, stamped: string | null): boolean {
  if (!isConcreteGuestOwner(owner)) return false
  if (!stamped) return true
  if (stamped === owner) return true
  return stamped === 'guest'
}

export function readLegacyDraftClaim(): string | null {
  try {
    return window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)
  } catch {
    return null
  }
}

/** True when `owner` may read the ownerless legacy drafts in this browser. */
export function canReadLegacyDrafts(owner: string | null | undefined): owner is string {
  if (typeof window === 'undefined') return false
  if (!isKnownOwner(owner)) return false
  return legacyDraftClaimable(owner, readLegacyDraftClaim())
}

/**
 * Synchronous claim attempt with write confirmation. Returns true only
 * when the stamp now names `owner`. A stamp owned by another concrete
 * guest is never overwritten, and a failed stamp write returns false so
 * callers must not release historical data. Cross-tab callers that can
 * await should prefer claimLegacyDraftsExclusive; this synchronous form
 * still verifies after writing, which rejects the loser whenever the
 * winner's stamp lands before the loser's re-read.
 */
export function claimLegacyDrafts(owner: string): boolean {
  if (!isConcreteGuestOwner(owner)) return false
  try {
    const stamped = window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)
    if (stamped === owner) return true
    if (stamped && stamped !== 'guest') return false
    window.localStorage.setItem(LESSON_DRAFT_OWNER_STORAGE_KEY, owner)
    return window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY) === owner
  } catch {
    return false
  }
}

const LEGACY_CLAIM_LOCK = 'kidscoding-legacy-draft-claim-v1'

/**
 * Exclusive claim confirmation for async entrances (IndexedDB drafts).
 * The read-stamp → write-stamp → verify sequence runs under a Web Lock
 * shared by every tab of this origin, so concurrent guests cannot both
 * adopt the same historical archive: the first to confirm wins, the
 * second observes the winner's stamp and is refused. When Web Locks are
 * unavailable the same sequence runs synchronously with verification;
 * either way a failed stamp write returns false and the caller must not
 * return historical data.
 */
export async function claimLegacyDraftsExclusive(owner: string): Promise<boolean> {
  if (!isConcreteGuestOwner(owner) || typeof window === 'undefined') return false
  // Already-claimed archives need no lock: the stamp naming this owner is
  // the settled outcome of a previous exclusive claim.
  if (readLegacyDraftClaim() === owner) return true
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (locks && typeof locks.request === 'function') {
    try {
      return await locks.request(LEGACY_CLAIM_LOCK, async () => claimLegacyDrafts(owner))
    } catch {
      return false
    }
  }
  // No Web Locks: a first claim cannot be made exclusive across tabs, so
  // fail closed instead of silently degrading to the racy synchronous
  // claim. Historical data stays unread until a lock-capable browser (or
  // the already-stamped owner) confirms the claim.
  return false
}

/**
 * Strict synchronous release check: historical data is released only when
 * the claim stamp already names this owner. Synchronous entrances never
 * write the stamp themselves — a synchronous localStorage read-modify-write
 * is not atomic across tabs, so first claims happen exclusively through
 * the async pre-claim (see legacy-preclaim.ts) under a Web Lock.
 */
export function hasLegacyClaim(owner: string | null | undefined): boolean {
  return isConcreteGuestOwner(owner ?? '') && readLegacyDraftClaim() === owner
}

/**
 * OPS-057-style deletion markers for legacy fallback reads. Deleting a
 * migrated work records an owner-scoped marker instead of touching the
 * historical original: the original stays byte-identical, automatic
 * migration and old bookmarks cannot resurrect the work for that owner,
 * and other owners are unaffected. Saving new work clears the marker.
 */
const LEGACY_DELETED_PREFIX = 'kidscoding-legacy-deleted-v1:'

export function legacyDeletedKey(owner: string, legacyKey: string): string {
  return scopedLessonDraftKey(owner, `${LEGACY_DELETED_PREFIX}${legacyKey}`)
}

export function isLegacyDeleted(owner: string, legacyKey: string): boolean {
  try {
    return window.localStorage.getItem(legacyDeletedKey(owner, legacyKey)) !== null
  } catch {
    // A marker read error is not "no marker": fail closed so a deleted
    // migrated value can never resurrect through a storage fault.
    return true
  }
}

export function markLegacyDeleted(owner: string, legacyKey: string): boolean {
  try {
    const key = legacyDeletedKey(owner, legacyKey)
    window.localStorage.setItem(
      key,
      JSON.stringify({ legacyKey, deletedAt: new Date().toISOString() }),
    )
    // Confirm the marker actually landed; callers must not complete a
    // delete whose marker write silently failed.
    return window.localStorage.getItem(key) !== null
  } catch {
    return false
  }
}

export function clearLegacyDeleted(owner: string, legacyKey: string): void {
  try {
    window.localStorage.removeItem(legacyDeletedKey(owner, legacyKey))
  } catch {
    // A stale marker only keeps blocking the legacy fallback; it can
    // never resurrect deleted work.
  }
}
