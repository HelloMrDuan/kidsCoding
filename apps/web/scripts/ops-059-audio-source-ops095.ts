/**
 * OPS-095 opt-in supplement to the OPS-059 static-audio plan.
 *
 * Single source of truth: every entry is produced by calling the same registry,
 * derivation and coach/slot data the runtime controls render (practice registry +
 * selectPracticeRunner, grid/eventPracticeLesson, story/dialoguePracticeLesson,
 * practiceHintCoachFor, u4PracticeLesson, projectAsPracticeExercise, U4_LESSONS,
 * G1_U1_L01/L02_STORY_LESSON + storyCompletionText, FOREST_WORKSPACE_CONTRACT).
 * No text is copied from evidence inventories and there is no parallel data table.
 * Run feedback (grid-v3-stage / event-v3-stage teaching feedback after a finished run)
 * is enumerated by calling the very pure builders the stages render
 * (gridTeachingFeedback / eventTeachingFeedback) over the finite inputs: starter
 * programs, authored solutions / counterExamples, every goal / role choice, and (in
 * classroom mode only; practice renders no prediction bar) every prediction choice.
 * Feedback that depends on the child's arbitrary program is not enumerable and stays out.
 *
 * Ongoing coverage (prevents recurrence):
 * - ops-059-audio-source-ops095.test.ts asserts this enumerator visits every
 *   registered practice exercise, unit project, G2-U4 lesson, G1-U1 slot lesson and
 *   the Studio forest contract, so a newly registered course/exercise fails the test
 *   until it is enumerated here (or explicitly recorded as having no voice control).
 * - `node scripts/ops-059-generate-audio.mjs --plan=ops-095 --coverage-report[=<file>]`
 *   is read-only and lists composed-plan entries whose speaker+text has no recording
 *   in the current coach-audio index, grouped by family.
 * - The recorded part of this supplement (ops-059-audio-source-ops095-recorded.json)
 *   is folded into the default plan, so the existing "all generated and on disk" test
 *   in coach-audio.test.ts enforces its presence; the unrecorded rest stays opt-in.
 *   When the enumerator runs against a builder that already holds those keys, each
 *   attempt is reported in keyCollisions / collidedEntries rather than dropped silently.
 */
import { toGridBlocks, type GridLesson, type GridLessonStep } from '@/content/curriculum/g0-u1-grid-lessons'
import { toEventScripts, type EventLesson, type EventLessonStep } from '@/content/curriculum/g0-u2-event-lessons'
import { G1_U1_L01_STORY_LESSON, G1_U1_L02_STORY_LESSON } from '@/content/curriculum/g1-u1-story-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { checkEventGoal } from '@/features/lessons/event/event-engine'
import type { EventActorPrograms } from '@/features/lessons/event-v3/event-v3-draft'
import { eventFeedbackVoice, eventTeachingFeedback } from '@/features/lessons/event-v3/event-v3-feedback'
import { EVENT_V3_LESSON_IDS, getEventV3Lesson } from '@/features/lessons/event-v3/event-v3-lessons'
import { eventStepGoal, eventStepScripts } from '@/features/lessons/event-v3/event-v3-run-adapter'
import { FOREST_WORKSPACE_CONTRACT } from '@/features/lessons/forest-hello/forest-hello-contract'
import { U4_LESSONS } from '@/features/lessons/g2-u4/lessons'
import type { U4LessonSpec } from '@/features/lessons/g2-u4/shared/types'
import { runGridProgram } from '@/features/lessons/grid/grid-engine'
import { stepLevel } from '@/features/lessons/grid/grid-lab'
import { gridStarterProgram } from '@/features/lessons/grid-v3/grid-v3-draft'
import { gridFeedbackVoice, gridTeachingFeedback } from '@/features/lessons/grid-v3/grid-v3-feedback'
import { GRID_V3_LESSON_IDS, getGridV3Lesson } from '@/features/lessons/grid-v3/grid-v3-lessons'
import { storyCompletionText } from '@/features/lessons/story/story-model'
import { speakableText } from '@/features/lessons/voice/speakable-text'
import { u4PracticeLesson } from '@/features/practice/g2-u4-practice'
import type { PracticeExercise } from '@/features/practice/practice-model'
import { listPracticeLessons, listUnitPracticeProjects } from '@/features/practice/practice-registry'
import { selectPracticeRunner } from '@/features/practice/practice-runner-select'
import { eventPracticeLesson, gridPracticeLesson, practiceHintCoachFor } from '@/features/practice/practice-v3'
import { dialoguePracticeLesson } from '@/features/practice/practice-v3-dialogue'
import { storyPracticeLesson } from '@/features/practice/practice-v3-story'
import { projectAsPracticeExercise } from '@/features/practice/unit-project-exercise'

