/**
 * OPS-095：gridTeachingFeedback 与重构前 GridStageSlot 内联反馈逐字等价。
 *
 * (1) 黄金语料：重构前从未改动的 grid-v3-stage.tsx 中按字节截取 teachingFeedback
 *     useMemo 回调体执行得到（证据 b8-golden-feedback-corpus.json，脚本
 *     b8-golden-capture.mjs）。这里用同一输入编号规则、同一真实引擎，对纯函数重算，
 *     规范化 JSON 的 sha256 必须等于黄金值——不把任何语料文本抄进源码。
 *     设置 OPS095_GOLDEN_CORPUS=<语料 json> 时再逐条比对，便于定位差异。
 * (2) 渲染：真实 GridRunAdapter + 假定时器驱动重构后的 GridStageSlot，屏幕反馈、
 *     tone、朗读按钮的 text / speaker 必须等于纯函数输出（有语料时也等于语料）。
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { toGridBlocks, type GridLesson, type GridLessonStep } from '@/content/curriculum/g0-u1-grid-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import type { PracticeExercise } from '@/features/practice/practice-model'
import { listPracticeLessons, listUnitPracticeProjects } from '@/features/practice/practice-registry'
import { selectPracticeRunner } from '@/features/practice/practice-runner-select'
import { gridPracticeLesson } from '@/features/practice/practice-v3'
import { projectAsPracticeExercise } from '@/features/practice/unit-project-exercise'

import { runGridProgram } from '../grid/grid-engine'
import { stepLevel } from '../grid/grid-lab'
import { emptyGridDraft, gridStarterProgram, type GridSlotData } from './grid-v3-draft'
import { gridFeedbackVoice, gridTeachingFeedback } from './grid-v3-feedback'
import { GRID_V3_LESSON_IDS, getGridV3Lesson } from './grid-v3-lessons'
import { GridRunAdapter } from './grid-v3-run-adapter'
import { createGridSessionStore, GridSessionContext } from './grid-v3-session'
import { GridStageSlot } from './grid-v3-stage'

// 只替换朗读按钮的渲染，记录舞台真正传给它的 props（真实按钮由 Chrome 验收覆盖）。
vi.mock('@/features/lessons/voice/read-aloud', () => ({
  ReadAloudButton: (props: { testId: string; text: string; speaker?: string; audioKey?: string }) => (
    <button
      type="button"
      data-testid={props.testId}
      data-text={props.text}
      data-speaker={props.speaker ?? ''}
      data-audio-key={props.audioKey ?? ''}
    />
  ),
}))

/** 重构前内联代码产出的黄金语料（grid 子集）：输入数与规范化 JSON 的 sha256。 */
const GRID_GOLDEN = { inputs: 1158, sha256: 'a9ae611d8e39211cec349f9cd924acb1677b772e8aa5fc0034dc736e12d4f3d1' }

type Entry = { engine: 'grid'; tone: string; text: string; speaker: string | null; category: string | null }
type ProgramInput = { label: string; blocks: ProgramBlock[] }

function entryOf(feedback: { tone: string; text: string }): Entry {
  const voice = gridFeedbackVoice(feedback.tone)
  return { engine: 'grid', tone: feedback.tone, text: feedback.text, speaker: voice?.speaker ?? null, category: voice?.category ?? null }
}

function courseLessons(): GridLesson[] {
  return GRID_V3_LESSON_IDS.map((id) => {
    const lesson = getGridV3Lesson(id)
    if (!lesson) throw new Error(`missing ${id}`)
    return lesson
  })
}

function coursePrograms(step: GridLessonStep): ProgramInput[] {
  return [
    { label: 'starter', blocks: gridStarterProgram(step) },
    ...step.solutions.map((program, i) => ({ label: `solution${i}`, blocks: toGridBlocks(program) })),
    ...step.counterExamples.map((item, i) => ({ label: `counter${i}`, blocks: toGridBlocks(item.program) })),
  ]
}

function practiceLessons(): Array<{ where: string; lesson: GridLesson; programs: ProgramInput[] }> {
  const out: Array<{ where: string; lesson: GridLesson; programs: ProgramInput[] }> = []
  const visit = (exercise: PracticeExercise, project: boolean) => {
    const choice = selectPracticeRunner(exercise, project)
    if (choice.runner !== 'GridPracticeRunner') return
    const ex = choice.exercise
    out.push({
      where: `${project ? 'project' : 'practice'}:${exercise.id}`,
      lesson: gridPracticeLesson(ex),
      programs: [
        { label: 'starter', blocks: ex.starterBlocks ?? [] },
        ...(ex.solutions ?? []).map((blocks, i) => ({ label: `solution${i}`, blocks })),
        ...(ex.counterExamples ?? []).map((item, i) => ({ label: `counter${i}`, blocks: item.program })),
      ],
    })
  }
  for (const level of listPracticeLessons()) for (const exercise of level.exercises) visit(exercise, false)
  for (const project of listUnitPracticeProjects()) visit(projectAsPracticeExercise(project), true)
  return out
}

