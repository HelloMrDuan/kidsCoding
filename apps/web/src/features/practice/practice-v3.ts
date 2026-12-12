/**
 * OPS-088：G0 课后练习 / 单元项目迁入已认可的 V3 Blockly 工作台。
 *
 * 不逐题复制页面：每道网格 / 事件练习在这里机械派生成“只有一关”的
 * GridLesson / EventLesson，交给课堂同一套 GridEditorSlot / GridStageSlot
 * （EventEditorSlot / EventStageSlot）与 GridRunAdapter / EventRunAdapter
 * 运行和判定（session.practice 开关只隐藏课堂关卡流程）。
 *
 * 保留原练习的一切：
 * - 任务、积木白名单、起始程序、舞台关卡、三层提示、诊断文案全部取练习数据原文；
 * - 判定仍是同一引擎（runGridProgram / checkEventGoal），不另写规则；
 * - 草稿与通过记录仍写原练习信封 kids-post-practice-v1（practice-storage），
 *   不写课程草稿键 kidscoding-draft:*，也不写正式课程进度；
 * - 通过记录只升不降（与 G2/G3 golden 练习一致）；记录读不出时拒绝保存，不覆盖。
 */
import type { GridLesson, GridLessonStep } from '@/content/curriculum/g0-u1-grid-lessons'
import { toEventScripts, type EventLesson, type EventLessonStep } from '@/content/curriculum/g0-u2-event-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import type { EventActorId } from '@/features/lessons/event/event-engine'
import { coerceEventDraft, emptyEventDraft, isValidEventDraft, type EventSlotData } from '@/features/lessons/event-v3/event-v3-draft'
import { coerceGridDraft, emptyGridDraft, isValidGridDraft, type GridSlotData } from '@/features/lessons/grid-v3/grid-v3-draft'
import type { StudioLesson } from '@/features/lessons/studio/studio-lesson'
import { draftKeyFor } from '@/features/lessons/workspace/lesson-contract'
import type { WorkspaceDraftStore } from '@/features/lessons/workspace/lesson-workspace'
import type { PracticeHintCoach } from '@/features/lessons/workspace/practice-hint-coach'

import type { EventPracticeExercise, GridPracticeExercise, StoryPracticeExercise } from './practice-model'
import {
  PRACTICE_UNREADABLE_MESSAGE,
  readPracticeDraftState,
  savePracticeDraft,
  type PracticeDraft,
} from './practice-storage'

/** 派生单关课唯一的关 id。 */
export const PRACTICE_STEP_ID = 'practice'

export type PracticeRunnerMode = 'exercise' | 'project'

const KIND_LABEL = { basic: '基础', advanced: '进阶', creative: '创作' } as const

/** G0 网格 / 事件 + G1 故事练习共用的派生规则（OPS-088）。 */
export type AnyPractice = GridPracticeExercise | EventPracticeExercise | StoryPracticeExercise

/** 派生课的 lessonId：与课程 id 不同，课堂旧草稿与课程草稿键永远不会被读到。 */
export function practiceLessonId(exercise: Pick<AnyPractice, 'id'>): string {
  return `practice-${exercise.id.replace(/[^A-Za-z0-9-]+/g, '-')}`
}

/** 工作台任务卡上的练习标签（替代课堂的“第 N / M 关”）。 */
export function practiceLabel(exercise: Pick<AnyPractice, 'kind' | 'minutes'>, mode: PracticeRunnerMode): string {
  if (mode === 'project') return '单元综合项目'
  return `课后练习 · ${KIND_LABEL[exercise.kind]} · ${exercise.minutes[0]}–${exercise.minutes[1]} 分钟`
}

export function practiceHints(exercise: AnyPractice): [string, string, string] {
  return [exercise.hints[0], exercise.hints[1], exercise.hints[2]]
}

/**
 * 故事 / 对白练习任务栏三级提示入口的数据（迁移缺失整改）：与 Grid/Event 教练卡
 * 同一份 practiceHints 原文，换练习即重新折叠。
 */
export function practiceHintCoachFor(exercise: AnyPractice): PracticeHintCoach {
  return { key: exercise.id, title: exercise.title, hints: practiceHints(exercise) }
}