import { emitEventLesson, emitGridLesson, type AddEntry, type AudioSourceEntry, type PlanBuilder } from './ops-059-audio-source-core'

export const OPS095_FAMILIES = [
  'practice-grid',
  'practice-event',
  'practice-story',
  'practice-dialogue',
  'practice-u4',
  'project-grid',
  'project-event',
  'project-story',
  'project-dialogue',
  'project-u4',
  'g2-u4-course',
  'g1-u1-slot',
  'studio-forest',
  'feedback-course-grid',
  'feedback-course-event',
  'feedback-practice-grid',
  'feedback-practice-event',
  'feedback-project-grid',
  'feedback-project-event',
] as const

export type Ops095Family = (typeof OPS095_FAMILIES)[number]

export type Ops095VisitSource = 'practice-exercise' | 'unit-project' | 'g2-u4-lesson' | 'g1-u1-slot-lesson' | 'studio-contract'

export type Ops095Visit = {
  source: Ops095VisitSource
  id: string
  /** Runner chosen by selectPracticeRunner (practice/project only). */
  runner: string | null
  family: Ops095Family | null
  /** Entries this visit added to the plan. */
  emitted: number
  /** Why nothing was emitted (no voice control in that runner, or not yet enumerated). */
  note?: string
}

export type Ops095FeedbackStats = {
  gridRuns: number
  eventChecks: number
  /** Finite inputs whose finished-run feedback renders a read-aloud control (success / error). */
  voicedInputs: number
  /** Finite inputs whose feedback is a warning (no read-aloud control). */
  silentInputs: number
  /** Feedback entries added to the plan (one per distinct speaker+text per family). */
  emitted: number
  /** Voiced inputs repeating a speaker+text already emitted in the same family (skipped). */
  duplicateInFamily: number
  /** Emitted entries whose speaker+text was already planned earlier (the generator dedupes the clip). */
  sharedWithEarlierEntries: number
  /** Already-planned speaker+text recorded under another category (prosody may differ; must stay empty). */
  prosodyConflicts: string[]
  errors: string[]
}

export type Ops095Result = {
  visits: Ops095Visit[]
  /** Supplement keys that were already taken (exactly the keys the builder was pre-seeded with that the supplement produces). */
  keyCollisions: string[]
  /** The entry each collision would have added (same normalization and family stamp as add()). */
  collidedEntries: AudioSourceEntry[]
  feedback: Ops095FeedbackStats
}

/** Runners whose rendered UI has no ReadAloud / StepCoachCard control at all. */
const SILENT_RUNNERS: Record<string, string> = {
  StoryPracticeRunner: 'story-practice-runner.tsx renders no read-aloud control',
  SharedStoryPracticeRunner: 'g1-story-practice-runner.tsx renders no read-aloud control',
  G3PracticeRunner: 'g3-practice-runner.tsx renders no read-aloud control',
  G2GoldenPracticeRunner: 'g2-golden-practice-runner.tsx renders no read-aloud control',
  ScratchPracticeRunner: 'scratch-practice-runner.tsx renders no read-aloud control',
}

const WORKSPACE_DEFERRED =
  'WorkspacePracticeRunner builds its LessonWorkspace contract inside workspace-practice-runner.tsx (ws-read-hint-N); ' +
  'not in the OPS-095 inventory families, not enumerated yet'

function emitU4Lesson(add: AddEntry, lesson: U4LessonSpec, lessonKey: string) {
  // scratch-course-page.tsx: <StepCoachCard coach={{ kind, task, question, hints }} audioKeyPrefix={`${slug}/${level.id}`} />
  lesson.levels.forEach((level, index) => {
    if (level.question) {
      const create = level.kind === 'create'
      add(lessonKey, lesson.title, create ? 'creative' : 'question', 'xiaoyi', level.question, `${level.id}/${create ? 'creative-question' : 'question'}`, level.id, index)
    }
    level.hints.forEach((hint, hintIndex) => {
      add(lessonKey, lesson.title, 'hint', 'xiaoxiao', hint, `${level.id}/hint-${hintIndex + 1}`, level.id, index)
    })
  })
}

