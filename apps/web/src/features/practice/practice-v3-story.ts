/**
 * OPS-088：G1 故事课后练习 / 单元项目迁入 #646 已合入的 V3 故事课工作台。
 *
 * 与 G0 同一模式：每道故事练习机械派生成“只有一关”的 StoryLesson，交给课堂同一套
 * StoryLessonEditorSlot / StoryLessonStage / StoryLessonRunAdapter 运行和判定
 * （插槽与舞台经 StoryLessonOverrideContext 拿到这节练习课，课堂不注入、零变化）。
 *
 * 保留原练习的一切：
 * - 判定关卡 = storyPracticeJudgeStep（与 evaluateG1StoryPractice 同一构造）：
 *   目标检查、拓展、点击次数、积木白名单、起始程序、台词选项全部取练习数据；
 *   运行素材（场景、角色、道具、开场场景）来自源课程与源关卡，不另写规则；
 * - 练习关固定 kind 'guided'：与旧运行器一致，真实运行达标即通过，
 *   不把课堂“错误实验先观察 / 复盘题”的关卡流程门槛带进练习；judgeStory 不读 kind；
 * - 反馈文案与旧运行器一致：通过显示 successText，失败优先显示练习自己的诊断；
 *   只换显示文案，passed / layers / 失败码都是同一次真实判定；
 * - 草稿与通过记录仍写原练习信封 kids-post-practice-v1（blocks + passed），
 *   不写课程草稿键 kidscoding-draft:*，也不写正式课程进度；通过记录只升不降。
 */
import { coerceStoryDraft, emptyStoryDraft, isValidStoryDraft, programForStep, type StoryDraft } from '@/features/lessons/story/story-draft'
import type { StoryLesson, StoryStep } from '@/features/lessons/story/story-model'
import type { StoryLessonRunAdapter } from '@/features/lessons/story/story-run-adapter'
import type { WorkspaceDraftStore } from '@/features/lessons/workspace/lesson-workspace'
import type { SlotRunAdapter } from '@/features/lessons/workspace/workspace-adapters'
import type { JudgmentResult } from '@/features/lessons/workspace/workspace-slots'

import { sourceStepFor, storyPracticeJudgeStep } from './g1-story-practice'
import type { StoryPracticeExercise } from './practice-model'
import type { PracticeDraft } from './practice-storage'
import {
  createPracticeDraftStore,
  PRACTICE_STEP_ID,
  practiceHints,
  practiceLessonId,
  type PracticeRunnerMode,
} from './practice-v3'

/**
 * 故事练习 → 单关 StoryLesson。对话类（G1-U1-L02 dialogueExpected）与缺源关卡的练习
 * 不属于这条路径，返回 null。
 */
export function storyPracticeLesson(exercise: StoryPracticeExercise): StoryLesson | null {
  if (exercise.dialogueExpected || !exercise.practiceGoal) return null
  const resolved = sourceStepFor(exercise)
  if (!resolved) return null
  const { lesson, step } = resolved
  const judged = storyPracticeJudgeStep(exercise, exercise.practiceGoal, step)
  const practiceStep: StoryStep = {
    ...judged,
    id: PRACTICE_STEP_ID,
    kind: 'guided',
    title: exercise.title,
    instruction: exercise.goal,
    taskCard: exercise.goal,
    goalText: exercise.goal,
    hints: practiceHints(exercise),
  }
  return {
    ...lesson,
    id: practiceLessonId(exercise),
    title: exercise.title,
    story: exercise.scenario,
    steps: [practiceStep],
  }
}

export function storyPracticeInitial(lesson: StoryLesson): StoryDraft {
  return emptyStoryDraft(lesson)
}

/** 练习信封 → 故事插槽草稿（空 blocks 时显示起始程序，与旧运行器一致；非法字段由 coerce 丢弃）。 */
export function storyDataFromPractice(lesson: StoryLesson, draft: PracticeDraft): StoryDraft {
  const initial = storyPracticeInitial(lesson)
  return coerceStoryDraft({
    ...initial,
    programs: draft.blocks.length > 0 ? { [PRACTICE_STEP_ID]: draft.blocks } : {},
    passed: draft.passed ? [PRACTICE_STEP_ID] : [],
  }, lesson) ?? initial
}

/** 故事插槽草稿 → 练习信封：写入孩子此刻看到并会运行的程序（未改动时就是起始程序）。 */
export function storyEnvelopeFromData(lesson: StoryLesson, data: StoryDraft): { blocks: PracticeDraft['blocks']; passed: boolean } {
  const step = lesson.steps[0]
  return {
    blocks: step ? programForStep(data, step) : [],
    passed: data.passed.includes(PRACTICE_STEP_ID),
  }
}

export function storyPracticeDraftStore(
  exercise: StoryPracticeExercise,
  lesson: StoryLesson,
  mode: PracticeRunnerMode,
  workTitle: () => string,
): WorkspaceDraftStore {
  return createPracticeDraftStore<StoryDraft>({
    exercise,
    mode,
    workTitle,
    toData: (draft) => storyDataFromPractice(lesson, draft),
    isValid: (value): value is StoryDraft => isValidStoryDraft(value, lesson),
    toEnvelope: (data) => storyEnvelopeFromData(lesson, data),
  })
}

/** 与旧运行器同一条文案规则：通过 → successText；失败 → 练习诊断，缺省用判定原文。 */
export function storyPracticeConclusion(
  exercise: StoryPracticeExercise,
  passed: boolean,
  failure: string | null,
  original: string,
): string {
  if (passed) return exercise.successText
  const diagnosis = failure ? (exercise.diagnoses as Record<string, string | undefined> | undefined)?.[failure] : undefined
  return diagnosis ?? original
}

export type StoryPracticeRunReport = { passed: boolean; failure: string | null }

/**
 * 外壳拿到的运行适配器：执行、舞台、setStep、草稿校验全部原样转发课堂的
 * StoryLessonRunAdapter；只把判定结论换成练习文案（每次真实判定映射一次并缓存，
 * 引用稳定），并在判定变化时上报一次通过 / 失败码，开始运行、停止、重来时清空。
 */
export function storyPracticeRunAdapter(
  inner: StoryLessonRunAdapter,
  exercise: StoryPracticeExercise,
  onJudged: (report: StoryPracticeRunReport) => void,
  onCleared: () => void,
): SlotRunAdapter {
  let source: JudgmentResult | null = null
  let mapped: JudgmentResult | null = null
  const clear = () => {
    source = null
    mapped = null
    queueMicrotask(onCleared)
  }
  return {
    runProgram: (program, onEvent) => {
      clear()
      inner.runProgram(program, onEvent)
    },
    stop: () => {
      clear()
      inner.stop()
    },
    reset: () => {
      clear()
      inner.reset()
    },
    setStep: (stepIndex) => inner.setStep(stepIndex),
    getState: () => inner.getState(),
    validateDraft: inner.validateDraft,
    getStageState: () => inner.getStageState(),
    getLastRunError: () => inner.getLastRunError(),
    getJudgmentResult: () => {
      const judgment = inner.getJudgmentResult()
      if (!judgment) return null
      if (judgment !== source) {
        source = judgment
        const failure = judgment.passed ? null : inner.getStoryJudgment()?.failure ?? null
        mapped = { ...judgment, conclusion: storyPracticeConclusion(exercise, judgment.passed, failure, judgment.conclusion) }
        const report = { passed: judgment.passed, failure }
        // 外壳可能在渲染中读取判定；上报推迟到微任务，避免渲染期写状态。
        queueMicrotask(() => onJudged(report))
      }
      return mapped
    },
  }
}
