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
 * `verifyIdentity()` 是发布门：每次调用都发起一次新鲜核验，绝不加入
 * 调用前已发出的在途请求（#656 7a4ead44 新鲜核验语义）——保存完成后
 * 的发布依据必须是保存完成后发出的核验，保存前发出的请求即使返回
 * 同一 owner 也不能作为发布依据。resolve true 仅当这次新鲜核验确认
 * 仍是同一 owner、且返回时没有更新的核验已取代它（更新的核验在途
 * 说明身份状态未定，发布必须拒绝）。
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
  // Synchronous mirrors for callers that must decide inside an event
  // handler without waiting for a re-render (#656 practice session
  // guards): isLocked() reads the last settled verdict, isRevalidating()
  // reports whether the newest verification is still in flight.
  const lockedRef = useRef(false)
  const revalidatingRef = useRef(false)
  const verifyRef = useRef<() => Promise<boolean>>(async () => false)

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
      // Fresh verification on every call (#656 7a4ead44 semantics):
      // never join a request issued before this call. A publisher that
      // calls after saving must be judged by a request issued after
      // the save completed, not by one that was already in flight
      // while the save was still running.
      const token = ++sequence
      revalidatingRef.current = true
      setIdentityState({ status: 'verifying', owner })
      return (async () => {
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
        if (token !== sequence) {
          // A newer verification superseded this one while it was in
          // flight: its verdict is stale and must not publish (nor
          // overwrite the newer verification's state). The newer
          // verification owns the lock/identity state.
          return false
        }
        revalidatingRef.current = false
        lockedRef.current = !confirmed
        setLocked(!confirmed)
        setIdentityState({ status: confirmed ? 'confirmed' : 'invalid', owner })
        return confirmed
      })()
    }
    verifyRef.current = validate
    function restored(event: PageTransitionEvent) { if (event.persisted) void validate() }
    function focused() { void validate() }
    window.addEventListener('pageshow', restored)
    window.addEventListener('focus', focused)
    return () => {
      ++sequence
      revalidatingRef.current = false
      window.removeEventListener('pageshow', restored)
      window.removeEventListener('focus', focused)
    }
  }, [owner, sessionUrl])

  return {
    locked,
    identityState,
    isLocked: () => lockedRef.current,
    isRevalidating: () => revalidatingRef.current,
    // One verification implementation: revalidate (lock banner / manual
    // recheck) and verifyIdentity (publish gate) are the same fresh
    // verification; there is no second identity check to drift apart.
    revalidate: () => verifyRef.current(),
    verifyIdentity: () => verifyRef.current(),
  }
}
