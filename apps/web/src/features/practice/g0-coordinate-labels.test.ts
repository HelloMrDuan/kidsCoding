import { describe, expect, it } from 'vitest'

import { g0u1GridLessons, type GridLessonStep } from '@/content/curriculum/g0-u1-grid-lessons'
import { g0u3LoopLessons } from '@/content/curriculum/g0-u3-loop-lessons'
import { g0u4ConditionLessonList } from '@/content/curriculum/g0-u4-condition-lessons'
import type { GridLevel } from '@/features/lessons/grid/grid-engine'
import { stepLevel } from '@/features/lessons/grid/grid-lab'

import { G0_U1_PRACTICE_LIST, G0_U1_PROJECT } from './g0-u1-practice'
import { G0_U3_GRID_PRACTICE, G0_U3_PROJECT } from './g0-u3-practice'
import { G0_U4_PRACTICE, G0_U4_PROJECT } from './g0-u4-practice'
import type { GridPracticeExercise } from './practice-model'

/**
 * OPS-077：G0 坐标口径的唯一共享守门。
 *
 * 内部执行器保留 0 基坐标（x/y），面向孩子的文字与图示统一用 1 基口径：
 * “第 N 格”永远是第 N 列（x = N - 1），与 GridStage 的 aria-label
 * （`第 ${x + 1} 列第 ${y + 1} 行`）和无标签时的自动选项标签一致。
 * 相对标签（桥后/对面/门后/水坑后第 N 格）以该关卡里对应地物的最远一格
 * 为锚点：N = 目标列 - 锚点列。
 *
 * 本文件一次扫完 G0 全部三份课文与三份课后练习，不逐课复制补丁；
 * 新增 G0 关卡只要进这些清单就会自动被门禁覆盖。
 */

/** 绝对标签：“第 N 格”必须等于目标列 x + 1。 */
const ABS_LABEL = /^第 (\d+) 格$/
/** 相对标签：“桥后/对面/门后/水坑后第 N 格”必须等于目标列减锚点列。 */
const REL_LABEL = /^(桥后|对面|门后|水坑后)第 (\d+) 格$/

/**
 * OPS-070（#627）拥有的标签，合并线落地前本文件不重复断言它们：
 * 课文 G0-U4-L02 my-pinecone-trail 的两枚标签与练习 G0-U4-L02/creative、
 * G0-U4-L06/creative 的标签及场景文案。#627 合入 main 后删掉本排除，
 * 守门即自动覆盖这两处（标签断言本身不放宽）。
 */
const OPS_070_LABEL_OWNERS = new Set([
  'lesson:G0-U4-L02/my-pinecone-trail',
  'practice:G0-U4-L02/creative',
  'practice:G0-U4-L06/creative',
])

/**
 * 同上，但连“目标在地图内”也由 #627 拥有：课文 my-pinecone-trail 的远端
 * 选项 x=7 落在 pineLevel(6) 的 7 列地图外，#627 把该关卡扩为 8 列才有解。
 * 练习侧的选项自带逐选项关卡，本就在界内，不在此列。
 */
const OPS_070_BOUNDS_OWNERS = new Set(['lesson:G0-U4-L02/my-pinecone-trail'])

function anchorX(level: GridLevel, kind: string): number {
  switch (kind) {
    case '桥后':
      return Math.max(...(level.bridge ?? []).map((cell) => cell.x))
    case '对面':
      return Math.max(...(level.crosswalk ?? []).map((cell) => cell.x))
    case '门后':
      return level.door!.x
    case '水坑后':
      return Math.max(...(level.water ?? []).map((cell) => cell.x))
    default:
      throw new Error(`unknown relative label kind: ${kind}`)
  }
}

function checkLabels(
  owner: string,
  choices: Array<{ x: number; y: number }>,
  labels: string[] | undefined,
  levelOf: (choice: { x: number; y: number }) => GridLevel,
) {
  for (const [index, cell] of choices.entries()) {
    const level = levelOf(cell)
    if (OPS_070_BOUNDS_OWNERS.has(owner)) continue
    expect(cell.x, `${owner} goal x=${cell.x} outside ${level.cols} cols`).toBeLessThan(level.cols)
    expect(cell.y, `${owner} goal y=${cell.y} outside ${level.rows} rows`).toBeLessThan(level.rows)
    if (OPS_070_LABEL_OWNERS.has(owner)) continue
    const label = labels?.[index]
    if (!label) continue
    const abs = ABS_LABEL.exec(label)
    if (abs) {
      expect(Number(abs[1]), `${owner} label “${label}” is 0-based for x=${cell.x}`).toBe(cell.x + 1)
      continue
    }
    const rel = REL_LABEL.exec(label)
    if (rel) {
      expect(Number(rel[2]), `${owner} label “${label}” does not match the ${rel[1]} anchor`).toBe(
        cell.x - anchorX(level, rel[1]),
      )
    }
  }
}

