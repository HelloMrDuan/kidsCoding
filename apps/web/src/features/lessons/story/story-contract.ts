/**
 * RELEASE-105 G1 configurable story contract.
 *
 * Translates one lesson's own data into the shared LessonWorkspace contract.
 * No lesson copy is hardcoded here: titles, goals, steps, hints and draft keys
 * all come from the selected lesson.
 */
import type { LessonContract } from '@/features/lessons/workspace/lesson-contract'

import type { StoryLesson } from './story-model'

export function storyContractFor(lesson: StoryLesson): LessonContract {
  const first = lesson.steps[0]
  const hints = first.hints.map((text, index) => ({
    level: (index + 1) as 1 | 2 | 3,
    title: ['一级提示：方向', '二级提示：知识点与积木', '三级提示：局部示范与调试线索'][index],
    text,
  }))
  return {
    lessonId: lesson.id,
    engine: 'slot',
    title: lesson.title,
    goal5: [
      `今天学什么：${lesson.objective}`,
      `要解决什么问题：${lesson.story}`,
      `学完能做什么：${lesson.objective}`,
      `和前面课的联系：完成 G1 ${lesson.unit} 第 ${lesson.order} 课，继续用真实积木讲故事。`,
      `当前要完成哪一步：${first.title}。`,
    ],
    brief: `目标：${lesson.objective} 先预测，再搭建、运行验证、修错，最后完成自己的创意版本。`,
    step: `走完 ${lesson.steps.length} 关：${lesson.steps.map((step) => step.title).join('、')}。`,
    hints: hints.map((hint) => `${hint.title}：${hint.text}`) as [string, string, string],
    structuredHints: hints,
    judging: {
      stageRule: '舞台结果：场景、角色位置、对白、字幕和播报都来自本次真实运行。',
      taskRule: `任务判定：${lesson.steps.map((step) => step.goalText).join('；')}。`,
      knowledgeRule: `知识证据：${lesson.objective}必须由学生自己搭出的程序产生。`,
      scopeLabel: '教学定向',
    },
    draftKey: `kidscoding-draft:${lesson.id}`,
    methodSteps: lesson.steps.map((step) => step.instruction),
    scopeGap: '这是实验课，成绩只保存在本机，不是正式课程成绩；通过只表示本次运行合格。',
    activities: [
      { level: 1, title: '探索预测：先猜再运行', text: lesson.steps[0]?.taskCard ?? '' },
      { level: 2, title: '独立解决：自己搭建并验收', text: lesson.steps[1]?.taskCard ?? '' },
      { level: 3, title: '迁移创作：做自己的版本', text: lesson.steps.find((step) => step.kind === 'creative')?.taskCard ?? '' },
    ],
    foldTaskExtras: true,
    fileCapabilities: {
      canNew: true,
      canSave: true,
      canExport: true,
      canImport: true,
      canReset: true,
    },
  }
}