function caseId(where: string, lesson: GridLesson, step: GridLessonStep, label: string, goalIndex: number | null, guess: number | null, observed: boolean) {
  return `grid|${where}|${lesson.id}|${step.id}|${label}|goal:${goalIndex ?? '-'}|guess:${guess ?? '-'}|observed:${observed ? 1 : 0}`
}

/** 与黄金语料同一枚举：每个程序 × 每个目标格 ×（不猜 + 每个预测选项）×（错误实验关：已观察/未观察）。 */
function gridCorpus(): Record<string, Entry> {
  const entries: Record<string, Entry> = {}
  const lessonCorpus = (lesson: GridLesson, programsFor: (step: GridLessonStep) => ProgramInput[], where: string) => {
    for (const step of lesson.steps) {
      const goals = step.creative?.goalChoices ?? [undefined]
      goals.forEach((goal, goalIndex) => {
        const level = stepLevel(step, goal ? { creative: { [step.id]: { goal } } } : {})
        for (const { label, blocks } of programsFor(step)) {
          const run = runGridProgram(level, blocks)
          const guesses = [null, ...(step.predictChoices ?? []).map((_, i) => i)]
          for (const observedHere of step.errorLab ? [true, false] : [true]) {
            for (const guess of guesses) {
              const id = caseId(where, lesson, step, label, goal ? goalIndex : null, guess, observedHere)
              if (entries[id]) throw new Error(`duplicate input id ${id}`)
              entries[id] = entryOf(gridTeachingFeedback({ diagnoses: lesson.diagnoses, step, run, blocks, guess, observedHere, actor: step.level.actor }))
            }
          }
        }
      })
    }
  }
  for (const lesson of courseLessons()) lessonCorpus(lesson, coursePrograms, 'course')
  for (const { where, lesson, programs } of practiceLessons()) lessonCorpus(lesson, () => programs, where)
  return Object.fromEntries(Object.keys(entries).sort().map((id) => [id, entries[id]]))
}

function goldenGrid(): Record<string, Entry> | null {
  const file = process.env.OPS095_GOLDEN_CORPUS
  if (!file) return null
  const corpus = JSON.parse(readFileSync(file, 'utf8')) as { entries: Record<string, Entry> }
  return Object.fromEntries(Object.keys(corpus.entries).filter((id) => id.startsWith('grid|')).sort().map((id) => [id, corpus.entries[id]]))
}

describe('gridTeachingFeedback equals the pre-refactor inline GridStageSlot feedback', () => {
  it('reproduces the golden corpus byte for byte over every finite input', () => {
    const corpus = gridCorpus()
    expect(Object.keys(corpus)).toHaveLength(GRID_GOLDEN.inputs)
    const golden = goldenGrid()
    if (golden) expect(corpus).toEqual(golden)
    expect(createHash('sha256').update(JSON.stringify(corpus)).digest('hex')).toBe(GRID_GOLDEN.sha256)
  }, 120_000)

  it('maps tone to the stage read-aloud speaker / plan category', () => {
    expect(gridFeedbackVoice('success')).toEqual({ speaker: 'xiaoyi', category: 'completion' })
    expect(gridFeedbackVoice('error')).toEqual({ speaker: 'xiaoxiao', category: 'error' })
    expect(gridFeedbackVoice('warning')).toBeNull()
    expect(gridFeedbackVoice('idle')).toBeNull()
  })
})

