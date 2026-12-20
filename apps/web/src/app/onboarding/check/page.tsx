'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

import { assessmentQuestions } from '@/content/assessment/questions'
import { AssessmentForm } from '@/features/onboarding/assessment-form'
import {
  defaultOnboardingSession,
  readOnboardingSession,
  subscribeOnboardingSession,
  writeOnboardingSession,
  type OnboardingSession,
} from '@/features/onboarding/onboarding-session'
import { readGuestProgress } from '@/features/progress/local-progress'
import { syncGuestSnapshot } from '@/features/progress/sync-guest-snapshot'
import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'

export default function AssessmentPage() {
  const router = useRouter()
  // Hydration fix (HYDRATION-418): the session lives in localStorage, which
  // the server cannot see. Reading it during render made SSR (null) disagree
  // with the first client render (full form) and React reported error #418.
  // The session is therefore loaded in an effect: SSR and the hydration
  // render both see the default session (null), and the form first mounts
  // only after the real session is loaded, which also keeps the
  // refresh-restore initializer correct.
  const [session, setSession] =
    useState<OnboardingSession>(defaultOnboardingSession)
  const [loaded, setLoaded] = useState(false)
  // The snapshot synced up must be the child's own local progress, never
  // another guest's legacy envelope.
  const draftOwner = useResolvedDraftOwner()

  // Why the synchronous initial load below is required (not derivable
  // during render): the session is client-only localStorage state, so the
  // value cannot be read while rendering without reintroducing the SSR /
  // hydration mismatch. The store-hook alternative was tried and proven by
  // production-build E2E to bounce session users to the age page on reload,
  // because the redirect effect ran on the default snapshot first. The
  // `loaded` gate is what prevents that race. Correctness is guarded by
  // the production-build E2E, not by the lint heuristic.
  useEffect(() => {
    if (!draftOwner) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- see above.
    setSession(readOnboardingSession(draftOwner))
    setLoaded(true)
    return subscribeOnboardingSession(() => {
      setSession(readOnboardingSession(draftOwner))
    })
  }, [draftOwner])

  useEffect(() => {
    if (loaded && !session.ageBand) {
      router.replace('/onboarding/age')
    }
  }, [router, loaded, session.ageBand])

  if (!loaded || !session.ageBand) {
    return null
  }

  return (
    <main className="min-h-screen px-4 py-6 md:px-6 md:py-8">
      <section className="mx-auto max-w-5xl space-y-6">
        <header className="kc-scene-shell rounded-[2.8rem] px-6 py-7 shadow-[var(--kc-shadow-soft)] md:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-violet-100 px-4 py-2 text-sm font-black text-violet-700">
              第二步
            </span>
            <span className="rounded-full bg-white/85 px-4 py-2 text-sm font-black text-slate-600">
              回答几道小问题，就能开始学
            </span>
          </div>
          <h1 className="mt-5 text-4xl font-black tracking-tight text-[var(--kc-text-strong)] md:text-5xl">
            再用几道小题把起点收准
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-8 text-[var(--kc-text-soft)] md:text-lg">
            这不是考试。每次只选一个最像的答案，做完我们就直接带孩子进入学习地图。
          </p>
          <p
            className="mt-2 max-w-3xl text-sm leading-7 text-[var(--kc-text)]"
            data-testid="onboarding-privacy-note"
          >
            答题内容只留在这台设备上；服务器只记年龄段和起点，不存名字。
          </p>
        </header>

        <AssessmentForm
          ageBand={session.ageBand}
          questions={assessmentQuestions}
          initialAnswers={session.answers}
          onProgress={(answers) => {
            writeOnboardingSession(draftOwner, { ...session, answers })
          }}
          onComplete={async ({ answers, recommendedLevel }) => {
            const nextSession = {
              ...session,
              answers,
              recommendedLevel,
            }

            writeOnboardingSession(draftOwner, nextSession)
            await syncGuestSnapshot({
              onboarding: nextSession,
              progress: readGuestProgress(draftOwner),
              ...(draftOwner?.startsWith('guest:')
                ? { expectedGuestOwner: draftOwner }
                : {}),
            })
            router.push('/learn/map')
          }}
        />
      </section>
    </main>
  )
}