type G1U1SlotLesson = typeof G1_U1_L01_STORY_LESSON

function emitG1U1SlotLesson(add: AddEntry, lesson: G1U1SlotLesson) {
  // g1-u1-l01-slot.tsx / g1-u1-l02-slot.tsx classroom controls.
  lesson.steps.forEach((step, index) => {
    add(lesson.id, lesson.title, 'task', 'xiaoxiao', step.instruction, `${step.id}/task`, step.id, index)
    if (step.predict) add(lesson.id, lesson.title, 'question', 'xiaoyi', step.predict, `${step.id}/predict`, step.id, index)
    if (step.creative?.prompt) {
      add(lesson.id, lesson.title, 'creative', 'xiaoyi', step.creative.prompt, `${step.id}/creative-prompt`, step.id, index)
    }
    if (step.kind === 'review' && lesson.reflection?.question) {
      add(lesson.id, lesson.title, 'question', 'xiaoyi', lesson.reflection.question, `${step.id}/question`, step.id, index)
    }
  })
  // The slots inline `🎉 ${title}：${n} 关全部真的跑通了！`; storyCompletionText returns the identical string.
  add(lesson.id, lesson.title, 'completion', 'xiaoyi', storyCompletionText(lesson as unknown as Parameters<typeof storyCompletionText>[0]), 'completion')
}

type FeedbackWhere = 'course' | 'practice' | 'project'
type GridProgramInput = { label: string; blocks: ProgramBlock[] }
type EventProgramInput = { label: string; programs: Record<string, ProgramBlock[]> | null }

/**
 * grid-v3-stage / event-v3-stage finished-run feedback over the finite inputs.
 * Only success / error render a read-aloud control (no audioKey; runtime resolves by
 * speaker + text): success -> xiaoyi/completion, error -> xiaoxiao/error
 * (gridFeedbackVoice / eventFeedbackVoice). Plan keys are
 * `${lessonId}/${stepId}/feedback/<program>/<goal|target>/<guess>`. Like the other
 * families, each family keeps its own occurrence of a speaker+text (deduped within the
 * family only); identical clips across families are deduped by the generator's hash.
 */
