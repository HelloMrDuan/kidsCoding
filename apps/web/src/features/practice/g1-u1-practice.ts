/**
 * G1-U1-L01 课后练习（森林剧场）。
 *
 * 复用 L01 的真实故事判定 judgeStoryProgram、Blockly V3 工作区与 L01 舞台；
 * 练习只改变场景目标、移动距离和观众回应要求，不复制课程引擎，也不预放
 * 完整答案。G1 其余课节依赖仍处于 Open 状态的 #605–#608，本批不复制其
 * 课程数据或运行时，待集成后再补。
 */
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { judgeStoryProgram, type StoryJudgeResult, type StoryFailure } from '@/features/lessons/story/g1-u1-l01-judging'

import type {
  StoryPracticeExercise,
  StoryPracticeFailure,
  StoryPracticeGoal,
  StoryPracticeLevel,
} from './practice-model'

const START: ProgramBlock = { type: 'when_start' }
const MOVE: ProgramBlock = { type: 'move_right' }
const SWAP: ProgramBlock = { type: 'switch_character' }
const say = (line: 'opening' | 'ready'): ProgramBlock => ({ type: 'say_line', line })
const P = (...blocks: ProgramBlock[]): ProgramBlock[] => blocks

const ALLOWED = ['when_start', 'say_line', 'move_right', 'switch_character']

const BASIC_SOLUTIONS = [
  P(START, say('opening'), MOVE, MOVE),
  P(START, say('opening'), MOVE, MOVE, MOVE),
]

const ADVANCED_SOLUTIONS = [
  P(START, say('opening'), MOVE, SWAP, say('ready'), MOVE),
  P(START, say('opening'), MOVE, MOVE, SWAP, say('ready'), MOVE),
]

const SOLO_SOLUTIONS = [P(START, say('opening'), MOVE, MOVE, MOVE)]

const DUET_SOLUTIONS = [
  P(START, say('opening'), MOVE, SWAP, say('ready'), MOVE),
  P(START, say('opening'), MOVE, MOVE, SWAP, say('ready'), MOVE),
]

const BASIC_GOAL: StoryPracticeGoal = {
  id: 'opening-walk',
  label: '开场后向右至少两步',
  minFoxPosition: 200,
  minSayCount: 1,
  solutions: BASIC_SOLUTIONS,
}

const ADVANCED_GOAL: StoryPracticeGoal = {
  id: 'audience-answer',
  label: '观众回应并移动',
  minAudiencePosition: 100,
  minSayCount: 2,
  requireExtension: true,
  solutions: ADVANCED_SOLUTIONS,
}

const CREATIVE_GOALS: StoryPracticeGoal[] = [
  {
    id: 'fox-solo',
    label: '狐狸独白版',
    minFoxPosition: 300,
    minSayCount: 1,
    solutions: SOLO_SOLUTIONS,
  },
  {
    id: 'audience-duet',
    label: '观众互动版',
    minAudiencePosition: 100,
    minSayCount: 2,
    requireExtension: true,
    solutions: DUET_SOLUTIONS,
  },
]

const BASE = {
  lessonId: 'G1-U1-L01',
  unitId: 'G1-U1',
  track: 'G1' as const,
  engine: 'story' as const,
  sourceLessonId: 'G1-U1-L01',
  allowedBlocks: ALLOWED,
}

