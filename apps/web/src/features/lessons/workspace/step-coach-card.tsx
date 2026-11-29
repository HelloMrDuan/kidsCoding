'use client'

import { useState } from 'react'

import { STEP_COACH_LABEL, type StepCoach } from './step-coach'

/**
 * OPS-058: current-step coaching card. Hints start collapsed and reveal one
 * tier per click; nothing auto-opens a later tier or a full solution.
 * Parents remount it with `key={step.id}` so switching steps resets the tiers.
 */
export function StepCoachCard({ coach, testId = 'step-coach' }: { coach: StepCoach; testId?: string }) {
  const [revealed, setRevealed] = useState(0)
  const visible = Math.min(revealed, coach.hints.length)

  return (
    <div className="kc-v3-step-coach" data-kind={coach.kind} data-testid={testId}>
      <p className="kc-v3-step-coach-kind" data-testid={`${testId}-kind`}>
        {STEP_COACH_LABEL[coach.kind]}
      </p>
      {coach.question ? (
        <p className="kc-v3-step-coach-question" data-testid={`${testId}-question`}>
          {coach.question}
        </p>
      ) : null}
      {coach.hints.length > 0 ? (
        <div className="kc-v3-step-coach-hints" data-testid={`${testId}-hints`}>
          {visible === 0 ? (
            <button
              type="button"
              className="kc-v3-step-coach-btn"
              data-testid={`${testId}-show`}
              onClick={() => setRevealed(1)}
            >
              卡住了？看提示
            </button>
          ) : (
            <>
              <p className="kc-v3-step-coach-hint" data-testid={`${testId}-hint-${visible}`} role="status">
                第 {visible} 层提示：{coach.hints[visible - 1]}
              </p>
              {visible < coach.hints.length ? (
                <button
                  type="button"
                  className="kc-v3-step-coach-btn"
                  data-testid={`${testId}-more`}
                  onClick={() => setRevealed((current) => current + 1)}
                >
                  再给一点提示
                </button>
              ) : (
                <p className="kc-v3-step-coach-done">提示看完了，先自己试一试。</p>
              )}
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}
