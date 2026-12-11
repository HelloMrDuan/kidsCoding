import type {
  EventPracticeExercise,
  GridPracticeExercise,
  PracticeExercise,
  ScratchPracticeExercise,
  StoryPracticeExercise,
  U4PracticeExercise,
  WorkspacePracticeExercise,
} from './practice-model'

/** 运行器选择结果：名称即组件名，exercise 已收窄到该运行器接受的类型。 */
export type PracticeRunnerChoice =
  | { runner: 'StoryPracticeRunner'; exercise: StoryPracticeExercise }
  | { runner: 'SharedStoryPracticeRunner'; exercise: StoryPracticeExercise }
  | { runner: 'StoryV3PracticeRunner'; exercise: StoryPracticeExercise }
  | { runner: 'EventPracticeRunner'; exercise: EventPracticeExercise }
  | { runner: 'GridPracticeRunner'; exercise: GridPracticeExercise }
  | { runner: 'G3PracticeRunner'; exercise: ScratchPracticeExercise }
  | { runner: 'G2GoldenPracticeRunner'; exercise: ScratchPracticeExercise }
  | { runner: 'ScratchPracticeRunner'; exercise: ScratchPracticeExercise }
  | { runner: 'WorkspacePracticeRunner'; exercise: WorkspacePracticeExercise }
  | { runner: 'U4PracticeRunner'; exercise: U4PracticeExercise }
  | { runner: null }

/**
 * 练习中心与单元项目页共用的唯一引擎 → 运行器映射（OPS-088）。
 * 分支顺序与条件即练习中心原有分派。G1-U1-L01 黄金课堂练习运行器没有项目模式，
 * 项目不走它；平台标记（g3-golden / g2-golden）对练习与项目同样生效。
 * G1 其余故事练习与项目（有 practiceGoal）与对话类练习（dialogueExpected，G1-U1-L02）
 * 都走 V3 故事工作台：对话类挂课堂同一套轮流说话插槽 / 舞台 / 运行适配器。
 * 两者都没有的故事练习才退回共享故事运行器。
 */
export function selectPracticeRunner(exercise: PracticeExercise, project: boolean): PracticeRunnerChoice {
  switch (exercise.engine) {
    case 'story':
      if (!project && exercise.lessonId === 'G1-U1-L01') return { runner: 'StoryPracticeRunner', exercise }
      return exercise.dialogueExpected || exercise.practiceGoal
        ? { runner: 'StoryV3PracticeRunner', exercise }
        : { runner: 'SharedStoryPracticeRunner', exercise }
    case 'event':
      return { runner: 'EventPracticeRunner', exercise }
    case 'grid':
      return { runner: 'GridPracticeRunner', exercise }
    case 'scratch':
      if (exercise.platform === 'g3-golden') return { runner: 'G3PracticeRunner', exercise }
      if (exercise.platform === 'g2-golden') return { runner: 'G2GoldenPracticeRunner', exercise }
      return { runner: 'ScratchPracticeRunner', exercise }
    case 'workspace':
      return { runner: 'WorkspacePracticeRunner', exercise }
    case 'u4':
      return { runner: 'U4PracticeRunner', exercise }
    default:
      return { runner: null }
  }
}
