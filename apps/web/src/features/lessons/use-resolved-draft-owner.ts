'use client'

import { useContext, useEffect, useState } from 'react'

import { isKnownOwner } from './legacy-draft-claim'
import { preclaimLegacyArchives } from './legacy-preclaim'
import { LessonDraftOwnerContext } from './lesson-draft-boundary'

/**
 * Resolve the draft/progress owner for client-only routes.
 *
 * Pages already wrapped by `LessonDraftBoundary` get the server-resolved
 * owner synchronously from context, so the first render is deterministic and
 * no request is made. Client-only routes (the legacy classroom, the studio
 * G0 route, the completion page) fetch the same source the global nav uses
 * (`/api/lesson-draft-owner`, which reads the httpOnly guest cookie / Supabase
 * session). Until it resolves the owner is `null`, and every storage read or
 * write fails closed instead of touching another owner's data.
 *
 * Identity is re-checked on focus/pageshow/visibility/storage/online so an account
 * switch in another tab cannot keep writing under the previous owner. Every
 * re-check fails closed first: the previous owner is dropped immediately, and
 * the new owner is only adopted once the API confirms it. Without that window,
 * an A → B switch would keep showing A's progress (and A's "continue" entry)
 * until the request finishes.
 */
export function useResolvedDraftOwner(): string | null {
  const contextOwner = useContext(LessonDraftOwnerContext)
  const [fetchedOwner, setFetchedOwner] = useState<string | null>(null)

  useEffect(() => {
    if (contextOwner !== undefined) return
    let active = true
    let request = 0
    const sync = async () => {
      const token = ++request
      // PR #573 review: revalidation is fail-closed from the start. Until this
      // request answers, no owner is confirmed, so home/map read the empty
      // default instead of the previous account's envelope.
      if (active) setFetchedOwner(null)
      let owner: string | null = null
      try {
        const response = await fetch('/api/lesson-draft-owner', { cache: 'no-store' })
        if (response.ok) {
          const body = (await response.json()) as { owner?: unknown }
          owner = isKnownOwner(body.owner as string) ? (body.owner as string) : null
        }
      } catch {
        // The owner cannot be confirmed: keep failing closed.
      }
      // Exclusive legacy pre-claim settles before the owner is handed
      // out, so synchronous entrances only ever see the settled stamp.
      await preclaimLegacyArchives(owner)
      if (active && token === request) setFetchedOwner(owner)
    }
    void sync()
    const resync = () => {
      void sync()
    }
    const visible = () => {
      if (document.visibilityState === 'visible') void sync()
    }
    window.addEventListener('focus', resync)
    window.addEventListener('pageshow', resync)
    window.addEventListener('storage', resync)
    // OPS-106: a re-check that failed while offline leaves the owner
    // unresolved (fail-closed). When connectivity returns, re-confirm
    // automatically — no refresh or navigation required — so the
    // confirmed identity re-binds and cloud sync resumes on its own.
    window.addEventListener('online', resync)
    document.addEventListener('visibilitychange', visible)
    return () => {
      active = false
      request += 1
      window.removeEventListener('focus', resync)
      window.removeEventListener('pageshow', resync)
      window.removeEventListener('storage', resync)
      window.removeEventListener('online', resync)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [contextOwner])

  return contextOwner !== undefined ? contextOwner : fetchedOwner
}
