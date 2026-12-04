import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { coachAudioIndex } from './coach-audio'
import { playCoachAudio, ReadAloudButton, readAloud, speakableText, stopCoachAudio } from './read-aloud'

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

function stubSpeech() {
  const spoken: Array<{ text: string; lang: string }> = []
  const cancel = vi.fn()
  class Utterance {
    lang = ''
    rate = 1
    pitch = 1
    voice: unknown = null
    onend: (() => void) | null = null
    onerror: (() => void) | null = null
    constructor(public text: string) {}
  }
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  vi.stubGlobal('speechSynthesis', {
    cancel,
    getVoices: () => [],
    speak: (utterance: Utterance) => spoken.push({ text: utterance.text, lang: utterance.lang }),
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
