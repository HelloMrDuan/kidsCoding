'use client'

import { isConcreteGuestOwner } from '@/features/lessons/legacy-draft-claim'
import { readOnboardingSession } from '@/features/onboarding/onboarding-session'

import { readGuestProgress } from './local-progress'
import { syncGuestSnapshot } from './sync-guest-snapshot'

/**
 * OPS-106 snapshot-retry hardening: guest snapshot uploads are bound to
 * one confirmed guest identity lifecycle.
 *
 * - Single-flight per guest: a trigger during an upload marks it dirty
 *   and the runner re-runs once, so uploads never race or land out of
 *   order from this tab.
 * - Every attempt (first, dirty re-run, backoff retry, `online` retry)
 *   re-reads the owner's LATEST local progress/onboarding at send time.
 *   A delayed retry of lesson 1 can therefore never overwrite a snapshot
 *   that already contains lesson 2 with the stale captured payload.
 * - Identity change (another guest confirmed, or sign-in ending the
 *   guest lifecycle) bumps the epoch, aborts the in-flight upload and
 *   cancels pending retries; stale callbacks for the old guest are
 *   discarded and issue no request.
 * - Each upload carries the expected guest owner; the server verifies
 *   it against the httpOnly guest cookie and refuses to write any
 *   other identity's snapshot.
 */
export const GUEST_SNAPSHOT_RETRY_DELAYS_MS = [3_000, 10_000, 30_000, 60_000] as const

/** undefined = lifecycle never bound yet; null = known non-guest. */
let boundGuestOwner: string | null | undefined = undefined
let identityEpoch = 0
let inFlight: {
  owner: string
  epoch: number
  controller: AbortController
  dirty: boolean
  promise: Promise<boolean>
} | null = null
let retryTimer: ReturnType<typeof setTimeout> | null = null
let retryAttempts = 0
let onlineRetry: (() => void) | null = null

function isCurrent(owner: string, epoch: number): boolean {
  return boundGuestOwner === owner && identityEpoch === epoch
}

function clearPendingRetry() {
  if (retryTimer !== null) clearTimeout(retryTimer)
  retryTimer = null
  if (onlineRetry && typeof window !== 'undefined') {
    window.removeEventListener('online', onlineRetry)
  }
  onlineRetry = null
}

/**
 * Bind the guest snapshot lifecycle to the confirmed owner. Callers pass
 * the resolved owner; an unconfirmed (null) owner must NOT be passed —
 * transient revalidation is not an identity change. A confirmed user
 * ends the guest lifecycle (null); a different guest replaces it.
 */
export function bindGuestSnapshotIdentity(owner: string | null | undefined): void {
  const next = owner && isConcreteGuestOwner(owner) ? owner : null
  if (next === boundGuestOwner) return
  boundGuestOwner = next
  identityEpoch += 1
  clearPendingRetry()
  retryAttempts = 0
  if (inFlight && inFlight.owner !== next) {
    inFlight.controller.abort()
    inFlight = null
  }
}

function scheduleRetry(owner: string, epoch: number) {
  if (!isCurrent(owner, epoch) || typeof window === 'undefined') return
  clearPendingRetry()
  const fire = () => {
    clearPendingRetry()
    if (isCurrent(owner, epoch)) void queueGuestSnapshotSync(owner, true)
  }
  onlineRetry = fire
  window.addEventListener('online', fire)
  if (retryAttempts < GUEST_SNAPSHOT_RETRY_DELAYS_MS.length) {
    const delay = GUEST_SNAPSHOT_RETRY_DELAYS_MS[retryAttempts]
    retryAttempts += 1
    retryTimer = setTimeout(fire, delay)
  }
}

export function queueGuestSnapshotSync(
  owner: string | null | undefined,
  isRetry = false,
): Promise<boolean> {
  if (typeof window === 'undefined' || !owner || !isConcreteGuestOwner(owner)) {
    return Promise.resolve(false)
  }
  if (boundGuestOwner === undefined) {
    // First caller before the global mount bound a lifecycle (e.g. a
    // completion on first paint): adopt this guest. Once any identity
    // is bound, a different guest's stale callback is discarded below.
    boundGuestOwner = owner
    identityEpoch += 1
  }
  if (boundGuestOwner !== owner) return Promise.resolve(false)
  const epoch = identityEpoch
  if (!isRetry) retryAttempts = 0

  if (inFlight && inFlight.owner === owner && inFlight.epoch === epoch) {
    inFlight.dirty = true
    return inFlight.promise
  }

  const controller = new AbortController()
  const state: NonNullable<typeof inFlight> = {
    owner,
    epoch,
    controller,
    dirty: false,
    promise: Promise.resolve(false),
  }
  state.promise = (async () => {
    try {
      for (;;) {
        state.dirty = false
        if (!isCurrent(owner, epoch)) return false
        // Fresh read at send time — never a captured snapshot.
        const result = await syncGuestSnapshot({
          onboarding: readOnboardingSession(owner),
          progress: readGuestProgress(owner),
          expectedGuestOwner: owner,
          signal: controller.signal,
        })
        if (!isCurrent(owner, epoch)) return false
        if (!result.ok) return false
        if (!state.dirty) return true
        // A newer completion landed mid-upload: re-run with fresh state
        // so the final server snapshot is the union, in order.
      }
    } finally {
      if (inFlight === state) inFlight = null
    }
  })().then((ok) => {
    if (ok) {
      clearPendingRetry()
      retryAttempts = 0
    } else if (isCurrent(owner, epoch)) {
      scheduleRetry(owner, epoch)
    }
    return ok
  })
  inFlight = state
  return state.promise
}

/** Test seam: reset identity lifecycle and queue bookkeeping. */
export function resetGuestSnapshotQueueForTests() {
  identityEpoch += 1
  boundGuestOwner = undefined
  inFlight?.controller.abort()
  inFlight = null
  clearPendingRetry()
  retryAttempts = 0
}
