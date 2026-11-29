/**
 * OPS-058: derive the current grid step's coaching card from the real step data.
 * Only this step's instruction, prediction and hints are used; no later step
 * title, lesson-wide method list or full solution is carried in.
 */
import type { GridLesson, GridLessonStep } from '@/content/curriculum/g0-u1-grid-lessons'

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
import { gridLessonActorName } from './grid-v3-actor'

function gridKind(step: GridLessonStep, index: number): StepCoachKind {
  if (step.kind === 'error-lab') return 'debug'
  if (step.kind === 'creative') return 'create'
  if (step.kind === 'practice-a' || step.kind === 'practice-b') return 'solo'
  if (step.title.includes('回顾')) return 'review'
  return index === 0 ? 'learn' : 'apply'
}

/** Lesson-level classification, kept for the generated matrix. */
export function gridDomain(lesson: GridLesson): CoachDomain {
  if (/重复|循环|批量/.test(lesson.concept)) return 'loop'
  if (/开始事件|触发|先后顺序与前提/.test(lesson.concept)) return 'event'
  return 'movement'
}

/**
 * Classify the actual current step. A lesson whose concept is "start event"
 * still has counting/route practice steps, and those must get movement hints.
 */
export function gridStepDomain(lesson: GridLesson, step: GridLessonStep): CoachDomain {
  // The fence lesson is conceptually about loops, but this repair asks about
  // the fox's final facing; loop-count copy would miss the actual observation.
  if (step.id === 'facing-check') return 'movement'
  if (/重复|循环|批量/.test(lesson.concept)) return 'loop'
  if (/先后顺序与前提|方向、顺序、调试综合/.test(lesson.concept)) return 'sequence'
  if (/开始事件|触发/.test(lesson.concept)) {
    if (step.kind === 'error-lab') return 'event'
    if (step.id === 'fix-loose-block') return 'event'
    return 'movement'
  }
  return 'movement'
}

export function buildGridCoach(lesson: GridLesson, step: GridLessonStep, index: number): StepCoach {
  const kind = gridKind(step, index)
  const domain = gridStepDomain(lesson, step)
  const actor = gridLessonActorName(lesson)
  // Every practice-b in this curriculum starts from a deliberately wrong
  // program and asks the child to find/fix it. Treat its default like an error
  // lab (observation only) and keep the step's concrete local repair at tier 3.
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
