import { afterEach, describe, expect, it, vi } from 'vitest'

import { isValidStoryDraft } from '@/features/lessons/story/g1-u1-l02-draft'
import { TurnTakingRunAdapter } from '@/features/lessons/story/g1-u1-l02-run-adapter'
import type { RunEvent } from '@/features/lessons/workspace/workspace-adapters'

import { judgeDialoguePractice } from './g1-story-practice'
import type { StoryPracticeExercise } from './practice-model'
import { getPracticeExerciseById } from './practice-registry'
import { PRACTICE_STEP_ID } from './practice-v3'
import {
  dialogueDataFromPractice,
  dialogueEnvelopeFromData,
  dialoguePracticeInitial,
  dialoguePracticeJudge,
  dialoguePracticeLesson,
  dialoguePracticeRunAdapter,
} from './practice-v3-dialogue'
import type { PracticeDraft } from './practice-storage'

/* eslint-disable @typescript-eslint/no-explicit-any */
const IDS = ['G1-U1-L02/basic', 'G1-U1-L02/advanced', 'G1-U1-L02/creative'] as const
const SLOT_FAILURES = ['missing_start', 'missing_line', 'wrong_actor', 'wrong_text', 'reversed_order', 'overlap', 'too_many', 'unknown_block', 'invalid_program']

const exercise = (id: string) => getPracticeExerciseById(id) as StoryPracticeExercise
const fixtures = (ex: StoryPracticeExercise) => ex as StoryPracticeExercise & {
  solutions: any[][]
  counterExamples: Array<{ program: any[]; failure: string }>
}

function draftWith(ex: StoryPracticeExercise, blocks: any[]) {
  const lesson = dialoguePracticeLesson(ex)!
  return dialogueDataFromPractice(lesson, { blocks, passed: false } as unknown as PracticeDraft)
}

/** Plays a real TurnTakingRunAdapter run to its finished event on fake timers. */
function runToEnd(adapter: { runProgram: (p: unknown, e: (ev: RunEvent) => void) => void }, program: unknown) {
  let finished = false
  adapter.runProgram(program, (event) => { if (event.kind === 'finished') finished = true })
  for (let i = 0; i < 50 && !finished; i++) vi.advanceTimersByTime(450)
  expect(finished).toBe(true)
}

afterEach(() => { vi.useRealTimers() })

describe('OPS-088 G1-U1-L02 dialogue practices on the classroom turn-taking workbench', () => {
  it('derives a one-step guided lesson with the practice starter and no classroom error lab', () => {
    for (const id of IDS) {
      const ex = exercise(id)
      const lesson = dialoguePracticeLesson(ex)
      expect(lesson, id).not.toBeNull()
      expect(lesson!.steps).toHaveLength(1)
      const [step] = lesson!.steps
      expect(step).toMatchObject({ id: PRACTICE_STEP_ID, kind: 'guided', title: ex.title, instruction: ex.goal })
      expect(step.starterBlocks).toEqual(ex.starterBlocks)
      expect(step.allowedBlocks).toEqual(ex.allowedBlocks)
      expect(step.errorLab).toBeUndefined()
      expect(step.predictChoices).toBeUndefined()
    }
    expect(dialoguePracticeLesson(exercise('G1-U1-L03/basic'))).toBeNull()
  })

  it('judges solutions and counter examples with the same judgeDialoguePractice as the old runner', () => {
    for (const id of IDS) {
      const ex = fixtures(exercise(id))
      const judge = dialoguePracticeJudge(ex)
      for (const program of ex.solutions) {
        expect(judge(program).passed, `${id} solution`).toBe(true)
        expect(judgeDialoguePractice(ex, ex.dialogueExpected!, program).passed).toBe(true)
      }
      for (const { program, failure } of ex.counterExamples) {
        const slot = judge(program)
        const practice = judgeDialoguePractice(ex, ex.dialogueExpected!, program)
        expect(slot.passed, `${id} ${failure}`).toBe(false)
        expect(practice.failure, `${id} practice failure`).toBe(failure)
        expect(SLOT_FAILURES, `${id} slot failure`).toContain(slot.failure)
        expect(slot.message).toBe(practice.message)
      }
      // The untouched starter never passes.
      expect(judge(ex.starterBlocks).passed, `${id} starter`).toBe(false)
    }
  })

  it('plays the real run and shows the practice conclusion text', () => {
    vi.useFakeTimers()
    for (const id of IDS) {
      const ex = fixtures(exercise(id))
      const lesson = dialoguePracticeLesson(ex)!
      const inner = new TurnTakingRunAdapter({ lesson, judge: dialoguePracticeJudge(ex) })
      const reports: Array<{ passed: boolean; failure: string | null }> = []
      const shell = dialoguePracticeRunAdapter(inner, ex, lesson, (r) => reports.push(r), () => {})

      runToEnd(shell, draftWith(ex, ex.solutions[0]))
      const pass = shell.getJudgmentResult!()
      expect(pass?.passed, `${id} pass`).toBe(true)
      expect(pass?.conclusion).toBe(ex.successText)

      const counter = ex.counterExamples[0]
      runToEnd(shell, draftWith(ex, counter.program))
      const fail = shell.getJudgmentResult!()
      expect(fail?.passed, `${id} fail`).toBe(false)
      const diagnosis = (ex.diagnoses as Record<string, string> | undefined)?.[counter.failure]
      if (diagnosis) expect(fail?.conclusion).toBe(diagnosis)
      expect(shell.validateDraft!(draftWith(ex, counter.program))).toBe(true)
    }
  })

  it('round-trips the practice envelope and keeps slot-recorded failure codes valid', () => {
    for (const id of IDS) {
      const ex = fixtures(exercise(id))
      const lesson = dialoguePracticeLesson(ex)!
      const initial = dialoguePracticeInitial(lesson)
      expect(isValidStoryDraft(initial, lesson)).toBe(true)
      expect(dialogueEnvelopeFromData(lesson, initial)).toEqual({ blocks: ex.starterBlocks, passed: false })

      const saved = { blocks: ex.solutions[0], passed: true } as unknown as PracticeDraft
      const data = dialogueDataFromPractice(lesson, saved)
      expect(dialogueEnvelopeFromData(lesson, data)).toEqual({ blocks: ex.solutions[0], passed: true })

      const failure = dialoguePracticeJudge(ex)(ex.counterExamples[0].program).failure!
      expect(isValidStoryDraft({ ...data, mistakes: [failure] }, lesson)).toBe(true)
      // The classroom lesson keeps its own step ids: a practice draft is not a classroom draft.
      expect(isValidStoryDraft(data)).toBe(false)
    }
  })
})