/**
 * 网格练习 → 单关 GridLesson。
 * - kind 'guided'：教练卡原样使用练习的三层提示（不替换第三层）。
 * - goalChoices → creative：没有单独关卡的选项只换目标格；带关卡的选项
 *   （脚印 / 水坑 / 花盆 / 过桥）用 layouts，与旧运行器 `{...choice.level, goal}` 一致。
 * - solutions / counterExamples 只供数据测试使用，运行时不读，这里不复制。
 */
export function gridPracticeLesson(exercise: GridPracticeExercise): GridLesson {
  const choices = exercise.goalChoices
  const withLayouts = !!choices?.some((choice) => choice.level)
  const step: GridLessonStep = {
    id: PRACTICE_STEP_ID,
    kind: 'guided',
    title: exercise.title,
    instruction: exercise.goal,
    predict: exercise.scenario,
    level: exercise.level,
    allowedBlocks: [...exercise.allowedBlocks],
    starterBlocks: exercise.starterBlocks,
    hints: practiceHints(exercise),
    solutions: [],
    counterExamples: [],
    ...(choices
      ? {
          creative: {
            prompt: '先选一个目标：',
            goalChoices: choices.map((choice) => choice.cell),
            labels: choices.map((choice) => choice.label),
            ...(withLayouts
              ? { layouts: choices.map((choice) => ({ ...(choice.level ?? exercise.level), goal: choice.cell })) }
              : {}),
          },
        }
      : {}),
  }
  return {
    id: practiceLessonId(exercise),
    title: exercise.title,
    story: exercise.scenario,
    concept: exercise.title,
    objectives: [exercise.goal],
    diagnoses: { ...(exercise.diagnoses ?? {}) },
    steps: [step],
    // 练习没有整课完成页（practice 模式不渲染），这些课堂字段保持空。
    reflection: '',
    reflectionCheck: { question: '', options: [], why: '' },
    parentQuestion: '',
  }
}

/** 事件练习 → 单关 EventLesson（目标、起始脚本、创意选角色原样搬运）。 */
export function eventPracticeLesson(exercise: EventPracticeExercise): EventLesson {
  const choices = exercise.choices
  const step: EventLessonStep = {
    id: PRACTICE_STEP_ID,
    kind: 'guided',
    title: exercise.title,
    instruction: exercise.goal,
    predict: exercise.scenario,
    level: exercise.level,
    editable: [...exercise.editable],
    allowedBlocks: [...exercise.allowedBlocks],
    starter: toEventScripts(exercise.starterScripts ?? {}),
    goal: exercise.goalSpec,
    hints: practiceHints(exercise),
    solutions: [],
    counterExamples: [],
    ...(choices
      ? {
          creative: {
            prompt: '先选一位角色：',
            choices: choices.map((choice) => choice.target),
            labels: choices.map((choice) => choice.label),
          },
        }
      : {}),
  }
  return {
    id: practiceLessonId(exercise),
    title: exercise.title,
    story: exercise.scenario,
    concept: exercise.title,
    objectives: [exercise.goal],
    diagnoses: { ...(exercise.diagnoses ?? {}) },
    steps: [step],
    reflection: '',
    reflectionCheck: { question: '', options: [], why: '' },
    parentQuestion: '',
    review: { whatIf: '', answer: '' },
    project: { stepId: PRACTICE_STEP_ID, title: exercise.title, passedText: '' },
  }
}

/** 初始草稿：创意练习预选第一个目标 / 角色（与旧运行器默认一致）。 */
export function gridPracticeInitial(lesson: GridLesson): GridSlotData {
  const empty = emptyGridDraft(lesson)
  const first = lesson.steps[0]?.creative?.goalChoices[0]
  return first ? { ...empty, creative: { [PRACTICE_STEP_ID]: { goal: first } } } : empty
}

export function eventPracticeInitial(lesson: EventLesson): EventSlotData {
  const empty = emptyEventDraft(lesson)
  const first = lesson.steps[0]?.creative?.choices[0]
  return first ? { ...empty, creative: { [PRACTICE_STEP_ID]: { target: first } } } : empty
}

