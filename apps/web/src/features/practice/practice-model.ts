/**
 * 课后练习与单元项目的数据合同。
 *
 * 课后练习不是课堂关卡的第二套运行时：基础 / 进阶由现有网格、事件、
 * 故事、Scratch 引擎真实执行；创作只自动验证客观必要能力，审美与同伴
 * 反馈保持人工开放。练习进度、草稿和作品都使用独立键，不写课程进度。
 */
import type { EventGoal, EventScriptsSpec } from '@/content/curriculum/g0-u2-event-lessons'
import type { GridLessonStep } from '@/content/curriculum/g0-u1-grid-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import type {
  EventActorId,
  EventExpectation,
  EventFailure,
  EventInteraction,
  EventLevel,
} from '@/features/lessons/event/event-engine'
import type { Cell, GridFailure, GridLevel } from '@/features/lessons/grid/grid-engine'

export type PracticeTrack = 'G0' | 'G1' | 'G2' | 'G3'
export type PracticeKind = 'basic' | 'advanced' | 'creative'
export type PracticeEngine = 'grid' | 'event' | 'story' | 'scratch' | 'workspace' | 'u4'

export type PracticeHints = readonly [string, string, string]

type PracticeBase = {
  /** Stable, globally unique id: <lessonId>/<kind>. */
  id: string
  lessonId: string
  unitId: string
  track: PracticeTrack
  kind: PracticeKind
  engine: PracticeEngine
  /** Child-facing name, 4–10 characters. */
  title: string
  /** A different situation from the classroom, not a reworded classroom task. */
  scenario: string
  /** What the child must actually make happen. Visible; steps stay hidden. */
  goal: string
  minutes: [number, number]
  /** Exactly three hints, revealed one at a time. */
  hints: PracticeHints
  /** Real engine blocks available to the child. */
  allowedBlocks: string[]
  /** The child's starting program; never a complete answer. */
  starterBlocks: ProgramBlock[]
  /** Why this is not a copy of the classroom step, shown in the evidence page. */
  transfer: string
}

export type GridPracticeExercise = PracticeBase & {
  engine: 'grid'
  level: GridLevel
  /** At least one complete route that the real engine must pass. */
  solutions: ProgramBlock[][]
  /** Routes that must fail, with the exact engine failure they produce. */
  counterExamples: Array<{ program: ProgramBlock[]; failure: GridFailure }>
  /** Creative: the child moves the goal, then the same real engine judges the route. */
  goalChoices?: Array<{ cell: Cell; label: string; level?: GridLevel }>
  /** Optional authentic context from the formal lesson, reused only for diagnosis wording. */
  diagnoses?: Partial<Record<GridFailure, string>>
  /** Practice-only extra acceptance: the child must use this block at least once. */
  mustUse?: string[]
}

export type EventPracticeExercise = PracticeBase & {
  engine: 'event'
  level: EventLevel
  editable: EventActorId[]
  /** Per-character starting scripts; the flat starterBlocks stays empty for events. */
  starterScripts?: EventScriptsSpec
  goalSpec: EventGoal
  solutions: EventScriptsSpec[]
  counterExamples: Array<{ scripts: EventScriptsSpec; failure: EventFailure }>
  /** Creative: the child picks who the goal is about. */
  choices?: Array<{ target: EventActorId; label: string }>
  diagnoses?: Partial<Record<EventFailure, string>>
}

export type StoryPracticeExercise = PracticeBase & {
  engine: 'story'
  /** The registered story lesson and the one step whose runtime this practice reuses. */
  sourceLessonId: string
  sourceStepId: string
  /** Additional child-facing goal; the story runtime still runs the real step. */
  successText: string
}

export type ScratchPracticeTaskId = 'practiceA' | 'practiceB' | 'debug' | 'create'

export type ScratchPracticeExercise = PracticeBase & {
  engine: 'scratch'
  /** Existing G2/G3 course id whose real VM project and editor adapter are reused. */
  sourceLessonId: string
  /** The existing lesson task whose real VM judgment this exercise reuses. */
  taskId?: ScratchPracticeTaskId
  /** Objective checks the VM can really make; empty for open creative work. */
  requiredCapabilities: string[]
  openEnded: boolean
}

/**
 * A G2-U3 style lesson: LessonWorkspace + the lesson's own real Scratch VM
 * adapter and slots. Practice reuses that runtime unchanged and only supplies
 * an independent contract, start level, judge and draft key.
 */
export type WorkspacePracticeExercise = PracticeBase & {
  engine: 'workspace'
  sourceLessonId: string
  /** Existing classroom level the child starts on; its approved params are untouched. */
  initialLevel: string
  /** Optional independent draft/contract id; unit projects use a stable project id. */
  draftId?: string
  /** Real VM trace -> practice verdict, built from the lesson's own judge. */
  evaluate: (trace: unknown, levelId: string) => PracticeVerdict
  openEnded: boolean
}

export type PracticeVerdict = { passed: boolean; detail: string }

/**
 * A G2-U4 lesson: the official Scratch GUI page shared by six lessons, each
 * with three classroom levels whose starter, events and real VM judge live in
 * the lesson module. Practice reuses that GUI, starter and judge unchanged and
 * only supplies a practice-specific one-level spec plus an independent draft.
 */
export type U4PracticeExercise = PracticeBase & {
  engine: 'u4'
  sourceLessonId: string
  /** Classroom level whose real starter, events, seed and judge are reused. */
  sourceLevelId: string
  /** Practice-only step line shown under the goal (never the answer). */
  step: string
  /** Objective capabilities the real judge confirms; empty checks stay open. */
  objectiveCapabilities: string[]
  /** Independent IndexedDB draft key, e.g. G2-U4-L01-basic or G2-U4-project. */
  draftId: string
  openEnded: boolean
}

