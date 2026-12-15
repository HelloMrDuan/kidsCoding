/**
 * OPS-095：eventTeachingFeedback 与重构前 EventStageSlot 内联反馈逐字等价。
 *
 * (1) 黄金语料：重构前从未改动的 event-v3-stage.tsx 中按字节截取 feedback useMemo
 *     回调体执行得到（证据 b8-golden-feedback-corpus.json，脚本 b8-golden-capture.mjs）。
 *     这里用同一输入编号规则、同一真实引擎对纯函数重算，规范化 JSON 的 sha256 必须
 *     等于黄金值——不把任何语料文本抄进源码。设置 OPS095_GOLDEN_CORPUS=<语料 json>
 *     时再逐条比对，便于定位差异。
 * (2) 渲染：真实 EventRunAdapter + 假定时器驱动重构后的 EventStageSlot，屏幕反馈、
 *     tone、朗读按钮的 text / speaker 必须等于纯函数输出（有语料时也等于语料）。
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { toEventScripts, type EventLesson, type EventLessonStep } from '@/content/curriculum/g0-u2-event-lessons'
import type { PracticeExercise } from '@/features/practice/practice-model'
import { listPracticeLessons, listUnitPracticeProjects } from '@/features/practice/practice-registry'
import { selectPracticeRunner } from '@/features/practice/practice-runner-select'
import { eventPracticeLesson } from '@/features/practice/practice-v3'
import { projectAsPracticeExercise } from '@/features/practice/unit-project-exercise'

import { checkEventGoal } from '../event/event-engine'
import { emptyEventDraft, type EventActorPrograms, type EventSlotData } from './event-v3-draft'
import { eventFeedbackVoice, eventTeachingFeedback } from './event-v3-feedback'
import { EVENT_V3_LESSON_IDS, getEventV3Lesson } from './event-v3-lessons'
import { EventRunAdapter, eventLevelCanDrum, eventStepGoal, eventStepScripts } from './event-v3-run-adapter'
import { createEventSessionStore, EventSessionContext } from './event-v3-session'
import { EventStageSlot } from './event-v3-stage'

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

/** 重构前内联代码产出的黄金语料（event 子集）：输入数与规范化 JSON 的 sha256。 */
const EVENT_GOLDEN = { inputs: 564, sha256: 'a10da69f2cf1bd2ba087fced1be4eb4417b6501138d352a5097b84fb6bf906cb' }

type Entry = { engine: 'event'; tone: string; text: string; speaker: string | null; category: string | null }
type ProgramInput = { label: string; programs: EventActorPrograms | null }

function entryOf(feedback: { tone: string; text: string }): Entry {
  const voice = eventFeedbackVoice(feedback.tone)
  return { engine: 'event', tone: feedback.tone, text: feedback.text, speaker: voice?.speaker ?? null, category: voice?.category ?? null }
}

const scriptsOf = (spec: Parameters<typeof toEventScripts>[0]) => toEventScripts(spec) as EventActorPrograms

function courseLessons(): EventLesson[] {
  return EVENT_V3_LESSON_IDS.map((id) => {
    const lesson = getEventV3Lesson(id)
    if (!lesson) throw new Error(`missing ${id}`)
    return lesson
  })
}

function coursePrograms(step: EventLessonStep): ProgramInput[] {
  return [
    { label: 'starter', programs: null },
    ...step.solutions.map((spec, i) => ({ label: `solution${i}`, programs: scriptsOf(spec) })),
    ...step.counterExamples.map((item, i) => ({ label: `counter${i}`, programs: scriptsOf(item.scripts) })),
  ]
}

