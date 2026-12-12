'use client'

import { useEffect, useReducer } from 'react'

import { isKnownOwner } from '@/features/lessons/legacy-draft-claim'

import { reconcileHistoricalCompletions } from './course-completion'

/**
 * OPS-092 (review HOLD): `ready` used to flip as soon as the owner was
 * confirmed, but historical completion recognition
 * (`reconcileHistoricalCompletions`, OPS-082) still runs asynchronously —
 * surfaces could render an incomplete zero before the scan settled.
 *
 * This hook reports true only once the current owner's first historical
 * scan has settled (success or failure — a failed scan must not pin the
 * placeholder forever, and it never fabricates completions). The scan
 * algorithm and the identity mechanism are unchanged; this only gates
 * when formal statistics / CTA labels may render.
 *
 * Settled owners are remembered for the session, so returning to a page
 * or refocusing with the same owner does not replay the placeholder.
 * In-flight scans are shared per owner, and a stale owner's settle only
 * marks that owner — it can never release a newer owner's loading state,
 * because readiness is always read against the current owner.
 */
const settledOwners = new Set<string>()
const inFlightScans = new Map<string, Promise<void>>()

function scanOnce(owner: string): Promise<void> {
  let scan = inFlightScans.get(owner)
  if (!scan) {
    const settle = () => {
      settledOwners.add(owner)
      inFlightScans.delete(owner)
    }
    scan = reconcileHistoricalCompletions(owner).then(settle, settle)
    inFlightScans.set(owner, scan)
  }
  return scan
}

export function useHistoricalReconcileReady(owner: string | null): boolean {
  const [, bump] = useReducer((count: number) => count + 1, 0)
  useEffect(() => {
    if (!isKnownOwner(owner) || settledOwners.has(owner)) return
    let cancelled = false
    void scanOnce(owner).then(() => {
      if (!cancelled) bump()
    })
    return () => {
      cancelled = true
    }
  }, [owner])
  return isKnownOwner(owner) && settledOwners.has(owner)
}
