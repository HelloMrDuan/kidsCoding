/**
 * OPS-059: build the complete static-audio work list from the real curriculum.
 *
 * This file is deliberately data-only (no React, no browser globals). The batch
 * generator loads it with Vite SSR; a Vitest guard imports the same function, so
 * coverage cannot drift from what the product actually teaches.
 */
import { getMistakeStep } from '@/content/curriculum/mistake-steps'
import { getPracticeStepFor } from '@/content/curriculum/practice-steps'
import { getFoundationLessonFeedback } from '@/features/lessons/foundation-lesson-feedback'
import { buildEventCoach } from '@/features/lessons/event-v3/event-v3-coach'
import { EVENT_V3_LESSON_IDS, getEventV3Lesson } from '@/features/lessons/event-v3/event-v3-lessons'
import { buildGridCoach } from '@/features/lessons/grid-v3/grid-v3-coach'
import { GRID_V3_LESSON_IDS, getGridV3Lesson } from '@/features/lessons/grid-v3/grid-v3-lessons'
import { buildLaunchCoach } from '@/features/lessons/launch-v3/launch-v3-coach'
import { getLaunchV3Lesson, LAUNCH_V3_LESSON_IDS } from '@/features/lessons/launch-v3/launch-v3-lessons'
import { listStoryLessons } from '@/features/lessons/story/story-registry'
import { coachOpeningText } from '@/features/lessons/voice/coach-opening'
import { speakableText } from '@/features/lessons/voice/speakable-text'

export type CoachSpeakerId = 'xiaoxiao' | 'xiaoyi'

export type CoachAudioCategory =
  | 'opening'
  | 'task'
  | 'question'
  | 'hint'
  | 'error'
  | 'completion'
  | 'creative'

export type AudioSourceEntry = {
  /** Stable runtime lookup key: lesson/step/scene[/tier]. */
  audioKey: string
  lessonId: string
  lessonTitle: string
  stepId?: string
  stepIndex?: number
  category: CoachAudioCategory
  speaker: CoachSpeakerId
  /** Normalized text; this is exactly what the child hears. */
  text: string
}

export type AudioSourcePlan = {
  entries: AudioSourceEntry[]
  lessons: Array<{
    lessonId: string
    title: string
    steps: number
    counts: Partial<Record<CoachAudioCategory, number>>
  }>
  steps: number
}

/** Course opening: title plus the lesson's own story/goal, no invented teaching copy. */

function normalize(text: string): string {
  return speakableText(text)
}