function practiceLessons(): Array<{ where: string; lesson: EventLesson; programs: ProgramInput[] }> {
  const out: Array<{ where: string; lesson: EventLesson; programs: ProgramInput[] }> = []
  const visit = (exercise: PracticeExercise, project: boolean) => {
    const choice = selectPracticeRunner(exercise, project)
    if (choice.runner !== 'EventPracticeRunner') return
    const ex = choice.exercise
    out.push({
      where: `${project ? 'project' : 'practice'}:${exercise.id}`,
      lesson: eventPracticeLesson(ex),
      programs: [
        { label: 'starter', programs: null },
        ...(ex.solutions ?? []).map((spec, i) => ({ label: `solution${i}`, programs: scriptsOf(spec) })),
        ...(ex.counterExamples ?? []).map((item, i) => ({ label: `counter${i}`, programs: scriptsOf(item.scripts) })),
      ],
    })
  }
  for (const level of listPracticeLessons()) for (const exercise of level.exercises) visit(exercise, false)
  for (const project of listUnitPracticeProjects()) visit(projectAsPracticeExercise(project), true)
  return out
}

function caseId(where: string, lesson: EventLesson, step: EventLessonStep, label: string, targetIndex: number | null, guess: number | null, observed: boolean) {
  return `event|${where}|${lesson.id}|${step.id}|${label}|target:${targetIndex ?? '-'}|guess:${guess ?? '-'}|observed:${observed ? 1 : 0}`
}

