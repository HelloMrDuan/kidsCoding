/**
 * OPS-059 / OPS-095: shared plan-building core.
 *
 * Both the default OPS-059 plan (ops-059-audio-source.ts) and the opt-in OPS-095
 * supplement (ops-059-audio-source-ops095.ts) push entries through the same
 * `add()` rules: speakableText normalization, empty text skipped, first key wins.
 * The grid / event per-lesson emitters are the exact loop bodies the default plan
 * has always used, moved here unchanged so the practice-derived single-step
 * lessons are enumerated by the same code path the classroom lessons use.
 */
import { buildEventCoach } from '@/features/lessons/event-v3/event-v3-coach'
import { buildGridCoach } from '@/features/lessons/grid-v3/grid-v3-coach'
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
  /** OPS-095 supplement only: which runtime family produced the entry. Absent on default entries. */
  family?: string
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

export type AddEntry = (
  lessonId: string,
  lessonTitle: string,
  category: CoachAudioCategory,
  speaker: CoachSpeakerId,
  text: string,
  suffix: string,
  stepId?: string,
  stepIndex?: number,
) => void

export type PlanBuilder = {
  add: AddEntry
  entries: AudioSourceEntry[]
  lessons: AudioSourcePlan['lessons']
  /** Keys already taken (shared across default + supplement so first key wins). */
  seenKeys: Set<string>
  /** Family stamped on entries added while set; default plan never sets it. */
  family: string | null
}

function normalize(text: string): string {
  return speakableText(text)
}

export function createPlanBuilder(): PlanBuilder {
  const builder: PlanBuilder = {
    entries: [],
    lessons: [],
    seenKeys: new Set<string>(),
    family: null,
    add(lessonId, lessonTitle, category, speaker, text, suffix, stepId, stepIndex) {
      const normalized = normalize(text)
      if (!normalized) return
      const audioKey = `${lessonId}/${suffix}`
      if (builder.seenKeys.has(audioKey)) return
      builder.seenKeys.add(audioKey)
      const entry: AudioSourceEntry = { audioKey, lessonId, lessonTitle, stepId, stepIndex, category, speaker, text: normalized }
      if (builder.family) entry.family = builder.family
      builder.entries.push(entry)
    },
  }
  return builder
}

export function finishPlan(builder: PlanBuilder): AudioSourcePlan {
  const { entries, lessons } = builder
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

export type GridLessonLike = Parameters<typeof buildGridCoach>[0]
export type EventLessonLike = Parameters<typeof buildEventCoach>[0]

/**
 * Grid V3 lesson: opening, per-step task / question / hints / creative prompt /
 * error lab, diagnoses, completion. `completion: false` mirrors practice mode,
 * where grid-v3-stage never renders the whole-lesson completion card.
 */
export function emitGridLesson(add: AddEntry, lesson: GridLessonLike, options: { completion: boolean }) {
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
  if (options.completion) {
    add(
      lesson.id,
      lesson.title,
      'completion',
      'xiaoyi',
      `🎉 ${lesson.title}：${lesson.steps.length} 关全部真的跑通了！`,
      'completion',
    )
  }
}

/** Event V3 lesson: same structure as grid; `completion: false` mirrors practice mode in event-v3-stage. */
export function emitEventLesson(add: AddEntry, lesson: EventLessonLike, options: { completion: boolean }) {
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
  if (options.completion) {
    add(
      lesson.id,
      lesson.title,
      'completion',
      'xiaoyi',
      `🎉 ${lesson.title}：${lesson.steps.length} 关全部真的检查通过了！`,
      'completion',
    )
  }
}
