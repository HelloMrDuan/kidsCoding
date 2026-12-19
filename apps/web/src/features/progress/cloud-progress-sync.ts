'use client'

import { unifiedCompletedIds } from './course-completion'
import { readGuestProgress, writeGuestProgress } from './local-progress'

/**
 * OPS-103: two-way merge between the owner-scoped local completion
 * registry and the cloud (progress_records via /api/progress-sync).
 *
 * - Only for a confirmed `user:` owner; guests never sync.
 * - Union merge both ways: cloud ids are merged into the local envelope
 *   (new-device restore), local ids are pushed up (completion upload).
 *   Nothing is ever deleted, so a stale device cannot erase progress.
 * - Fail-closed and silent: no consent / offline / server error leaves
 *   local progress untouched and never blocks learning.
 */
const syncedOwners = new Set<string>()

export async function syncCloudProgress(owner: string | null | undefined): Promise<boolean> {
  if (typeof window === 'undefined' || !owner || !owner.startsWith('user:')) return false
  if (syncedOwners.has(owner)) return false
  syncedOwners.add(owner)
  try {
    const response = await fetch('/api/progress-sync', { cache: 'no-store' })
    if (!response.ok) return false
    const data = (await response.json()) as { completedCourseIds?: unknown }
    const cloudIds = Array.isArray(data.completedCourseIds)
      ? data.completedCourseIds.filter((id): id is string => typeof id === 'string')
      : []
    const progress = readGuestProgress(owner)
    const localIds = unifiedCompletedIds(progress)
    const merged = [...new Set([...localIds, ...cloudIds])]
    const cloudMissingLocally = cloudIds.some((id) => !localIds.includes(id))
    if (cloudMissingLocally) {
      writeGuestProgress(
        { ...progress, completedCourseIds: [...new Set([...(progress.completedCourseIds ?? []), ...cloudIds])] },
        owner,
      )
    }
    const localMissingInCloud = localIds.some((id) => !cloudIds.includes(id))
    if (localMissingInCloud) {
      const push = await fetch('/api/progress-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completedCourseIds: merged }),
      })
      if (!push.ok) return false
    }
    return true
  } catch {
    return false
  }
}

/** Test seam: forget which owners already synced this page load. */
export function resetCloudProgressSyncForTests() {
  syncedOwners.clear()
}