function appendRunFeedback(builder: PlanBuilder, add: AddEntry): Ops095FeedbackStats {
  const stats: Ops095FeedbackStats = { gridRuns: 0, eventChecks: 0, voicedInputs: 0, silentInputs: 0, emitted: 0, duplicateInFamily: 0, sharedWithEarlierEntries: 0, prosodyConflicts: [], errors: [] }
  // speaker+text -> category of its first planned entry (what findCoachAudio's text lookup returns).
  const planned = new Map<string, string>()
  for (const entry of builder.entries) {
    const roleText = `${entry.speaker}\u0000${entry.text}`
    if (!planned.has(roleText)) planned.set(roleText, entry.category)
  }
  const seenInFamily = new Map<string, Set<string>>()
  const emit = (
    lesson: { id: string; title: string },
    stepId: string,
    stepIndex: number,
    suffix: string,
    feedback: { tone: string; text: string },
    voice: { speaker: 'xiaoyi' | 'xiaoxiao'; category: 'completion' | 'error' } | null,
  ) => {
    if (!voice) {
      stats.silentInputs += 1
      return
    }
    stats.voicedInputs += 1
    const text = speakableText(feedback.text)
    if (!text) return
    const roleText = `${voice.speaker}\u0000${text}`
    const family = builder.family ?? ''
    const seen = seenInFamily.get(family) ?? new Set<string>()
    seenInFamily.set(family, seen)
    if (seen.has(roleText)) {
      stats.duplicateInFamily += 1
      return
    }
    seen.add(roleText)
    const existing = planned.get(roleText)
    if (existing === undefined) planned.set(roleText, voice.category)
    else {
      stats.sharedWithEarlierEntries += 1
      if (existing !== voice.category) stats.prosodyConflicts.push(`${lesson.id}/${suffix}: planned as ${existing}, runtime ${voice.category}`)
    }
    const before = builder.entries.length
    add(lesson.id, lesson.title, voice.category, voice.speaker, feedback.text, suffix, stepId, stepIndex)
    stats.emitted += builder.entries.length - before
  }
  const withFamily = (family: Ops095Family, run: () => void) => {
    const previous = builder.family
    builder.family = family
    try {
      run()
    } finally {
      builder.family = previous
    }
  }
  // Practice / unit-project mode renders no prediction bar, so the guess stays null there.
  const guessesFor = (where: FeedbackWhere, count: number): Array<number | null> =>
    where === 'course' ? [null, ...Array.from({ length: count }, (_, i) => i)] : [null]

  function gridLesson(lesson: GridLesson, programsFor: (step: GridLessonStep) => GridProgramInput[], where: FeedbackWhere) {
    withFamily(`feedback-${where}-grid` as Ops095Family, () => {
      lesson.steps.forEach((step, stepIndex) => {
        const goals = step.creative?.goalChoices ?? [undefined]
        goals.forEach((goal, goalIndex) => {
          const level = stepLevel(step, goal ? { creative: { [step.id]: { goal } } } : {})
          for (const { label, blocks } of programsFor(step)) {
            let run: ReturnType<typeof runGridProgram>
            try {
              run = runGridProgram(level, blocks)
              stats.gridRuns += 1
            } catch (error) {
              stats.errors.push(`${lesson.id}/${step.id} ${label}: ${String(error)}`)
              continue
            }
            for (const guess of guessesFor(where, step.predictChoices?.length ?? 0)) {
              // observedHere=false only turns a pass into a silent warning; failures are identical.
              const feedback = gridTeachingFeedback({ diagnoses: lesson.diagnoses, step, run, blocks, guess, observedHere: true, actor: step.level.actor })
              const suffix = `${step.id}/feedback/${label}/goal-${goal ? goalIndex : 'none'}/guess-${guess ?? 'none'}`
              emit(lesson, step.id, stepIndex, suffix, feedback, gridFeedbackVoice(feedback.tone))
            }
          }
        })
      })
    })
  }

  function eventLesson(lesson: EventLesson, programsFor: (step: EventLessonStep) => EventProgramInput[], where: FeedbackWhere) {
    withFamily(`feedback-${where}-event` as Ops095Family, () => {
      lesson.steps.forEach((step, stepIndex) => {
        const targets = step.creative?.choices ?? [undefined]
        targets.forEach((target, targetIndex) => {
          const { goal, checkPlan } = eventStepGoal(step, target)
          for (const { label, programs } of programsFor(step)) {
            let check: ReturnType<typeof checkEventGoal>
            try {
              const scripts = eventStepScripts(step, { programs: programs ? { [step.id]: programs as EventActorPrograms } : {} })
              check = checkEventGoal(step.level, scripts, goal.expectations, goal.probes)
              stats.eventChecks += 1
            } catch (error) {
              stats.errors.push(`${lesson.id}/${step.id} ${label}: ${String(error)}`)
              continue
            }
            for (const guess of guessesFor(where, step.predictChoices?.length ?? 0)) {
              const feedback = eventTeachingFeedback({ lesson, step, check, checkPlan, guess, observedHere: true })
              const suffix = `${step.id}/feedback/${label}/target-${target ? targetIndex : 'none'}/guess-${guess ?? 'none'}`
              emit(lesson, step.id, stepIndex, suffix, feedback, eventFeedbackVoice(feedback.tone))
            }
          }
        })
      })
    })
  }

  for (const lessonId of GRID_V3_LESSON_IDS) {
    const lesson = getGridV3Lesson(lessonId)
    if (!lesson) throw new Error(`Missing grid lesson ${lessonId}`)
    gridLesson(lesson, (step) => [
      { label: 'starter', blocks: gridStarterProgram(step) },
      ...step.solutions.map((program, i) => ({ label: `solution${i}`, blocks: toGridBlocks(program) })),
      ...step.counterExamples.map((item, i) => ({ label: `counter${i}`, blocks: toGridBlocks(item.program) })),
    ], 'course')
  }
  for (const lessonId of EVENT_V3_LESSON_IDS) {
    const lesson = getEventV3Lesson(lessonId)
    if (!lesson) throw new Error(`Missing event lesson ${lessonId}`)
    eventLesson(lesson, (step) => [
      { label: 'starter', programs: null },
      ...step.solutions.map((spec, i) => ({ label: `solution${i}`, programs: toEventScripts(spec) })),
      ...step.counterExamples.map((item, i) => ({ label: `counter${i}`, programs: toEventScripts(item.scripts) })),
    ], 'course')
  }
  const exercise = (raw: PracticeExercise, project: boolean) => {
    const choice = selectPracticeRunner(raw, project)
    const where: FeedbackWhere = project ? 'project' : 'practice'
    if (choice.runner === 'GridPracticeRunner') {
      const ex = choice.exercise
      gridLesson(gridPracticeLesson(ex), () => [
        { label: 'starter', blocks: ex.starterBlocks ?? [] },
        ...(ex.solutions ?? []).map((blocks, i) => ({ label: `solution${i}`, blocks })),
        ...(ex.counterExamples ?? []).map((item, i) => ({ label: `counter${i}`, blocks: item.program })),
      ], where)
    } else if (choice.runner === 'EventPracticeRunner') {
      const ex = choice.exercise
      eventLesson(eventPracticeLesson(ex), () => [
        { label: 'starter', programs: null },
        ...(ex.solutions ?? []).map((spec, i) => ({ label: `solution${i}`, programs: toEventScripts(spec) })),
        ...(ex.counterExamples ?? []).map((item, i) => ({ label: `counter${i}`, programs: toEventScripts(item.scripts) })),
      ], where)
    }
  }
  for (const level of listPracticeLessons()) for (const item of level.exercises) exercise(item, false)
  for (const project of listUnitPracticeProjects()) exercise(projectAsPracticeExercise(project), true)
  return stats
}

