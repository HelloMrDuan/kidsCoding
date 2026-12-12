import type {
  AgeBand,
  AssessmentAnswer,
  StartLevel,
} from '@/features/domain/types'

import {
  readOwnerScoped,
  removeOwnerScoped,
  writeOwnerScoped,
} from '@/features/lessons/owner-scoped-storage'

export const ONBOARDING_SESSION_STORAGE_KEY = 'kc-onboarding'
const CHANGE_EVENT = 'kc-onboarding-change'

export type OnboardingSession = {
  ageBand: AgeBand | null
  answers: AssessmentAnswer[]
  recommendedLevel: StartLevel | null
}

export const defaultOnboardingSession: OnboardingSession = {
  ageBand: null,
  answers: [],
  recommendedLevel: null,
}

let cachedOnboardingKey: string | null | undefined
let cachedOnboardingRaw: string | null | undefined
let cachedOnboardingSnapshot: OnboardingSession = defaultOnboardingSession

/**
 * R4: onboarding answers are owner-scoped. Unknown identity reads the
 * default session; the historical global key is only read through the
 * exclusive legacy claim inside readOwnerScoped.
 */
export function readOnboardingSession(
  owner: string | null | undefined,
): OnboardingSession {
  if (typeof window === 'undefined') {
    return defaultOnboardingSession
  }

  const raw = readOwnerScoped(owner, ONBOARDING_SESSION_STORAGE_KEY)
  const cacheKey = owner ?? null

  if (cacheKey === cachedOnboardingKey && raw === cachedOnboardingRaw) {
    return cachedOnboardingSnapshot
  }

  cachedOnboardingKey = cacheKey
  cachedOnboardingRaw = raw
  cachedOnboardingSnapshot = raw
    ? (JSON.parse(raw) as OnboardingSession)
    : defaultOnboardingSession

  return cachedOnboardingSnapshot
}

export function subscribeOnboardingSession(onChange: () => void) {
  if (typeof window === 'undefined') {
    return () => {}
  }

  const handleChange = () => {
    onChange()
  }

  window.addEventListener('storage', handleChange)
  window.addEventListener(CHANGE_EVENT, handleChange)

  return () => {
    window.removeEventListener('storage', handleChange)
    window.removeEventListener(CHANGE_EVENT, handleChange)
  }
}

export function writeOnboardingSession(
  owner: string | null | undefined,
  session: OnboardingSession,
) {
  const raw = JSON.stringify(session)
  if (!writeOwnerScoped(owner, ONBOARDING_SESSION_STORAGE_KEY, raw)) return
  cachedOnboardingKey = owner ?? null
  cachedOnboardingRaw = raw
  cachedOnboardingSnapshot = session
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function clearOnboardingSession(owner: string | null | undefined) {
  if (typeof window === 'undefined') {
    return
  }

  cachedOnboardingKey = owner ?? null
  cachedOnboardingRaw = null
  cachedOnboardingSnapshot = defaultOnboardingSession
  removeOwnerScoped(owner, ONBOARDING_SESSION_STORAGE_KEY)
  window.dispatchEvent(new Event(CHANGE_EVENT))
}
