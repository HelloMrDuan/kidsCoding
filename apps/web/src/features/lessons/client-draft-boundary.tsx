'use client'

import type { ReactNode } from 'react'

import { LessonDraftBoundary } from './lesson-draft-boundary'
import { useResolvedDraftOwner } from './use-resolved-draft-owner'

/**
 * R4: client-route counterpart of the server `LessonDraftBoundary` wrap.
 * Routes that must stay client components (adapter instances cannot cross
 * the server boundary) resolve the same owner source here; until identity
 * is confirmed the boundary locks the classroom instead of letting drafts
 * fall back to a shared ownerless key. `key={owner}` remounts the subtree
 * on an account switch so no state from the previous owner survives.
 */
export function ClientDraftBoundary({ children }: { children: ReactNode }) {
  const owner = useResolvedDraftOwner()
  return (
    <LessonDraftBoundary key={owner ?? 'unconfirmed'} owner={owner}>
      {children}
    </LessonDraftBoundary>
  )
}
