import { describe, expect, it } from 'vitest'

import { parsePracticeDraft, practiceDraftKey, savePracticeDraft } from './practice-storage'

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