export const G1_U1_PRACTICE: Record<string, StoryPracticeLevel> = {
  'G1-U1-L01': {
    lessonId: 'G1-U1-L01',
    unitId: 'G1-U1',
    track: 'G1',
    exercises: [
      {
        ...BASE,
        id: 'G1-U1-L01/basic',
        kind: 'basic',
        title: '加长彩排',
        scenario: '正式演出前，导演把走位加长了：狐狸打完招呼要走到舞台右侧，不再只走一步。',
        goal: '狐狸先说“欢迎来到森林剧场”，再向右至少移动两次。',
        minutes: [5, 10],
        hints: [
          '先认出两个关键动作：狐狸先说话，再移动。',
          '对白要选“欢迎来到森林剧场”，放在开始事件后面、移动前面。',
          '要走到舞台偏右，至少加两块“向右移动”。',
        ],
        starterBlocks: P(START),
        transfer: '课堂只要求先打招呼再移动一次；练习把走位加长到至少两步。',
        sourceStepId: 'build-opening',
        successText: '狐狸先说出开场白，再真实移动到舞台右侧，至少两步。',
        goals: [BASIC_GOAL],
        counterExamples: [
          { program: P(START, MOVE, say('opening')), failure: 'say_after_move' },
          { program: P(START, say('ready'), MOVE, MOVE), failure: 'wrong_text' },
          { program: P(START, MOVE, MOVE), failure: 'move_only' },
          { program: P(START, say('opening')), failure: 'missing_move' },
        ],
        diagnoses: {
          say_after_move: '对白跑到移动后面了：先让狐狸打招呼，再移动。',
          wrong_text: '开场白选错了：要选“欢迎来到森林剧场”。',
          move_only: '只有移动没有开场白，演出还不算开始。',
          missing_move: '狐狸还站在原地：打招呼后要真的向右移动。',
          fox_not_far_enough: '走位太短了：这个练习要求至少向右移动两步。',
        },
      },
      {
        ...BASE,
        id: 'G1-U1-L01/advanced',
        kind: 'advanced',
        title: '观众也要回应',
        scenario: '演出需要互动：狐狸开场后，兔子观众要接一句“你们准备好了吗？”，并向右移动。',
        goal: '狐狸开场并移动后，切换角色，让观众说出提问并向右移动一次。',
        minutes: [10, 15],
        hints: [
          '先让开场通过：狐狸说开场白，然后移动。',
          '观众要回应，得先“切换角色”，再选“你们准备好了吗？”。',
          '切换后加一句提问，再让观众向右移动一次，才满足“观众也动了”。',
        ],
        starterBlocks: P(START, say('opening'), MOVE),
        transfer: '课堂拓展只要求移动后追加一句提问；练习还要求观众真的移动，形成完整互动。',
        sourceStepId: 'creative-encore',
        successText: '狐狸开场后，观众接话并真实移动，两个角色都参与演出。',
        goals: [ADVANCED_GOAL],
        counterExamples: [
          { program: P(START, say('opening'), MOVE), failure: 'missing_extension' },
          { program: P(START, say('opening'), MOVE, SWAP, say('ready')), failure: 'audience_not_moved' },
          { program: P(START, say('opening'), say('ready'), MOVE), failure: 'missing_extension' },
          { program: P(START, say('opening'), MOVE, SWAP, say('opening'), MOVE), failure: 'missing_extension' },
        ],
        diagnoses: {
          missing_extension: '观众还没有接话：移动后切换角色，再说“你们准备好了吗？”。',
          audience_not_moved: '观众说话了，但没有真的移动：切换后加一块向右移动。',
          wrong_actor: '开场白必须属于狐狸，别在开场时切给观众。',
          say_after_move: '狐狸的开场白要在移动之前。',
        },
      },
      {
        ...BASE,
        id: 'G1-U1-L01/creative',
        kind: 'creative',
        title: '我的谢幕版本',
        scenario: '谢幕方式由你决定：可以让狐狸独自走到舞台深处，也可以让观众一起回应。',
        goal: '先选一个版本，再自己编排；只要真实运行达到所选目标即可。',
        minutes: [15, 30],
        hints: [
          '先选一个版本：狐狸独白，或让观众回应。',
          '独白版要走得更远；互动版要先切角色，再说提问。',
          '两个版本都可以用不同数量的移动积木，只要真实运行满足目标。',
        ],
        starterBlocks: P(START),
        transfer: '课堂只示范一种拓展；练习让孩子选择谢幕版本，并允许多种真实通过路径。',
        sourceStepId: 'creative-encore',
        successText: '孩子选择一个谢幕版本，用自己搭出的程序真实达到所选目标。',
        goals: CREATIVE_GOALS,
        counterExamples: [
          { program: P(START, say('opening'), MOVE, MOVE), failure: 'fox_not_far_enough', goalId: 'fox-solo' },
          { program: P(START, MOVE, MOVE), failure: 'move_only', goalId: 'fox-solo' },
          { program: P(START, say('opening'), MOVE, SWAP, say('ready')), failure: 'audience_not_moved', goalId: 'audience-duet' },
          { program: P(START, say('opening'), MOVE), failure: 'missing_extension', goalId: 'audience-duet' },
        ],
        diagnoses: {
          fox_not_far_enough: '独白版还没走到舞台深处：再加一块向右移动。',
          audience_not_moved: '互动版里观众只说了话，没有移动。',
          missing_extension: '互动版需要观众接话：切换角色后说“你们准备好了吗？”。',
          move_only: '还没有开场白：狐狸要先说话。',
        },
      },
    ],
  },
}

/** Exact practice failure for the chosen goal; the story judge runs every time. */
export type StoryPracticeCheck = {
  passed: boolean
  failure: StoryPracticeFailure | null
  result: StoryJudgeResult
  goal: StoryPracticeGoal
}

export function evaluateStoryPractice(
  exercise: StoryPracticeExercise,
  blocks: ProgramBlock[],
  goalId?: string,
): StoryPracticeCheck {
  const goal = exercise.goals!.find((item) => item.id === goalId) ?? exercise.goals![0]
  const result = judgeStoryProgram(blocks)
  const failed = (failure: StoryPracticeFailure): StoryPracticeCheck => ({ passed: false, failure, result, goal })
  if (!result.passed) return failed((result.failure ?? 'move_only') as StoryFailure)
  if (goal.requireExtension && !result.hasExtension) return failed('missing_extension')
  if (goal.minFoxPosition !== undefined && result.foxPosition < goal.minFoxPosition) return failed('fox_not_far_enough')
  if (goal.minAudiencePosition !== undefined && result.audiencePosition < goal.minAudiencePosition) return failed('audience_not_moved')
  const sayCount = result.frames.filter((frame) => frame.kind === 'say').length
  if (goal.minSayCount !== undefined && sayCount < goal.minSayCount) return failed('too_few_lines')
  return { passed: true, failure: null, result, goal }
}
