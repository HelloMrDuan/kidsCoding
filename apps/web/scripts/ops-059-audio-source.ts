/**
 * OPS-059: build the complete static-audio work list from the real curriculum.
 *
 * This file is deliberately data-only (no React, no browser globals). The batch
 * generator loads it with Vite SSR; a Vitest guard imports the same function, so
 * coverage cannot drift from what the product actually teaches.
 *
 * OPS-095: `buildAudioSourcePlan()` is the original OPS-059 plan (unchanged prefix)
 * followed by the OPS-095 supplement occurrences that have an approved recording,
 * selected by audioKey from ops-059-audio-source-ops095-recorded.json (keys and
 * hashes only; the text still comes from appendOps095Supplement). The remaining,
 * unrecorded supplement occurrences stay opt-in:
 * `buildAudioSourcePlan({ include: ['ops-095'] })` appends them after the default plan.
 */
import { getMistakeStep } from '@/content/curriculum/mistake-steps'
import { getPracticeStepFor } from '@/content/curriculum/practice-steps'
import { getFoundationLessonFeedback } from '@/features/lessons/foundation-lesson-feedback'
import { EVENT_V3_LESSON_IDS, getEventV3Lesson } from '@/features/lessons/event-v3/event-v3-lessons'
import { GRID_V3_LESSON_IDS, getGridV3Lesson } from '@/features/lessons/grid-v3/grid-v3-lessons'
import { buildLaunchCoach } from '@/features/lessons/launch-v3/launch-v3-coach'
import { getLaunchV3Lesson, LAUNCH_V3_LESSON_IDS } from '@/features/lessons/launch-v3/launch-v3-lessons'
import { storyCompletionText } from '@/features/lessons/story/story-model'
import { listStoryLessons } from '@/features/lessons/story/story-registry'
import { coachOpeningText } from '@/features/lessons/voice/coach-opening'
import { P0_U2_L01_VOICE } from '@/features/python-lab/p0-u2-l01-voice'

import { createPlanBuilder, emitEventLesson, emitGridLesson, finishPlan, type AudioSourcePlan, type PlanBuilder } from './ops-059-audio-source-core'
import { appendOps095Supplement } from './ops-059-audio-source-ops095'
import ops095Recorded from './ops-059-audio-source-ops095-recorded.json'
import { appendOps097WorkspaceHints } from './ops-059-audio-source-ops097'
import ops097Recorded from './ops-059-audio-source-ops097-recorded.json'
import { enumerateOps098Feedback } from './ops-059-audio-source-ops098'
import ops098Recorded from './ops-059-audio-source-ops098-recorded.json'
import { enumerateOps099StoryHints } from './ops-059-audio-source-ops099'
import ops099Recorded from './ops-059-audio-source-ops099-recorded.json'
import { appendOps102Lessons, enumerateOps102CoachAudio } from './ops-059-audio-source-ops102'
import ops102Recorded from './ops-059-audio-source-ops102-recorded.json'

export type { AudioSourceEntry, AudioSourcePlan, CoachAudioCategory, CoachSpeakerId } from './ops-059-audio-source-core'

export type AudioSourcePlanOptions = {
  /** Opt-in: preview unrecorded feedback or the OPS-097 workspace hints. */
  include?: ReadonlyArray<'ops-095' | 'ops-097' | 'ops-098' | 'ops-099' | 'ops-102'>
}

/** audioKeys of the OPS-095 supplement occurrences whose recording is approved and on disk. */
const OPS095_RECORDED_KEYS: ReadonlySet<string> = new Set(ops095Recorded.entries.map((entry) => entry.audioKey))

function appendP0U2L01Classroom({ add, lessons }: PlanBuilder) {
  const lessonId = 'P0-U2-L01'
  const title = '判断今天穿什么'
  const { opening, tasks } = P0_U2_L01_VOICE
  const { task } = tasks[0]

  add(lessonId, title, 'opening', opening.speaker, opening.text, opening.audioKey.slice(lessonId.length + 1))
  add(lessonId, title, 'task', task.speaker, task.text, task.audioKey.slice(lessonId.length + 1), 'task-1', 0)
  lessons.push({ lessonId, title, steps: 1, counts: {} })
}

