import { describe, expect, it } from 'vitest'
import {copyPygameInputs} from './pygame-runtime-inputs'

describe('Pygame lesson data boundary', () => {
  it('accepts only the existing course fields and preserves negative and raw scenario strings', () => {
    const input = { frames: 10, start_x: 628, speed: -200, step_ms: 25, command: '', scenario: '{"level": 3, "life": true}', keys: ['right-down', 'focus-lost'], scenes: ['serve', 'retry'] }
    const copy = copyPygameInputs(input)
    expect(copy).toEqual(input)
    expect(copy?.keys).not.toBe(input.keys)
    expect(copy?.scenes).not.toBe(input.scenes)
    input.keys.push('none')
    expect(copy?.keys).toEqual(['right-down', 'focus-lost'])
    expect(copyPygameInputs(undefined)).toEqual({})
    expect(copyPygameInputs({keys: [], scenes: []})).toEqual({keys: [], scenes: []})
  })

  it('rejects extra globals and reserved property names, including expected output and account data', () => {
    for (const value of [null, [], 0, {expected: 'answer'}, {userId:'test'}, {source:'x'}, {__name__: '__main__'}, JSON.parse('{"__proto__":{"x":1}}'), {constructor: 'x'}, new Date(), Object.create({frames: 1})]) {
      expect(copyPygameInputs(value)).toBeUndefined()
    }
    const secret = Object.defineProperty({frames:1}, 'scenario', { get(){ throw Error('getter invoked') }, enumerable:true })
    expect(copyPygameInputs(secret)).toBeUndefined()
  })

  it('applies the exact existing UnitField number, text and list bounds', () => {
    for (const value of [
      {frames:1.5}, {frames:Infinity}, {frames:10001}, {frames:true}, {frames:'1'},
      {command: ['quit']}, {scenario:'x'.repeat(161)}, {scenario:null},
      {keys:['']}, {keys:[1]}, {keys:[['x']]}, {keys:['x'.repeat(33)]}, {keys:Array(13).fill('x')},
      {keys:Array(2)}, {keys:Object.assign(['none'],{extra:true})}, {scenes:'serve'},
    ]) expect(copyPygameInputs(value)).toBeUndefined()
    expect(copyPygameInputs({frames:-10000,scenario:'x'.repeat(160),keys:Array(12).fill('x'.repeat(32))})).toEqual({frames:-10000,scenario:'x'.repeat(160),keys:Array(12).fill('x'.repeat(32))})
  })
})
