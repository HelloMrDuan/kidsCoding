/**
 * OPS-058: current event-step coaching, derived only from the live step.
 */
import type { EventLesson, EventLessonStep } from '@/content/curriculum/g0-u2-event-lessons'

import { createHint, selfTryHint, type StepCoach, type StepCoachKind } from '../workspace/step-coach'
import { eventActorName } from './event-v3-run-adapter'

function eventKind(step: EventLessonStep, index: number): StepCoachKind {
  if (step.kind === 'error-lab') return 'debug'
  if (step.kind === 'creative') return 'create'
  if (step.kind === 'practice-a' || step.kind === 'practice-b') return 'solo'
  if (step.title.includes('回顾')) return 'review'
  return index === 0 ? 'learn' : 'apply'
}

export function buildEventCoach(lesson: EventLesson, step: EventLessonStep, index: number): StepCoach {
  const kind = eventKind(step, index)
  const actor = eventActorName(step, step.editable[0])
  const hints =
    kind === 'solo'
      ? [...step.hints.slice(0, 2), selfTryHint(actor)]
      : kind === 'create'
        ? [...step.hints.slice(0, 2), createHint()]
        : [...step.hints]
  return {
    kind,
    question: step.predict,
    hints,
  }
}