export function buildAudioSourcePlan(options: AudioSourcePlanOptions = {}): AudioSourcePlan {
  const builder = createPlanBuilder()
  const { add, lessons } = builder

  for (const lessonId of GRID_V3_LESSON_IDS) {
    const lesson = getGridV3Lesson(lessonId)
    if (!lesson) throw new Error(`Missing grid lesson ${lessonId}`)
    emitGridLesson(add, lesson, { completion: true })
    lessons.push({ lessonId: lesson.id, title: lesson.title, steps: lesson.steps.length, counts: {} })
  }

  for (const lessonId of EVENT_V3_LESSON_IDS) {
    const lesson = getEventV3Lesson(lessonId)
    if (!lesson) throw new Error(`Missing event lesson ${lessonId}`)
    emitEventLesson(add, lesson, { completion: true })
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
      storyCompletionText(lesson),
      'completion',
    )
    lessons.push({ lessonId: lesson.id, title: lesson.title, steps: lesson.steps.length, counts: {} })
  }

  // OPS-095: the supplement is always enumerated from the runtime sources; only the
  // occurrences with an approved recording join the default plan, after the unchanged
  // OPS-059 prefix and in enumeration order. The rest stays opt-in (appended last).
  const baseEntries = builder.entries.length
  const baseLessons = builder.lessons.length
  appendOps095Supplement(builder)
  const supplement = builder.entries.slice(baseEntries)
  const recorded = supplement.filter((entry) => OPS095_RECORDED_KEYS.has(entry.audioKey))
  if (recorded.length !== OPS095_RECORDED_KEYS.size) {
    const found = new Set(recorded.map((entry) => entry.audioKey))
    const missing = [...OPS095_RECORDED_KEYS].filter((key) => !found.has(key))
    throw new Error(`OPS-095 recorded keys not produced by the supplement: ${missing.join(', ')}`)
  }
  const optIn = supplement.filter((entry) => !OPS095_RECORDED_KEYS.has(entry.audioKey))
  const composed = !!options.include?.includes('ops-095')
  const hintStart = builder.entries.length
  appendOps097WorkspaceHints(builder)
  const workspaceHints = builder.entries.slice(hintStart)
  const followUpKeys = new Set(ops097Recorded.entries.map((entry) => entry.audioKey))
  const followUp = [...optIn, ...workspaceHints].filter((entry) => followUpKeys.has(entry.audioKey))
  if (followUp.length !== followUpKeys.size) throw new Error('OPS-097 recorded keys do not match the current plan')
  const pending = [...(composed ? optIn : []), ...(options.include?.includes('ops-097') ? workspaceHints : [])]
    .filter((entry) => !followUpKeys.has(entry.audioKey))
  const dynamicKeys = new Set(ops098Recorded.entries.map((entry) => entry.audioKey))
  const dynamicFeedback = enumerateOps098Feedback()
  const dynamicRecorded = dynamicFeedback.filter((entry) => dynamicKeys.has(entry.audioKey))
  if (dynamicRecorded.length !== dynamicKeys.size) throw new Error('OPS-098 recorded feedback does not match the current plan')
  const pendingDynamic = options.include?.includes('ops-098')
    ? dynamicFeedback.filter((entry) => !dynamicKeys.has(entry.audioKey)) : []
  const hintKeys = new Set((ops099Recorded.entries as { audioKey: string }[]).map((entry) => entry.audioKey))
  const storyHints = enumerateOps099StoryHints()
  const hintRecorded = storyHints.filter((entry) => hintKeys.has(entry.audioKey))
  if (hintRecorded.length !== hintKeys.size) throw new Error('OPS-099 recorded hints do not match the current plan')
  const pendingHints = options.include?.includes('ops-099')
    ? storyHints.filter((entry) => !hintKeys.has(entry.audioKey)) : []
  const ops102Keys = new Set((ops102Recorded.entries as { audioKey: string }[]).map((entry) => entry.audioKey))
  const ops102All = enumerateOps102CoachAudio()
  const ops102RecordedEntries = ops102All.filter((entry) => ops102Keys.has(entry.audioKey))
  if (ops102RecordedEntries.length !== ops102Keys.size) throw new Error('OPS-102 recorded entries do not match the frozen manifest')
  appendOps102Lessons(builder)
  const pendingOps102 = options.include?.includes('ops-102')
    ? ops102All.filter((entry) => !ops102Keys.has(entry.audioKey)) : []
  const classroomStart = builder.entries.length
  appendP0U2L01Classroom(builder)
  const classroomEntries = builder.entries.slice(classroomStart)
  const entries = [...builder.entries.slice(0, baseEntries), ...recorded, ...followUp, ...dynamicRecorded, ...hintRecorded, ...ops102RecordedEntries, ...classroomEntries, ...pending, ...pendingDynamic, ...pendingHints, ...pendingOps102]
  const planned = new Set(entries.map((entry) => entry.lessonId))
  const planLessons = builder.lessons
    .filter((lesson, index) => composed || index < baseLessons || planned.has(lesson.lessonId))
    .map((lesson) => ({ ...lesson, counts: {} }))

  return finishPlan({ ...builder, entries, lessons: planLessons })
}
