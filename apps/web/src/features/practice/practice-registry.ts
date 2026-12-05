/**
 * 课后练习注册表：只登记已经有真实可玩课程、引擎与课后练习数据的课节。
 * 未登记（或依赖 PR 尚未集成）的课节返回 null，入口如实显示“依赖未集成”，
 * 不用占位课程、静态图或伪造运行结果顶替。
 */
import { G0_U1_PRACTICE, G0_U1_PROJECT } from './g0-u1-practice'
import { G0_U2_PRACTICE, G0_U2_PROJECT } from './g0-u2-practice'
import { G0_U3_EVENT_PRACTICE, G0_U3_GRID_PRACTICE, G0_U3_PROJECT } from './g0-u3-practice'
import { G0_U4_PRACTICE, G0_U4_PROJECT } from './g0-u4-practice'
import { G1_STORY_PRACTICE, G1_STORY_PROJECTS } from './g1-story-practice'
import { G1_U1_PRACTICE } from './g1-u1-practice'
import { G2_U1_PRACTICE, G2_U1_PROJECT } from './g2-u1-practice'
import { G2_U2_PRACTICE, G2_U2_PROJECT } from './g2-u2-practice'
import { G2_U3_PRACTICE } from './g2-u3-practice'
import { G2_U3_PROJECT, G2_U3_WORKSPACE_PRACTICE } from './g2-u3-workspace-practice'
import { G2_U4_PRACTICE, G2_U4_PROJECT } from './g2-u4-practice'
import { G3_U1_PRACTICE, G3_U1_PROJECT, G3_U2_PRACTICE, G3_U2_PROJECT, G3_U3_PRACTICE, G3_U3_PROJECT, G3_U4_PRACTICE, G3_U4_PROJECT } from './g3-practice'
import type { GridPracticeLevel, PracticeExercise, PracticeKind, PracticeLevel, ScratchPracticeLevel, UnitPracticeProject } from './practice-model'

const PRACTICE_LEVELS: Record<string, PracticeLevel> = {
  ...G0_U1_PRACTICE,
  ...G0_U2_PRACTICE,
  ...G0_U3_GRID_PRACTICE,
  ...G0_U3_EVENT_PRACTICE,
  ...G0_U4_PRACTICE,
  ...G1_U1_PRACTICE,
  ...G1_STORY_PRACTICE,
  ...G2_U1_PRACTICE,
  ...G2_U2_PRACTICE,
  ...G2_U3_PRACTICE,
  ...G2_U3_WORKSPACE_PRACTICE,
  ...G2_U4_PRACTICE,
  ...G3_U1_PRACTICE,
  ...G3_U2_PRACTICE,
  ...G3_U3_PRACTICE,
  ...G3_U4_PRACTICE,
}

const UNIT_PROJECTS: Record<string, UnitPracticeProject> = {
  [G0_U1_PROJECT.unitId]: G0_U1_PROJECT,
  [G0_U2_PROJECT.unitId]: G0_U2_PROJECT,
  [G0_U3_PROJECT.unitId]: G0_U3_PROJECT,
  [G0_U4_PROJECT.unitId]: G0_U4_PROJECT,
  ...G1_STORY_PROJECTS,
  [G2_U1_PROJECT.unitId]: G2_U1_PROJECT,
  [G2_U2_PROJECT.unitId]: G2_U2_PROJECT,
  [G2_U3_PROJECT.unitId]: G2_U3_PROJECT,
  [G2_U4_PROJECT.unitId]: G2_U4_PROJECT,
  [G3_U1_PROJECT.unitId]: G3_U1_PROJECT,
  [G3_U2_PROJECT.unitId]: G3_U2_PROJECT,
  [G3_U3_PROJECT.unitId]: G3_U3_PROJECT,
  [G3_U4_PROJECT.unitId]: G3_U4_PROJECT,
}

export function getPracticeLevel(lessonId: string): PracticeLevel | null {
  return PRACTICE_LEVELS[lessonId] ?? null
}

/** G0-U1 网格练习的精确类型；其他单元可能使用事件引擎，按引擎选择页面。 */
export function getGridPracticeLevel(lessonId: string): GridPracticeLevel | null {
  const level = PRACTICE_LEVELS[lessonId]
  return level && level.exercises[0].engine === 'grid' ? (level as GridPracticeLevel) : null
}

/** G3 Scratch 练习：复用真实 Golden 课堂编辑器与 judge。 */
export function getScratchPracticeLevel(lessonId: string): ScratchPracticeLevel | null {
  const level = PRACTICE_LEVELS[lessonId]
  return level && level.exercises[0].engine === 'scratch' ? (level as unknown as ScratchPracticeLevel) : null
}

export function getPracticeExercise(lessonId: string, kind: PracticeKind): PracticeExercise | null {
  const level = getPracticeLevel(lessonId)
  return level?.exercises.find((exercise) => exercise.kind === kind) ?? null
}

export function getPracticeExerciseById(exerciseId: string): PracticeExercise | null {
  for (const level of Object.values(PRACTICE_LEVELS)) {
    const found = level.exercises.find((exercise) => exercise.id === exerciseId)
    if (found) return found
  }
  return null
}

export function getUnitPracticeProject(unitId: string): UnitPracticeProject | null {
  return UNIT_PROJECTS[unitId] ?? null
}

export function listUnitPracticeProjects(): UnitPracticeProject[] {
  return Object.values(UNIT_PROJECTS)
}

export function listPracticeLessons(unitId?: string): PracticeLevel[] {
  return Object.values(PRACTICE_LEVELS).filter((level) => !unitId || level.unitId === unitId)
}

export function practiceRoute(lessonId: string, kind?: PracticeKind): string {
  return `/learn/practice/${encodeURIComponent(lessonId)}${kind ? `?exercise=${encodeURIComponent(`${lessonId}/${kind}`)}` : ''}`
}

export function unitPracticeRoute(unitId: string): string {
  return `/learn/practice/unit/${encodeURIComponent(unitId)}`
}
