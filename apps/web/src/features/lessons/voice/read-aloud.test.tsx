import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { coachAudioIndex } from './coach-audio'
import {
  playCoachAudio,
  readAloud,
  ReadAloudButton,
  speakableText,
  stopCoachAudio,
  type ReadAloudFailureReason,
} from './read-aloud'

type FakeAudioInstance = {
  src: string
  preload: string
  onended: (() => void) | null
  onerror: (() => void) | null
  play: ReturnType<typeof vi.fn>
  pause: ReturnType<typeof vi.fn>
  removeAttribute: ReturnType<typeof vi.fn>
  load: ReturnType<typeof vi.fn>
}

class FakeUtterance {
  lang = ''
  rate = 1
  pitch = 1
  voice: unknown = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(public text: string) {}
}

function stubSpeech(speak?: (utterance: FakeUtterance) => void) {
  const spoken: Array<{ text: string; lang: string }> = []
  const cancel = vi.fn()
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  vi.stubGlobal('speechSynthesis', {
    cancel,
    getVoices: () => [],
    speak:
      speak ??
      ((utterance: FakeUtterance) => spoken.push({ text: utterance.text, lang: utterance.lang })),
  })
  return { spoken, cancel }
}

function stubAudio(play: () => Promise<void> = async () => {}) {
  const instances: FakeAudioInstance[] = []
  class AudioMock {
    src: string
    preload = ''
    onended: (() => void) | null = null
    onerror: (() => void) | null = null
    play = vi.fn(play)
    pause = vi.fn()
    removeAttribute = vi.fn()
    load = vi.fn()
    constructor(src: string) {
      this.src = src
      instances.push(this)
    }
  }
  vi.stubGlobal('Audio', AudioMock)
  return instances
}

const STATIC_ENTRY = coachAudioIndex.entries[0]

describe('read aloud', () => {
  afterEach(() => {
    cleanup()
    stopCoachAudio(false)
    vi.unstubAllGlobals()
  })

  it('reads clean Chinese text without emoji or hint-layer labels', () => {
    expect(speakableText('🎉（第 2 层）向右 2 → 捡起钥匙')).toBe('向右 2 ，然后 捡起钥匙')
  })

  it('prefers the static MP3 for a known clip', () => {
    if (!STATIC_ENTRY) throw new Error('run scripts/ops-059-generate-audio.mjs before this test')
    const instances = stubAudio()
    const sources: string[] = []
    expect(
      playCoachAudio({
        text: STATIC_ENTRY.text,
        speaker: STATIC_ENTRY.speaker,
        audioKey: STATIC_ENTRY.audioKey,
        onSource: (source) => sources.push(source),
      }),
    ).toBe(true)
    expect(instances).toHaveLength(1)
    expect(instances[0].src).toBe(STATIC_ENTRY.file)
    expect(instances[0].preload).toBe('auto')
    expect(sources).toEqual(['static'])
  })

  it('falls back to SpeechSynthesis when the MP3 cannot play', async () => {
    if (!STATIC_ENTRY) throw new Error('run scripts/ops-059-generate-audio.mjs before this test')
    stubAudio(async () => { throw new Error('decode failed') })
    const { spoken } = stubSpeech()
    const sources: string[] = []
    expect(
      playCoachAudio({
        text: STATIC_ENTRY.text,
        speaker: STATIC_ENTRY.speaker,
        audioKey: STATIC_ENTRY.audioKey,
        onSource: (source) => sources.push(source),
      }),
    ).toBe(true)
    await vi.waitFor(() => expect(spoken).toHaveLength(1))
    expect(spoken[0]).toEqual({ text: STATIC_ENTRY.text, lang: 'zh-CN' })
    expect(sources).toEqual(['static', 'speech'])
  })

  it('speaks with a zh-CN utterance and cancels anything still playing', () => {
    const { spoken, cancel } = stubSpeech()
    expect(readAloud('先猜一猜🤔')).toBe(true)
    expect(cancel).toHaveBeenCalled()
    expect(spoken).toEqual([{ text: '先猜一猜', lang: 'zh-CN' }])
  })

  it('stops the previous clip when another one starts', () => {
    if (!STATIC_ENTRY) throw new Error('run scripts/ops-059-generate-audio.mjs before this test')
    const instances = stubAudio()
    playCoachAudio({ text: STATIC_ENTRY.text, speaker: STATIC_ENTRY.speaker, audioKey: STATIC_ENTRY.audioKey })
    playCoachAudio({ text: STATIC_ENTRY.text, speaker: STATIC_ENTRY.speaker, audioKey: STATIC_ENTRY.audioKey })
    expect(instances).toHaveLength(2)
    expect(instances[0].pause).toHaveBeenCalled()
  })

  it('reports false when the browser has neither a clip nor speech synthesis', () => {
    vi.stubGlobal('speechSynthesis', undefined)
    expect(readAloud('这段文字没有静态配音，也没有浏览器朗读')).toBe(false)
  })

  it('OPS-078: changing the clip stops the old step audio and resets the button', () => {
    const { spoken, cancel } = stubSpeech()
    const { rerender } = render(<ReadAloudButton text="第一关的台词" testId="read-aloud" audioKey="step-1" />)
    const button = screen.getByTestId('read-aloud')
    fireEvent.click(button)
    expect(spoken).toHaveLength(1)
    expect(button).toHaveAttribute('data-speaking', 'true')
    expect(button).toHaveTextContent('停一停')
    expect(cancel).toHaveBeenCalledTimes(1)
    rerender(<ReadAloudButton text="第二关的台词" testId="read-aloud" audioKey="step-2" />)
    const next = screen.getByTestId('read-aloud')
    expect(next).toHaveAttribute('data-speaking', 'false')
    expect(next).toHaveTextContent('听一听')
    expect(cancel).toHaveBeenCalledTimes(2)
    expect(spoken).toHaveLength(1)
  })
})

