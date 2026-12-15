'use client'

import { useState } from 'react'

import { ReadAloudButton } from '../voice/read-aloud'
import { STEP_COACH_LABEL, type StepCoach } from './step-coach'

/**
 * OPS-058: current-step coaching card. Hints start collapsed and reveal one
 * tier per click; nothing auto-opens a later tier or a full solution.
 * Parents remount it with `key={step.id}` so switching steps resets the tiers.
 *
 * OPS-059: the question and each revealed tier get an opt-in static-audio
 * button. A hidden tier has no button, so its audio cannot be triggered by the
 * card. Copy, reveal order and layout are unchanged.
 */
export function StepCoachCard({
  coach,
  testId = 'step-coach',
  audioKeyPrefix,
}: {
  coach: StepCoach
  testId?: string
  audioKeyPrefix?: string
}) {
  const [revealed, setRevealed] = useState(0)
  const visible = Math.min(revealed, coach.hints.length)
  const questionAudioKeySuffix = coach.questionAudioKeySuffix ?? (coach.kind === 'create' ? 'creative-question' : 'question')

  return (
    <div className="kc-v3-step-coach" data-kind={coach.kind} data-testid={testId}>
      <p className="kc-v3-step-coach-kind" data-testid={`${testId}-kind`}>
        {STEP_COACH_LABEL[coach.kind]}
      </p>
      {coach.question ? (
        <div className="kc-v3-step-coach-question-row">
          <p className="kc-v3-step-coach-question" data-testid={`${testId}-question`}>
            {coach.question}
          </p>
          <ReadAloudButton
            key={coach.question}
            text={coach.question}
            testId={`${testId}-read-question`}
            label="听问题"
            speaker="xiaoyi"
            audioKey={audioKeyPrefix ? `${audioKeyPrefix}/${questionAudioKeySuffix}` : undefined}
            className="kc-read-aloud-sm"
          />
        </div>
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
              <div className="kc-v3-step-coach-hint-row">
                <p className="kc-v3-step-coach-hint" data-testid={`${testId}-hint-${visible}`} role="status">
                  第 {visible} 层提示：{coach.hints[visible - 1]}
                </p>
                <ReadAloudButton
                  key={`hint-${visible}`}
                  text={coach.hints[visible - 1]}
                  testId={`${testId}-read-hint-${visible}`}
                  label={`听第 ${visible} 层提示`}
                  speaker="xiaoxiao"
                  audioKey={audioKeyPrefix ? `${audioKeyPrefix}/hint-${visible}` : undefined}
                  className="kc-read-aloud-sm"
                />
              </div>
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
