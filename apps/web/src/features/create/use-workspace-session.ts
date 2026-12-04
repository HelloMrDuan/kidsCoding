'use client'

import { useEffect, useRef, useState } from 'react'

/** Editor entry and exit use document links. The native dialog covers browser
 * history, reload and close, including navigation initiated outside React. */
/**
 * Workspace session ownership guard. `owner` is the identity the page was
 * rendered for; the session endpoint must return the same identity source,
 * otherwise a guest whose owner is `guest:<kc_guest_id>` is locked out by an
 * endpoint that only ever answers `guest` (P0-2 / OPS-068). Classroom and
 * /create pages use the default `/create/session` (create-owner identity);
 * lesson-practice pages pass `/api/lesson-draft-owner` (draft identity).
 * Returns the lock state plus a manual revalidate for the lock banner.
 */
export function useWorkspaceSession(owner: string, dirty: boolean, sessionUrl = '/create/session') {
  const [locked, setLocked] = useState(false)
  const changed = useRef(dirty)
  changed.current = dirty
  const revalidateRef = useRef<() => Promise<void>>(async () => {})

  useEffect(() => {
    if (!dirty) return
    function confirmLeave(event: BeforeUnloadEvent) {
      if (!changed.current) return
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', confirmLeave)
    return () => window.removeEventListener('beforeunload', confirmLeave)
  }, [dirty])

  useEffect(() => {
    let sequence = 0
    async function validate() {
      const token = ++sequence
      try {
        const response = await fetch(sessionUrl, { cache: 'no-store' })
        if (!response.ok) throw new Error('session')
        const result: { owner: string | null } = await response.json()
        if (token === sequence) setLocked(result.owner !== owner)
      } catch {
        if (token === sequence) setLocked(true)
      }
    }
    revalidateRef.current = validate
    function restored(event: PageTransitionEvent) { if (event.persisted) void validate() }
    function focused() { void validate() }
    window.addEventListener('pageshow', restored)
    window.addEventListener('focus', focused)
    return () => {
      ++sequence
      window.removeEventListener('pageshow', restored)
      window.removeEventListener('focus', focused)
    }
  }, [owner, sessionUrl])

  return { locked, revalidate: () => revalidateRef.current() }
}