describe('OPS-080 read-aloud failure states', () => {
  afterEach(() => {
    stopCoachAudio(false)
    vi.unstubAllGlobals()
    vi.useRealTimers()
    cleanup()
  })

  it('reports no-source exactly once when there is no clip and no speech engine', () => {
    vi.stubGlobal('speechSynthesis', undefined)
    const errors: ReadAloudFailureReason[] = []
    expect(
      readAloud('这段文字没有静态配音，也没有浏览器朗读', undefined, {
        onError: (reason) => errors.push(reason),
      }),
    ).toBe(false)
    expect(errors).toEqual(['no-source'])
  })

  it('reports speech-error when the utterance errors instead of ending', () => {
    stubSpeech((utterance) => utterance.onerror?.())
    const errors: ReadAloudFailureReason[] = []
    const ended: boolean[] = []
    expect(
      playCoachAudio({
        text: '先猜一猜',
        onError: (reason) => errors.push(reason),
        onEnd: () => ended.push(true),
      }),
    ).toBe(true)
    expect(errors).toEqual(['speech-error'])
    expect(ended).toEqual([true])
  })

  it('reports speech-error when speak() itself throws', () => {
    stubSpeech(() => {
      throw new Error('speak failed')
    })
    const errors: ReadAloudFailureReason[] = []
    expect(readAloud('先猜一猜', undefined, { onError: (reason) => errors.push(reason) })).toBe(false)
    expect(errors).toEqual(['speech-error'])
  })

  it('reports static-failed exactly once when the MP3 fails and there is no speech engine', async () => {
    if (!STATIC_ENTRY) throw new Error('run scripts/ops-059-generate-audio.mjs before this test')
    stubAudio(async () => {
      throw new Error('decode failed')
    })
    vi.stubGlobal('speechSynthesis', undefined)
    const errors: ReadAloudFailureReason[] = []
    const ended: boolean[] = []
    expect(
      playCoachAudio({
        text: STATIC_ENTRY.text,
        speaker: STATIC_ENTRY.speaker,
        audioKey: STATIC_ENTRY.audioKey,
        onError: (reason) => errors.push(reason),
        onEnd: () => ended.push(true),
      }),
    ).toBe(true)
    await vi.waitFor(() => expect(errors).toEqual(['static-failed']))
    expect(ended).toEqual([true])
  })

  it('reports speech-timeout when the utterance never ends nor errors', () => {
    vi.useFakeTimers()
    stubSpeech(() => {})
    const errors: ReadAloudFailureReason[] = []
    const ended: boolean[] = []
    expect(
      readAloud('先猜一猜', () => ended.push(true), { onError: (reason) => errors.push(reason) }),
    ).toBe(true)
    expect(errors).toEqual([])
    vi.advanceTimersByTime(29_000)
    expect(errors).toEqual([])
    vi.advanceTimersByTime(2_000)
    expect(errors).toEqual(['speech-timeout'])
    expect(ended).toEqual([true])
  })

  it('cancels the timed-out utterance and ignores its late events', () => {
    vi.useFakeTimers()
    let utterance: FakeUtterance | null = null
    const { cancel } = stubSpeech((u) => {
      utterance = u
    })
    const errors: ReadAloudFailureReason[] = []
    const ended: boolean[] = []
    expect(
      readAloud('先猜一猜', () => ended.push(true), { onError: (reason) => errors.push(reason) }),
    ).toBe(true)
    // playSpeech cancels any previous utterance before speaking.
    expect(cancel).toHaveBeenCalledTimes(1)
    cancel.mockClear()
    vi.advanceTimersByTime(29_000)
    expect(errors).toEqual([])
    expect(cancel).not.toHaveBeenCalled()
    vi.advanceTimersByTime(2_000)
    expect(errors).toEqual(['speech-timeout'])
    expect(ended).toEqual([true])
    // The timed-out utterance is actually cancelled: no late playback.
    expect(cancel).toHaveBeenCalledTimes(1)
    // A late end/error from the cancelled utterance must not report again.
    utterance?.onend?.()
    utterance?.onerror?.()
    expect(errors).toEqual(['speech-timeout'])
    expect(ended).toEqual([true])
  })
})

