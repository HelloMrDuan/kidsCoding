'use client'

import { unifiedCompletedIds } from './course-completion'
import { readGuestProgress, writeGuestProgress } from './local-progress'

/**
 * OPS-103 F-01/F-02: cloud sync bound to a confirmed identity lifecycle.
 *
 * - A sync run is bound to the confirmed `user:` owner plus an identity
 *   epoch. Any identity change (account switch, sign-out, identity loss,
 *   another tab switching) bumps the epoch and aborts the in-flight run;
 *   a late response from a stale epoch is discarded and never writes
 *   local storage or triggers a cloud write.
 * - GET and POST both carry the expected owner; the server compares it
 *   with the real session identity and rejects a mismatch. The expected
 *   owner is never an authorization source. The response owner is also
 *   verified client-side before anything is merged.
 * - No permanent one-shot limit: the same owner is single-flight, a
 *   changed progress signature re-triggers sync, failures stay retryable
 *   on the next trigger, and an unchanged signature after a successful
 *   sync does not refetch (no duplicate requests, no merge loop).
 * - Union merge both ways; nothing is ever deleted. Guests never sync.
 */
export const GUARDIAN_CONSENT_GRANTED_EVENT = 'kc-guardian-consent-granted'
/**
 * Consent-scope version whose UI text explicitly includes
 * learning-progress sync. Must match CONSENT_SCOPE_VERSION in
 * app/api/guardian-consent/route.ts; legacy empty POSTs (version 1)
 * can only grant cloud works storage, never progress sync.
 */
export const GUARDIAN_CONSENT_SCOPE_VERSION = 2

let activeOwner: string | null = null
let identityEpoch = 0
let inFlight: {
  owner: string
  epoch: number
  controller: AbortController
  dirty: boolean
  pendingForce: boolean
  promise: Promise<boolean>
} | null = null
const lastSyncedSignature = new Map<string, string>()

/**
 * OPS-106: a failed sync (e.g. completion recorded while offline, or the
 * `online` event firing before the network is actually usable) retries
 * with backoff without needing navigation/refresh. Bounded: after the
 * last delay it stops until the next external trigger (new completion,
 * consent, online), which resets the attempt counter. Identity change
 * cancels any pending retry.
 */
export const SYNC_RETRY_DELAYS_MS = [3_000, 10_000, 30_000, 60_000] as const
let retryTimer: ReturnType<typeof setTimeout> | null = null
let retryAttempts = 0

function clearRetry() {
  if (retryTimer !== null) clearTimeout(retryTimer)
  retryTimer = null
}

function scheduleRetry(owner: string, epoch: number) {
  if (!isCurrent(owner, epoch)) return
  if (retryAttempts >= SYNC_RETRY_DELAYS_MS.length) return
  const delay = SYNC_RETRY_DELAYS_MS[retryAttempts]
  retryAttempts += 1
  clearRetry()
  retryTimer = setTimeout(() => {
    retryTimer = null
    if (isCurrent(owner, epoch)) {
      void syncCloudProgress(owner, { force: true, retry: true })
    }
  }, delay)
}

function progressSignature(owner: string): string {
  return [...unifiedCompletedIds(readGuestProgress(owner))].sort().join('\n')
}

function isCurrent(owner: string, epoch: number): boolean {
  return activeOwner === owner && identityEpoch === epoch
}

/**
 * Bind the sync lifecycle to the currently confirmed owner. Switching to
 * a different owner (or to guest/unknown) cancels any in-flight sync for
 * the previous identity so its late response cannot write anywhere.
 */
export function bindCloudSyncIdentity(owner: string | null | undefined): void {
  const next = owner && owner.startsWith('user:') ? owner : null
  if (next === activeOwner) return
  activeOwner = next
  identityEpoch += 1
  clearRetry()
  retryAttempts = 0
  if (inFlight && inFlight.owner !== next) {
    inFlight.controller.abort()
    inFlight = null
  }
}

