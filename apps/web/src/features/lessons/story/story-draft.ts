/**
 * RELEASE-105 G1 story drafts for the configurable classroom.
 *
 * One shape for every new lesson, keyed per lesson. Old L01/L02 drafts are
 * untouched and still validated by their own modules.
 */
import { sanitizeProgram, type ProgramBlock } from '@/features/lessons/blockly/program-tree'

import type { StoryLesson, StoryStep } from './story-model'

export type StoryDraft = {
  version: 1
  lessonId: string
  stepIndex: number
  programs: Record<string, ProgramBlock[]>
  passed: string[]
  observed: string[]
  mistakes: string[]
  reflection?: string
  finished?: boolean
  /** OPS-100: 持久化完成态，重玩（finished=false）不清除。 */
  everFinished?: boolean
  /** RELEASE-105 G1-U4 production record: timeline, storyboard and playtests. */
  production?: {
    timeline?: string
    storyboard?: string
    roles?: string
    playtests?: string
    revision?: string
  }
}

const KNOWN_BLOCKS = new Set([
  'when_start', 'when_clicked', 'say_line', 'switch_character', 'repeat_times', 'repeat_twice',
  'story_switch_scene', 'story_enter', 'story_exit', 'story_subtitle', 'story_narrate',
  'story_set_x', 'story_change_x', 'story_set_y', 'story_change_y', 'story_set_rotation',
  'story_turn', 'story_set_speed', 'story_move_forward', 'story_wait', 'story_parallel',
  'story_if', 'story_set_var', 'story_change_var', 'story_pick_star', 'story_pick_key',
  'story_open_door', 'story_announce', 'story_apply_scene_mode', 'story_open_chest',
])

export function storyDraftKey(lessonId: string) {
  return `kidscoding-draft:${lessonId}`
}

/**
 * The program a step really runs: an explicit child program when one was
 * captured, otherwise the step's starter. Editor, canvas and run adapter must
 * all use this so "what you see" equals "what runs".
 */
export function programForStep(draft: StoryDraft, step: StoryStep) {
  return draft.programs[step.id] ?? step.starterBlocks
}

export function emptyStoryDraft(lesson: StoryLesson): StoryDraft {
  return {
    version: 1,
    lessonId: lesson.id,
    stepIndex: 0,
    programs: {},
    passed: [],
    observed: [],
    mistakes: [],
  }
}

export function isValidStoryDraft(raw: unknown, lesson: StoryLesson): raw is StoryDraft {
  return coerceStoryDraft(raw, lesson) !== null
}

export function coerceStoryDraft(raw: unknown, lesson: StoryLesson): StoryDraft | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Partial<StoryDraft>
  if (data.version !== 1 || data.lessonId !== lesson.id) return null
  const stepIndex = data.stepIndex
  if (typeof stepIndex !== 'number' || !Number.isInteger(stepIndex) || stepIndex < 0 || stepIndex >= lesson.steps.length) return null
  if (!data.programs || typeof data.programs !== 'object' || Array.isArray(data.programs)) return null
  const stepIds = new Set(lesson.steps.map((step) => step.id))
  const programs: Record<string, ProgramBlock[]> = {}
  for (const [stepId, program] of Object.entries(data.programs)) {
    if (!stepIds.has(stepId)) continue
    programs[stepId] = sanitizeProgram(program, KNOWN_BLOCKS, 80)
  }
  const strings = (value: unknown) =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  return {
    version: 1,
    lessonId: lesson.id,
    stepIndex,
    programs,
    passed: strings(data.passed).filter((id) => stepIds.has(id)),
    observed: strings(data.observed).filter((id) => stepIds.has(id)),
    mistakes: strings(data.mistakes),
    reflection: typeof data.reflection === 'string' ? data.reflection : undefined,
    finished: data.finished === true,
    everFinished: data.everFinished === true || data.finished === true,
    production: data.production && typeof data.production === 'object' ? data.production : undefined,
  }
}
