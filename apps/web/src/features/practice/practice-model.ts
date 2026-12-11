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
import type { StoryFailure } from '@/features/lessons/story/g1-u1-l01-judging'
import type { StoryCheck } from '@/features/lessons/story/story-model'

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

export type StoryPracticeGoal = {
  id: string
  label: string
  /** Practice-only acceptance layered on top of the real story judge. */
  minFoxPosition?: number
  minAudiencePosition?: number
  minSayCount?: number
  requireExtension?: boolean
  /** Complete programs that really pass this goal. */
  solutions: ProgramBlock[][]
}

export type StoryPracticeFailure =
  | StoryFailure
  | 'missing_extension'
  | 'fox_not_far_enough'
  | 'audience_not_moved'
  | 'too_few_lines'
  /** G1-U1-L02 轮流说话练习：第三句缺失或说话人不对。 */
  | 'third_line_missing'
  | 'third_line_wrong_actor'
  /** 共享故事引擎练习：由真实 StoryCheck 报告的失败码。 */
  | (string & {})

export type StoryPracticeGoalSpec = {
  /** Practice-only acceptance, evaluated by the real story runtime. */
  checks: StoryCheck[]
  /** Optional extra requirement; never a hidden answer. */
  extension?: StoryCheck
}

export type StoryPracticeExercise = PracticeBase & {
  engine: 'story'
  /** The registered story lesson and the one step whose runtime this practice reuses. */
  sourceLessonId: string
  sourceStepId: string
  /** Additional child-facing goal; the story runtime still runs the real step. */
  successText: string
  /** L01 专属：在课堂判定之上叠加练习指标；其余课节用 practiceGoal/dialogueExpected。 */
  goals?: StoryPracticeGoal[]
  /** 共享故事引擎（G1-U1-L03 起）：在真实 StoryLesson/StoryStep 上运行的练习判定。 */
  practiceGoal?: StoryPracticeGoalSpec
  /** G1-U1-L02 轮流说话判定：练习要求的前两句（可不同于课堂顺序）。 */
  dialogueExpected?: ReadonlyArray<{ actor: 'fox' | 'rabbit'; text: string }>
  /** G1-U1-L02：至少说出几句（创作练习用）。 */
  minLines?: number
  /** G1-U1-L02：第三句必须由谁说出（进阶练习用）。 */
  thirdActor?: 'fox' | 'rabbit'
  /** G1-U1-L02：每位角色至少说几句，例如 { fox: 2, rabbit: 2 }。 */
  minActorLines?: Partial<Record<'fox' | 'rabbit', number>>
  /** 练习可用的对白/字幕/播报选项；Blockly 与逐块下拉框共用。 */
  sayChoices?: ReadonlyArray<{ id: string; text: string }>
  /** 共享引擎点击类关卡：真实点击多少次后才开始判定。 */
  requiredClicks?: number
  /** 完整通过程序；由练习单测真实执行，证明判定不是空壳。 */
  solutions?: ProgramBlock[][]
  counterExamples: Array<{ program: ProgramBlock[]; failure: StoryPracticeFailure; goalId?: string }>
  diagnoses?: Partial<Record<StoryPracticeFailure, string>>
}

export type ScratchPracticeTaskId = 'practiceA' | 'practiceB' | 'debug' | 'create'

export type ScratchPracticeExercise = PracticeBase & {
  engine: 'scratch'
  /** Existing G2/G3 course id whose real VM project and editor adapter are reused. */
  sourceLessonId: string
  /** The existing lesson task whose real VM judgment this exercise reuses. */
  taskId?: ScratchPracticeTaskId
  /** G3 golden course activity index whose real judge this practice reuses. */
  sourceStep?: number
  platform?: 'g2-lab' | 'g2-golden' | 'g3-golden'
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

export type StoryPracticeLevel = Omit<PracticeLevel, 'exercises'> & {
  exercises: [StoryPracticeExercise, StoryPracticeExercise, StoryPracticeExercise]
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
  /** G3 Scratch golden unit project: the real course judge step reused as acceptance. */
  sourceStep?: number
  platform?: 'g2-lab' | 'g2-golden' | 'g3-golden'
  /** G1 故事单元项目：完整可运行的练习规格，由共享故事引擎真实判定。 */
  storyExercise?: StoryPracticeExercise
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
  if (exercise.engine === 'story') {
    const goalSolutions = (exercise.goals ?? []).flatMap((goal) => goal.solutions)
    return [...goalSolutions, ...(exercise.solutions ?? [])].some((solution) => sameProgram(exercise.starterBlocks, solution))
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
      block.condition === other.condition &&
      sameFields(block.fields, other.fields) &&
      sameProgram(block.body ?? [], other.body ?? []) &&
      sameProgram(block.elseBody ?? [], other.elseBody ?? []) &&
      sameProgram(block.bodyB ?? [], other.bodyB ?? []) &&
      sameProgram(block.then ?? [], other.then ?? []) &&
      sameProgram(block.else ?? [], other.else ?? [])
    )
  })
}

function sameFields(
  a: ProgramBlock['fields'],
  b: ProgramBlock['fields'],
): boolean {
  const left = a ?? {}
  const right = b ?? {}
  const keys = Object.keys(left)
  if (keys.length !== Object.keys(right).length) return false
  return keys.every((key) => left[key] === right[key])
}

/** Formal classroom step ids are recorded for traceability, never edited. */
export type PracticeSourceStep = Pick<GridLessonStep, 'id'>
