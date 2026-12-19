'use client'

import { useEffect, useSyncExternalStore } from 'react'

import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'

import {
  defaultGuestProgress,
  readGuestProgress,
  subscribeGuestProgress,
  type GuestProgress,
} from './local-progress'
import { syncCloudProgress } from './cloud-progress-sync'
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
  // OPS-103: 登录且已确认监护人同意时，本地统一进度与云端双向合并
  // （新设备恢复 + 本机完成上传）；访客/未同意静默跳过，不阻塞学习。
  useEffect(() => {
    void syncCloudProgress(owner)
  }, [owner])
  // OPS-082: 历史真实完成（golden verified / grid·event finished）识别并入
  // 统一登记表，无须重新学习；只扫当前 owner，失败不伪造。首次扫描
  // settle 前 ready 保持 false，避免展示不完整的零值。
  const ready = useHistoricalReconcileReady(owner)
  const progress = useSyncExternalStore(
    subscribeGuestProgress,
    () => (owner === null ? defaultGuestProgress : readGuestProgress(owner)),
    () => defaultGuestProgress,
  )
  return { owner, progress, ready }
}
