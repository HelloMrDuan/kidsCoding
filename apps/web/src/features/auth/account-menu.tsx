'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'
import {
  invalidateCloudSyncIdentity,
  restoreCloudSyncIdentityAfterFailedSignOut,
} from '@/features/progress/cloud-progress-sync'
import { createBrowserSupabaseClient } from '@/lib/supabase/browser'

/**
 * OPS-103: unified account menu in the top bar. Identity comes from the
 * one shared source (`useResolvedDraftOwner`, same as progress/drafts),
 * including its focus/storage/visibility revalidation, so an account
 * switch in another tab drops the stale user state fail-closed instead
 * of keeping the previous account's menu. Only a confirmed `user:` owner
 * gets the sign-out entry; guests keep the plain avatar link.
 *
 * F-04 sign-out: pending cloud sync for this identity is cancelled
 * first; the Supabase signOut error is checked and the session is
 * verified gone before landing on /auth/bind. Any failure is shown in
 * the menu and the user stays signed in — never a fake sign-out.
 */
export function AccountMenu() {
  const owner = useResolvedDraftOwner()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  // Identity changed (switch/sign-out/other tab): never keep the previous
  // account's open menu or error state.
  useEffect(() => {
    setOpen(false)
    setSignOutError(null)
  }, [owner])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const signedIn = owner !== null && owner.startsWith('user:')

  if (!signedIn) {
    return (
      <Link href="/auth/bind" className="kc-avatar" aria-label="登录或绑定账号" data-testid="account-menu-guest">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <circle cx="9" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1.9" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="17" cy="10" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.9" />
          <path d="M15 19a4 4 0 0 1 6-3.4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      </Link>
    )
  }

  async function signOut() {
    setBusy(true)
    setSignOutError(null)
    // F-01: cancel this identity's pending sync before the session ends,
    // so no late response can write after sign-out.
    invalidateCloudSyncIdentity(owner)
    try {
      const client = createBrowserSupabaseClient()
      const { error } = await client.auth.signOut()
      if (error) throw error
      // Only a verifiably cleared session counts as signed out.
      const { data, error: sessionError } = await client.auth.getSession()
      if (sessionError || data.session) {
        throw sessionError ?? new Error('session-not-cleared')
      }
    } catch {
      // Still signed in: restore the sync lifecycle for this identity
      // (only if no newer identity was confirmed meanwhile) and tell
      // the user plainly instead of navigating away.
      restoreCloudSyncIdentityAfterFailedSignOut(owner)
      setBusy(false)
      setSignOutError('退出失败，登录状态未清除，请重试。')
      return
    }
    window.location.href = '/auth/bind'
  }

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      <button
        type="button"
        className="kc-avatar"
        aria-label="账户菜单"
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="account-menu-button"
        onClick={() => setOpen((value) => !value)}
        style={{ border: 'none', cursor: 'pointer' }}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <circle cx="9" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1.9" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="17" cy="10" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.9" />
          <path d="M15 19a4 4 0 0 1 6-3.4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      </button>
      {open ? (
        <div
          role="menu"
          data-testid="account-menu"
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            minWidth: 168,
            background: '#fff',
            border: '1px solid #e2e8f0',
            borderRadius: 14,
            boxShadow: '0 12px 32px rgba(15, 23, 42, 0.14)',
            padding: 6,
            zIndex: 60,
          }}
        >
          <Link
            href="/parent/overview"
            role="menuitem"
            data-testid="account-menu-parent"
            onClick={() => setOpen(false)}
            style={{ display: 'block', padding: '9px 12px', borderRadius: 10, color: '#0f172a', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}
          >
            家长中心
          </Link>
          <button
            type="button"
            role="menuitem"
            data-testid="account-sign-out"
            disabled={busy}
            onClick={signOut}
            style={{
              display: 'block',
              width: '100%',
              textAlign: 'left',
              padding: '9px 12px',
              borderRadius: 10,
              border: 'none',
              background: 'transparent',
              color: '#b91c1c',
              fontSize: 14,
              fontWeight: 600,
              cursor: busy ? 'wait' : 'pointer',
            }}
          >
            {busy ? '正在退出…' : '退出登录'}
          </button>
          {signOutError ? (
            <p
              role="alert"
              data-testid="account-sign-out-error"
              style={{ margin: 0, padding: '6px 12px 8px', color: '#b91c1c', fontSize: 13, fontWeight: 600 }}
            >
              {signOutError}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
