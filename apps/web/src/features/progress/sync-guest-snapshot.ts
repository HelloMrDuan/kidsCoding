import type { OnboardingSession } from '@/features/onboarding/onboarding-session'

import { toGuestSyncPayload } from './guest-snapshot-payload'
import type { GuestProgress } from './local-progress'

export type GuestSyncResult = {
  /** The request reached the server and got a 2xx response. */
  ok: boolean
  /**
   * The server actually persisted the snapshot to the cloud backend.
   * `false` on a 2xx response means the environment has no cloud backend
   * configured (the server reports `synced: false`) — the local save is
   * still real, but there is no cloud copy, so callers must not display
   * "synced to cloud".
   */
  synced: boolean
}

/**
 * 云端同步请求的上限（OPS-046）：无超时的 fetch 一旦挂起，完成流
 * 程会永远卡在“正在完成…”，且无任何可见反馈。超时按同步失败返回，
 * 调用方按 'cloud-failed' 展示重试 / 仅用本机继续。
 */
export const GUEST_SYNC_TIMEOUT_MS = 10_000

export async function syncGuestSnapshot({
  onboarding,
  progress,
  expectedGuestOwner,
  signal,
}: {
  onboarding: OnboardingSession
  progress: GuestProgress
  /**
   * OPS-106: the guest identity this snapshot belongs to. The server
   * verifies it against the httpOnly guest cookie and refuses (409)
   * to write any other identity's snapshot, so a stale callback after
   * an identity switch cannot land under the new guest.
   */
  expectedGuestOwner?: string
  signal?: AbortSignal
}): Promise<GuestSyncResult> {
  let response: Response

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), GUEST_SYNC_TIMEOUT_MS)
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', () => controller.abort(), { once: true })
  }
  try {
    response = await fetch('/api/guest', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // TQ-013: only the minimal whitelist leaves the device; assessment answers,
      // stars, streak and other local-only fields are never uploaded.
      body: JSON.stringify({
        ...toGuestSyncPayload({ onboarding, progress }),
        ...(expectedGuestOwner ? { expectedGuestOwner } : {}),
      }),
      signal: controller.signal,
    })
  } catch {
    return { ok: false, synced: false }
  } finally {
    clearTimeout(timeoutId)
  }

  if (!response.ok) {
    return { ok: false, synced: false }
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    return { ok: false, synced: false }
  }

  if (!payload || typeof payload !== 'object') {
    return { ok: false, synced: false }
  }

  return {
    ok: true,
    synced: (payload as { synced?: unknown }).synced === true,
  }
}