describe('G0 coordinate display mapping (OPS-077)', () => {
  it('every lesson creative goal choice is inside its level and its label is 1-based', () => {
    const lessons = [
      ...Object.values(g0u1GridLessons),
      ...Object.values(g0u3LoopLessons),
      ...g0u4ConditionLessonList,
    ]
    for (const lesson of lessons) {
      for (const step of lesson.steps) {
        if (!step.creative?.goalChoices) continue
        const owner = `lesson:${lesson.id}/${step.id}`
        checkLabels(owner, step.creative.goalChoices, step.creative.labels, (goal) =>
          stepLevel(step, { creative: { [step.id]: { goal } } }),
        )
      }
    }
  })

  it('every practice creative goal choice is inside its level and its label is 1-based', () => {
    const exercises: GridPracticeExercise[] = [
      ...G0_U1_PRACTICE_LIST.flatMap((level) => level.exercises),
      ...Object.values(G0_U3_GRID_PRACTICE).flatMap((level) => level.exercises),
      ...Object.values(G0_U4_PRACTICE).flatMap((level) => level.exercises),
    ]
    for (const exercise of exercises) {
      if (!exercise.goalChoices) continue
      const owner = `practice:${exercise.id}`
      checkLabels(
        owner,
        exercise.goalChoices.map((choice) => choice.cell),
        exercise.goalChoices.map((choice) => choice.label),
        (cell) => {
          const choice = exercise.goalChoices!.find((item) => item.cell.x === cell.x && item.cell.y === cell.y)!
          const level = choice.level ?? exercise.level
          return { ...level, goal: cell }
        },
      )
    }
  })

  it('unit project goals name the goal cell in 1-based columns (OPS-077 finding ②)', () => {
    expect(G0_U4_PROJECT.level!.goal.x).toBe(12)
    expect(G0_U4_PROJECT.goals[2]).toBe('最后走到第 13 格毕业树屋')
    expect(G0_U3_PROJECT.goals[1]).toBe('给 3、5、7、9 格的四盆花各浇一次水')
    expect(G0_U1_PROJECT.level!.goal).toEqual({ x: 5, y: 0 })
  })

  it('corrected lesson display strings use 1-based cells', () => {
    const l01 = g0u4ConditionLessonList.find((lesson) => lesson.id === 'G0-U4-L01')!
    const pullAndCross = l01.steps.find((step: GridLessonStep) => step.id === 'pull-and-cross')!
    expect(pullAndCross.instruction).toContain('开关就在第二格')
    expect(pullAndCross.hints[0]).toBe('走到第二格以后，先别急着过河。')
    expect(l01.diagnoses!.no_lever_here).toBe('这里没有木桥开关。开关在河边的第二格，先走到那里再拉。')
    const l04 = g0u4ConditionLessonList.find((lesson) => lesson.id === 'G0-U4-L04')!
    const walkIntoWater = l04.steps.find((step: GridLessonStep) => step.id === 'walk-into-water')!
    expect(walkIntoWater.hints[0]).toBe('小狐狸在第二格就掉进了水坑。')
    const myGapRoute = l04.steps.find((step: GridLessonStep) => step.id === 'my-gap-route')!
    expect(myGapRoute.creative!.labels).toEqual(['第 4 格', '第 5 格', '第 6 格'])
    expect(myGapRoute.hints[2]).toBe('例如两个水坑、目标在第 6 格：跳、跳、走。')
    const l05 = g0u4ConditionLessonList.find((lesson) => lesson.id === 'G0-U4-L05')!
    const keyThenDoor = l05.steps.find((step: GridLessonStep) => step.id === 'key-then-door')!
    expect(keyThenDoor.instruction).toContain('金钥匙在第二格')
    expect(keyThenDoor.hints[0]).toBe('钥匙在第二格，门在第四格。')
    const doorWithoutKey = l05.steps.find((step: GridLessonStep) => step.id === 'door-without-key')!
    expect(doorWithoutKey.hints[0]).toBe('小狐狸在门前停住了，钥匙还在第二格。')
  })

  it('corrected practice display strings use 1-based cells', () => {
    const u4l02 = G0_U4_PRACTICE['G0-U4-L02'].exercises
    expect(u4l02[0].scenario).toBe('三颗松果不再在原来的格子上，而是换到了 3、5、7 格。树洞在第 8 格。')
    expect(u4l02[1].scenario).toContain('分别在 2、4、6、8 格；树洞在第 9 格')
    const u4l03 = G0_U4_PRACTICE['G0-U4-L03'].exercises
    expect(u4l03[0].scenario).toBe('信号灯按钮在第 2 格，斑马线有 3、4 两格，目标搬到第 6 格。')
    expect(u4l03[1].scenario).toBe('按钮搬到了第 3 格，斑马线在 4、5 格，目标在第 7 格。')
    const u4l04 = G0_U4_PRACTICE['G0-U4-L04'].exercises
    expect(u4l04[0].scenario).toContain('水坑在第 3 格，目标在第 5 格')
    expect(u4l04[2].hints[1]).toBe('目标在第 5 格时，两次跳就到；更远还要继续判断。')
    const u4l05 = G0_U4_PRACTICE['G0-U4-L05'].exercises
    expect(u4l05[0].scenario).toBe('金钥匙在第 3 格，树洞门在第 5 格，小鸟在第 6 格。')
    expect(u4l05[1].scenario).toBe('钥匙在第 2 格，门在第 4 格，小鸟在第 6 格。门后多走一段路。')
    const u4l06 = G0_U4_PRACTICE['G0-U4-L06'].exercises
    expect(u4l06[0].scenario).toBe('三颗松果还在 2、5、8 格，毕业树屋搬到了第 11 格。')
    expect(u4l06[0].hints[2]).toBe('把“走、捡、走、走”重复三次，最后再补走一格。')
    expect(u4l06[1].scenario).toBe('四颗松果在 2、5、8、11 格，毕业树屋在第 13 格。')
    expect(u4l06[2].hints[2]).toBe('例如树屋在第 12 格：重复三次后，再向前走两格。')
    const u3l02 = G0_U3_GRID_PRACTICE['G0-U3-L02'].exercises
    expect(u3l02[1].scenario).toContain('水坑在 2 和 5 格，家在第 7 格')
    const u3l03 = G0_U3_GRID_PRACTICE['G0-U3-L03'].exercises
    expect(u3l03[1].goal).toBe('用重复积木，给 3、5、7、9 格的四盆花各浇一次水。')
  })
})
