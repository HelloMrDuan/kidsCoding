import { describe, expect, it } from 'vitest'

import { collectPracticeWorks, parsePracticeDraft, practiceDraftKey, savePracticeDraft } from './practice-storage'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value) },
    removeItem: (key: string) => { map.delete(key) },
    clear: () => { map.clear() },
    key: (index: number) => [...map.keys()][index] ?? null,
    get length() { return map.size },
  }
}

const base = {
  exerciseId: 'G1-U2-L03/basic',
  lessonId: 'G1-U2-L03',
  unitId: 'G1-U2',
  kind: 'basic' as const,
  title: '三段送到邮筒',
  passed: false,
}

describe('practice draft storage keeps story block choices', () => {
  it('round-trips dropdown fields, condition and every story branch', () => {
    const storage = memoryStorage()
    const blocks = [
      { type: 'when_start' },
      { type: 'story_change_x', fields: { DX: '40' } },
      {
        type: 'story_parallel',
        body: [{ type: 'story_move', fields: { STEPS: 2 } }],
        bodyB: [{ type: 'say_line', line: 'hello' }],
      },
      {
        type: 'story_if',
        condition: 'has_key',
        then: [{ type: 'story_open_door', fields: { OPEN: true } }],
        elseBody: [{ type: 'story_turn', fields: { ANGLE: -90 } }],
      },
      { type: 'if_else', condition: 'front_clear', then: [{ type: 'go_forward' }], else: [{ type: 'turn_left' }] },
    ]
    savePracticeDraft(storage, 'guest', { ...base, blocks })

    const restored = parsePracticeDraft(storage.getItem(practiceDraftKey('guest', base.exerciseId)))
    expect(restored?.blocks).toEqual(blocks)
  })

  it('old flat drafts without fields still parse', () => {
    const raw = JSON.stringify({
      version: 1,
      ...base,
      blocks: [{ type: 'when_start' }, { type: 'say_line', line: 'hello' }],
      savedAt: new Date().toISOString(),
    })
    expect(parsePracticeDraft(raw)?.blocks).toEqual([{ type: 'when_start' }, { type: 'say_line', line: 'hello' }])
  })

  it('rejects a malformed field map instead of dropping it silently', () => {
    const raw = JSON.stringify({
      version: 1,
      ...base,
      blocks: [{ type: 'story_change_x', fields: { DX: { nested: true } } }],
      savedAt: new Date().toISOString(),
    })
    expect(parsePracticeDraft(raw)).toBeNull()
  })
})

describe('collectPracticeWorks routes unit projects to the unit page (OPS-067)', () => {
  const unitIds = [
    'G0-U1', 'G0-U2', 'G0-U3', 'G0-U4',
    'G1-U1', 'G1-U2', 'G1-U3', 'G1-U4',
    'G2-U1', 'G2-U2', 'G2-U3', 'G2-U4',
    'G3-U1', 'G3-U2', 'G3-U3', 'G3-U4',
  ]

  it('routes a legacy scratch unit-project draft saved as creative to the unit page', () => {
    const storage = memoryStorage()
    savePracticeDraft(storage, 'guest', {
      exerciseId: 'G2-U2/project',
      lessonId: 'G2-U2',
      unitId: 'G2-U2',
      kind: 'creative',
      title: '我的动画音乐短片',
      blocks: [],
      engine: 'scratch',
      archiveKey: 'G2-U2-project',
      passed: true,
    })
    const works = collectPracticeWorks(storage, 'guest')
    expect(works).toHaveLength(1)
    expect(works[0]?.href).toBe('/learn/practice/unit/G2-U2')
    expect(works[0]?.meta).toContain('单元项目')
  })

  it('routes a new kind project draft to the unit page', () => {
    const storage = memoryStorage()
    savePracticeDraft(storage, 'guest', {
      exerciseId: 'G0-U1/project',
      lessonId: 'G0-U1',
      unitId: 'G0-U1',
      kind: 'project',
      title: '森林邮局',
      blocks: [{ type: 'when_start' }],
      passed: true,
    })
    expect(collectPracticeWorks(storage, 'guest')[0]?.href).toBe('/learn/practice/unit/G0-U1')
  })

  it('keeps ordinary lesson exercises on the lesson practice page', () => {
    const storage = memoryStorage()
    savePracticeDraft(storage, 'guest', { ...base, blocks: [{ type: 'when_start' }] })
    expect(collectPracticeWorks(storage, 'guest')[0]?.href)
      .toBe('/learn/practice/G1-U2-L03?exercise=G1-U2-L03%2Fbasic')
  })

  it('routes all 16 legacy unit-project drafts to their unit pages, never to a lesson page', () => {
    const storage = memoryStorage()
    for (const unitId of unitIds) {
      savePracticeDraft(storage, 'guest', {
        exerciseId: `${unitId}/project`,
        lessonId: unitId,
        unitId,
        kind: 'creative',
        title: `单元项目 ${unitId}`,
        blocks: [{ type: 'when_start' }],
        passed: false,
      })
    }
    const works = collectPracticeWorks(storage, 'guest')
    expect(works).toHaveLength(16)
    for (const unitId of unitIds) {
      const work = works.find((item) => item.lessonId === unitId)
      expect(work?.href).toBe(`/learn/practice/unit/${unitId}`)
    }
  })
})
