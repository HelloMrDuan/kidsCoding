import {
  isKnownOwner,
  LESSON_DRAFT_OWNER_STORAGE_KEY,
  legacyDraftClaimable,
} from './legacy-draft-claim'
import { scopedLessonDraftKey } from './scoped-draft-key'

/**
 * R4 owner-scoped localStorage for labs that historically used one global
 * key per lesson. Reads/writes only ever touch the scoped key; the legacy
 * global key is read solely through the exclusive legacy claim (first
 * confirmed guest adopts it, original preserved, next write copies into
 * the scoped key). Unknown identity reads nothing and writes nothing.
 */
export function ownerScopedKey(owner: string, legacyKey: string): string {
  return scopedLessonDraftKey(owner, legacyKey)
}

export function readOwnerScoped(
  owner: string | null | undefined,
  legacyKey: string,
): string | null {
  if (!isKnownOwner(owner) || typeof window === 'undefined') return null
  try {
    const scoped = window.localStorage.getItem(ownerScopedKey(owner, legacyKey))
    if (scoped !== null) return scoped
    const stamp = window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)
    if (!legacyDraftClaimable(owner, stamp)) return null
    const legacy = window.localStorage.getItem(legacyKey)
    if (legacy !== null && stamp !== owner) {
      window.localStorage.setItem(LESSON_DRAFT_OWNER_STORAGE_KEY, owner)
    }
    return legacy
  } catch {
    return null
  }
}

export function writeOwnerScoped(
  owner: string | null | undefined,
  legacyKey: string,
  value: string,
): boolean {
  if (!isKnownOwner(owner) || typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(ownerScopedKey(owner, legacyKey), value)
    return true
  } catch {
    return false
  }
}

export function removeOwnerScoped(
  owner: string | null | undefined,
  legacyKey: string,
): void {
  if (!isKnownOwner(owner) || typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(ownerScopedKey(owner, legacyKey))
    // Explicit delete/reset by the guest who claimed the legacy value also
    // clears that claimant's legacy original, so the deleted work cannot
    // reappear through the claim fallback on the next read (same rule as
    // removePracticeDraft). Migration/claim itself never deletes, and a
    // legacy value claimed by another guest is never touched.
    if (window.localStorage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY) === owner) {
      window.localStorage.removeItem(legacyKey)
    }
  } catch {
    // Removal is best-effort.
  }
}