export function buildAudioSourcePlan(): AudioSourcePlan {
  const entries: AudioSourceEntry[] = []
  const seenKeys = new Set<string>()
  const lessons: AudioSourcePlan['lessons'] = []

  function add(
    lessonId: string,
    lessonTitle: string,
    category: CoachAudioCategory,
    speaker: CoachSpeakerId,
    text: string,
    suffix: string,
    stepId?: string,
    stepIndex?: number,
  ) {
    const normalized = normalize(text)
    if (!normalized) return
    const audioKey = `${lessonId}/${suffix}`
    if (seenKeys.has(audioKey)) return
    seenKeys.add(audioKey)
    entries.push({ audioKey, lessonId, lessonTitle, stepId, stepIndex, category, speaker, text: normalized })
  }

  for (const lessonId of GRID_V3_LESSON_IDS) {
    const lesson = getGridV3Lesson(lessonId)
    if (!lesson) throw new Error(`Missing grid lesson ${lessonId}`)
    add(lesson.id, lesson.title, 'opening', 'xiaoxiao', coachOpeningText(lesson.title, lesson.story), 'opening')
    lesson.steps.forEach((step, index) => {
      const coach = buildGridCoach(lesson, step, index)
      const task = coach.task ?? step.instruction
      add(lesson.id, lesson.title, 'task', 'xiaoxiao', task, `${step.id}/task`, step.id, index)
      if (coach.question) {
        add(
          lesson.id,
          lesson.title,
          coach.kind === 'create' ? 'creative' : 'question',
          'xiaoyi',
          coach.question,
          `${step.id}/${coach.kind === 'create' ? 'creative-question' : 'question'}`,
          step.id,
          index,
        )
      }
      coach.hints.forEach((hint, hintIndex) => {
        add(lesson.id, lesson.title, 'hint', 'xiaoxiao', hint, `${step.id}/hint-${hintIndex + 1}`, step.id, index)
      })
      if (step.creative?.prompt) {
        add(lesson.id, lesson.title, 'creative', 'xiaoyi', step.creative.prompt, `${step.id}/creative-prompt`, step.id, index)
      }
      if (step.errorLab) {
        const text = `预想：${step.errorLab.expected} 实际：${step.errorLab.actual} 现在把它修好吧。`
        add(lesson.id, lesson.title, 'error', 'xiaoxiao', text, `${step.id}/error-lab`, step.id, index)
      }
    })
    for (const [failure, diagnosis] of Object.entries(lesson.diagnoses)) {
      if (diagnosis) add(lesson.id, lesson.title, 'error', 'xiaoxiao', diagnosis, `diagnosis/${failure}`)
    }
    add(
      lesson.id,
      lesson.title,
      'completion',
      'xiaoyi',
      `🎉 ${lesson.title}：${lesson.steps.length} 关全部真的跑通了！`,
      'completion',
    )
    lessons.push({ lessonId: lesson.id, title: lesson.title, steps: lesson.steps.length, counts: {} })
  }

  for (const lessonId of EVENT_V3_LESSON_IDS) {
    const lesson = getEventV3Lesson(lessonId)
    if (!lesson) throw new Error(`Missing event lesson ${lessonId}`)
    add(lesson.id, lesson.title, 'opening', 'xiaoxiao', coachOpeningText(lesson.title, lesson.story), 'opening')
    lesson.steps.forEach((step, index) => {
      const coach = buildEventCoach(lesson, step, index)
      const task = coach.task ?? step.instruction
      add(lesson.id, lesson.title, 'task', 'xiaoxiao', task, `${step.id}/task`, step.id, index)
      if (coach.question) {
        add(
          lesson.id,
          lesson.title,
          coach.kind === 'create' ? 'creative' : 'question',
          'xiaoyi',
          coach.question,
          `${step.id}/${coach.kind === 'create' ? 'creative-question' : 'question'}`,
          step.id,
          index,
        )
      }
      coach.hints.forEach((hint, hintIndex) => {
        add(lesson.id, lesson.title, 'hint', 'xiaoxiao', hint, `${step.id}/hint-${hintIndex + 1}`, step.id, index)
      })
      if (step.creative?.prompt) {
        add(lesson.id, lesson.title, 'creative', 'xiaoyi', step.creative.prompt, `${step.id}/creative-prompt`, step.id, index)
      }
      if (step.errorLab) {
        const text = `预想：${step.errorLab.expected} 实际：${step.errorLab.actual} 现在把它修好吧。`
        add(lesson.id, lesson.title, 'error', 'xiaoxiao', text, `${step.id}/error-lab`, step.id, index)
      }
    })
    for (const [failure, diagnosis] of Object.entries(lesson.diagnoses)) {
      if (diagnosis) add(lesson.id, lesson.title, 'error', 'xiaoxiao', diagnosis, `diagnosis/${failure}`)
    }
    add(
      lesson.id,
      lesson.title,
      'completion',
      'xiaoyi',
      `🎉 ${lesson.title}：${lesson.steps.length} 关全部真的检查通过了！`,
      'completion',
    )
    lessons.push({ lessonId: lesson.id, title: lesson.title, steps: lesson.steps.length, counts: {} })
  }

  for (const lessonId of LAUNCH_V3_LESSON_IDS) {
    const lesson = getLaunchV3Lesson(lessonId)
    if (!lesson) throw new Error(`Missing launch lesson ${lessonId}`)
    add(lesson.id, lesson.title, 'opening', 'xiaoxiao', coachOpeningText(lesson.title, lesson.goal), 'opening')
    lesson.steps.forEach((step, index) => {
      const coach = buildLaunchCoach(lessonId, index)
      if (!coach) throw new Error(`Missing launch coach ${lessonId}/${step.id}`)
      add(lesson.id, lesson.title, 'task', 'xiaoxiao', coach.task ?? step.instruction, `${step.id}/task`, step.id, index)
      if (coach.question) {
        add(
          lesson.id,
          lesson.title,
          coach.kind === 'create' ? 'creative' : 'question',
          'xiaoyi',
          coach.question,
          `${step.id}/${coach.kind === 'create' ? 'creative-question' : 'question'}`,
          step.id,
          index,
        )
      }
      coach.hints.forEach((hint, hintIndex) => {
        add(lesson.id, lesson.title, 'hint', 'xiaoxiao', hint, `${step.id}/hint-${hintIndex + 1}`, step.id, index)
      })
      const practice = getPracticeStepFor(lessonId, step)
      if (practice) {
        add(lesson.id, lesson.title, 'question', 'xiaoyi', practice.question, `${step.id}/practice-question`, step.id, index)
        add(lesson.id, lesson.title, 'hint', 'xiaoxiao', practice.hint, `${step.id}/practice-hint`, step.id, index)
        add(lesson.id, lesson.title, 'completion', 'xiaoyi', practice.done, `${step.id}/practice-done`, step.id, index)
      }
      const mistake = getMistakeStep(lessonId, step.id)
      if (mistake) {
        add(lesson.id, lesson.title, 'question', 'xiaoyi', mistake.question, `${step.id}/mistake-question`, step.id, index)
        add(lesson.id, lesson.title, 'error', 'xiaoxiao', mistake.fix, `${step.id}/mistake-fix`, step.id, index)
        add(lesson.id, lesson.title, 'completion', 'xiaoyi', mistake.done, `${step.id}/mistake-done`, step.id, index)
      }
    })
    add(lesson.id, lesson.title, 'error', 'xiaoxiao', getFoundationLessonFeedback(lesson.id, 'retry'), 'retry')
    add(lesson.id, lesson.title, 'completion', 'xiaoyi', getFoundationLessonFeedback(lesson.id, 'progress'), 'completion')
    lessons.push({ lessonId: lesson.id, title: lesson.title, steps: lesson.steps.length, counts: {} })
  }

  // RELEASE-105 G1: every new story lesson comes from the shared registry, so
  // U1-rest/U2/U3/U4 all enter the same plan without per-unit hardcoding.
  for (const lesson of listStoryLessons()) {
    add(lesson.id, lesson.title, 'opening', 'xiaoxiao', coachOpeningText(lesson.title, lesson.story), 'opening')
    lesson.steps.forEach((step, index) => {
      add(lesson.id, lesson.title, 'task', 'xiaoxiao', step.instruction, `${step.id}/task`, step.id, index)
      step.hints.forEach((hint, hintIndex) => {
        add(lesson.id, lesson.title, 'hint', 'xiaoxiao', hint, `${step.id}/hint-${hintIndex + 1}`, step.id, index)
      })
      if (step.kind === 'review' && step.reflection) {
        add(lesson.id, lesson.title, 'question', 'xiaoyi', step.reflection.question, `${step.id}/question`, step.id, index)
      }
      if (step.kind === 'creative' && lesson.extension) {
        add(lesson.id, lesson.title, 'creative', 'xiaoyi', lesson.extension, `${step.id}/creative-prompt`, step.id, index)
      }
      if (step.kind === 'error') {
        add(lesson.id, lesson.title, 'error', 'xiaoxiao', step.instruction, `${step.id}/error-lab`, step.id, index)
      }
    })
    add(
      lesson.id,
      lesson.title,
      'completion',
      'xiaoyi',
      `🎉 ${lesson.title}：${lesson.steps.length} 关全部真的跑通了！`,
      'completion',
    )
    lessons.push({ lessonId: lesson.id, title: lesson.title, steps: lesson.steps.length, counts: {} })
  }

  for (const entry of entries) {
    const lesson = lessons.find((item) => item.lessonId === entry.lessonId)
    if (lesson) lesson.counts[entry.category] = (lesson.counts[entry.category] ?? 0) + 1
  }

  return {
    entries,
    lessons,
    steps: lessons.reduce((sum, lesson) => sum + lesson.steps, 0),
  }
}
