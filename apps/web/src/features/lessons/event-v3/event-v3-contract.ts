/**
 * OPS-053：G0-U2 事件课的 V3 课程契约（机械派生自已合并的课程数据）。
 *
 * 全部文案来自 `EventLesson` 原文（story / concept / objectives / steps /
 * hints / reflectionCheck / project），不编新教学点、不改课程数据文件
 * （`g0-u2-event-lessons.ts` 只读）。
 *
 * 与 grid-v3 契约同一形状：
 * - engine='slot'：课程自有编辑器插槽（真实 BlocklyWorkspace，按角色分脚本）+
 *   课程自有舞台插槽（真实 EventStage）；运行检查与判定唯一来源是
 *   EventRunAdapter（checkEventGoal）。
 * - draftKey 必须等于 `kidscoding-draft:<lessonId>`（外壳校验）。
 * - 三级提示取“第一关”的三层提示原文。
 * - 进度不填静态 progress：关进度由插槽实时渲染。
 * - fileCapabilities 全开（导入经 validateDraft 校验本课草稿）。
 * - scopeGap 如实说明：实验课进度只在本机，通过只代表本关真实运行检查合格。
 */
import type { EventLesson, EventLessonStep } from '@/content/curriculum/g0-u2-event-lessons'

import { draftKeyFor, type LessonContract } from '../workspace/lesson-contract'
import { V3_CURRENT_STEP_NOTE, V3_GENERIC_HINTS } from '../workspace/step-coach'
import type { StudioLesson } from '../studio/studio-lesson'
import { v3PreviousLessonLine } from '../v3-unit-context'

const STEP_KIND_LABEL: Record<EventLessonStep['kind'], string> = {
  guided: '引导练习',
  'practice-a': '练习 A',
  'practice-b': '练习 B',
  'error-lab': '错误实验',
  creative: '创意改造',
}

export function eventStepKindLabel(step: EventLessonStep): string {
  return STEP_KIND_LABEL[step.kind]
}

/** 第 N 关（1 起）。 */
export function eventStepNumber(lesson: EventLesson, stepId: string): number {
  return lesson.steps.findIndex((step) => step.id === stepId) + 1
}

export function eventStepText(): string {
  return V3_CURRENT_STEP_NOTE
}

/**
 * goal5（学什么 / 解决问题 / 学完能做什么 / 和上节课的联系 / 当前步骤）：
 * 1. lesson.concept 原文；2. 第一关 predict 原文；3. 第一条 objective 原文；
 * 4. G0-U2 单元序号 + 上一课标题（第一课如实写“无前置课节”）；5. 全部关标题。
 */
export function buildEventGoal5(lesson: EventLesson): [string, string, string, string, string] {
  // 单元序号与上一课按单元计算（G0-U3-L04 的上一课是 L03 网格课）。
  const relation = v3PreviousLessonLine(lesson.id, lesson.concept)
  return [
    `今天学什么：${lesson.concept}。`,
    `要解决什么问题：${lesson.steps[0]?.predict ?? lesson.story}`,
    `学完能做什么：${lesson.objectives[0] ?? lesson.concept}`,
    relation,
    eventStepText(),
  ]
}

export function buildEventScopeGap(lesson: EventLesson): string {
  return `这是实验课（trial）：进度只保存在这台设备的浏览器里；通过只表示本关真实运行检查合格，不等于完全掌握“${lesson.concept}”。`
}

/** 课程契约（不含 studio 路由附加字段）。 */
export function buildEventContract(lesson: EventLesson): LessonContract {
  return {
    lessonId: lesson.id,
    title: lesson.title,
    goal5: buildEventGoal5(lesson),
    brief: `目标：${lesson.objectives.join('；')}。`,
    step: eventStepText(),
    hints: [...V3_GENERIC_HINTS],
    engine: 'slot',
    judging: {
      stageRule: '运行检查时依次触发本关的事件，舞台上的角色真的按积木做出了目标动作，没做不该做的动作。',
      taskRule: '在当前关给要求的角色拼好事件和动作，按“运行检查”真实通过；错误实验须先按原样运行检查看到错误，再修好。',
      knowledgeRule: `本课知识点：${lesson.concept}。`,
      scopeLabel: '教学定向',
    },
    draftKey: draftKeyFor(lesson.id),
    scopeGap: buildEventScopeGap(lesson),
    taskPanelMode: 'slot',
    fileCapabilities: {
      canNew: true,
      canSave: true,
      canExport: true,
      canImport: true,
      canReset: true,
    },
  }
}

/** 玩法帮助（StudioShell 抽屉）：只给通用玩法，不罗列其他关的步骤。 */
export function buildEventHelp(lesson: EventLesson): { title: string; body: string[] } {
  return {
    title: `${lesson.title} · 玩法帮助`,
    body: [
      '玩法：先在编辑器上方选好要编程的角色，把积木从左边拖到画布上，接在“开始时”或“被点击时”下面，再按“运行检查”。检查会依次按开始旗、点角色，看舞台是不是符合目标。',
      '自由试一试：舞台上可以直接按开始旗、点角色，看看你的程序会让谁动起来；想好了再按“运行检查”。',
      '改积木：选中积木后可以删除，也可以拖回工具箱；想从头来，按壳里的“恢复初始”。',
      '提示：先读当前关卡片；卡住了再点“卡住了？看提示”，一次只看一层。',
    ],
  }
}

/** StudioShell 需要的课程视图（契约 + 返回入口 + 帮助）。 */
export function buildEventStudioLesson(lesson: EventLesson): StudioLesson {
  return {
    ...buildEventContract(lesson),
    backHref: `/learn/catalog/${lesson.id}`,
    help: buildEventHelp(lesson),
  }
}
