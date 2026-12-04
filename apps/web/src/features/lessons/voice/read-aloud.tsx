'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import {
  coachAudioSourceFor,
  findCoachAudio,
  type CoachSpeakerId,
} from './coach-audio'
import { speakableText } from './speakable-text'

export { speakableText }

/**
 * OPS-059: static-audio-first read aloud with a browser-voice fallback.
 *
 * One module-level session owns all teaching playback. Starting any clip stops
 * the previous one; a missing/corrupt MP3 falls back to SpeechSynthesis; if
 * neither works the button disappears and the lesson keeps working. This
 * controller never touches Web Audio, so the forest-rhythm drum sounds and the
 * real run mechanics are unaffected.
 */
type PlayOptions = {
  text: string
  speaker?: CoachSpeakerId
  audioKey?: string
  onEnd?: () => void
  onSource?: (source: 'static' | 'speech') => void
}

type ActiveSession = {
  id: number
  stop: () => void
  onEnd?: () => void
}

let activeSession: ActiveSession | null = null
let nextSessionId = 1

function canSpeech(): boolean {
  return typeof window !== 'undefined' && !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'
}

/** Browser fallback support, kept for existing callers/tests. */
export function canReadAloud(): boolean {
  return canSpeech()
}

/** Stop the one teaching clip (or fallback utterance) that is playing. */
export function stopCoachAudio(notify = true): void {
  const session = activeSession
  activeSession = null
  if (!session) return
  try {
    session.stop()
  } catch {
    // A stopped or disposed media element must never break the lesson.
  }
  if (notify) session.onEnd?.()
}

function finish(session: ActiveSession): void {
  if (activeSession?.id !== session.id) return
  activeSession = null
  session.onEnd?.()
}

function playSpeech(options: PlayOptions): boolean {
  if (!canSpeech()) return false
  const synth = window.speechSynthesis
  const utterance = new window.SpeechSynthesisUtterance(speakableText(options.text))
  utterance.lang = 'zh-CN'
  utterance.rate = 0.9
  utterance.pitch = 1.05
  const voice = synth.getVoices?.().find((item) => item.lang?.toLowerCase().startsWith('zh'))
  if (voice) utterance.voice = voice

  try {
    synth.cancel()
  } catch {
    // Some embedded browsers expose speechSynthesis but throw on cancel.
  }

  const session: ActiveSession = {
    id: nextSessionId++,
    stop: () => {
      try {
        synth.cancel()
      } catch {
        // Ignore; the button state still resets through onEnd / unmount.
      }
    },
    onEnd: () => options.onEnd?.(),
  }
  utterance.onend = () => finish(session)
  utterance.onerror = () => finish(session)
  activeSession = session
  try {
    synth.speak(utterance)
    options.onSource?.('speech')
    return true
  } catch {
    activeSession = null
    return false
  }
}

function playStatic(entry: { file: string }, options: PlayOptions): boolean {
  if (typeof window === 'undefined' || typeof Audio !== 'function') return playSpeech(options)
  let audio: HTMLAudioElement
  try {
    audio = new Audio(entry.file)
  } catch {
    return playSpeech(options)
  }
  audio.preload = 'auto'
  const session: ActiveSession = {
    id: nextSessionId++,
    stop: () => {
      try {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      } catch {
        // Never let media cleanup throw into React.
      }
    },
    onEnd: () => options.onEnd?.(),
  }
  let failed = false
  const fallback = () => {
    if (failed || activeSession?.id !== session.id) return
    failed = true
    activeSession = null
    try {
      session.stop()
    } catch {
      // Ignore.
    }
    if (!playSpeech(options)) options.onEnd?.()
  }
  audio.onended = () => finish(session)
  audio.onerror = fallback
  activeSession = session
  options.onSource?.('static')
  try {
    const promise = audio.play()
    if (promise && typeof promise.catch === 'function') promise.catch(fallback)
  } catch {
    fallback()
  }
  return true
}

/**
 * Play one teaching text. Returns false when neither a static clip nor the
 * browser voice is available; the caller keeps the lesson usable.
 */
export function playCoachAudio(options: PlayOptions): boolean {
  if (typeof window === 'undefined') return false
  stopCoachAudio()
  const entry = findCoachAudio({
    text: options.text,
    speaker: options.speaker,
    audioKey: options.audioKey,
  })
  if (entry) return playStatic(entry, options)
  return playSpeech(options)
}

/** Backwards-compatible wrapper used by existing stage buttons. */
export function readAloud(
  text: string,
  onEnd?: () => void,
  options: { speaker?: CoachSpeakerId; audioKey?: string } = {},
): boolean {
  return playCoachAudio({
    text,
    onEnd,
    speaker: options.speaker ?? 'xiaoxiao',
    audioKey: options.audioKey,
  })
}

/** No external subscription: capability is static for the life of the page. */
function subscribeNoop() {
  return () => {}
}

export function ReadAloudButton({
  text,
  testId,
  label = '听一听',
  speaker = 'xiaoxiao',
  audioKey,
  className = '',
}: {
  text: string
  testId: string
  label?: string
  speaker?: CoachSpeakerId
  audioKey?: string
  className?: string
}) {
  const supported = useSyncExternalStore(
    subscribeNoop,
    () => !!text && coachAudioSourceFor({ text, speaker, audioKey }) !== null,
    () => false,
  )
  const [speaking, setSpeaking] = useState(false)
  const [source, setSource] = useState<'static' | 'speech' | null>(null)
  const ownsPlayback = useRef(false)
  /**
   * OPS-078: the same button instance is reused across steps with a new
   * audioKey. When the clip identity changes, the previous step's audio
   * must stop and the button must go back to “听一听” — otherwise the old
   * step's TTS keeps playing over the new step and the “停一停” state
   * sticks. The first render is skipped: there is nothing to stop yet.
   */
  const clipKey = `${audioKey ?? ''}::${text}`
  const firstClipRef = useRef(true)
  useEffect(() => {
    if (firstClipRef.current) {
      firstClipRef.current = false
      return
    }
    if (ownsPlayback.current) {
      ownsPlayback.current = false
      stopCoachAudio(false)
    }
    // The reset below is the effect's job: the clip (an external audio
    // session) changed, so the button state must follow it. It only runs
    // when the clip identity changes, and both values are idempotent.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSpeaking(false)
    setSource(null)
    // clipKey is the identity of the clip; text/audioKey only change with it.
  }, [clipKey])

  useEffect(() => {
    return () => {
      if (ownsPlayback.current) {
        ownsPlayback.current = false
        stopCoachAudio(false)
      }
    }
  }, [])

  if (!supported || !text) return null

  return (
    <button
      type="button"
      className={`kc-read-aloud${className ? ` ${className}` : ''}`}
      data-testid={testId}
      data-speaking={speaking ? 'true' : 'false'}
      data-audio-source={source ?? undefined}
      aria-label={`${label}：把这段话读出来`}
      aria-pressed={speaking}
      onClick={() => {
        if (speaking) {
          ownsPlayback.current = false
          stopCoachAudio()
          setSpeaking(false)
          setSource(null)
          return
        }
        const started = playCoachAudio({
          text,
          speaker,
          audioKey,
          onSource: setSource,
          onEnd: () => {
            ownsPlayback.current = false
            setSpeaking(false)
            setSource(null)
          },
        })
        if (started) {
          ownsPlayback.current = true
          setSpeaking(true)
        }
      }}
    >
      {speaking ? '⏹ 停一停' : `🔊 ${label}`}
    </button>
  )
}
