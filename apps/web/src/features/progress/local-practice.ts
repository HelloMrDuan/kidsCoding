import { isMultiPythonLessonId, pythonPracticeLessons } from '@/features/python-lab/python-multi-grade'
import {
  isKnownOwner,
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
  try {
    stamp = storage.getItem(LESSON_DRAFT_OWNER_STORAGE_KEY)
  } catch {
    stamp = null
  }
  const claimable = legacyDraftClaimable(owner, stamp)
  let claimed = false
  const result = Object.keys(pythonPracticeLessons)
    .flatMap(id => {
      try {
        let raw = storage.getItem(ownerScopedKey(owner, PRACTICE_STORAGE_PREFIX + id))
        if (raw === null && claimable) {
          raw = storage.getItem(PRACTICE_STORAGE_PREFIX + id)
          if (raw !== null) claimed = true
        }
        const item = parseLocalPractice(id, raw)
        return item ? [item] : []
      } catch {
        return []
      }
    })
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt))
  if (claimed && stamp !== owner && typeof storage.setItem === 'function') {
    try {
      storage.setItem(LESSON_DRAFT_OWNER_STORAGE_KEY, owner)
    } catch {
      // Claim stamp best-effort; collected works are already owner-gated.
    }
  }
  return result
}