/**
 * Sign-out / identity loss: cancel pending sync before the session ends.
 * When the caller names the identity it is signing out, only that
 * identity is invalidated — a newer identity confirmed in the meantime
 * (account switch in another tab) is never cancelled by a stale caller.
 */
export function invalidateCloudSyncIdentity(owner?: string | null): void {
  if (owner !== undefined && activeOwner !== owner) return
  bindCloudSyncIdentity(null)
}

/**
 * Failed sign-out: the session is still alive, so restore this
 * identity's sync lifecycle — but only if nobody else has taken over.
 * If a different identity was confirmed while sign-out was in flight,
 * the stale restore must not overwrite it; the confirmed identity
 * source remains the sole authority and will re-bind on its own.
 */
export function restoreCloudSyncIdentityAfterFailedSignOut(
  owner: string | null | undefined,
): void {
  if (!owner || !owner.startsWith('user:')) return
  if (activeOwner !== null) return
  bindCloudSyncIdentity(owner)
}

type SyncOutcome = {
  ok: boolean
  /** Ids the server actually confirmed completed (GET set ∪ POST-confirmed set). */
  confirmedIds: string[]
  /** Ids this run attempted to have confirmed; anything local beyond
   *  this set arrived mid-flight and still needs a follow-up run. */
  attemptedIds: string[]
}
const FAILED: SyncOutcome = { ok: false, confirmedIds: [], attemptedIds: [] }

async function syncOnce(
  owner: string,
  epoch: number,
  signal: AbortSignal,
): Promise<SyncOutcome> {
  const expected = encodeURIComponent(owner)
  const response = await fetch(`/api/progress-sync?expectedOwner=${expected}`, {
    cache: 'no-store',
    signal,
  })
  if (!isCurrent(owner, epoch)) return FAILED
  if (!response.ok) return FAILED
  const data = (await response.json()) as {
    owner?: unknown
    completedCourseIds?: unknown
  }
  // Stale-epoch or wrong-account payloads are discarded untouched.
  if (!isCurrent(owner, epoch) || data.owner !== owner) return FAILED
  const cloudIds = Array.isArray(data.completedCourseIds)
    ? data.completedCourseIds.filter((id): id is string => typeof id === 'string')
    : []

  // Re-read fresh local state so a completion recorded while the GET was
  // in flight is union-merged, never clobbered.
  const progress = readGuestProgress(owner)
  const localIds = unifiedCompletedIds(progress)
  if (cloudIds.some((id) => !localIds.includes(id))) {
    if (!isCurrent(owner, epoch)) return FAILED
    writeGuestProgress(
      {
        ...progress,
        completedCourseIds: [
          ...new Set([...(progress.completedCourseIds ?? []), ...cloudIds]),
        ],
      },
      owner,
    )
  }

  const freshLocalIds = unifiedCompletedIds(readGuestProgress(owner))
  const attemptedIds = [...new Set([...freshLocalIds, ...cloudIds])].sort()
  if (!freshLocalIds.some((id) => !cloudIds.includes(id))) {
    // Nothing to push: the GET set is the server-confirmed set.
    return isCurrent(owner, epoch)
      ? { ok: true, confirmedIds: [...cloudIds].sort(), attemptedIds }
      : FAILED
  }
  if (!isCurrent(owner, epoch)) return FAILED
  const push = await fetch('/api/progress-sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expectedOwner: owner, completedCourseIds: attemptedIds }),
    signal,
  })
  if (!isCurrent(owner, epoch)) return FAILED
  if (!push.ok) return FAILED
  const pushData = (await push.json().catch(() => null)) as {
    owner?: unknown
    completedCourseIds?: unknown
  } | null
  if (!isCurrent(owner, epoch) || pushData?.owner !== owner) return FAILED
  // Only ids the server explicitly confirms count as synced. A response
  // without the confirmed list confirms nothing beyond the GET set, so
  // the local signature is never marked synced on faith.
  const confirmedIds = Array.isArray(pushData.completedCourseIds)
    ? pushData.completedCourseIds.filter((id): id is string => typeof id === 'string')
    : []
  return {
    ok: true,
    confirmedIds: [...new Set([...cloudIds, ...confirmedIds])].sort(),
    attemptedIds,
  }
}

