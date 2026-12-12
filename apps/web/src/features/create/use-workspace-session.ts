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
 *
 * OPS-091 公共身份三态（#655 负责，#656 集成直接复用）：
 * - `confirmed`：最近一次核验确认当前身份仍是 `owner`，可以发布；
 * - `verifying`：核验请求在途，发布必须等待核验返回，不得抢先发布旧判定；
 * - `invalid`：核验返回身份不一致或核验失败，发布必须拒绝，界面锁定。
 * `verifyIdentity()` 是发布门：已有核验在途时加入等待该核验，否则发起
 * 一次新鲜核验；resolve true 仅当核验确认仍是同一 owner。
 */
export type IdentityVerificationState =
  | { status: 'confirmed'; owner: string }
  | { status: 'verifying'; owner: string }
  | { status: 'invalid'; owner: string }

export function useWorkspaceSession(owner: string, dirty: boolean, sessionUrl = '/create/session') {
  const [locked, setLocked] = useState(false)
  const [identityState, setIdentityState] = useState<IdentityVerificationState>({ status: 'confirmed', owner })
  const changed = useRef(dirty)
  changed.current = dirty
  const revalidateRef = useRef<() => Promise<void>>(async () => {})
  const verifyRef = useRef<() => Promise<boolean>>(async () => false)
  const pendingRef = useRef<Promise<boolean> | null>(null)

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
    function validate(): Promise<boolean> {
      // Join an in-flight verification instead of racing a second one:
      // every publisher waits for the same verdict.
      if (pendingRef.current) return pendingRef.current
      const token = ++sequence
      setIdentityState({ status: 'verifying', owner })
      const pending = (async () => {
        let confirmed = false
        try {
          // 发布门不能无限等待：核验请求超时按核验失败处理（fail-closed，
          // 拒绝发布并锁定），而不是让判定结果永远挂在未发布状态。
          const response = await fetch(sessionUrl, { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
          if (!response.ok) throw new Error('session')
          const result: { owner: string | null } = await response.json()
          confirmed = result.owner === owner
        } catch {
          confirmed = false
        }
        if (token === sequence) {
          setLocked(!confirmed)
          setIdentityState({ status: confirmed ? 'confirmed' : 'invalid', owner })
        }
        return confirmed
      })()
      pendingRef.current = pending
      void pending.finally(() => {
        if (pendingRef.current === pending) pendingRef.current = null
      })
      return pending
    }
    revalidateRef.current = async () => { await validate() }
    verifyRef.current = validate
    function restored(event: PageTransitionEvent) { if (event.persisted) void validate() }
    function focused() { void validate() }
    window.addEventListener('pageshow', restored)
    window.addEventListener('focus', focused)
    return () => {
      ++sequence
      pendingRef.current = null
      window.removeEventListener('pageshow', restored)
      window.removeEventListener('focus', focused)
    }
  }, [owner, sessionUrl])

  return {
    locked,
    identityState,
    revalidate: () => revalidateRef.current(),
    verifyIdentity: () => verifyRef.current(),
  }
}
