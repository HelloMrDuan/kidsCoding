import { describe, expect, it, vi } from 'vitest'
import { PygameAudioSink } from './pygame-audio-sink'
import type { PygameMedia } from './pygame-runtime-protocol'

function pcm(id = 1, seq = 1): Extract<PygameMedia, { kind: 'PCM' }> {
  const buffer = new ArrayBuffer(2048)
  const v = new DataView(buffer)
  v.setInt16(0, -32768, true)
  v.setInt16(2, 16384, true)
  return { kind: 'PCM', id, seq, rate: 44100, channels: 2, frames: 512, buffer }
}
function mockContext(state: AudioContextState = 'suspended') {
  function buffer() {
    const data = [new Float32Array(512), new Float32Array(512)]
    return { getChannelData: (channel: number) => data[channel] }
  }
  function source() {
    return { connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), buffer: undefined as ReturnType<typeof buffer> | undefined, onended: null as (() => void) | null }
  }
  function gain() { return { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() } }
  const ctx = {
    state, currentTime: 0, sampleRate: 48000, destination: {},
    onstatechange: null as (() => void) | null,
    resume: vi.fn(async () => undefined), close: vi.fn(async () => undefined),
    createBuffer: vi.fn(buffer), createBufferSource: vi.fn(source), createGain: vi.fn(gain),
  }
  return { ctx, asAudio: ctx as unknown as AudioContext }
}

describe('PygameAudioSink', () => {
  it('creates and attempts resume in the same trusted call; does not queue suspended PCM', () => {
    const { ctx, asAudio } = mockContext()
    const factory = vi.fn(() => asAudio)
    const sink = new PygameAudioSink(factory)
    sink.beginRunFromGesture(1)
    expect(factory).toHaveBeenCalledTimes(1)
    expect(ctx.resume).toHaveBeenCalledTimes(1)
    expect(sink.play(pcm())).toBe(false)
    ctx.state = 'running'
    expect(ctx.createBufferSource).not.toHaveBeenCalled()
    expect(sink.play(pcm(1, 2))).toBe(true)
    expect(ctx.createBuffer).toHaveBeenCalledWith(2, 512, 44100)
    const node = ctx.createBufferSource.mock.results[0].value
    expect(node.buffer?.getChannelData(0)[0]).toBe(-1)
    expect(node.buffer?.getChannelData(1)[0]).toBe(0.5)
  })

  it('bounds ahead and concurrent nodes, then retires ended sources', () => {
    const { ctx, asAudio } = mockContext('running')
    const sink = new PygameAudioSink(() => asAudio)
    sink.beginRunFromGesture(1)
    for (let i = 0; i < 8; i++) expect(sink.play(pcm(1, i + 1))).toBe(true)
    expect(sink.play(pcm(1, 9))).toBe(false)
    expect(sink.liveNodes).toBe(8)
    const node = ctx.createBufferSource.mock.results[0].value
    node.onended?.()
    expect(node.disconnect).toHaveBeenCalled()
    expect(sink.liveNodes).toBe(7)
    ctx.currentTime = 0.02
    expect(sink.play(pcm(1, 10))).toBe(true)
  })

  it('stops all sources and disconnects per-run gain; ignores old run packets and terminal messages', () => {
    const { ctx, asAudio } = mockContext('running')
    const sink = new PygameAudioSink(() => asAudio)
    sink.beginRunFromGesture(1)
    expect(sink.play(pcm())).toBe(true)
    const first = ctx.createBufferSource.mock.results[0].value
    const firstGain = ctx.createGain.mock.results[0].value
    sink.beginRunFromGesture(2)
    expect(first.stop).toHaveBeenCalledTimes(1)
    expect(firstGain.gain.value).toBe(0)
    expect(firstGain.disconnect).toHaveBeenCalled()
    expect(sink.play(pcm(1))).toBe(false)
    sink.stopRun(1)
    expect(sink.play(pcm(2))).toBe(true)
    expect(ctx.createGain).toHaveBeenCalledTimes(2)
    sink.stopRun(2)
    expect(sink.liveNodes).toBe(0)
    expect(sink.play(pcm(2))).toBe(false)
  })

  it('fails silently for rejected resume, missing context and unsupported source creation; explicit gesture retries', async () => {
    const { ctx, asAudio } = mockContext()
    ctx.resume.mockRejectedValueOnce(new Error('autoplay blocked'))
    const factory = vi.fn<() => AudioContext | null>().mockReturnValueOnce(null).mockReturnValue(asAudio)
    const sink = new PygameAudioSink(factory)
    sink.beginRunFromGesture(1)
    expect(sink.play(pcm())).toBe(false)
    sink.enableFromGesture()
    expect(ctx.resume).toHaveBeenCalledTimes(1)
    await Promise.resolve()
    expect(sink.play(pcm())).toBe(false)
    sink.enableFromGesture()
    expect(ctx.resume).toHaveBeenCalledTimes(2)
    ctx.state = 'running'
    ctx.createBufferSource.mockImplementationOnce(() => { throw new Error('device error') })
    expect(sink.play(pcm())).toBe(false)
    expect(sink.liveNodes).toBe(0)
    expect(sink.play(pcm(1, 2))).toBe(true)
  })

  it('clears on mute/interruption, resumes only through gesture, disposes idempotently', () => {
    const { ctx, asAudio } = mockContext('running')
    const sink = new PygameAudioSink(() => asAudio)
    sink.beginRunFromGesture(1)
    expect(sink.play(pcm())).toBe(true)
    sink.setMuted(true)
    expect(sink.liveNodes).toBe(0)
    expect(sink.play(pcm(1, 2))).toBe(false)
    sink.setMuted(false)
    expect(sink.play(pcm(1, 3))).toBe(true)
    ctx.state = 'suspended'
    ctx.onstatechange?.()
    expect(sink.liveNodes).toBe(0)
    expect(sink.play(pcm(1, 4))).toBe(false)
    expect(ctx.resume).not.toHaveBeenCalled()
    sink.enableFromGesture()
    expect(ctx.resume).toHaveBeenCalledOnce()
    sink.dispose()
    sink.dispose()
    expect(ctx.close).toHaveBeenCalledOnce()
    expect(ctx.onstatechange).toBeNull()
    sink.beginRunFromGesture(2)
    expect(sink.play(pcm(2))).toBe(false)
  })

  it('malformed payload does not allocate or throw', () => {
    const { ctx, asAudio } = mockContext('running')
    const sink = new PygameAudioSink(() => asAudio)
    sink.beginRunFromGesture(1)
    expect(sink.play({ ...pcm(), buffer: new ArrayBuffer(2) })).toBe(false)
    expect(ctx.createBuffer).not.toHaveBeenCalled()
    expect(sink.liveNodes).toBe(0)
  })
})