export type PracticeExercise =
  | GridPracticeExercise
  | EventPracticeExercise
  | StoryPracticeExercise
  | ScratchPracticeExercise
  | WorkspacePracticeExercise
  | U4PracticeExercise

export type PracticeLevel = {
  lessonId: string
  unitId: string
  track: PracticeTrack
  exercises: [PracticeExercise, PracticeExercise, PracticeExercise]
}

export type GridPracticeLevel = Omit<PracticeLevel, 'exercises'> & {
  exercises: [GridPracticeExercise, GridPracticeExercise, GridPracticeExercise]
}

export type EventPracticeLevel = Omit<PracticeLevel, 'exercises'> & {
  exercises: [EventPracticeExercise, EventPracticeExercise, EventPracticeExercise]
}

export type ScratchPracticeLevel = Omit<PracticeLevel, 'exercises'> & {
  exercises: [ScratchPracticeExercise, ScratchPracticeExercise, ScratchPracticeExercise]
}

export type WorkspacePracticeLevel = Omit<PracticeLevel, 'exercises'> & {
  exercises: [WorkspacePracticeExercise, WorkspacePracticeExercise, WorkspacePracticeExercise]
}

export type U4PracticeLevel = Omit<PracticeLevel, 'exercises'> & {
  exercises: [U4PracticeExercise, U4PracticeExercise, U4PracticeExercise]
}

export type UnitPracticeProject = {
  id: string
  unitId: string
  track: PracticeTrack
  title: string
  theme: string
  /** Knowledge checklist shown before starting. */
  knowledge: string[]
  /** Visible goals; no step-by-step solution. */
  goals: string[]
  engine: 'grid' | 'event' | 'story' | 'scratch' | 'workspace' | 'u4'
  allowedBlocks: string[]
  starterBlocks: ProgramBlock[]
  /** Staged open suggestions, not an answer sequence. */
  suggestions: [string, string, string]
  /** Objectively verifiable acceptance; aesthetics stay open. */
  objectiveAcceptance: string[]
  creativeExtensions: string[]
  showcase: string
  level?: GridLevel
  solutions?: ProgramBlock[][]
  counterExamples?: Array<{ program: ProgramBlock[]; failure: GridFailure }>
  eventLevel?: EventLevel
  editable?: EventActorId[]
  eventStarterScripts?: EventScriptsSpec
  goalSpec?: EventGoal
  eventSolutions?: EventScriptsSpec[]
  choices?: Array<{ target: EventActorId; label: string }>
  sourceLessonId?: string
  sourceStepId?: string
  /** Scratch project: the existing lesson task that objective acceptance reuses. */
  sourceTaskId?: ScratchPracticeTaskId
  /** Workspace project: existing classroom level and its real judge-derived verdict. */
  workspaceLevelId?: string
  workspaceEvaluate?: (trace: unknown, levelId: string) => PracticeVerdict
  /** U4 project: existing Scratch GUI lesson/level whose starter and real judge are reused. */
  u4LevelId?: string
  u4Step?: string
}

/**
 * The goal a practice event exercise really checks: a creative exercise's
 * `$target` becomes the picked character, and `others` expands to every other
 * character. This mirrors the classroom resolver without editing course data.
 */
export function resolveEventPracticeGoal(exercise: EventPracticeExercise, target?: string) {
  const who = (target ?? exercise.choices?.[0]?.target ?? 'fox') as EventActorId
  const expectations: EventExpectation[] = exercise.goalSpec.expectations.map((expectation) => ({
    interaction: expectation.interaction.kind === 'click'
      ? {
          kind: 'click' as const,
          actor: expectation.interaction.actor === '$target' ? who : expectation.interaction.actor,
        }
      : expectation.interaction,
    effects: expectation.effects.map(([actor, action]) => [
      actor === '$target' ? who : actor,
      action,
    ] as [EventActorId, EventExpectation['effects'][number][1]]),
  }))
  const probes: EventInteraction[] = (exercise.goalSpec.probes ?? []).flatMap((probe) => (
    probe === 'others'
      ? exercise.level.actors.filter((actor) => actor.id !== who).map((actor) => ({ kind: 'click' as const, actor: actor.id }))
      : [probe]
  ))
  return { expectations, probes, who }
}

export function exerciseKey(exercise: Pick<PracticeExercise, 'lessonId' | 'kind'>) {
  return `${exercise.lessonId}/${exercise.kind}`
}

export function isCreative(exercise: PracticeExercise): boolean {
  return exercise.kind === 'creative'
}

/** A starter must never already contain one of the accepted complete programs. */
export function starterIsAnswer(exercise: PracticeExercise): boolean {
  if (exercise.engine === 'grid') {
    return exercise.solutions.some((solution) => sameProgram(exercise.starterBlocks, solution))
  }
  if (exercise.engine === 'event') {
    // Event starters are per-actor scripts, not one flat program; the data tests
    // check each actor's accepted script against its starter directly.
    return false
  }
  return false
}

function sameProgram(a: ProgramBlock[], b: ProgramBlock[]): boolean {
  if (a.length !== b.length) return false
  return a.every((block, index) => {
    const other = b[index]
    return (
      block.type === other.type &&
      block.disconnected === other.disconnected &&
      block.times === other.times &&
      block.line === other.line &&
      sameProgram(block.body ?? [], other.body ?? [])
    )
  })
}

/** Formal classroom step ids are recorded for traceability, never edited. */
export type PracticeSourceStep = Pick<GridLessonStep, 'id'>