describe('refactored GridStageSlot renders the pure feedback after a real run', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function renderFinishedRun(options: {
    lesson: GridLesson
    step: GridLessonStep
    blocks: ProgramBlock[]
    goalIndex: number | null
    guess: number | null
    observed: boolean
    practice?: { label: string }
  }) {
    const { lesson, step, blocks, goalIndex, guess, observed, practice } = options
    const base = emptyGridDraft(lesson)
    const goal = goalIndex === null ? undefined : step.creative?.goalChoices[goalIndex]
    const draft: GridSlotData = {
      ...base,
      stepIndex: lesson.steps.indexOf(step),
      programs: { ...base.programs, [step.id]: blocks },
      ...(goal ? { creative: { [step.id]: { goal } } } : {}),
      observed: observed ? [step.id] : [],
    }
    const store = createGridSessionStore(lesson, { draft, guess, editorRevision: 0 })
    const runAdapter = new GridRunAdapter(lesson)
    const view = render(
      <GridSessionContext.Provider value={{ lesson, store, runAdapter, practice }}>
        <GridStageSlot lessonId={lesson.id} state={{ x: 0, score: 0, running: false }} running={false} />
      </GridSessionContext.Provider>,
    )
    act(() => {
      runAdapter.runProgram(draft, () => {})
      vi.runAllTimers()
      // 外壳在 finished 事件后重渲染；这里用一次 store 通知代替。
      store.setState({})
    })
    const box = screen.getByTestId('grid-feedback')
    const shown = {
      tone: box.getAttribute('data-tone'),
      text: box.querySelector('span.flex-1')?.textContent ?? null,
      read: screen.queryByTestId('grid-read-feedback'),
    }
    return { view, shown }
  }

  function expectRendered(id: string, expected: Entry, shown: { tone: string | null; text: string | null; read: HTMLElement | null }, golden: Record<string, Entry> | null) {
    if (golden) expect(golden[id], id).toEqual(expected)
    expect(shown.tone, id).toBe(expected.tone)
    expect(shown.text, id).toBe(expected.text)
    if (expected.speaker) {
      expect(shown.read, id).not.toBeNull()
      expect(shown.read?.getAttribute('data-text'), id).toBe(expected.text)
      expect(shown.read?.getAttribute('data-speaker'), id).toBe(expected.speaker)
      expect(shown.read?.getAttribute('data-audio-key'), id).toBe('')
    } else {
      expect(shown.read, id).toBeNull()
    }
  }

  it('classroom: every step of the first lesson, and starter/solution of every lesson, with and without a guess', () => {
    const golden = goldenGrid()
    const corpus = gridCorpus()
    const lessons = courseLessons()
    const cases: Array<{ lesson: GridLesson; step: GridLessonStep; program: ProgramInput; guess: number | null; observed: boolean }> = []
    for (const step of lessons[0].steps) {
      for (const program of coursePrograms(step)) {
        for (const guess of [null, ...(step.predictChoices ? [0] : [])]) cases.push({ lesson: lessons[0], step, program, guess, observed: true })
      }
    }
    for (const lesson of lessons.slice(1)) {
      const step = lesson.steps[0]
      for (const program of coursePrograms(step).slice(0, 2)) cases.push({ lesson, step, program, guess: step.predictChoices ? 1 : null, observed: true })
    }
    // 错误实验关、未观察时：通过只给提醒（warning），不渲染朗读按钮。
    const labLesson = lessons.find((lesson) => lesson.steps.some((step) => step.errorLab && step.solutions.length > 0))
    const labStep = labLesson?.steps.find((step) => step.errorLab && step.solutions.length > 0)
    expect(labLesson && labStep).toBeTruthy()
    cases.push({ lesson: labLesson!, step: labStep!, program: coursePrograms(labStep!)[1], guess: null, observed: false })

    const tones = new Set<string>()
    for (const { lesson, step, program, guess, observed } of cases) {
      const goalIndex = step.creative ? 0 : null
      const id = caseId('course', lesson, step, program.label, goalIndex, guess, observed)
      const expected = corpus[id]
      expect(expected, id).toBeDefined()
      const { view, shown } = renderFinishedRun({ lesson, step, blocks: program.blocks, goalIndex, guess, observed })
      expectRendered(id, expected, shown, golden)
      tones.add(expected.tone)
      view.unmount()
    }
    expect([...tones].sort()).toEqual(['error', 'success', 'warning'])
  }, 120_000)

  it('practice mode: starter and first solution of the first grid practice exercises', () => {
    const golden = goldenGrid()
    const corpus = gridCorpus()
    const tones = new Set<string>()
    for (const { where, lesson, programs } of practiceLessons().slice(0, 4)) {
      const step = lesson.steps[0]
      for (const program of programs.slice(0, 2)) {
        const goalIndex = step.creative ? 0 : null
        const id = caseId(where, lesson, step, program.label, goalIndex, null, true)
        const expected = corpus[id]
        expect(expected, id).toBeDefined()
        const { view, shown } = renderFinishedRun({ lesson, step, blocks: program.blocks, goalIndex, guess: null, observed: true, practice: { label: 'practice' } })
        expectRendered(id, expected, shown, golden)
        tones.add(expected.tone)
        view.unmount()
      }
    }
    expect(tones.has('success')).toBe(true)
  }, 120_000)
})
