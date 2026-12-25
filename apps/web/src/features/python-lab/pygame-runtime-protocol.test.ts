import { describe, expect, it } from 'vitest'
import {
  createPygameRunBoundary, isPygameSource,
  PYGAME_FRAME_BYTES, PYGAME_AUDIO_BYTES,
} from './pygame-runtime-protocol'

const target = {} as Window
const other = {} as Window
const event = (data: unknown, source = target, origin = 'null') => ({ data, source, origin })
const frame = (id = 1, seq = 1) => ({ kind: 'FRAME', id, seq, width: 640, height: 360, buffer: new ArrayBuffer(PYGAME_FRAME_BYTES) })
const pcm = (id = 1, seq = 1) => ({ kind: 'PCM', id, seq, rate: 44100, channels: 2, frames: 512, buffer: new ArrayBuffer(PYGAME_AUDIO_BYTES) })
const running = (id = 1) => {
  const boundary = createPygameRunBoundary(target, id)
  expect(boundary.receive(event({ kind: 'LOADED', id }))).toEqual({ kind: 'LOADED', id })
  return boundary
}

describe('OPS-112 trusted Pygame run boundary', () => {
  it('blocks non-opaque origin, other window, stale ID, and invalid loading results', () => {
    const b = createPygameRunBoundary(target, 1)
    expect(b.receive(event({ kind: 'LOADED', id: 1 }, other))).toBeUndefined()
    expect(b.receive(event({ kind: 'LOADED', id: 1 }, target, 'https://example.com'))).toBeUndefined()
    expect(b.receive(event({ kind: 'LOADED', id: 2 }))).toBeUndefined()
    expect(b.receive(event(frame()))).toBeUndefined()
    expect(b.receive(event(pcm()))).toBeUndefined()
    expect(b.receive(event({ kind: 'DONE', id: 1 }))).toBeUndefined()
    expect(b.phase()).toBe('loading')
  })

  it('only accepts one exact frame in flight; bad dimensions, buffer, sequence and duplicate ACK do not burn credit', () => {
    const b = running()
    expect(b.receive(event({ ...frame(), width: 32 }))).toBeUndefined()
    expect(b.receive(event({ ...frame(), buffer: new ArrayBuffer(4096) }))).toBeUndefined()
    expect(b.receive(event(frame(1, 2)))).toBeUndefined()
    expect(b.receive(event(frame()))?.kind).toBe('FRAME')
    expect(b.receive(event(frame(1, 2)))).toBeUndefined()
    expect(b.acknowledge('FRAME', 2)).toBeUndefined()
    expect(b.acknowledge('FRAME', 1)).toEqual({ kind: 'FRAME_ACK', id: 1, seq: 1 })
    expect(b.acknowledge('FRAME', 1)).toBeUndefined()
    expect(b.receive(event(frame()))).toBeUndefined()
    expect(b.receive(event(frame(1, 2)))?.kind).toBe('FRAME')
  })

  it('validates PCM and admits exactly three blocks before requiring ACK', () => {
    const b = running()
    for (const invalid of [{ rate: 48000 }, { channels: 1 }, { frames: 64 }, { buffer: new ArrayBuffer(8192) }]) {
      expect(b.receive(event({ ...pcm(), ...invalid }))).toBeUndefined()
    }
    for (let seq = 1; seq <= 3; seq++) expect(b.receive(event(pcm(1, seq)))?.kind).toBe('PCM')
    expect(b.receive(event(pcm(1, 4)))).toBeUndefined()
    expect(b.acknowledge('PCM', 2)).toEqual({ kind: 'PCM_ACK', id: 1, seq: 2 })
    expect(b.acknowledge('PCM', 2)).toBeUndefined()
    expect(b.receive(event(pcm(1, 4)))?.kind).toBe('PCM')
    expect(b.receive(event(pcm(1, 5)))).toBeUndefined()
    expect(b.receive(event(pcm(1, 4)))).toBeUndefined()
  })

  it('stops accepting media immediately, including delayed packet and ACK, then terminal acknowledgement', () => {
    const b = running()
    expect(b.receive(event(frame()))?.kind).toBe('FRAME')
    expect(b.receive(event(pcm()))?.kind).toBe('PCM')
    expect(b.requestStop()).toEqual({ kind: 'STOP', id: 1 })
    expect(b.requestStop()).toBeUndefined()
    expect(b.phase()).toBe('stopping')
    expect(b.receive(event(frame(1, 2)))).toBeUndefined()
    expect(b.receive(event(pcm(1, 2)))).toBeUndefined()
    expect(b.acknowledge('FRAME', 1)).toBeUndefined()
    expect(b.acknowledge('PCM', 1)).toBeUndefined()
    expect(b.receive(event({ kind: 'STOPPED', id: 2 }))).toBeUndefined()
    expect(b.receive(event({ kind: 'STOPPED', id: 1 }))).toEqual({ kind: 'STOPPED', id: 1 })
    expect(b.phase()).toBe('finished')
    expect(b.receive(event({ kind: 'STOPPED', id: 1 }))).toBeUndefined()
    const restart = running(2)
    expect(restart.receive(event(pcm(1, 1)))).toBeUndefined()
    expect(restart.receive(event(pcm(2, 1)))?.kind).toBe('PCM')
  })

  it('rejects late media and duplicate terminal messages after normal finish or runtime error', () => {
    const b = running()
    expect(b.receive(event({ kind: 'DONE', id: 1 }))).toEqual({ kind: 'DONE', id: 1 })
    expect(b.receive(event(pcm()))).toBeUndefined()
    expect(b.receive(event({ kind: 'DONE', id: 1 }))).toBeUndefined()
    const failed = createPygameRunBoundary(target, 2)
    expect(failed.receive(event({ kind: 'ERROR', id: 2, text: 'load failed' }))).toEqual({ kind: 'ERROR', id: 2, text: 'load failed' })
    expect(failed.receive(event({ kind: 'LOADED', id: 2 }))).toBeUndefined()
  })

  it('requires last frame credit before DONE and admits only explicit transport errors from the owned runtime', () => {
    const b = running()
    expect(b.receive(event(frame()))?.kind).toBe('FRAME')
    expect(b.receive(event({ kind: 'DONE', id: 1 }))).toBeUndefined()
    expect(b.phase()).toBe('running')
    expect(b.acknowledge('FRAME', 1)).toEqual({ kind: 'FRAME_ACK', id: 1, seq: 1 })
    expect(b.receive(event({ kind: 'DONE', id: 1 }))).toEqual({ kind: 'DONE', id: 1 })
    const c = running(2)
    const error = { kind: 'ERROR', id: 2, text: 'final frame missing ACK', reason: 'transport' }
    expect(c.receive(event(error, other))).toBeUndefined()
    expect(c.receive(event({ ...error, reason: 'other' }))).toBeUndefined()
    expect(c.receive(event(error))).toEqual(error)
    expect(c.phase()).toBe('finished')
  })

  it('bounds source, cumulative stdout and error text; non-string or non-record rejected', () => {
    const b = running()
    expect(isPygameSource('x'.repeat(5000))).toBe(true)
    expect(isPygameSource('x'.repeat(5001))).toBe(false)
    expect(isPygameSource(null)).toBe(false)
    expect(b.receive(event(null))).toBeUndefined()
    expect(b.receive(event({ kind: 'STDOUT', id: 1, text: {} }))).toBeUndefined()
    expect(b.receive(event({ kind: 'STDOUT', id: 1, text: 'a'.repeat(16384) }))?.kind).toBe('STDOUT')
    expect(b.receive(event({ kind: 'STDOUT', id: 1, text: 'b' }))).toBeUndefined()
    expect(b.receive(event({ kind: 'ERROR', id: 1, text: 'x'.repeat(2049) }))).toBeUndefined()
    expect(b.phase()).toBe('running')
    const small = running(2)
    for (let i = 0; i < 256; i++) expect(small.receive(event({kind: 'STDOUT', id: 2, text: ''}))?.kind).toBe('STDOUT')
    expect(small.receive(event({kind: 'STDOUT', id: 2, text: ''}))).toBeUndefined()
  })
})
