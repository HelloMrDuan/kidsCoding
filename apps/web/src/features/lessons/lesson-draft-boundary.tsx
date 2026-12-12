'use client'

import { createContext, useEffect, useState, type ReactNode } from 'react'
import { isConcreteGuestOwner } from './legacy-draft-claim'
import { preclaimLegacyArchives } from './legacy-preclaim'
import { useDraftOwnerLock } from './use-draft-owner-lock'

export const LessonDraftOwnerContext = createContext<string | undefined>(undefined)

export function LessonDraftBoundary({ owner, children }: { owner: string | null; children: ReactNode }) {
  const locked = useDraftOwnerLock(owner)
  // OPS-091 HOLD round 2: historical archives are claimed exclusively
  // (Web Locks) before any child can read them; synchronous entrances
  // only release data whose stamp already names this owner. Children
  // mount after the pre-claim settles — success or fail-closed — so no
  // surface can observe or overwrite legacy data mid-claim.
  const [claimSettledFor, setClaimSettledFor] = useState<string | null>(null)
  useEffect(() => {
    if (!owner || !isConcreteGuestOwner(owner)) return
    let active = true
    void preclaimLegacyArchives(owner).then(() => {
      if (active) setClaimSettledFor(owner)
    })
    return () => {
      active = false
    }
  }, [owner])
  if (!owner || locked) return <p role="alert">当前账号无法确认，课堂草稿已锁定。请恢复原账号后重新打开课堂。</p>
  if (isConcreteGuestOwner(owner) && claimSettledFor !== owner) return null
  return <LessonDraftOwnerContext.Provider value={owner}>{children}</LessonDraftOwnerContext.Provider>
}
