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
  if (inFlight && inFlight.owner !== next) {
    inFlight.controller.abort()
    inFlight = null
  }
}

/** Sign-out / identity loss: cancel pending sync before the session ends. */
export function invalidateCloudSyncIdentity(): void {
  bindCloudSyncIdentity(null)
}

async function syncOnce(
  owner: string,
  epoch: number,
  signal: AbortSignal,
): Promise<boolean> {
  const expected = encodeURIComponent(owner)
  const response = await fetch(`/api/progress-sync?expectedOwner=${expected}`, {
    cache: 'no-store',
    signal,
  })
  if (!isCurrent(owner, epoch)) return false
  if (!response.ok) return false
  const data = (await response.json()) as {
    owner?: unknown
    completedCourseIds?: unknown
  }
  // Stale-epoch or wrong-account payloads are discarded untouched.
  if (!isCurrent(owner, epoch) || data.owner !== owner) return false
  const cloudIds = Array.isArray(data.completedCourseIds)
    ? data.completedCourseIds.filter((id): id is string => typeof id === 'string')
    : []

  // Re-read fresh local state so a completion recorded while the GET was
  // in flight is union-merged, never clobbered.
  const progress = readGuestProgress(owner)
  const localIds = unifiedCompletedIds(progress)
  if (cloudIds.some((id) => !localIds.includes(id))) {
    if (!isCurrent(owner, epoch)) return false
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
  if (freshLocalIds.some((id) => !cloudIds.includes(id))) {
    if (!isCurrent(owner, epoch)) return false
    const merged = [...new Set([...freshLocalIds, ...cloudIds])].sort()
    const push = await fetch('/api/progress-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedOwner: owner, completedCourseIds: merged }),
      signal,
    })
    if (!isCurrent(owner, epoch)) return false
    if (!push.ok) return false
    const pushData = (await push.json().catch(() => null)) as { owner?: unknown } | null
    if (!isCurrent(owner, epoch) || pushData?.owner !== owner) return false
  }
  return isCurrent(owner, epoch)
}

export async function syncCloudProgress(
  owner: string | null | undefined,
  options?: { force?: boolean },
): Promise<boolean> {
  if (typeof window === 'undefined' || !owner || !owner.startsWith('user:')) {
    return false
  }
  bindCloudSyncIdentity(owner)
  const epoch = identityEpoch
  const force = options?.force === true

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
        let ok = false
        try {
          ok = await syncOnce(owner, epoch, controller.signal)
        } catch {
          ok = false
        }
        if (!isCurrent(owner, epoch)) return false
        if (ok) {
          lastSyncedSignature.set(owner, progressSignature(owner))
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
  })()
  inFlight = state
  return state.promise
}

/** Test seam: reset identity lifecycle and sync bookkeeping. */
export function resetCloudProgressSyncForTests() {
  identityEpoch += 1
  activeOwner = null
  inFlight?.controller.abort()
  inFlight = null
  lastSyncedSignature.clear()
}
