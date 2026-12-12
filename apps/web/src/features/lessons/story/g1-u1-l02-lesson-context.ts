/**
 * OPS-088：G1-U1-L02 轮流说话插槽取课与判定的唯一入口。
 *
 * 课堂不提供这个 context：插槽照旧使用 G1_U1_L02_STORY_LESSON 与
 * judgeTurnTakingProgram(blocks) 的默认期望对白，行为零变化。
 * 课后对白练习把“源关卡 + 一关练习”合成的单关课程与练习判定注入进来，
 * 插槽就渲染这一关练习；判定仍是同一个 judgeTurnTakingProgram，只换练习
 * 的期望序列并叠加练习句数要求（见 practice/g1-story-practice.ts）。
 */
import { createContext, useContext } from 'react'

import { G1_U1_L02_STORY_LESSON, type StoryLesson } from '@/content/curriculum/g1-u1-story-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import { judgeTurnTakingProgram, type TurnTakingJudgeResult } from './g1-u1-l02-judging'

export type TurnTakingLessonSource = {
  lesson: StoryLesson
  judge: (blocks: ProgramBlock[]) => TurnTakingJudgeResult
}

/** 课堂默认：本课课程 + 默认期望对白（狐狸“你好” → 兔子“很高兴见到你”）。 */
export const CLASSROOM_TURN_TAKING: TurnTakingLessonSource = {
  lesson: G1_U1_L02_STORY_LESSON,
  judge: (blocks) => judgeTurnTakingProgram(blocks),
}

export const TurnTakingLessonContext = createContext<TurnTakingLessonSource | null>(null)

export function useTurnTakingLesson(): TurnTakingLessonSource {
  return useContext(TurnTakingLessonContext) ?? CLASSROOM_TURN_TAKING
}
