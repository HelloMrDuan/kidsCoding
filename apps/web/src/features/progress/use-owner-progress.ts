'use client'

import { useEffect, useSyncExternalStore } from 'react'

import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'

import {
  bindCloudSyncIdentity,
  GUARDIAN_CONSENT_GRANTED_EVENT,
  syncCloudProgress,
} from './cloud-progress-sync'
import {
  defaultGuestProgress,
  readGuestProgress,
  subscribeGuestProgress,
  type GuestProgress,
} from './local-progress'
import { useHistoricalReconcileReady } from './use-historical-reconcile'

/**
 * Owner-scoped progress for product surfaces (home / learning map).
 *
 * PR #573 review P1-2: these pages used to call `readGuestProgress()` with no
 * owner, which returns the shared legacy `kc-progress` envelope to whoever
 * opens the browser — after an A → B switch, B could see and click into A's
 * recorded lesson. This hook reads through the one identity source
 * (`/api/lesson-draft-owner` or the server-resolved boundary), and until the
 * owner is confirmed it fails closed to the empty default rather than reading
 * the browser-wide envelope.
 *
 * Reads stay reactive: completion writes dispatch the same change event and
 * cross-tab `storage` events, so home/map keep up when a lesson completes.
 */
export function useOwnerProgress(): {
  owner: string | null
  progress: GuestProgress
  /**
   * OPS-092: false while the owner is unconfirmed, and while the current
   * owner's first historical completion recognition (OPS-082) has not
   * settled yet. Surfaces must show a loading placeholder in that window
   * instead of the fail-closed empty default or a pre-scan registry,
   * whose zeroes would masquerade as real statistics. Once both are
   * confirmed this is true and real values (including a real zero)
   * render. Identity resolution and the scan algorithm are unchanged.
   */
  ready: boolean
} {
  const owner = useResolvedDraftOwner()
  const ready = useHistoricalReconcileReady(owner)

  // OPS-103 F-01/F-02: bind the cloud-sync lifecycle to the confirmed
  // identity. Every owner change (including dropping to guest/unknown
  // while another tab's switch is revalidated) cancels the previous
  // identity's in-flight sync; a confirmed user then syncs immediately
  // (new-device login restore + local upload). Guests never sync and
  // missing consent fails closed server-side without blocking learning.
  useEffect(() => {
    bindCloudSyncIdentity(owner)
    if (owner?.startsWith('user:')) {
      void syncCloudProgress(owner, { force: true })
    }
  }, [owner])

  // Historical recognition settling may have added real completions to
  // the registry; sync again (signature-deduped if nothing changed).
  useEffect(() => {
    if (ready && owner?.startsWith('user:')) {
      void syncCloudProgress(owner)
    }
  }, [ready, owner])

  // Continuous triggers: a new completion (progress signature change),
  // guardian consent granted, and network recovery. Single-flight +
  // signature dedupe inside syncCloudProgress prevent duplicate
  // requests and merge loops; failures retry on the next trigger.
  useEffect(() => {
    if (!owner?.startsWith('user:')) return
    const onProgressChange = () => {
      void syncCloudProgress(owner)
    }
    const onConsentGranted = (event: Event) => {
      // A grant confirmed for a previous identity must not trigger
      // sync under this (or a stale captured) owner.
      const detail = (event as CustomEvent<{ owner?: unknown }>).detail
      if (detail?.owner !== owner) return
      void syncCloudProgress(owner, { force: true })
    }
    const onOnline = () => {
      void syncCloudProgress(owner, { force: true })
    }
    const unsubscribe = subscribeGuestProgress(onProgressChange)
    window.addEventListener(GUARDIAN_CONSENT_GRANTED_EVENT, onConsentGranted)
    window.addEventListener('online', onOnline)
    return () => {
      unsubscribe()
      window.removeEventListener(GUARDIAN_CONSENT_GRANTED_EVENT, onConsentGranted)
      window.removeEventListener('online', onOnline)
    }
  }, [owner])

  const progress = useSyncExternalStore(
    subscribeGuestProgress,
    () => (owner === null ? defaultGuestProgress : readGuestProgress(owner)),
    () => defaultGuestProgress,
  )
  return { owner, progress, ready }
}
