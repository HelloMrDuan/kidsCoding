import { describe, expect, it } from 'vitest'

import { runGridProgram } from '@/features/lessons/grid/grid-engine'

import { G0_U4_PRACTICE, G0_U4_PROJECT } from './g0-u4-practice'
import type { GridPracticeExercise } from './practice-model'

function gridLevel(exercise: GridPracticeExercise, choiceIndex?: number) {
  const choice = choiceIndex === undefined ? undefined : exercise.goalChoices?.[choiceIndex]
  const level = choice?.level ?? exercise.level
  return choice ? { ...level, goal: choice.cell } : level
}

function expectGridSolutions(exercise: GridPracticeExercise) {
  if (exercise.goalChoices) {
    expect(exercise.solutions.length).toBe(exercise.goalChoices.length)
    exercise.goalChoices.forEach((_, index) => {
      const run = runGridProgram(gridLevel(exercise, index), exercise.solutions[index])
      expect(run.passed, `${exercise.id} choice ${index}: ${run.message}`).toBe(true)
    })
    return
  }
  exercise.solutions.forEach((solution) => {
    const run = runGridProgram(gridLevel(exercise), solution)
    expect(run.passed, `${exercise.id}: ${run.message}`).toBe(true)
  })
}

describe('G0-U4 post-lesson practice', () => {
  it('covers all six G0-U4 lessons with three exercises each', () => {
    expect(Object.keys(G0_U4_PRACTICE).sort()).toEqual([
      'G0-U4-L01', 'G0-U4-L02', 'G0-U4-L03', 'G0-U4-L04', 'G0-U4-L05', 'G0-U4-L06',
    ])
    for (const level of Object.values(G0_U4_PRACTICE)) {
      expect(level.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
      expect(level.exercises.map((exercise) => exercise.id)).toEqual([
        `${level.lessonId}/basic`,
        `${level.lessonId}/advanced`,
        `${level.lessonId}/creative`,
      ])
    }
  })

  it('judges every grid solution on the level the child actually sees', () => {
    for (const level of Object.values(G0_U4_PRACTICE)) {
      for (const exercise of level.exercises) expectGridSolutions(exercise)
    }
    expectGridSolutions(projectExercise())
  })

  it('reproduces every grid counterexample failure exactly', () => {
    for (const level of Object.values(G0_U4_PRACTICE)) {
      for (const exercise of level.exercises) {
        for (const counter of exercise.counterExamples) {
          const run = runGridProgram(exercise.level, counter.program)
          expect(run.passed, `${exercise.id} counterexample passed unexpectedly`).toBe(false)
          expect(run.failure, `${exercise.id} counterexample`).toBe(counter.failure)
        }
      }
    }
    for (const counter of G0_U4_PROJECT.counterExamples ?? []) {
      expect(runGridProgram(G0_U4_PROJECT.level!, counter.program).failure).toBe(counter.failure)
    }
  })

  it('never preloads a complete answer and gives three hints', () => {
    for (const level of Object.values(G0_U4_PRACTICE)) {
      for (const exercise of level.exercises) {
        expect(exercise.hints).toHaveLength(3)
        expect(exercise.hints.every((hint) => hint.length > 0)).toBe(true)
        for (const solution of exercise.solutions) expect(exercise.starterBlocks).not.toEqual(solution)
      }
    }
  })
})

function projectExercise(): GridPracticeExercise {
  return {
    id: G0_U4_PROJECT.id,
    lessonId: G0_U4_PROJECT.unitId,
    unitId: G0_U4_PROJECT.unitId,
    track: G0_U4_PROJECT.track,
    kind: 'creative',
    engine: 'grid',
    title: G0_U4_PROJECT.title,
    scenario: G0_U4_PROJECT.theme,
    goal: G0_U4_PROJECT.goals.join('；'),
    minutes: [20, 40],
    hints: G0_U4_PROJECT.suggestions,
    allowedBlocks: G0_U4_PROJECT.allowedBlocks,
    starterBlocks: G0_U4_PROJECT.starterBlocks,
    transfer: 'unit project',
    level: G0_U4_PROJECT.level!,
    solutions: G0_U4_PROJECT.solutions ?? [],
    counterExamples: G0_U4_PROJECT.counterExamples ?? [],
  }
}

describe('OPS-077: corrected 1-based display strings', () => {
  it('L01 names the lever and the treehouse in 1-based columns', () => {
    const [basic, advanced, creative] = G0_U4_PRACTICE['G0-U4-L01'].exercises
    expect(basic.goal).toBe('先走到第 2 格拉下开关，再一直走到第 6 格树屋；木桥没放下时不能上桥。')
    expect(basic.hints[2]).toBe('走到第 2 格拉开关，然后连续向前走四格。')
    expect(advanced.goal).toContain('到第 7 格')
    expect(advanced.hints[2]).toBe('走到第 2 格拉开关，然后向前走五格到树屋。')
    expect(creative.hints[2]).toBe('例如树屋在桥后第 3 格：向前一格、拉开关、再向前走五格。')
  })

  it('L02/L03/L04/L05/L06 name every feature in 1-based columns', () => {
    const l02 = G0_U4_PRACTICE['G0-U4-L02'].exercises
    expect(l02[0].scenario).toBe('三颗松果不再在原来的格子上，而是换到了 3、5、7 格。树洞在第 8 格。')
    expect(l02[1].scenario).toContain('分别在 2、4、6、8 格；树洞在第 9 格')
    const l03 = G0_U4_PRACTICE['G0-U4-L03'].exercises
    expect(l03[0].scenario).toBe('信号灯按钮在第 2 格，斑马线有 3、4 两格，目标搬到第 6 格。')
    expect(l03[2].hints[2]).toBe('例如目标在对面第 3 格：按完按钮后向前走五格。')
    const l04 = G0_U4_PRACTICE['G0-U4-L04'].exercises
    expect(l04[0].scenario).toBe('这次水坑在第 3 格，目标在第 5 格。每一步都要先看前面，再决定走还是跳。')
    expect(l04[2].hints[0]).toBe('先数水坑：2、4 格。')
    expect(l04[2].goalChoices!.map((choice) => choice.label)).toEqual(['第 4 格', '第 5 格', '第 6 格'])
    const l05 = G0_U4_PRACTICE['G0-U4-L05'].exercises
    expect(l05[0].scenario).toBe('金钥匙在第 3 格，树洞门在第 5 格，小鸟在第 6 格。')
    expect(l05[2].scenario).toBe('钥匙在第 2 格，门在第 4 格。小鸟的树洞可以搬到门后第 1、2 或 3 格。')
    const l06 = G0_U4_PRACTICE['G0-U4-L06'].exercises
    expect(l06[0].scenario).toBe('三颗松果还在 2、5、8 格，毕业树屋搬到了第 11 格。')
    expect(l06[1].scenario).toBe('四颗松果在 2、5、8、11 格，毕业树屋在第 13 格。')
  })

  it('the unit project goal names the 13th column', () => {
    expect(G0_U4_PROJECT.level!.goal).toEqual({ x: 12, y: 0 })
    expect(G0_U4_PROJECT.goals[2]).toBe('最后走到第 13 格毕业树屋')
  })
})
