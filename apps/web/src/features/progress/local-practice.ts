import { isMultiPythonLessonId, pythonPracticeLessons } from '@/features/python-lab/python-multi-grade'
import {
  isConcreteGuestOwner,
  isKnownOwner,
  isLegacyDeleted,
  LESSON_DRAFT_OWNER_STORAGE_KEY,
  legacyDraftClaimable,
} from '@/features/lessons/legacy-draft-claim'
import { ownerScopedKey } from '@/features/lessons/owner-scoped-storage'

export const PRACTICE_STORAGE_PREFIX = 'kids-python-local-practice-v1:'
const MAX_SOURCE_LENGTH = 5000

export type LocalPractice = {
  lessonId: keyof typeof pythonPracticeLessons
  title: string
  source: string
  passed: boolean
  savedAt: string
}

export function parseLocalPractice(lessonId: string, raw: string | null): LocalPractice | null {
  if (!isMultiPythonLessonId(lessonId) || !raw || raw.length > 18000) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return null
    const draft = value as Record<string, unknown>
    if (typeof draft.source !== 'string' || draft.source.length > MAX_SOURCE_LENGTH) return null
    if (typeof draft.savedAt !== 'string' || !Number.isFinite(Date.parse(draft.savedAt))) return null
    return {
      lessonId,
      title: pythonPracticeLessons[lessonId].title,
      source: draft.source,
      // This can be edited in browser storage. It is not an authenticated grade.
      passed: draft.passed === true,
      savedAt: draft.savedAt,
    }
  } catch {
    return null
  }
}

/**
 * R4: only the resolved owner's scoped Python drafts are collected. The
 * historical global keys are read solely through the exclusive legacy
 * claim; unknown identity collects nothing.
 */
export function collectLocalPractices(
  storage: Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>,
  owner: string | null | undefined,
): LocalPractice[] {
  if (!isKnownOwner(owner)) return []
  let stamp: string | null = null
  let stampReadable = true
  try {
    stamp = storage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)
  } catch {
    // An unreadable stamp is not "unstamped": legacy stays closed.
    stampReadable = false
  }
  const claimable = stampReadable && legacyDraftClaimable(owner, stamp)
  const own: LocalPractice[] = []
  const legacy: LocalPractice[] = []
  for (const id of Object.keys(pythonPracticeLessons)) {
    try {
      const raw = storage.getItem(ownerScopedKey(owner, PRACTICE_STORAGE_PREFIX + id))
      if (raw !== null) {
        const item = parseLocalPractice(id, raw)
        if (item) own.push(item)
        continue
      }
      if (claimable && !isLegacyDeleted(owner, PRACTICE_STORAGE_PREFIX + id)) {
        const item = parseLocalPractice(id, storage.getItem(PRACTICE_STORAGE_PREFIX + id))
        if (item) legacy.push(item)
      }
    } catch {
      continue
    }
  }
  // Release legacy works only once the exclusive claim is confirmed;
  // a racing guest or a failed stamp write collects own works only.
  let released = legacy.length === 0
  if (!released && isConcreteGuestOwner(owner) && typeof storage.setItem === 'function') {
    try {
      if (stamp !== owner) storage.setItem(LESSON_DRAFT_OWNER_STORAGE_KEY, owner)
      released = storage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY) === owner
    } catch {
      released = false
    }
  } else if (!released && stamp === owner) {
    released = true
  }
  return [...own, ...(released ? legacy : [])]
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt))
}
