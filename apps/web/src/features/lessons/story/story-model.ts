/**
 * RELEASE-105 G1 shared story-lesson model.
 *
 * One configurable classroom serves every G1 story lesson after L01/L02:
 * lesson data selects the stage, cast, allowed blocks, starter program,
 * levels and judging rules. The runtime/editor/stage read this model; no
 * lesson copies a classroom component and no answer program is pre-played.
 */
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

export type StoryActorId = 'fox' | 'rabbit' | 'bird' | 'bear'

export type StorySceneId =
  | 'forest'
  | 'night_forest'
  | 'treehouse'
  | 'snow_mountain'
  | 'riverbank'
  | 'cave'

export type StoryVarValue = string | number | boolean

export type StoryActorSpec = {
  id: StoryActorId
  name: string
  x: number
  y: number
  visible?: boolean
}

export type StoryPropKind = 'star' | 'key' | 'door' | 'chest' | 'obstacle' | 'button'

export type StoryPropSpec = {
  id: string
  kind: StoryPropKind
  x: number
  y: number
  label?: string
  scene?: StorySceneId
}

export type StorySayChoice = { id: string; text: string; actor?: StoryActorId }

export type StoryReflection = {
  question: string
  options: Record<string, { text: string; correct?: boolean }>
}

export type StoryStepKind = 'error' | 'guided' | 'practice' | 'creative' | 'review'

export type StoryCheck = {
  id: string
  label: string
  /** Short machine-readable failure code, stored in the draft for error analysis. */
  failure: string
  /** Child-facing diagnosis shown when this check fails. */
  detail: string
  test: (sim: StorySim) => boolean
}

export type StoryGoal = {
  /** All checks must pass. Order decides which diagnosis is shown first. */
  checks: StoryCheck[]
  /** Creative levels additionally require this check (never a hidden answer). */
  extension?: StoryCheck
}

export type StoryStep = {
  id: string
  kind: StoryStepKind
  title: string
  instruction: string
  taskCard: string
  goalText: string
  hints: [string, string, string]
  reflection?: StoryReflection
  allowedBlocks: string[]
  starterBlocks: ProgramBlock[]
  /** RELEASE-105 G1-U3: how many real clicks this level's trigger needs. */
  requiredClicks?: number
  /**
   * OPS-085: this level opens on a different backdrop than the lesson's
   * default. The practice level "雪山到森林" starts on the snow mountain while
   * the rest of the lesson opens in the forest, so the runtime must seed the
   * stage from the level, not from the lesson. Judging (`sceneAtStart`) reads
   * the same first frame the child sees; without this override the level's
   * "开场雪山" goal could never be met.
   */
  startScene?: StorySceneId
  /** Preset lines for say/subtitle/narration/announcement blocks on this level. */
  sayChoices: StorySayChoice[]
  goal: StoryGoal
}

export type StoryLesson = {
  id: string
  unit: string
  order: number
  title: string
  story: string
  objective: string
  extension: string
  startScene: StorySceneId
  actors: StoryActorSpec[]
  props: StoryPropSpec[]
  steps: StoryStep[]
  /** RELEASE-105 G1-U2: show the x/y teaching grid on this lesson's stage. */
  showGrid?: boolean
  /** RELEASE-105 G1-U2: show the simulated elapsed time (race timing). */
  showClock?: boolean
}

export function storyCompletionText(lesson: Pick<StoryLesson, 'title' | 'steps'>): string {
  return `🎉 ${lesson.title}：${lesson.steps.length} 关全部真的跑通了！`
}

export type StoryActorState = {
  id: StoryActorId
  x: number
  y: number
  rotation: number
  visible: boolean
  speed: number
  costume: string
}

export type StoryState = {
  scene: StorySceneId
  actors: Record<string, StoryActorState>
  subtitle?: string
  narration?: string
  speaker?: string
  bubble?: string
  announcement?: string
  variables: Record<string, StoryVarValue>
  clicked: string | null
  collided: boolean
  doorOpen: boolean
  chestOpen: boolean
  collected: string[]
  finished: boolean
}

export type StoryEventType =
  | 'scene'
  | 'say'
  | 'subtitle'
  | 'narrate'
  | 'announce'
  | 'enter'
  | 'exit'
  | 'move'
  | 'set'
  | 'turn'
  | 'speed'
  | 'wait'
  | 'var'
  | 'pickup'
  | 'pickup_miss'
  | 'key'
  | 'key_miss'
  | 'door'
  | 'door_blocked'
  | 'chest'
  | 'chest_again'
  | 'click'
  | 'collide'
  | 'blocked'
  | 'branch'
  | 'parallel'
  | 'scene_mode'

export type StoryEvent = {
  t: number
  type: StoryEventType
  actor?: StoryActorId
  value?: string | number | boolean
  text?: string
  from?: { x: number; y: number }
  to?: { x: number; y: number }
}

export type StoryFrame = { t: number; duration: number; state: StoryState }

export type StorySim = {
  events: StoryEvent[]
  frames: StoryFrame[]
  final: StoryState
  duration: number
  runtimeErrors: string[]
  clicked: string | null
  clicks: string[]
  requiresClick: boolean
}

export type StoryJudgment = {
  passed: boolean
  extensionPassed: boolean
  failure: string | null
  message: string
  layers: { id: string; label: string; passed: boolean; detail: string }[]
  sim: StorySim
}

export function cloneStoryState(state: StoryState): StoryState {
  return {
    ...state,
    actors: Object.fromEntries(Object.entries(state.actors).map(([id, actor]) => [id, { ...actor }])),
    variables: { ...state.variables },
    collected: [...state.collected],
  }
}

export function emptyStoryState(
  lesson: StoryLesson,
  clicked: string | null = null,
  startScene: StorySceneId = lesson.startScene,
): StoryState {
  const actors: Record<string, StoryActorState> = {}
  for (const actor of lesson.actors) {
    actors[actor.id] = {
      id: actor.id,
      x: actor.x,
      y: actor.y,
      rotation: 0,
      visible: actor.visible !== false,
      speed: 2,
      costume: 'default',
    }
  }
  return {
    scene: startScene,
    actors,
    variables: { hasKey: false, score: 0, sceneMode: 'day', choice: '' },
    clicked,
    collided: false,
    doorOpen: false,
    chestOpen: false,
    collected: [],
    finished: false,
  }
}
