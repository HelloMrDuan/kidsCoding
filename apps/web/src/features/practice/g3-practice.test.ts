import { describe, expect, it } from 'vitest'

import {
  G3_GOLDEN_COURSES,
  G3_U1_PRACTICE,
  G3_U1_PROJECT,
  G3_U2_PRACTICE,
  G3_U2_PROJECT,
  G3_U3_PRACTICE,
  G3_U3_PROJECT,
  G3_U4_PRACTICE,
  G3_U4_PROJECT,
  archiveKeyFor,
} from './g3-practice'
import { getPracticeLevel, getUnitPracticeProject } from './practice-registry'
import { collectPracticeWorks, parsePracticeDraft, savePracticeDraft } from './practice-storage'

const U1 = Object.values(G3_U1_PRACTICE)
const U2 = Object.values(G3_U2_PRACTICE)
const U3 = Object.values(G3_U3_PRACTICE)
const U4 = Object.values(G3_U4_PRACTICE)
const ALL = [...U1, ...U2, ...U3, ...U4]

describe('G3 post-lesson practice', () => {
  it('covers every merged G3 golden lesson with three exercises', () => {
    expect(U1.map((level) => level.lessonId)).toEqual(['G3-U1-L01', 'G3-U1-L02', 'G3-U1-L03', 'G3-U1-L04', 'G3-U1-L05', 'G3-U1-L06'])
    expect(U2).toHaveLength(6)
    expect(U3).toHaveLength(6)
    expect(U4).toHaveLength(6)
    expect(ALL).toHaveLength(24)
    for (const level of ALL) {
      expect(level.track).toBe('G3')
      expect(level.exercises.map((exercise) => exercise.kind)).toEqual(['basic', 'advanced', 'creative'])
      for (const exercise of level.exercises) {
        expect(exercise.engine).toBe('scratch')
        expect(exercise.platform).toBe('g3-golden')
        expect(exercise.id).toBe(`${level.lessonId}/${exercise.kind}`)
      }
    }
  })

  it('reuses a real classroom judge step and its visible goal', () => {
    for (const level of ALL) {
      const entry = G3_GOLDEN_COURSES[level.lessonId]
      expect(entry, level.lessonId).toBeTruthy()
      const last = entry.course.activities.length - 1
      const expected = { basic: 0, advanced: level.lessonId === 'G3-U1-L02' ? 2 : 1, creative: last } as const
      for (const exercise of level.exercises) {
        expect(exercise.sourceLessonId).toBe(level.lessonId)
        const step = exercise.sourceStep!
        expect(step).toBe(expected[exercise.kind])
        const activity = entry.course.activities[step]
        expect(activity, `${exercise.id} step`).toBeTruthy()
        expect(exercise.goal).toBe(activity.goal)
        expect(exercise.title).toBe(activity.title)
        expect(exercise.hints).toEqual([activity.hints[0], activity.hints[1], activity.hints[2]])
        expect(exercise.requiredCapabilities).toEqual([activity.title])
      }
    }
  })

  it('never preloads an answer and keeps creative open-ended', () => {
    for (const level of ALL) {
      for (const exercise of level.exercises) {
        expect(exercise.starterBlocks).toEqual([])
        expect(exercise.allowedBlocks).toEqual([])
        expect(exercise.hints).toHaveLength(3)
        expect(exercise.minutes[0]).toBeLessThan(exercise.minutes[1])
        expect(exercise.transfer.length).toBeGreaterThan(10)
        expect(exercise.scenario).not.toBe(exercise.goal)
      }
      expect(level.exercises.filter((exercise) => exercise.openEnded).map((exercise) => exercise.kind)).toEqual(['creative'])
    }
  })

  it('maps each unit project onto the real final judge step', () => {
    for (const project of [G3_U1_PROJECT, G3_U2_PROJECT, G3_U3_PROJECT, G3_U4_PROJECT]) {
      const entry = G3_GOLDEN_COURSES[project.sourceLessonId!]
      expect(entry).toBeTruthy()
      expect(project.engine).toBe('scratch')
      expect(project.platform).toBe('g3-golden')
      expect(project.sourceStep).toBe(entry.course.activities.length - 1)
      expect(project.knowledge.length).toBeGreaterThanOrEqual(4)
      expect(project.objectiveAcceptance.length).toBeGreaterThanOrEqual(3)
      expect(project.suggestions).toHaveLength(3)
      expect(project.starterBlocks).toEqual([])
      expect(getUnitPracticeProject(project.unitId)?.id).toBe(project.id)
    }
  })

  it('keeps Scratch archive keys separate from classroom lesson keys', () => {
    expect(archiveKeyFor('G3-U1-L01/basic')).toBe('G3-U1-L01-basic')
    expect(archiveKeyFor('G3-U1-L01/creative')).toBe('G3-U1-L01-creative')
    expect(archiveKeyFor('G3-U1/project', 'G3-U1')).toBe('G3-U1-project')
    expect(archiveKeyFor('G3-U2/project', 'G3-U2-L06')).toBe('G3-U2-project')
    expect(getPracticeLevel('G3-U1-L01')?.lessonId).toBe('G3-U1-L01')
    expect(getPracticeLevel('G3-U1-L02')?.lessonId).toBe('G3-U1-L02')
    expect(getPracticeLevel('G3-U4-L06')?.lessonId).toBe('G3-U4-L06')
  })

  it('stores a Scratch envelope pointing only at the practice archive', () => {
    const storage = new Map<string, string>()
    const fake = {
      length: 0,
      key: () => null,
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value) },
      removeItem: (key: string) => { storage.delete(key) },
    }
    savePracticeDraft(fake as unknown as Storage, 'owner-a', {
      exerciseId: 'G3-U1-L01/basic',
      lessonId: 'G3-U1-L01',
      unitId: 'G3-U1',
      kind: 'basic',
      title: '让星形听尺寸的话',
      blocks: [],
      engine: 'scratch',
      archiveKey: 'G3-U1-L01-basic',
      passed: true,
    })
    const raw = storage.get('kids-post-practice-v1:owner-a:G3-U1-L01_basic')!
    const parsed = parsePracticeDraft(raw)
    expect(parsed?.engine).toBe('scratch')
    expect(parsed?.archiveKey).toBe('G3-U1-L01-basic')

    const collectable = {
      length: storage.size,
      key: (index: number) => [...storage.keys()][index] ?? null,
      getItem: (key: string) => storage.get(key) ?? null,
    }
    const works = collectPracticeWorks(collectable, 'owner-a')
    expect(works).toHaveLength(1)
    expect(works[0].kind).toBe('scratch')
    expect(works[0].href).toContain('/learn/practice/G3-U1-L01')
    expect(works[0].localPassed).toBe(true)
    expect(collectPracticeWorks(collectable, 'owner-b')).toEqual([])
  })

  it('rejects a Scratch envelope that points outside practice archive keys', () => {
    const base = {
      version: 1,
      exerciseId: 'G3-U1-L01/basic',
      lessonId: 'G3-U1-L01',
      unitId: 'G3-U1',
      kind: 'basic',
      title: '让星形听尺寸的话',
      blocks: [],
      engine: 'scratch',
      passed: true,
      savedAt: new Date().toISOString(),
    }
    expect(parsePracticeDraft(JSON.stringify({ ...base, archiveKey: 'G3-U1-L01' }))).toBeNull()
    expect(parsePracticeDraft(JSON.stringify({ ...base, archiveKey: 'kidscoding-draft:G3-U1-L01' }))).toBeNull()
    expect(parsePracticeDraft(JSON.stringify({ ...base, archiveKey: 'G3-U1-project' }))).not.toBeNull()
    expect(parsePracticeDraft(JSON.stringify({ ...base, archiveKey: 'G3-U1-L01-basic' }))).not.toBeNull()
  })
})
