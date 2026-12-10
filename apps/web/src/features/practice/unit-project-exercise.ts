import type {
  EventPracticeExercise,
  GridPracticeExercise,
  PracticeExercise,
  ScratchPracticeExercise,
  U4PracticeExercise,
  UnitPracticeProject,
  WorkspacePracticeExercise,
} from './practice-model'

/** 单元项目 → 运行器可接受的练习对象（OPS-088 自 unit-practice-client.tsx 原样移出，逻辑不变）。 */
function projectAsExercise(project: UnitPracticeProject): GridPracticeExercise {
  return {
    id: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    track: project.track,
    kind: 'creative',
    engine: 'grid',
    title: project.title,
    scenario: project.theme,
    goal: project.goals.join('；'),
    minutes: [20, 40],
    hints: project.suggestions,
    allowedBlocks: project.allowedBlocks,
    starterBlocks: project.starterBlocks,
    transfer: '单元综合项目：把本单元知识组合使用，允许不同路线与不同讲述。',
    level: project.level!,
    solutions: project.solutions ?? [],
    counterExamples: project.counterExamples ?? [],
  }
}

function projectAsEventExercise(project: UnitPracticeProject): EventPracticeExercise {
  return {
    id: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    track: project.track,
    kind: 'creative',
    engine: 'event',
    title: project.title,
    scenario: project.theme,
    goal: project.goals.join('；'),
    minutes: [20, 40],
    hints: project.suggestions,
    allowedBlocks: project.allowedBlocks,
    starterBlocks: [],
    starterScripts: project.eventStarterScripts,
    transfer: '单元综合项目：把本单元的事件、角色与铃声组合成一场演出。',
    level: project.eventLevel!,
    editable: project.editable ?? [],
    goalSpec: project.goalSpec!,
    solutions: project.eventSolutions ?? [],
    counterExamples: [],
    choices: project.choices,
  }
}

function projectAsScratchExercise(project: UnitPracticeProject): ScratchPracticeExercise {
  return {
    id: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    track: project.track,
    kind: 'creative',
    engine: 'scratch',
    title: project.title,
    scenario: project.theme,
    goal: project.goals.join('；'),
    minutes: [20, 40],
    hints: project.suggestions,
    allowedBlocks: [],
    starterBlocks: [],
    transfer: project.platform === 'g3-golden'
      ? '单元综合项目：把本单元知识组合成自己的作品，自动检查只覆盖真实 VM 能客观确认的部分。'
      : '单元综合项目：把本单元的舞台、角色、造型、声音、广播和顺序组合成一场自己的演出。',
    sourceLessonId: project.sourceLessonId ?? '',
    taskId: project.sourceTaskId ?? 'create',
    sourceStep: project.sourceStep ?? 0,
    platform: project.platform,
    requiredCapabilities: project.objectiveAcceptance,
    openEnded: true,
  }
}

function projectAsWorkspaceExercise(project: UnitPracticeProject): WorkspacePracticeExercise {
  if (!project.sourceLessonId || !project.workspaceLevelId || !project.workspaceEvaluate) {
    throw new Error(`${project.id} 缺少 LessonWorkspace 项目依赖`)
  }
  return {
    id: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    track: project.track,
    kind: 'creative',
    engine: 'workspace',
    title: project.title,
    scenario: project.theme,
    goal: project.goals.join('；'),
    minutes: [20, 40],
    hints: project.suggestions,
    allowedBlocks: project.allowedBlocks,
    starterBlocks: project.starterBlocks,
    transfer: '单元综合项目：把本单元的随机、循环、判断与结束条件组合成一局完整的接力赛。',
    sourceLessonId: project.sourceLessonId,
    initialLevel: project.workspaceLevelId,
    draftId: project.id.replace(/[^A-Za-z0-9-]+/g, '-'),
    evaluate: project.workspaceEvaluate,
    openEnded: true,
  }
}

function projectAsU4Exercise(project: UnitPracticeProject): U4PracticeExercise {
  if (!project.sourceLessonId || !project.u4LevelId) {
    throw new Error(`${project.id} 缺少 Scratch GUI 项目依赖`)
  }
  return {
    id: project.id,
    lessonId: project.unitId,
    unitId: project.unitId,
    track: project.track,
    kind: 'creative',
    engine: 'u4',
    title: project.title,
    scenario: project.theme,
    goal: project.goals.join('；'),
    minutes: [20, 40],
    hints: project.suggestions,
    allowedBlocks: [],
    starterBlocks: [],
    transfer: '单元综合项目：把操作、规则、得分、胜负和重开组合成一个能完整玩两轮的作品。',
    sourceLessonId: project.sourceLessonId,
    sourceLevelId: project.u4LevelId,
    step: project.u4Step ?? '先按验收清单检查一次，再逐项补上缺的部分。',
    objectiveCapabilities: project.objectiveAcceptance,
    draftId: project.id.replace(/[^A-Za-z0-9-]+/g, '-'),
    openEnded: true,
  }
}

/** 单元项目页使用的唯一转换入口：故事项目用登记的 storyExercise，其余按引擎转换。 */
export function projectAsPracticeExercise(project: UnitPracticeProject): PracticeExercise {
  if (project.engine === 'story' && project.storyExercise) return project.storyExercise
  if (project.engine === 'event') return projectAsEventExercise(project)
  if (project.engine === 'scratch') return projectAsScratchExercise(project)
  if (project.engine === 'workspace') return projectAsWorkspaceExercise(project)
  if (project.engine === 'u4') return projectAsU4Exercise(project)
  return projectAsExercise(project)
}
