/**
 * RELEASE-105 G1 slot run adapter for the configurable story classroom.
 *
 * Executes the slot's current draft through the shared story runtime, plays
 * its real frames on stage, waits for a real click on click-triggered lessons,
 * and exposes the runtime's judgment. It never writes drafts or shell state.
 */
import type {
  EngineState,
  RunEvent,
  SlotRunAdapter,
} from '@/features/lessons/workspace/workspace-adapters'
import type { JudgmentResult } from '@/features/lessons/workspace/workspace-slots'

import type { StoryDraft } from './story-draft'
import { coerceStoryDraft, programForStep } from './story-draft'
import { judgeStory } from './story-goals'
import type { StoryJudgment, StoryLesson, StorySim, StoryState, StoryStep } from './story-model'
import { emptyStoryState } from './story-model'
import { programNeedsClick } from './story-runtime'
import { getStoryLesson } from './story-registry'

const CLICK_EVENT = 'kc-story-click'

/**
 * The stage shown before a run. A level may open on its own scene
 * (G1-U1-L03's practice level starts on the snow mountain while the lesson
 * itself opens in the forest), so the seed takes the active level.
 */
function initialStage(lesson: StoryLesson, step?: StoryStep | null): Record<string, number | string | boolean> {
  return storyStageState(lesson, emptyStoryState(lesson, null, step?.startScene), 0, 0)
}

export function storyStageState(
  lesson: StoryLesson,
  state: StoryState,
  frameIndex: number,
  elapsed: number,
): Record<string, number | string | boolean> {
  const actors: Record<string, unknown> = {}
  for (const actor of lesson.actors) {
    const value = state.actors[actor.id]
    if (!value) continue
    actors[actor.id] = value
  }
  const fox = state.actors.fox ?? state.actors[lesson.actors[0]?.id ?? 'fox']
  return {
    scene: state.scene,
    subtitle: state.subtitle ?? '',
    narration: state.narration ?? '',
    announcement: state.announcement ?? '',
    speaker: state.speaker ?? '',
    bubble: state.bubble ?? '',
    variables: JSON.stringify(state.variables),
    clicked: state.clicked ?? '',
    collided: state.collided,
    doorOpen: state.doorOpen,
    chestOpen: state.chestOpen,
    collected: JSON.stringify(state.collected),
    frameIndex,
    elapsed,
    foxX: fox?.x ?? 0,
    actors: JSON.stringify(actors),
  }
}

export class StoryLessonRunAdapter implements SlotRunAdapter {
  private lesson: StoryLesson | null = null
  private step: StoryStep | null = null
  private program: StoryDraft | null = null
  private onEvent: ((event: RunEvent) => void) | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private activeStepIndex = 0
  private pendingClick = false
  private clickListener: ((event: Event) => void) | null = null
  private clickIds: string[] = []
  private frames: StorySim['frames'] = []
  private index = 0
  private state: EngineState = { x: 0, score: 0, running: false, frames: 0 }
  private stage: Record<string, number | string | boolean> = {}
  private judgment: StoryJudgment | null = null
  private lastJudgment: JudgmentResult | null = null
  private error: string | null = null

  /** Bind the lesson before the shell's first draft-restore effect runs. */
  constructor(lesson?: StoryLesson) {
    if (lesson) this.setLesson(lesson)
  }

  runProgram(program: unknown, onEvent: (event: RunEvent) => void): void {
    this.stop()
    const rawLessonId = (program as { lessonId?: unknown } | null)?.lessonId
    const resolved = this.lesson ?? (typeof rawLessonId === 'string' ? getStoryLesson(rawLessonId) : null)
    if (resolved) this.lesson = resolved
    const lesson = this.lesson
    if (!lesson) {
      this.error = '课程还没有准备好。'
      onEvent({ kind: 'finished', state: { x: 0, score: 0, running: false, frames: 0 } })
      return
    }
    const draft = coerceStoryDraft(program, lesson)
    if (!draft) {
      this.error = '草稿数据无效，已停止运行。'
      onEvent({ kind: 'finished', state: { x: 0, score: 0, running: false, frames: 0 } })
      return
    }
    const step = lesson.steps[draft.stepIndex]
    if (!step) return
    this.program = draft
    this.step = step
    this.activeStepIndex = draft.stepIndex
    this.onEvent = onEvent
    this.error = null
    this.judgment = null
    this.lastJudgment = null
    this.frames = []
    this.index = 0
    this.state = { x: 0, score: 0, running: true, frames: 0 }
    this.stage = initialStage(lesson, step)
    // The editor shows the starter until the child changes it; the adapter
    // must run exactly what the editor shows (never an empty program).
    const blocks = programForStep(draft, step)
    onEvent({ kind: 'frame', state: { ...this.state } })

    if (programNeedsClick(blocks)) {
      this.pendingClick = true
      this.clickIds = []
      const required = Math.max(1, step.requiredClicks ?? 1)
      this.clickListener = (event: Event) => {
        const detail = (event as CustomEvent<{ id?: string }>).detail
        const id = detail?.id
        if (!id) return
        this.clickIds.push(id)
        if (this.clickIds.length < required) return
        this.removeClickListener()
        this.pendingClick = false
        this.start(blocks, this.clickIds)
      }
      window.addEventListener(CLICK_EVENT, this.clickListener)
      return
    }
    this.start(blocks, null)
  }

