/**
 * OPS-058: current event-step coaching, derived only from the live step.
 */
import type { EventLesson, EventLessonStep } from '@/content/curriculum/g0-u2-event-lessons'

import {
  compactTask,
  createHint,
  debugClue,
  observeQuestion,
  observeTask,
  selfTryHint,
  type CoachDomain,
  type StepCoach,
  type StepCoachKind,
} from '../workspace/step-coach'
import { eventActorName } from './event-v3-run-adapter'

function eventKind(step: EventLessonStep, index: number): StepCoachKind {
  if (step.kind === 'error-lab') return 'debug'
  if (step.kind === 'creative') return 'create'
  if (step.kind === 'practice-a' || step.kind === 'practice-b') return 'solo'
  if (step.title.includes('回顾')) return 'review'
  return index === 0 ? 'learn' : 'apply'
}

/** Classify by the lesson's real concept, not by the engine that renders it. */
export function eventDomain(lesson: EventLesson): CoachDomain {
  if (/消息|发送|接收/.test(lesson.concept)) return 'message'
  if (/节拍|节奏|同步/.test(lesson.concept)) return 'rhythm'
  return 'event'
}

export function buildEventCoach(lesson: EventLesson, step: EventLessonStep, index: number): StepCoach {
  const kind = eventKind(step, index)
  const domain = eventDomain(lesson)
  const actor = eventActorName(step, step.editable[0])
  // practice-b always starts from a wrong program and asks for a repair. Its
  // default must not publish the repair; the step's own tier 3 keeps the
  // concrete local operation for a child who has clicked through every tier.
  const repairPractice = step.kind === 'practice-b'
  const hints =
    kind === 'solo'
      ? [...step.hints.slice(0, 2), repairPractice ? step.hints[2] : selfTryHint(actor, domain)]
      : kind === 'create'
        ? [...step.hints.slice(0, 2), createHint(domain)]
        : kind === 'debug'
          ? [step.hints[0], debugClue(domain, actor), step.hints[2]]
          : [...step.hints]
  return {
    kind,
    domain,
    task: kind === 'debug' || repairPractice ? observeTask(domain, actor) : compactTask(step.instruction),
    question: kind === 'debug' || repairPractice ? observeQuestion(domain, actor) : step.predict,
    hints,
  }
}