describe('OPS-080 ReadAloudButton', () => {
  afterEach(() => {
    stopCoachAudio(false)
    vi.unstubAllGlobals()
    vi.useRealTimers()
    cleanup()
  })

  it('stays visible but disabled with a reason when no source exists', () => {
    vi.stubGlobal('speechSynthesis', undefined)
    render(<ReadAloudButton text="这段文字没有静态配音，也没有浏览器朗读" testId="t-read" label="听任务" />)
    const button = screen.getByTestId('t-read')
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('data-readaloud-state', 'unavailable')
    expect(screen.getByTestId('t-read-unavailable')).toHaveTextContent('这台设备暂时不能朗读')
  })

  it('shows a playback-failed note when the utterance errors', () => {
    stubSpeech((utterance) => utterance.onerror?.())
    render(<ReadAloudButton text="先猜一猜" testId="t-read" label="听任务" />)
    fireEvent.click(screen.getByTestId('t-read'))
    expect(screen.getByTestId('t-read-failure')).toHaveTextContent('刚才没读出来，再点一次试试')
    expect(screen.getByTestId('t-read')).toHaveAttribute('data-readaloud-state', 'failed')
  })

  it('plays the static clip for a known entry and shows no failure note', () => {
    if (!STATIC_ENTRY) throw new Error('run scripts/ops-059-generate-audio.mjs before this test')
    stubAudio()
    stubSpeech()
    render(
      <ReadAloudButton
        text={STATIC_ENTRY.text}
        speaker={STATIC_ENTRY.speaker}
        audioKey={STATIC_ENTRY.audioKey}
        testId="t-read"
        label="听任务"
      />,
    )
    fireEvent.click(screen.getByTestId('t-read'))
    expect(screen.getByTestId('t-read')).toHaveAttribute('data-audio-source', 'static')
    expect(screen.getByTestId('t-read')).toHaveAttribute('data-speaking', 'true')
    expect(screen.queryByTestId('t-read-failure')).toBeNull()
  })

  it('does not stay in speaking state when the static clip fails synchronously and speech cannot start', () => {
    if (!STATIC_ENTRY) throw new Error('run scripts/ops-059-generate-audio.mjs before this test')
    stubAudio(() => {
      throw new Error('play failed')
    })
    vi.stubGlobal('speechSynthesis', undefined)
    render(
      <ReadAloudButton
        text={STATIC_ENTRY.text}
        speaker={STATIC_ENTRY.speaker}
        audioKey={STATIC_ENTRY.audioKey}
        testId="t-read"
        label="听任务"
      />,
    )
    fireEvent.click(screen.getByTestId('t-read'))
    expect(screen.getByTestId('t-read')).toHaveAttribute('data-speaking', 'false')
    expect(screen.getByTestId('t-read')).toHaveAttribute('data-readaloud-state', 'failed')
    expect(screen.getByTestId('t-read-failure')).toHaveTextContent('配音文件打不开')
  })
})