  private start(blocks: StoryDraft['programs'][string], clicks: string[] | null) {
    if (!this.lesson || !this.step) return
    this.judgment = judgeStory(this.lesson, this.step, blocks, { clicks: clicks ?? undefined })
    this.lastJudgment = toJudgmentResult(this.judgment)
    this.frames = this.judgment.sim.frames
    this.index = 0
    this.state = { ...this.state, running: true, frames: 0 }
    this.applyFrame(0)
    this.schedule()
  }

  private schedule() {
    this.clearTimer()
    const next = this.frames[this.index + 1]
    if (!next) {
      this.finish()
      return
    }
    const delay = Math.max(150, Math.min(900, next.duration))
    // OPS-078: a scene change must be visible, not a flicker. The U3-L05
    // night scene toggles back to day, and each of its frames only lasted
    // the 150ms floor, so the backdrop never read as night in real use.
    // Hold any frame that introduced a new scene for at least 600ms; the
    // scene, the frames and the judgment are untouched — only the pacing.
    const current = this.frames[this.index]
    const previous = this.frames[this.index - 1]
    const sceneChanged = Boolean(current && previous && current.state.scene !== previous.state.scene)
    const hold = sceneChanged ? Math.max(delay, 600) : delay
    this.timer = setTimeout(() => {
      this.index += 1
      this.applyFrame(this.index)
      if (this.index >= this.frames.length - 1) this.finish()
      else this.schedule()
    }, hold)
  }

  private applyFrame(index: number) {
    const frame = this.frames[index]
    if (!frame || !this.lesson) return
    this.stage = storyStageState(this.lesson, frame.state, index, frame.t)
    const fox = this.stage.foxX
    this.state = {
      x: typeof fox === 'number' ? fox : 0,
      score: Number((frame.state.variables.score as number | undefined) ?? 0),
      running: !frame.state.finished,
      frames: index,
    }
    this.onEvent?.({ kind: 'frame', state: { ...this.state } })
  }

  private finish() {
    this.clearTimer()
    this.removeClickListener()
    this.pendingClick = false
    this.state = { ...this.state, running: false }
    this.onEvent?.({ kind: 'finished', state: { ...this.state } })
  }

  stop(): void {
    this.clearTimer()
    this.removeClickListener()
    this.pendingClick = false
    this.clickIds = []
    this.state = { ...this.state, running: false }
  }

  reset(): void {
    this.stop()
    this.judgment = null
    this.lastJudgment = null
    this.frames = []
    this.index = 0
    if (this.lesson) this.stage = initialStage(this.lesson, this.lesson.steps[this.activeStepIndex])
    this.state = { x: 0, score: 0, running: false, frames: 0 }
  }

  /**
   * OPS-085: the slot reports the active level before the shell resets the
   * stage. Seed the pre-run stage from that level's own start scene so the
   * step-switch reset, the restored stage and the run's first frame agree.
   */
  setStep(stepIndex: number): void {
    if (!this.lesson) {
      this.activeStepIndex = Math.max(0, stepIndex)
      return
    }
    const bounded = Math.max(0, Math.min(this.lesson.steps.length - 1, stepIndex))
    this.activeStepIndex = bounded
    this.stage = initialStage(this.lesson, this.lesson.steps[bounded])
  }

  getState(): EngineState {
    return { ...this.state }
  }

  /**
   * Arrow property on purpose: the shell passes this validator around as a
   * bare function, so `this` must not depend on the call site.
   */
  validateDraft = (data: unknown): boolean => {
    const rawLessonId = (data as { lessonId?: unknown } | null)?.lessonId
    const lesson = this.lesson ?? (typeof rawLessonId === 'string' ? getStoryLesson(rawLessonId) : null)
    return lesson ? coerceStoryDraft(data, lesson) !== null : false
  }

  getJudgmentResult(): JudgmentResult | null {
    return this.lastJudgment
  }

  /** OPS-088: the raw judgment of the last run (read-only; practice reads its failure code). */
  getStoryJudgment(): StoryJudgment | null {
    return this.judgment
  }

  getStageState(): Record<string, number | string | boolean> {
    return { ...this.stage }
  }

  getLastRunError(): string | null {
    return this.error
  }

  setLesson(lesson: StoryLesson) {
    if (this.lesson?.id !== lesson.id) {
      this.reset()
      this.lesson = lesson
      this.activeStepIndex = 0
      this.stage = initialStage(lesson, lesson.steps[0])
    }
  }

  private clearTimer() {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
  }

  private removeClickListener() {
    if (this.clickListener) window.removeEventListener(CLICK_EVENT, this.clickListener)
    this.clickListener = null
  }
}

function toJudgmentResult(judgment: StoryJudgment): JudgmentResult {
  return {
    passed: judgment.passed,
    conclusion: judgment.message,
    layers: judgment.layers.map((layer) => ({
      id: layer.id,
      label: layer.label,
      passed: layer.passed,
      detail: layer.detail,
    })),
  }
}