export async function syncCloudProgress(
  owner: string | null | undefined,
  options?: { force?: boolean; retry?: boolean },
): Promise<boolean> {
  if (typeof window === 'undefined' || !owner || !owner.startsWith('user:')) {
    return false
  }
  // Sync never binds or restores an identity by itself. Only the owner
  // already confirmed through bindCloudSyncIdentity (the confirmed
  // identity source) may sync, so a stale callback captured before an
  // A → B switch and sign-out cannot resurrect either old identity or
  // issue a request — there is no tombstone to overwrite, the active
  // binding is the single authority.
  if (activeOwner !== owner) return false
  const epoch = identityEpoch
  const force = options?.force === true
  if (!options?.retry) retryAttempts = 0

  if (inFlight && inFlight.owner === owner && inFlight.epoch === epoch) {
    // Single-flight per owner+epoch; remember that another trigger fired
    // so the runner re-checks the signature once instead of piling up.
    inFlight.dirty = true
    inFlight.pendingForce = inFlight.pendingForce || force
    return inFlight.promise
  }
  if (!force && lastSyncedSignature.get(owner) === progressSignature(owner)) {
    return true
  }

  const controller = new AbortController()
  const state: NonNullable<typeof inFlight> = {
    owner,
    epoch,
    controller,
    dirty: false,
    pendingForce: false,
    // Replaced below before any await can observe it.
    promise: Promise.resolve(false),
  }
  state.promise = (async () => {
    let runForce = force
    try {
      for (;;) {
        state.dirty = false
        state.pendingForce = false
        if (
          !runForce &&
          lastSyncedSignature.get(owner) === progressSignature(owner)
        ) {
          return true
        }
        let outcome: SyncOutcome = FAILED
        try {
          outcome = await syncOnce(owner, epoch, controller.signal)
        } catch {
          outcome = FAILED
        }
        if (!isCurrent(owner, epoch)) return false
        const ok = outcome.ok
        if (ok) {
          // The synced signature is exactly the server-confirmed set,
          // never the newest local set at request end: a completion
          // recorded during GET/POST/response parsing is not in it.
          lastSyncedSignature.set(owner, outcome.confirmedIds.join('\n'))
          const localIds = unifiedCompletedIds(readGuestProgress(owner))
          const arrivedMidFlight = localIds.some(
            (id) => !outcome.attemptedIds.includes(id),
          )
          if (arrivedMidFlight) {
            // New completion during this run: keep syncing until the
            // confirmed set covers the local set.
            runForce = false
            continue
          }
          if (localIds.some((id) => !outcome.confirmedIds.includes(id))) {
            // Attempted but not server-confirmed (e.g. filtered id):
            // not synced. Stop here to avoid a tight loop; the next
            // external trigger retries.
            return false
          }
        }
        if (!state.dirty) return ok
        // A trigger fired mid-flight: loop once per dirty mark. If the
        // signature already matches the synced one (e.g. our own merge
        // write), the loop head returns without refetching — no cycle.
        // A failed run also stops here; the next external trigger retries.
        if (!ok && !state.pendingForce) return ok
        // A successful run already satisfies force triggers that fired
        // mid-flight (it read fresh local + cloud state); only a changed
        // signature re-runs. A failed run retries once for a pending
        // force trigger (e.g. consent granted while the GET was failing).
        runForce = !ok && state.pendingForce
      }
    } finally {
      if (inFlight === state) inFlight = null
    }
  })().then((ok) => {
    if (ok) {
      clearRetry()
      retryAttempts = 0
    } else {
      scheduleRetry(owner, epoch)
    }
    return ok
  })
  inFlight = state
  return state.promise
}

/** Test seam: reset identity lifecycle and sync bookkeeping. */
export function resetCloudProgressSyncForTests() {
  identityEpoch += 1
  activeOwner = null
  inFlight?.controller.abort()
  inFlight = null
  clearRetry()
  retryAttempts = 0
  lastSyncedSignature.clear()
}