/** 练习信封 → 网格插槽草稿（宽松恢复：非法字段由 coerce 丢弃，不冒充通过）。 */
export function gridDataFromPractice(lesson: GridLesson, draft: PracticeDraft): GridSlotData {
  const initial = gridPracticeInitial(lesson)
  const step = lesson.steps[0]
  const goal = draft.goal && step.creative?.goalChoices.some((cell) => cell.x === draft.goal!.x && cell.y === draft.goal!.y)
    ? draft.goal
    : undefined
  return coerceGridDraft(lesson, {
    ...initial,
    programs: { [PRACTICE_STEP_ID]: draft.blocks.length > 0 ? draft.blocks : initial.programs[PRACTICE_STEP_ID] },
    passed: draft.passed ? [PRACTICE_STEP_ID] : [],
    ...(goal ? { creative: { [PRACTICE_STEP_ID]: { goal } } } : {}),
  })
}

/** 练习信封 → 事件插槽草稿（旧信封只有 blocks 时按旧运行器规则放到第一个可编辑角色）。 */
export function eventDataFromPractice(lesson: EventLesson, draft: PracticeDraft): EventSlotData {
  const initial = eventPracticeInitial(lesson)
  const step = lesson.steps[0]
  const starter = initial.programs[PRACTICE_STEP_ID] ?? {}
  const scripts: Record<string, ProgramBlock[]> = draft.scripts && Object.keys(draft.scripts).length > 0
    ? { ...starter, ...draft.scripts }
    : draft.blocks.length > 0
      ? { ...starter, [step.editable[0]]: draft.blocks }
      : { ...starter }
  return coerceEventDraft(lesson, {
    ...initial,
    programs: { [PRACTICE_STEP_ID]: scripts },
    passed: draft.passed ? [PRACTICE_STEP_ID] : [],
  })
}

type PracticeIdentity = Pick<AnyPractice, 'id' | 'lessonId' | 'unitId' | 'kind' | 'title'>

function browserStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage ?? null
  } catch {
    return null
  }
}

/**
 * 外壳可注入的练习草稿读写口。
 * - 读：信封读不出 → 拒绝恢复（reason），不当作“没有存档”；没有信封 → 用初始草稿。
 * - 写：先重读信封，读不出就拒绝写；通过记录 = 本次草稿通过 或 已有通过（只升不降）。
 * - workTitle 由外层输入框提供；没填时沿用已有作品名。
 */
export function createPracticeDraftStore<Data>({
  exercise,
  mode,
  toData,
  isValid,
  toEnvelope,
  workTitle,
}: {
  exercise: PracticeIdentity
  mode: PracticeRunnerMode
  toData: (draft: PracticeDraft) => Data
  isValid: (value: unknown) => value is Data
  toEnvelope: (data: Data) => Pick<PracticeDraft, 'blocks' | 'scripts' | 'goal'> & { passed: boolean }
  workTitle: () => string
}): WorkspaceDraftStore {
  return {
    load: (_lessonId, owner) => {
      const storage = browserStorage()
      if (!storage) return { data: null, reason: '本机存储不可用' }
      const read = readPracticeDraftState(storage, owner, exercise.id)
      if (read.status === 'unreadable') return { data: null, reason: PRACTICE_UNREADABLE_MESSAGE }
      if (read.status !== 'found') return { data: null, reason: null }
      return { data: toData(read.draft), reason: null }
    },
    save: (_lessonId, script, owner) => {
      const storage = browserStorage()
      if (!storage) return { ok: false, reason: '本机存储不可用，未能保存' }
      if (!isValid(script)) return { ok: false, reason: '练习数据不合法，未能保存' }
      const prior = readPracticeDraftState(storage, owner, exercise.id)
      if (prior.status === 'unreadable') return { ok: false, reason: PRACTICE_UNREADABLE_MESSAGE }
      const before = prior.status === 'found' ? prior.draft : null
      const envelope = toEnvelope(script)
      const title = workTitle().trim() || before?.workTitle
      try {
        savePracticeDraft(storage, owner, {
          exerciseId: exercise.id,
          lessonId: exercise.lessonId,
          unitId: exercise.unitId,
          kind: mode === 'project' ? 'project' : exercise.kind,
          title: exercise.title,
          blocks: envelope.blocks,
          ...(envelope.scripts ? { scripts: envelope.scripts } : {}),
          ...(envelope.goal ? { goal: envelope.goal } : {}),
          passed: envelope.passed || before?.passed === true,
          ...(title ? { workTitle: title } : {}),
        })
        return { ok: true }
      } catch {
        return { ok: false, reason: '学习身份未确认或本机存储不可用，未能保存' }
      }
    },
  }
}

