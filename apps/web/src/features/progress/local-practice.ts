import { isMultiPythonLessonId, pythonPracticeLessons } from '@/features/python-lab/python-multi-grade'
import {
  isKnownOwner,
  isLegacyDeleted,
  LESSON_DRAFT_OWNER_STORAGE_KEY,
} from '@/features/lessons/legacy-draft-claim'
import { ownerScopedKey } from '@/features/lessons/owner-scoped-storage'
import { P0_U2_L01_ID, P0_U2_L01_TITLE } from '@/features/python-lab/p0-u2-l01-lesson'
import { PYTHON_UNIT_PILOT_IDS, PYTHON_U3_PILOT_IDS, PYTHON_U4_PILOT_IDS, P1_PILOT_IDS } from '@/features/python-lab/p0-u2-unit-model'
import { U1_PROJECT_ID } from '@/features/python-lab/p0-u1-project'
import { getPythonUnitLesson } from '@/features/python-lab/p0-u2-unit-catalog'
import { P0_U4_L01_ID } from '@/features/python-lab/p0-u4-l01-lesson'

export const PRACTICE_STORAGE_PREFIX = 'kids-python-local-practice-v1:'
const MAX_SOURCE_LENGTH = 5000

const pilotWorks = [U1_PROJECT_ID, P0_U2_L01_ID, ...PYTHON_UNIT_PILOT_IDS, ...PYTHON_U3_PILOT_IDS, P0_U4_L01_ID, ...PYTHON_U4_PILOT_IDS, ...P1_PILOT_IDS] as const
const isPilotWork = (id: string): id is typeof pilotWorks[number] => (pilotWorks as readonly string[]).includes(id)

export type LocalPractice = {
  lessonId: keyof typeof pythonPracticeLessons | typeof pilotWorks[number]
  title: string
  source: string
  passed: boolean
  savedAt: string
}

export function parseLocalPractice(lessonId: string, raw: string | null): LocalPractice | null {
  if ((!isMultiPythonLessonId(lessonId) && !isPilotWork(lessonId)) || !raw || raw.length > 18000) return null
  const title = lessonId === P0_U2_L01_ID ? P0_U2_L01_TITLE :
    isMultiPythonLessonId(lessonId) ? pythonPracticeLessons[lessonId].title : getPythonUnitLesson(lessonId)?.title
  if (!title) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return null
    const draft = value as Record<string, unknown>
    if (typeof draft.source !== 'string' || draft.source.length > MAX_SOURCE_LENGTH) return null
    if (typeof draft.savedAt !== 'string' || !Number.isFinite(Date.parse(draft.savedAt))) return null
    return {
      lessonId,
      title,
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
  // Strict release only: synchronous collection never writes the claim
  // stamp (not atomic across tabs); first claims go through the async
  // Web-Lock pre-claim. Until the stamp names this owner, legacy works
  // stay uncollected.
  const claimable = stampReadable && stamp === owner
  const own: LocalPractice[] = []
  const legacy: LocalPractice[] = []
  for (const id of [...Object.keys(pythonPracticeLessons), ...pilotWorks]) {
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
  return [...own, ...legacy]
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt))
}