/** 与黄金语料同一枚举：每个程序 × 每个角色选择 ×（不猜 + 每个预测选项）×（错误实验关：已观察/未观察）。 */
function eventCorpus(): Record<string, Entry> {
  const entries: Record<string, Entry> = {}
  const lessonCorpus = (lesson: EventLesson, programsFor: (step: EventLessonStep) => ProgramInput[], where: string) => {
    for (const step of lesson.steps) {
      const targets = step.creative?.choices ?? [undefined]
      targets.forEach((target, targetIndex) => {
        const { goal, checkPlan } = eventStepGoal(step, target)
        for (const { label, programs } of programsFor(step)) {
          const scripts = eventStepScripts(step, { programs: programs ? { [step.id]: programs } : {} })
          const check = checkEventGoal(step.level, scripts, goal.expectations, goal.probes)
          const guesses = [null, ...(step.predictChoices ?? []).map((_, i) => i)]
          for (const observedHere of step.errorLab ? [true, false] : [true]) {
            for (const guess of guesses) {
              const id = caseId(where, lesson, step, label, target ? targetIndex : null, guess, observedHere)
              if (entries[id]) throw new Error(`duplicate input id ${id}`)
              entries[id] = entryOf(eventTeachingFeedback({ lesson, step, check, checkPlan, guess, observedHere }))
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

function goldenEvent(): Record<string, Entry> | null {
  const file = process.env.OPS095_GOLDEN_CORPUS
  if (!file) return null
  const corpus = JSON.parse(readFileSync(file, 'utf8')) as { entries: Record<string, Entry> }
  return Object.fromEntries(Object.keys(corpus.entries).filter((id) => id.startsWith('event|')).sort().map((id) => [id, corpus.entries[id]]))
}

describe('eventTeachingFeedback equals the pre-refactor inline EventStageSlot feedback', () => {
  it('reproduces the golden corpus byte for byte over every finite input', () => {
    const corpus = eventCorpus()
    expect(Object.keys(corpus)).toHaveLength(EVENT_GOLDEN.inputs)
    const golden = goldenEvent()
    if (golden) expect(corpus).toEqual(golden)
    expect(createHash('sha256').update(JSON.stringify(corpus)).digest('hex')).toBe(EVENT_GOLDEN.sha256)
  }, 120_000)

  it('maps tone to the stage read-aloud speaker / plan category', () => {
    expect(eventFeedbackVoice('success')).toEqual({ speaker: 'xiaoyi', category: 'completion' })
    expect(eventFeedbackVoice('error')).toEqual({ speaker: 'xiaoxiao', category: 'error' })
    expect(eventFeedbackVoice('warning')).toBeNull()
    expect(eventFeedbackVoice('idle')).toBeNull()
  })
})

describe('refactored EventStageSlot renders the pure feedback after a real check', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function renderFinishedCheck(options: {
    lesson: EventLesson
    step: EventLessonStep
    programs: EventActorPrograms | null
    targetIndex: number | null
    guess: number | null
    observed: boolean
    practice?: { label: string }
  }) {
    const { lesson, step, programs, targetIndex, guess, observed, practice } = options
    const base = emptyEventDraft(lesson)
    const target = targetIndex === null ? undefined : step.creative?.choices[targetIndex]
    const draft: EventSlotData = {
      ...base,
      stepIndex: lesson.steps.indexOf(step),
      programs: programs ? { ...base.programs, [step.id]: programs } : base.programs,
      ...(target ? { creative: { [step.id]: { target } } } : {}),
      observed: observed ? [step.id] : [],
    }
    const store = createEventSessionStore(lesson, { draft, guess, editing: null, play: [], editorRevision: 0 })
    const runAdapter = new EventRunAdapter(lesson)
    const view = render(
      <EventSessionContext.Provider value={{ lesson, store, runAdapter, practice }}>
        <EventStageSlot lessonId={lesson.id} state={{ x: 0, score: 0, running: false }} running={false} />
      </EventSessionContext.Provider>,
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

  it('classroom: every step of the first lesson, and starter/solution of every non-drum lesson, with and without a guess', () => {
    const golden = goldenEvent()
    const corpus = eventCorpus()
    const lessons = courseLessons()
    const cases: Array<{ lesson: EventLesson; step: EventLessonStep; program: ProgramInput; guess: number | null; observed: boolean }> = []
    for (const step of lessons[0].steps) {
      for (const program of coursePrograms(step)) {
        for (const guess of [null, ...(step.predictChoices ? [0, 1] : [])]) cases.push({ lesson: lessons[0], step, program, guess, observed: true })
      }
    }
    for (const lesson of lessons.slice(1)) {
      const step = lesson.steps[0]
      if (eventLevelCanDrum(step.level)) continue
      for (const program of coursePrograms(step).slice(0, 2)) cases.push({ lesson, step, program, guess: step.predictChoices ? 1 : null, observed: true })
    }
    // 错误实验关、未观察时：通过只给提醒（warning），不渲染朗读按钮。
    const labStep = lessons[0].steps.find((step) => step.errorLab && step.solutions.length > 0)
    expect(labStep).toBeTruthy()
    cases.push({ lesson: lessons[0], step: labStep!, program: coursePrograms(labStep!)[1], guess: null, observed: false })

    const tones = new Set<string>()
    for (const { lesson, step, program, guess, observed } of cases) {
      const targetIndex = step.creative ? 0 : null
      const id = caseId('course', lesson, step, program.label, targetIndex, guess, observed)
      const expected = corpus[id]
      expect(expected, id).toBeDefined()
      const { view, shown } = renderFinishedCheck({ lesson, step, programs: program.programs, targetIndex, guess, observed })
      expectRendered(id, expected, shown, golden)
      tones.add(expected.tone)
      view.unmount()
    }
    expect([...tones].sort()).toEqual(['error', 'success', 'warning'])
    // 预测前缀：同一关既有猜对的通过，也有猜错的失败。
    const rendered = cases.map(({ lesson, step, program, guess, observed }) => corpus[caseId('course', lesson, step, program.label, step.creative ? 0 : null, guess, observed)])
    expect(rendered.some((entry) => entry.tone === 'success' && entry.text.includes('猜对了'))).toBe(true)
    expect(rendered.some((entry) => entry.tone === 'error' && entry.text.includes('猜错也没关系'))).toBe(true)
  }, 120_000)

  it('practice mode: starter and first solution of the first event practice exercises', () => {
    const golden = goldenEvent()
    const corpus = eventCorpus()
    const tones = new Set<string>()
    for (const { where, lesson, programs } of practiceLessons().slice(0, 4)) {
      const step = lesson.steps[0]
      if (eventLevelCanDrum(step.level)) continue
      for (const program of programs.slice(0, 2)) {
        const targetIndex = step.creative ? 0 : null
        const id = caseId(where, lesson, step, program.label, targetIndex, null, true)
        const expected = corpus[id]
        expect(expected, id).toBeDefined()
        const { view, shown } = renderFinishedCheck({ lesson, step, programs: program.programs, targetIndex, guess: null, observed: true, practice: { label: 'practice' } })
        expectRendered(id, expected, shown, golden)
        tones.add(expected.tone)
        view.unmount()
      }
    }
    expect(tones.has('success')).toBe(true)
  }, 120_000)
})