export function gridPracticeDraftStore(
  exercise: GridPracticeExercise,
  lesson: GridLesson,
  mode: PracticeRunnerMode,
  workTitle: () => string,
): WorkspaceDraftStore {
  return createPracticeDraftStore<GridSlotData>({
    exercise,
    mode,
    workTitle,
    toData: (draft) => gridDataFromPractice(lesson, draft),
    isValid: (value): value is GridSlotData => isValidGridDraft(lesson, value),
    toEnvelope: (data) => {
      const goal = data.creative?.[PRACTICE_STEP_ID]?.goal
      return {
        blocks: data.programs[PRACTICE_STEP_ID] ?? [],
        passed: data.passed.includes(PRACTICE_STEP_ID),
        ...(goal ? { goal } : {}),
      }
    },
  })
}

export function eventPracticeDraftStore(
  exercise: EventPracticeExercise,
  lesson: EventLesson,
  mode: PracticeRunnerMode,
  workTitle: () => string,
): WorkspaceDraftStore {
  return createPracticeDraftStore<EventSlotData>({
    exercise,
    mode,
    workTitle,
    toData: (draft) => eventDataFromPractice(lesson, draft),
    isValid: (value): value is EventSlotData => isValidEventDraft(lesson, value),
    toEnvelope: (data) => ({
      blocks: [],
      scripts: { ...(data.programs[PRACTICE_STEP_ID] ?? {}) } as Partial<Record<EventActorId, ProgramBlock[]>>,
      passed: data.passed.includes(PRACTICE_STEP_ID),
    }),
  })
}

/** 回课堂入口（与练习中心“回课堂”相同的路由）。 */
export function practiceClassroomHref(exercise: Pick<AnyPractice, 'engine' | 'lessonId'>, mode: PracticeRunnerMode): string {
  if (mode === 'project') return '/learn/map'
  if (exercise.engine === 'story') return `/learn/story-lab/${exercise.lessonId}/golden`
  return exercise.engine === 'event' ? `/studio/blockly/event/${exercise.lessonId}` : `/studio/blockly/grid/${exercise.lessonId}`
}

/** StudioShell 合同：全部文案来自练习数据原文。 */
export function practiceStudioLesson(
  exercise: AnyPractice,
  lessonId: string,
  mode: PracticeRunnerMode,
): StudioLesson {
  const label = practiceLabel(exercise, mode)
  return {
    lessonId,
    title: `${mode === 'project' ? '单元项目' : `${KIND_LABEL[exercise.kind]}练习`}：${exercise.title}`,
    goal5: [
      `练什么：${exercise.title}。`,
      `情境：${exercise.scenario}`,
      `目标：${exercise.goal}`,
      `和课堂的联系：${exercise.transfer}`,
      `${label}；真实运行通过才算完成，单独记录，不计入正式课程。`,
    ],
    brief: `目标：${exercise.goal}`,
    step: exercise.title,
    hints: practiceHints(exercise),
    engine: 'slot',
    judging: {
      stageRule: '按“运行”后，舞台上真实执行的结果要达到练习目标。',
      taskRule: '在这一关拼好程序并真实运行；通过只写入本机的练习记录。',
      knowledgeRule: `对应课堂：${exercise.lessonId}。`,
      scopeLabel: mode === 'project' || exercise.kind === 'creative' ? '开放创作' : '教学定向',
    },
    draftKey: draftKeyFor(lessonId),
    scopeGap: '课后练习只保存在这台设备的浏览器里，单独记录，不计入正式课程完成。',
    taskPanelMode: 'slot',
    fileCapabilities: {
      canNew: false,
      canSave: true,
      canExport: false,
      canImport: false,
      canReset: true,
    },
    backHref: practiceClassroomHref(exercise, mode),
    help: {
      title: `${exercise.title} · 玩法帮助`,
      body: [
        '把积木从左边拖到画布上，接在事件积木下面，再按“运行”。',
        '卡住了先读任务卡，再一层一层看提示。',
        '想从头来，用文件菜单里的“恢复初始”；已保存的通过记录不会被删掉。',
      ],
    },
  }
}
