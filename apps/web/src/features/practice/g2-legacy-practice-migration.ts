/**
 * One-time adoption of the old scratch-g2 lab draft into the unified course
 * project store, for practice archives written before owner scoping.
 *
 * Safety rules (same policy as PR #573, not a site-wide identity migration):
 * - only a confirmed guest may adopt ownerless data; a signed-in account never
 *   inherits a browser-guest archive;
 * - the browser must be unstamped, stamped for this guest, or stamped by a
 *   bare `guest` its concrete id adopts (`practiceLegacyClaimable`);
 * - an existing unified project always wins — nothing is overwritten;
 * - the copy is additive: the old IndexedDB archive is never deleted here.
 *
 * Pure and dependency-injected so the policy can be tested without a browser.
 */
import { isConcreteGuestOwner, isKnownOwner } from '@/features/lessons/legacy-draft-claim'

import { claimPracticeLegacyExclusive, practiceLegacyClaimState } from './practice-storage'

type MigrationStorage = {
  getItem: Storage['getItem']
  setItem?: Storage['setItem']
}

export type LegacyPracticeProjectSeed = {
  archive: ArrayBuffer
  stepIndex: number
  observed: boolean
  achievementEarned: boolean
  verified: boolean
  revision: number
}

export type LegacyPracticeMigrationDeps = {
  storage: MigrationStorage
  loadProject: (owner: string, archiveKey: string) => Promise<unknown>
  saveProject: (owner: string, archiveKey: string, seed: LegacyPracticeProjectSeed) => Promise<unknown>
  readLegacyArchive: (archiveKey: string) => Promise<ArrayBuffer | null>
}

export type LegacyPracticeMigrationResult =
  | 'skipped-unknown-owner'
  | 'skipped-account-owner'
  | 'skipped-claimed-by-other'
  | 'skipped-existing'
  | 'skipped-no-legacy'
  | 'copied'
  | 'failed'

export async function adoptLegacyPracticeArchive(
  owner: string | null | undefined,
  archiveKey: string,
  deps: LegacyPracticeMigrationDeps,
): Promise<LegacyPracticeMigrationResult> {
  if (!isKnownOwner(owner)) return 'skipped-unknown-owner'
  if (!isConcreteGuestOwner(owner)) return 'skipped-account-owner'
  // A stamp that cannot be read is a failure, never "unstamped": copying on
  // an unreadable claim could hand another child's archive to this guest.
  const claim = practiceLegacyClaimState(deps.storage, owner)
  if (claim === 'unreadable') return 'failed'
  if (claim === 'not-claimable') return 'skipped-claimed-by-other'
  try {
    if (await deps.loadProject(owner, archiveKey)) return 'skipped-existing'
    const legacy = await deps.readLegacyArchive(archiveKey)
    if (!legacy) return 'skipped-no-legacy'
    // Confirm the exclusive claim BEFORE copying, under a cross-tab
    // lock: a racing guest or a failed stamp write copies nothing.
    if (typeof deps.storage.setItem !== 'function') return 'failed'
    const claimed = await claimPracticeLegacyExclusive(
      deps.storage as MigrationStorage & { setItem: Storage['setItem'] },
      owner,
    )
    if (!claimed) return 'skipped-claimed-by-other'
    await deps.saveProject(owner, archiveKey, {
      archive: legacy,
      stepIndex: 0,
      observed: false,
      achievementEarned: false,
      verified: false,
      revision: 0,
    })
    return 'copied'
  } catch {
    return 'failed'
  }
}
