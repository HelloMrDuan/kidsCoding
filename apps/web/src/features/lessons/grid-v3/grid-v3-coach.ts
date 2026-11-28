/**
 * OPS-058: derive the current grid step's coaching card from the real step data.
 * Only this step's instruction, prediction and hints are used; no later step
 * title, lesson-wide method list or full solution is carried in.
 */
import type { GridLesson, GridLessonStep } from '@/content/curriculum/g0-u1-grid-lessons'

import { createHint, selfTryHint, type StepCoach, type StepCoachKind } from '../workspace/step-coach'
import { gridLessonActorName } from './grid-v3-actor'

function gridKind(step: GridLessonStep, index: number): StepCoachKind {
  if (step.kind === 'error-lab') return 'debug'
  if (step.kind === 'creative') return 'create'
  if (step.kind === 'practice-a' || step.kind === 'practice-b') return 'solo'
  if (step.title.includes('回顾')) return 'review'
  return index === 0 ? 'learn' : 'apply'
}

export function buildGridCoach(lesson: GridLesson, step: GridLessonStep, index: number): StepCoach {
  const kind = gridKind(step, index)
  const actor = gridLessonActorName(lesson)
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