export function appendOps095Supplement(builder: PlanBuilder): Ops095Result {
  const visits: Ops095Visit[] = []
  const keyCollisions: string[] = []
  const collidedEntries: AudioSourceEntry[] = []
  const add: AddEntry = (lessonId, lessonTitle, category, speaker, text, suffix, stepId, stepIndex) => {
    const key = `${lessonId}/${suffix}`
    if (builder.seenKeys.has(key)) {
      keyCollisions.push(key)
      const entry: AudioSourceEntry = { audioKey: key, lessonId, lessonTitle, stepId, stepIndex, category, speaker, text: speakableText(text) }
      if (builder.family) entry.family = builder.family
      collidedEntries.push(entry)
      return
    }
    builder.add(lessonId, lessonTitle, category, speaker, text, suffix, stepId, stepIndex)
  }
  const lessonSummary = (lessonId: string, title: string, steps: number) => {
    if (!builder.lessons.some((item) => item.lessonId === lessonId)) builder.lessons.push({ lessonId, title, steps, counts: {} })
  }
  const track = (visit: Omit<Ops095Visit, 'emitted'>, run: () => void) => {
    const before = builder.entries.length
    const previous = builder.family
    builder.family = visit.family
    try {
      run()
    } finally {
      builder.family = previous
    }
    visits.push({ ...visit, emitted: builder.entries.length - before })
  }

  function emitExercise(source: 'practice-exercise' | 'unit-project', id: string, exercise: PracticeExercise, project: boolean) {
    const prefix = project ? 'project' : 'practice'
    const fam = (kind: string) => `${prefix}-${kind}` as Ops095Family
    const choice = selectPracticeRunner(exercise, project)
    const runner = choice.runner
    if (choice.runner === 'GridPracticeRunner') {
      const lesson = gridPracticeLesson(choice.exercise)
      track({ source, id, runner, family: fam('grid') }, () => emitGridLesson(add, lesson, { completion: false }))
      lessonSummary(lesson.id, lesson.title, lesson.steps.length)
      return
    }
    if (choice.runner === 'EventPracticeRunner') {
      const lesson = eventPracticeLesson(choice.exercise)
      track({ source, id, runner, family: fam('event') }, () => emitEventLesson(add, lesson, { completion: false }))
      lessonSummary(lesson.id, lesson.title, lesson.steps.length)
      return
    }
    if (choice.runner === 'StoryV3PracticeRunner') {
      // practice-v3-workspace.tsx: dialogue lesson wins, else the story lesson; both get PracticeHintCoachCard.
      const dialogue = dialoguePracticeLesson(choice.exercise)
      const lesson = dialogue ?? storyPracticeLesson(choice.exercise)
      if (!lesson) {
        track({ source, id, runner, family: null, note: 'practice-v3-workspace renders "依赖的课堂关卡还没有集成" (no voice control)' }, () => {})
        return
      }
      const hints = practiceHintCoachFor(choice.exercise).hints
      track({ source, id, runner, family: fam(dialogue ? 'dialogue' : 'story') }, () => {
        lesson.steps.forEach((step, index) => {
          // story-lesson-slot.tsx / g1-u1-l02-slot.tsx: story-read-task / g1-u1-l02-read-task.
          add(lesson.id, lesson.title, 'task', 'xiaoxiao', step.instruction, `${step.id}/task`, step.id, index)
        })
        // PracticeHintCoachCard → StepCoachCard without audioKeyPrefix: no runtime key, text lookup only.
        hints.forEach((hint, hintIndex) => {
          add(lesson.id, lesson.title, 'hint', 'xiaoxiao', hint, `practice-hint-coach/hint-${hintIndex + 1}`)
        })
      })
      lessonSummary(lesson.id, lesson.title, lesson.steps.length)
      return
    }
    if (choice.runner === 'U4PracticeRunner') {
      const lesson = u4PracticeLesson(choice.exercise)
      // u4PracticeLesson gives basic/advanced/creative (and the unit project) the same
      // slug `${slug}-practice` and level id 'practice', so the runtime audioKey is shared;
      // the plan key is kind-qualified to stay unique and the runtime resolves by text.
      const lessonKey = `${lesson.slug}~${project ? 'project' : choice.exercise.kind}`
      track({ source, id, runner, family: fam('u4') }, () => emitU4Lesson(add, lesson, lessonKey))
      lessonSummary(lessonKey, lesson.title, lesson.levels.length)
      return
    }
    if (choice.runner === 'WorkspacePracticeRunner') {
      track({ source, id, runner, family: null, note: WORKSPACE_DEFERRED }, () => {})
      return
    }
    if (choice.runner && SILENT_RUNNERS[choice.runner]) {
      track({ source, id, runner, family: null, note: SILENT_RUNNERS[choice.runner] }, () => {})
      return
    }
    track({ source, id, runner: runner ?? null, family: null, note: 'selectPracticeRunner returned no runner' }, () => {})
  }

  for (const level of listPracticeLessons()) {
    for (const exercise of level.exercises) emitExercise('practice-exercise', exercise.id, exercise, false)
  }
  for (const project of listUnitPracticeProjects()) {
    emitExercise('unit-project', project.id, projectAsPracticeExercise(project), true)
  }

  for (const lesson of U4_LESSONS) {
    track({ source: 'g2-u4-lesson', id: lesson.id, runner: null, family: 'g2-u4-course' }, () => emitU4Lesson(add, lesson, lesson.slug))
    lessonSummary(lesson.slug, lesson.title, lesson.levels.length)
  }

  for (const lesson of [G1_U1_L01_STORY_LESSON, G1_U1_L02_STORY_LESSON]) {
    track({ source: 'g1-u1-slot-lesson', id: lesson.id, runner: null, family: 'g1-u1-slot' }, () => emitG1U1SlotLesson(add, lesson))
    lessonSummary(lesson.id, lesson.title, lesson.steps.length)
  }

  {
    // lesson-workspace.tsx: structuredHints win over hints; key `${contract.lessonId}/hint-N`, default speaker.
    const contract = FOREST_WORKSPACE_CONTRACT
    const hints = contract.structuredHints && contract.structuredHints.length > 0
      ? contract.structuredHints.map((hint) => hint.text)
      : contract.hints
    track({ source: 'studio-contract', id: contract.lessonId, runner: null, family: 'studio-forest' }, () => {
      hints.forEach((hint, index) => add(contract.lessonId, contract.title, 'hint', 'xiaoxiao', hint, `hint-${index + 1}`))
    })
    lessonSummary(contract.lessonId, contract.title, 0)
  }

  // Run feedback last, so every entry above keeps its position and key.
  const feedback = appendRunFeedback(builder, add)

  return { visits, keyCollisions, collidedEntries, feedback }
}
