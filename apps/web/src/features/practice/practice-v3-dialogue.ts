/**
 * OPS-088：G1-U1-L02 对白课后练习迁入 V3 故事课工作台。
 *
 * 与 practice-v3-story 同一模式，但对白课有自己已验收的插槽、舞台与运行适配器
 * （TurnTakingEditorSlot / TurnTakingStageSlot / TurnTakingRunAdapter），练习就挂
 * 课堂这一套：插槽经 TurnTakingLessonContext、适配器经构造参数拿到这节练习课与
 * 练习判定；课堂不注入，行为零变化。
 *
 * 保留原练习的一切：
 * - 判定 = judgeDialoguePractice（与旧共享运行器同一个函数）：课堂同一个
 *   judgeTurnTakingProgram，期望序列取练习数据，再叠加第三句 / 句数 / 每人句数；
 * - 练习专属失败码（third_line_missing / too_few_lines / third_line_wrong_actor）
 *   不在本课草稿允许的失败码里：交给插槽与三层判定时换成语义相同的已有码
 *   （少句 → missing_line，第三句说话人不对 → wrong_actor），passed 不变；
 *   孩子看到的结论仍按练习自己的失败码取 diagnoses / successText，与旧运行器一致；
 * - 练习关固定 kind 'guided'：不带课堂错误实验、预测与复盘的关卡流程门槛；
 * - 草稿与通过记录仍写原练习信封 kids-post-practice-v1（blocks + passed），
 *   不写课程草稿键 kidscoding-draft:*，也不写正式课程进度；通过记录只升不降。
 */
import { G1_U1_L02_STORY_LESSON, type StoryLesson, type StoryLessonStep } from '@/content/curriculum/g1-u1-story-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { coerceStoryDraft, isValidStoryDraft, type StorySlotData } from '@/features/lessons/story/g1-u1-l02-draft'
import type { TurnTakingFailure, TurnTakingJudgeResult } from '@/features/lessons/story/g1-u1-l02-judging'
import type { TurnTakingLessonSource } from '@/features/lessons/story/g1-u1-l02-lesson-context'
import type { TurnTakingRunAdapter } from '@/features/lessons/story/g1-u1-l02-run-adapter'
import type { WorkspaceDraftStore } from '@/features/lessons/workspace/lesson-workspace'
import type { SlotRunAdapter } from '@/features/lessons/workspace/workspace-adapters'
import type { JudgmentResult } from '@/features/lessons/workspace/workspace-slots'

import { judgeDialoguePractice } from './g1-story-practice'
import type { StoryPracticeExercise } from './practice-model'
import type { PracticeDraft } from './practice-storage'
import { storyPracticeConclusion } from './practice-v3-story'
import {
  createPracticeDraftStore,
  PRACTICE_STEP_ID,
  practiceHints,
  practiceLessonId,
  type PracticeRunnerMode,
} from './practice-v3'

/** 练习专属失败码 → 本课草稿允许的同义失败码（只供插槽记录与三层判定，不改 passed）。 */
const SLOT_FAILURE: Record<string, TurnTakingFailure> = {
  third_line_missing: 'missing_line',
  too_few_lines: 'missing_line',
  third_line_wrong_actor: 'wrong_actor',
}

/** 对白练习 → 单关轮流说话课；非对白练习或缺源关卡返回 null。 */
export function dialoguePracticeLesson(exercise: StoryPracticeExercise): StoryLesson | null {
  if (!exercise.dialogueExpected || exercise.sourceLessonId !== G1_U1_L02_STORY_LESSON.id) return null
  const source = G1_U1_L02_STORY_LESSON.steps.find((step) => step.id === exercise.sourceStepId)
  if (!source) return null
  const practiceStep: StoryLessonStep = {
    id: PRACTICE_STEP_ID,
    kind: 'guided',
    title: exercise.title,
    instruction: exercise.goal,
    predict: exercise.scenario,
    hints: practiceHints(exercise),
    allowedBlocks: exercise.allowedBlocks,
    starterBlocks: exercise.starterBlocks,
  }
  return {
    ...G1_U1_L02_STORY_LESSON,
    id: practiceLessonId(exercise),
    title: exercise.title,
    story: exercise.scenario,
    steps: [practiceStep],
  }
}

/** 交给插槽与运行适配器的练习判定：同一次 judgeDialoguePractice，只把练习专属失败码换成同义已有码。 */
export function dialoguePracticeJudge(exercise: StoryPracticeExercise): (blocks: ProgramBlock[]) => TurnTakingJudgeResult {
  const expected = exercise.dialogueExpected
  if (!expected) throw new Error(`${exercise.id} 不是对白练习`)
  return (blocks) => {
    const check = judgeDialoguePractice(exercise, expected, blocks)
    const dialogue = check.dialogue as TurnTakingJudgeResult
    if (check.passed) return { ...dialogue, passed: true, failure: null }
    const failure = (SLOT_FAILURE[check.failure ?? ''] ?? dialogue.failure ?? 'missing_line') as TurnTakingFailure
    return { ...dialogue, passed: false, failure, message: check.message }
  }
}

