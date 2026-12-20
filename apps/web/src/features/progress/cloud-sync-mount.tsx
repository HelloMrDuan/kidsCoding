'use client'

import { useEffect } from 'react'

import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'

import {
  bindCloudSyncIdentity,
  GUARDIAN_CONSENT_GRANTED_EVENT,
  syncCloudProgress,
} from './cloud-progress-sync'
import { bindGuestSnapshotIdentity } from './guest-snapshot-queue'
import { subscribeGuestProgress } from './local-progress'

/**
 * OPS-106: global cloud-sync lifecycle, mounted once in the root layout
 * so every surface — including classroom pages that never mount
 * useOwnerProgress — binds the confirmed identity and reacts to a new
 * completion, guardian consent, and network recovery (`online`).
 * Renders nothing; identity/sync semantics are unchanged (guests never
 * sync, stale identities are cancelled by bindCloudSyncIdentity, and
 * failures retry with backoff inside syncCloudProgress).
 */
export function CloudSyncMount() {
  const owner = useResolvedDraftOwner()

  useEffect(() => {
    bindCloudSyncIdentity(owner)
    // OPS-106: bind the guest snapshot lifecycle to the same confirmed
    // identity. An unconfirmed (null) owner is transient revalidation,
    // not an identity change, so it does not cancel a pending guest
    // upload; a confirmed user or a different guest does.
    if (owner) bindGuestSnapshotIdentity(owner)
    if (owner?.startsWith('user:')) {
      void syncCloudProgress(owner, { force: true })
    }
  }, [owner])

  useEffect(() => {
    if (!owner?.startsWith('user:')) return
    const onProgressChange = () => {
      void syncCloudProgress(owner)
    }
    const onConsentGranted = (event: Event) => {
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

  return null
}
