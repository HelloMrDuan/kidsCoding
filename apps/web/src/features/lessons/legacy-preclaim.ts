'use client'

import { claimPracticeLegacyExclusive } from '@/features/practice/practice-storage'
import { claimProgressLegacyExclusive } from '@/features/progress/local-progress'

import { claimLegacyDraftsExclusive, isConcreteGuestOwner } from './legacy-draft-claim'

/**
 * OPS-091 HOLD round 2 — exclusive first claim, done once, asynchronously.
 *
 * Synchronous storage entrances can no longer claim: a synchronous
 * localStorage read-modify-write is not atomic across tabs, so two tabs
 * holding different owners (a stale-owner tab racing the current one)
 * could both release the same historical archive. Instead, when an
 * owner is first confirmed, this pre-claim runs the three localStorage
 * claim domains (course drafts, practice, progress — the four-domain
 * split is unchanged; the create library already claims inside an IDB
 * transaction) under their cross-tab Web Locks. Synchronous entrances
 * then release historical data only when the stamp already names the
 * owner (strict mode), and identity gates render only after the
 * pre-claim settles, so no surface reads legacy data before the claim
 * outcome is known.
 *
 * Without Web Locks a first claim fails closed: the pre-claim settles,
 * normal owner-scoped work proceeds, and historical archives stay
 * unread rather than being released through a racy claim.
 *
 * Concurrent calls for one owner share a single in-flight run.
 */
const settled = new Map<string, Promise<void>>()

export function preclaimLegacyArchives(owner: string | null | undefined): Promise<void> {
  if (!owner || !isConcreteGuestOwner(owner) || typeof window === 'undefined') {
    return Promise.resolve()
  }
  const existing = settled.get(owner)
  if (existing) return existing
  const run = (async () => {
    try {
      await Promise.all([
        claimLegacyDraftsExclusive(owner),
        claimPracticeLegacyExclusive(window.localStorage, owner),
        claimProgressLegacyExclusive(owner),
      ])
    } catch {
      // Each exclusive claim already fails closed on its own; the gate
      // must still open so normal owner-scoped work is never blocked.
    } finally {
      // Only in-flight runs are memoised: a later identity re-check
      // re-verifies the stamps instead of trusting a stale settle.
      settled.delete(owner)
    }
  })()
  settled.set(owner, run)
  return run
}

/** Test seam: forget memoised pre-claims between cases. */
export function resetLegacyPreclaimForTests(): void {
  settled.clear()
}