export function dialoguePracticeSource(exercise: StoryPracticeExercise, lesson: StoryLesson): TurnTakingLessonSource {
  return { lesson, judge: dialoguePracticeJudge(exercise) }
}

function draftOf(lesson: StoryLesson, program: ProgramBlock[] | null, passed: boolean): StorySlotData {
  return coerceStoryDraft({
    version: 1,
    lessonId: 'G1-U1-L02',
    stepIndex: 0,
    programs: program ? { [PRACTICE_STEP_ID]: program } : {},
    passed: passed ? [PRACTICE_STEP_ID] : [],
    mistakes: [],
    observed: [],
  }, lesson)
}

export function dialoguePracticeInitial(lesson: StoryLesson): StorySlotData {
  return draftOf(lesson, null, false)
}

/** 练习信封 → 插槽草稿（空 blocks 时显示起始程序，与旧运行器一致）。 */
export function dialogueDataFromPractice(lesson: StoryLesson, draft: PracticeDraft): StorySlotData {
  return draftOf(lesson, draft.blocks.length > 0 ? draft.blocks : null, draft.passed)
}

/** 插槽草稿 → 练习信封：写入孩子此刻看到并会运行的程序（未改动时就是起始程序）。 */
export function dialogueEnvelopeFromData(lesson: StoryLesson, data: StorySlotData): { blocks: PracticeDraft['blocks']; passed: boolean } {
  const step = lesson.steps[0]
  return {
    blocks: data.programs[PRACTICE_STEP_ID] ?? step?.starterBlocks ?? [],
    passed: data.passed.includes(PRACTICE_STEP_ID),
  }
}

export function dialoguePracticeDraftStore(
  exercise: StoryPracticeExercise,
  lesson: StoryLesson,
  mode: PracticeRunnerMode,
  workTitle: () => string,
): WorkspaceDraftStore {
  return createPracticeDraftStore<StorySlotData>({
    exercise,
    mode,
    workTitle,
    toData: (draft) => dialogueDataFromPractice(lesson, draft),
    isValid: (value): value is StorySlotData => isValidStoryDraft(value, lesson),
    toEnvelope: (data) => dialogueEnvelopeFromData(lesson, data),
  })
}

export type DialoguePracticeRunReport = { passed: boolean; failure: string | null }

/**
 * 外壳拿到的运行适配器：执行、舞台、setStep、草稿校验全部原样转发课堂的
 * TurnTakingRunAdapter；只把判定结论换成练习文案，并按练习自己的失败码上报。
 * 失败码由同一次运行的程序经 judgeDialoguePractice 复算（与旧运行器一致）。
 */
export function dialoguePracticeRunAdapter(
  inner: TurnTakingRunAdapter,
  exercise: StoryPracticeExercise,
  lesson: StoryLesson,
  onJudged: (report: DialoguePracticeRunReport) => void,
  onCleared: () => void,
): SlotRunAdapter {
  const expected = exercise.dialogueExpected
  let program: ProgramBlock[] = []
  let source: JudgmentResult | null = null
  let mapped: JudgmentResult | null = null
  const clear = () => {
    source = null
    mapped = null
    queueMicrotask(onCleared)
  }
  return {
    runProgram: (data, onEvent) => {
      clear()
      program = coerceStoryDraft(data, lesson).programs[PRACTICE_STEP_ID] ?? []
      inner.runProgram(data, onEvent)
    },
    stop: () => {
      clear()
      inner.stop()
    },
    reset: () => {
      clear()
      inner.reset()
    },
    getState: () => inner.getState(),
    validateDraft: (data) => inner.validateDraft(data),
    getStageState: () => inner.getStageState(),
    getLastRunError: () => inner.getLastRunError(),
    getJudgmentResult: () => {
      const judgment = inner.getJudgmentResult()
      if (!judgment || !expected) return judgment
      if (judgment !== source) {
        source = judgment
        const check = judgeDialoguePractice(exercise, expected, program)
        const failure = check.passed ? null : check.failure
        mapped = { ...judgment, conclusion: storyPracticeConclusion(exercise, check.passed, failure, judgment.conclusion) }
        const report = { passed: check.passed, failure }
        // 外壳可能在渲染中读取判定；上报推迟到微任务，避免渲染期写状态。
        queueMicrotask(() => onJudged(report))
      }
      return mapped
    },
  }
}
