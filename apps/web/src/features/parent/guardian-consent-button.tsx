'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'
import {
  GUARDIAN_CONSENT_GRANTED_EVENT,
  GUARDIAN_CONSENT_SCOPE_VERSION,
} from '@/features/progress/cloud-progress-sync'

// CLOUD-105: guardian grant button for the parent overview page. Posts to
// the guardian-consent API and refreshes the server-rendered status line.
// Styling reuses the page's existing button class; no new colors or layout.
export function GuardianConsentButton() {
  const router = useRouter()
  const owner = useResolvedDraftOwner()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function grant() {
    setBusy(true)
    setFailed(false)
    try {
      // Widening consent is bound to the confirmed identity and the
      // explicit scope version; without a confirmed user owner the
      // grant fails closed instead of landing under whoever the
      // session switched to.
      if (!owner || !owner.startsWith('user:')) throw new Error('identity-unconfirmed')
      const response = await fetch('/api/guardian-consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expectedOwner: owner,
          consentScopeVersion: GUARDIAN_CONSENT_SCOPE_VERSION,
        }),
      })
      if (!response.ok) throw new Error('grant failed')
      const data = (await response.json().catch(() => null)) as {
        owner?: unknown
        progressGranted?: unknown
      } | null
      if (data?.owner !== owner || data?.progressGranted !== true) {
        throw new Error('grant-not-confirmed')
      }
      // OPS-103 F-02: consent just granted — trigger progress sync for
      // the current identity right away instead of waiting for a reload.
      window.dispatchEvent(
        new CustomEvent(GUARDIAN_CONSENT_GRANTED_EVENT, { detail: { owner } }),
      )
      router.refresh()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        data-testid="guardian-consent-grant"
        disabled={busy}
        onClick={grant}
        className="kc-button-3d inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-bold text-slate-950 disabled:opacity-40"
      >
        {busy ? '正在确认…' : '确认监护人同意'}
      </button>
      {failed ? <p className="mt-2 text-sm text-slate-600">确认失败，请重试。</p> : null}
    </div>
  )
}
