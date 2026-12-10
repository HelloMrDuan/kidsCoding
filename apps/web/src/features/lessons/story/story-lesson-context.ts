/**
 * OPS-088：故事课编辑插槽 / 舞台取课的唯一入口。
 *
 * 课堂不提供这个 context：插槽与舞台照旧按 lessonId 查注册表，行为零变化。
 * 课后练习把“源课程 + 一关练习”合成的单关课程注入进来，插槽与舞台就渲染
 * 这节练习课；只有注入课程的 id 与 lessonId 相同时才采用，任何不匹配都退回注册表。
 */
import { createContext, useContext } from 'react'

import type { StoryLesson } from './story-model'
import { getStoryLesson } from './story-registry'

export const StoryLessonOverrideContext = createContext<StoryLesson | null>(null)

export function useStoryLesson(lessonId: string): StoryLesson | null {
  const injected = useContext(StoryLessonOverrideContext)
  return injected && injected.id === lessonId ? injected : getStoryLesson(lessonId)
}
