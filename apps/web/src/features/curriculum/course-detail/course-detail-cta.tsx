'use client'

import Link from 'next/link'
import { useEffect, useSyncExternalStore } from 'react'

import { WorkspaceLink } from '@/features/create/workspace'

import { gridDraftKey } from '@/features/lessons/grid/grid-draft'
import { scopedLessonDraftKey } from '@/features/lessons/scoped-draft-key'
import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'
import { reconcileHistoricalCompletions, summarizeCourseCompletion } from '@/features/progress/course-completion'
import { readGuestProgress, subscribeGuestProgress } from '@/features/progress/local-progress'

import styles from './course-detail.module.css'

/**
 * OPS-083: the first-visit / continue state of the main CTA.
 *
 * It must stay truthful:
 * - storage is read only after the owner is confirmed (fail-closed null while
 *   `/api/lesson-draft-owner` is in flight), and only under the owner-scoped
 *   keys, so one account never borrows another account's "continue";
 * - a draft in the grid classroom or the story/Scratch envelope means
 *   「继续学习」; a lesson in the OPS-082 unified completion registry
 *   (`completedCourseIds`, summarized exactly like home/map/catalog/parent
 *   surfaces, exception lessons excluded) means 「再学一次」 — G2/G3 golden
 *   completions included, no second progress system;
 * - historical completions are reconciled into that registry on mount
 *   (same call home/map make), so a verified golden archive shows replay
 *   without re-learning; G2/G3 .sb3 drafts live in IndexedDB and cannot be
 *   checked synchronously, so an unfinished golden lesson keeps the honest
 *   default 「开始学习」.
 * The server render always says 「开始学习」 and the href never changes; the
 * client snapshot subscribes to storage/focus so an account switch or a
 * classroom save updates the label instead of freezing the first one.
 */

type EntryState = 'start' | 'continue' | 'replay'

function detectState(lessonId: string, owner: string): EntryState {
  let hasDraft = false
  try {
    if (window.localStorage.getItem(gridDraftKey(lessonId, owner))) hasDraft = true
    if (!hasDraft && window.localStorage.getItem(scopedLessonDraftKey(owner, `kidscoding-draft:${lessonId}`))) {
      hasDraft = true
    }
  } catch {
    hasDraft = false
  }
  if (hasDraft) return 'continue'

  try {
    if (summarizeCourseCompletion(readGuestProgress(owner)).completedIds.includes(lessonId)) {
      return 'replay'
    }
  } catch {
    /* storage unavailable: keep the first-visit label */
  }
  return 'start'
}

function subscribeStorage(onChange: () => void) {
  const unsubscribeProgress = subscribeGuestProgress(onChange)
  window.addEventListener('storage', onChange)
  window.addEventListener('focus', onChange)
  window.addEventListener('pageshow', onChange)
  document.addEventListener('visibilitychange', onChange)
  return () => {
    unsubscribeProgress()
    window.removeEventListener('storage', onChange)
    window.removeEventListener('focus', onChange)
    window.removeEventListener('pageshow', onChange)
    document.removeEventListener('visibilitychange', onChange)
  }
}

const LABELS: Record<EntryState, string> = {
  start: '开始学习',
  continue: '继续学习',
  replay: '再学一次',
}

export function CourseDetailCta({
  lessonId,
  trialRoute,
  testId,
  startLabel = null,
  documentNavigation = false,
}: {
  lessonId: string
  trialRoute: string
  testId: string
  startLabel?: string | null
  documentNavigation?: boolean
}) {
  const owner = useResolvedDraftOwner()
  // OPS-082: recognize historical real completions into the unified
  // registry for the confirmed owner only (fail-closed while null).
  useEffect(() => {
    if (owner) void reconcileHistoricalCompletions(owner)
  }, [owner])
  const state = useSyncExternalStore<EntryState>(
    subscribeStorage,
    () => (owner ? detectState(lessonId, owner) : 'start'),
    () => 'start',
  )

  const props = {
    className: `kc-v2h-btn ${styles.cta}`,
    href: trialRoute,
    // The per-engine entry id from the previous page; [data-course-detail-cta]
    // marks the template CTA itself.
    'data-testid': testId,
    'data-course-detail-cta': '',
    'data-entry-state': state,
  }
  const label = (
    <>
      {state === 'start' && startLabel ? startLabel : LABELS[state]} <span aria-hidden="true">→</span>
    </>
  )
  // Scratch golden workbenches need a document navigation so the editor's
  // native beforeunload keeps guarding unsaved edits (as the previous page did).
  return documentNavigation ? <WorkspaceLink {...props}>{label}</WorkspaceLink> : <Link {...props}>{label}</Link>
}
