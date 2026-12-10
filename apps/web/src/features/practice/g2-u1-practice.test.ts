import { describe, expect, it } from 'vitest'

import { g2u1ScratchLessons } from '@/content/curriculum/g2-u1-scratch-lessons'

import { G2_U1_PRACTICE, G2_U1_PROJECT } from './g2-u1-practice'
import { practiceCheckFor } from './g2-practice-checks'
import { collectPracticeWorks, parsePracticeDraft, savePracticeDraft } from './practice-storage'

const levels = Object.values(G2_U1_PRACTICE)

describe('G2-U1 post-lesson practice', () => {
  it('covers all six G2-U1 lessons with basic / advanced / creative', () => {
    expect(levels.map((level) => level.lessonId)).toEqual([
      'G2-U1-L01', 'G2-U1-L02', 'G2-U1-L03', 'G2-U1-L04', 'G2-U1-L05', 'G2-U1-L06',
    ])
    for (const level of levels) {
      expect(level.track).toBe('G2')
      expect(level.unitId).toBe('G2-U1')
      expect(level.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
      expect(level.exercises.map((exercise) => exercise.id)).toEqual(['basic', 'advanced', 'creative'].map((kind) => `${level.lessonId}/${kind}`))
      for (const exercise of level.exercises) expect(exercise.engine).toBe('scratch')
    }
  })

  it('reuses real blocks and tasks, but judges a practice goal that differs from the classroom', () => {
    const expected = { basic: 'practiceB', advanced: 'debug', creative: 'create' } as const
    for (const level of levels) {
      const lesson = g2u1ScratchLessons[level.lessonId]
      expect(lesson, level.lessonId).toBeTruthy()
      for (const exercise of level.exercises) {
        expect(exercise.sourceLessonId).toBe(level.lessonId)
        expect(exercise.taskId).toBe(expected[exercise.kind])
        const task = lesson.tasks.find((item) => item.id === exercise.taskId)
        expect(task, `${exercise.id} task`).toBeTruthy()
        // The child sees a practice goal, not the classroom task's goal text.
        expect(exercise.goal).not.toBe(task!.goal)
        expect(exercise.goal.length).toBeGreaterThan(10)
        expect(exercise.requiredCapabilities).toEqual([task!.skill])
        // And it is judged by a practice-specific evaluator, never the classroom one.
        expect(practiceCheckFor(exercise.id), `${exercise.id} check`).toBeTypeOf('function')
      }
    }
  })

  it('never preloads a Blockly answer and gives exactly three hidden hints', () => {
    for (const level of levels) {
      for (const exercise of level.exercises) {
        expect(exercise.starterBlocks).toEqual([])
        expect(exercise.allowedBlocks).toEqual([])
        expect(exercise.hints).toHaveLength(3)
        expect(exercise.hints.every((hint) => hint.length > 0)).toBe(true)
        expect(exercise.minutes[0]).toBeLessThan(exercise.minutes[1])
        expect(exercise.transfer.length).toBeGreaterThan(10)
      }
    }
    const creative = levels.flatMap((level) => level.exercises).filter((exercise) => exercise.kind === 'creative')
    expect(creative.every((exercise) => exercise.openEnded)).toBe(true)
    expect(levels.flatMap((level) => level.exercises).filter((exercise) => exercise.kind !== 'creative')
      .every((exercise) => !exercise.openEnded)).toBe(true)
  })

  it('maps the unit project onto the real L06 creative task', () => {
    expect(G2_U1_PROJECT.engine).toBe('scratch')
    expect(G2_U1_PROJECT.sourceLessonId).toBe('G2-U1-L06')
    expect(G2_U1_PROJECT.sourceTaskId).toBe('create')
    expect(G2_U1_PROJECT.knowledge.length).toBeGreaterThanOrEqual(4)
    expect(G2_U1_PROJECT.objectiveAcceptance.length).toBeGreaterThanOrEqual(3)
    expect(G2_U1_PROJECT.suggestions).toHaveLength(3)
    expect(G2_U1_PROJECT.starterBlocks).toEqual([])
  })

  it('keeps a Scratch archive reference in the separate practice envelope', () => {
    const storage = new Map<string, string>()
    const fake = {
      length: 0,
      key: () => null,
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value) },
      removeItem: (key: string) => { storage.delete(key) },
    }
    savePracticeDraft(fake as unknown as Storage, 'guest:a', {
      exerciseId: 'G2-U1-L01/basic',
      lessonId: 'G2-U1-L01',
      unitId: 'G2-U1',
      kind: 'basic',
      title: '小鸟回窝',
      blocks: [],
      engine: 'scratch',
      archiveKey: 'G2-U1-L01-basic',
      passed: true,
      workTitle: '小鸟回窝',
    })
    const raw = storage.get('kids-post-practice-v1:guest:a:G2-U1-L01_basic')!
    const parsed = parsePracticeDraft(raw)
    expect(parsed?.engine).toBe('scratch')
    expect(parsed?.archiveKey).toBe('G2-U1-L01-basic')
    expect(parsed?.passed).toBe(true)

    const collectable = {
      length: storage.size,
      key: (index: number) => [...storage.keys()][index] ?? null,
      getItem: (key: string) => storage.get(key) ?? null,
    }
    const works = collectPracticeWorks(collectable, 'guest:a')
    expect(works).toHaveLength(1)
    expect(works[0].kind).toBe('scratch')
    expect(works[0].href).toContain('/learn/practice/G2-U1-L01')
    expect(works[0].localPassed).toBe(true)
    expect(collectPracticeWorks(collectable, 'guest:b')).toEqual([])
  })

  it('rejects a Scratch envelope that points outside the separate G2 archive keys', () => {
    const base = {
      version: 1,
      exerciseId: 'G2-U1-L01/basic',
      lessonId: 'G2-U1-L01',
      unitId: 'G2-U1',
      kind: 'basic',
      title: '小鸟回窝',
      blocks: [],
      engine: 'scratch',
      passed: true,
      savedAt: new Date().toISOString(),
    }
    expect(parsePracticeDraft(JSON.stringify({ ...base, archiveKey: 'kidscoding-draft:G2-U1-L01' }))).toBeNull()
    expect(parsePracticeDraft(JSON.stringify({ ...base, archiveKey: 'G2-U1-L01-basic' }))).not.toBeNull()
  })
})
