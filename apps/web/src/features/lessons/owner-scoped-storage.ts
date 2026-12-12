import {
  clearLegacyDeleted,
  hasLegacyClaim,
  isConcreteGuestOwner,
  isKnownOwner,
  isLegacyDeleted,
  markLegacyDeleted,
} from './legacy-draft-claim'
import { scopedLessonDraftKey } from './scoped-draft-key'

/**
 * R4 owner-scoped localStorage for labs that historically used one global
 * key per lesson. Reads/writes only ever touch the scoped key; the legacy
 * global key is read solely through the exclusive legacy claim (first
 * confirmed guest adopts it, original preserved, next write copies into
 * the scoped key). Unknown identity reads nothing and writes nothing.
 *
 * OPS-091 HOLD remediation: the legacy value is released only after the
 * claim stamp is confirmed to name this owner (a failed stamp write
 * returns null), and explicit delete records an OPS-057-style
 * owner-scoped deletion marker instead of removing the historical
 * original, so a deleted migrated value cannot resurrect through the
 * claim fallback while the original stays byte-identical.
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
    if (!isConcreteGuestOwner(owner)) return null
    if (isLegacyDeleted(owner, legacyKey)) return null
    // Historical bare-`guest` scoped value (written before the guest
    // cookie existed) is released through the same exclusive claim as
    // the ownerless legacy key; the original is preserved.
    const bareScoped = window.localStorage.getItem(ownerScopedKey('guest', legacyKey))
    const legacy = bareScoped ?? window.localStorage.getItem(legacyKey)
    if (legacy === null) return null
    // Release the historical value only once the exclusive claim is
    // confirmed for this owner; another claimant or a failed stamp
    // write means the value stays unread.
    if (!hasLegacyClaim(owner)) return null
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
    // Saving new work lifts this owner's deletion marker for the key.
    clearLegacyDeleted(owner, legacyKey)
    return true
  } catch {
    return false
  }
}

export function removeOwnerScoped(
  owner: string | null | undefined,
  legacyKey: string,
): boolean {
  if (!isKnownOwner(owner) || typeof window === 'undefined') return false
  // Explicit delete/reset records an owner-scoped deletion marker FIRST
  // so the legacy fallback cannot resurrect the deleted value on the
  // next read. If the marker cannot be confirmed, the delete does not
  // proceed: removing the scoped copy without a marker would let the
  // historical original resurrect. The original is preserved untouched,
  // other owners keep their own markers, migration/claim never deletes.
  if (!markLegacyDeleted(owner, legacyKey)) return false
  try {
    window.localStorage.removeItem(ownerScopedKey(owner, legacyKey))
    return true
  } catch {
    // Marker landed but the scoped copy could not be removed: report
    // failure rather than claiming a completed delete.
    return false
  }
}
