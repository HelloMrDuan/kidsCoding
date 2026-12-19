'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { createBrowserSupabaseClient } from '@/lib/supabase/browser'

/**
 * OPS-103: unified account menu in the top bar. Identity comes from the one
 * server-resolved source (`/api/lesson-draft-owner`); only a confirmed
 * `user:` owner gets the sign-out entry. Guests keep the plain avatar link
 * to the bind page. Sign-out clears the Supabase session (cookies) and
 * lands on /auth/bind; local owner-scoped data stays keyed by owner, so
 * the next account never reads the previous account's progress/drafts.
 */
export function AccountMenu() {
  const [owner, setOwner] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/lesson-draft-owner', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!cancelled) setOwner(typeof data?.owner === 'string' ? data.owner : null)
      })
      .catch(() => {
        if (!cancelled) setOwner(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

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
    try {
      await createBrowserSupabaseClient().auth.signOut()
    } catch {
      // Session cookies may already be gone; still leave to the bind page
      // so the UI never claims a signed-in state it cannot prove.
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
        </div>
      ) : null}
    </div>
  )
}
