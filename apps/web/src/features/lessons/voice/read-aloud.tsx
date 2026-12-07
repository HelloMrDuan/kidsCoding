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
 * the previous one; a missing/corrupt MP3 falls back to SpeechSynthesis.
 *
 * OPS-080: a failed read-aloud must never fail silently any more. The old
 * code treated a SpeechSynthesis error exactly like a finished clip
 * (`onerror` called the same `finish` as `onend`), treated a `speak()` call
 * that never resolved as success, and made the button vanish when no source
 * was available — so a child clicking "听任务" three times heard nothing and
 * got no explanation (G1-U3-L06 step 1, 2026-12-04 acceptance). Every
 * failure now reports a reason through `onError`, and the button stays on
 * screen with a child-readable note:
 * - 'static-failed': the manifest has a clip but its file cannot play and
 *   the browser voice cannot take over either (resource missing).
 * - 'no-source': no static clip for this text and the browser cannot speak
 *   (browser TTS unavailable).
 * - 'speech-error' / 'speech-timeout': the browser voice was attempted and
 *   errored, or never reported back within a generous watchdog window
 *   (playback failed). The watchdog only fires when neither `onend` nor
 *   `onerror` ever arrives, so it never cuts off real speech.
 * A timed-out or errored speech session is actually cancelled
 * (`speechSynthesis.cancel`), so a late utterance cannot overlap the next
 * clip; a synchronously failed static play reports failure to the caller
 * instead of claiming success.
 * This controller never touches Web Audio, so the forest-rhythm drum sounds
 * and the real run mechanics are unaffected. No new static audio is created
 * here and no manifest authorization flag is touched (option A).
 */
export type ReadAloudFailureReason =
  | 'static-failed'
  | 'no-source'
  | 'speech-error'
  | 'speech-timeout'

/** Child/teacher-readable wording for each failure reason. */
export function readAloudFailureText(reason: ReadAloudFailureReason): string {
  switch (reason) {
    case 'static-failed':
      return '配音文件打不开，这台设备也不能朗读，请找老师帮忙。'
    case 'no-source':
      return '这台设备暂时不能朗读，请找老师帮忙。'
    case 'speech-error':
    case 'speech-timeout':
      return '刚才没读出来，再点一次试试。'
  }
}

type PlayOptions = {
  text: string
  speaker?: CoachSpeakerId
  audioKey?: string
  onEnd?: () => void
  onSource?: (source: 'static' | 'speech') => void
  /** Called exactly once per failed attempt, with the reason above. */
  onError?: (reason: ReadAloudFailureReason) => void
}

type ActiveSession = {
  id: number
  stop: () => void
  onEnd?: () => void
  clearWatchdog: () => void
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
  session.clearWatchdog()
  activeSession = null
  session.onEnd?.()
}

/** Report a failure only while this session is still the active one. */
function fail(session: ActiveSession, reason: ReadAloudFailureReason, onError?: PlayOptions['onError']): void {
  if (activeSession?.id !== session.id) return
  // OPS-080 lifecycle: a failed session must actually stop its playback.
  // Without this, a watchdog timeout leaves the utterance queued in the
  // speech engine and it can play late, overlapping the next clip.
  session.stop()
  onError?.(reason)
  finish(session)
}

/**
 * Backstop for a `speak()` that never ends and never errors (no voices
 * installed, or the platform TTS service hangs): generous on purpose —
 * Chinese speech at rate 0.9 is far faster than one character per second —
 * so it only fires when playback has genuinely stalled.
 */
function speechWatchdogMs(text: string): number {
  return Math.max(30_000, speakableText(text).length * 1000)
}

function playSpeech(options: PlayOptions): boolean {
  if (!canSpeech()) {
    // No static clip was found either (callers route here only then, or from
    // the static fallback which suppresses this reason): the browser cannot
    // speak at all.
    options.onError?.('no-source')
    return false
  }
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

  let watchdog: ReturnType<typeof setTimeout> | null = null
  const clearWatchdog = () => {
    if (watchdog !== null) {
      clearTimeout(watchdog)
      watchdog = null
    }
  }
  const session: ActiveSession = {
    id: nextSessionId++,
    stop: () => {
      clearWatchdog()
      try {
        synth.cancel()
      } catch {
        // Ignore; the button state still resets through onEnd / unmount.
      }
    },
    onEnd: () => options.onEnd?.(),
    clearWatchdog,
  }
  utterance.onend = () => finish(session)
  utterance.onerror = () => fail(session, 'speech-error', options.onError)
  activeSession = session
  try {
    synth.speak(utterance)
    options.onSource?.('speech')
    watchdog = setTimeout(() => fail(session, 'speech-timeout', options.onError), speechWatchdogMs(options.text))
    return true
  } catch {
    clearWatchdog()
    activeSession = null
    options.onError?.('speech-error')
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
    // Static playback has no watchdog: the element reports ended/error itself.
    clearWatchdog: () => {},
  }
  let failed = false
  // Returns true when a fallback speech session actually started; false when
  // nothing is playing (the caller must not report success then).
  const fallback = (): boolean => {
    if (failed || activeSession?.id !== session.id) return false
    failed = true
    activeSession = null
    try {
      session.stop()
    } catch {
      // Ignore.
    }
    // The clip exists in the manifest but its file cannot play. The browser
    // voice is the only remaining path: if it cannot start either, the
    // failure is the missing/unplayable resource, not a generic no-source.
    // A speech error of its own is reported once, as itself.
    let speechErrorReported = false
    const speechStarted = playSpeech({
      ...options,
      onError: (reason) => {
        if (reason === 'no-source') return
        speechErrorReported = true
        options.onError?.(reason)
      },
    })
    if (!speechStarted && !speechErrorReported) options.onError?.('static-failed')
    if (!speechStarted) options.onEnd?.()
    return speechStarted
  }
  audio.onended = () => finish(session)
  audio.onerror = fallback
  activeSession = session
  options.onSource?.('static')
  try {
    const promise = audio.play()
    if (promise && typeof promise.catch === 'function') promise.catch(() => { fallback() })
  } catch {
    // A synchronous play() failure reports through fallback; when no fallback
    // speech started, nothing is playing, so report failure to the caller
    // instead of claiming success (the button would otherwise stay stuck
    // in "speaking" with no sound).
    return fallback()
  }
  return true
}

/**
 * Play one teaching text. Returns false when neither a static clip nor the
 * browser voice is available; the caller keeps the lesson usable. A failed
 * attempt also reports its reason through `onError` exactly once, so the
 * caller can tell the child what happened instead of staying silent.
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
  options: { speaker?: CoachSpeakerId; audioKey?: string; onError?: PlayOptions['onError'] } = {},
): boolean {
  return playCoachAudio({
    text,
    onEnd,
    speaker: options.speaker ?? 'xiaoxiao',
    audioKey: options.audioKey,
    onError: options.onError,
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
  // OPS-080: a failed attempt leaves a one-line, child-readable note instead
  // of silence. Cleared on the next click.
  const [failure, setFailure] = useState<ReadAloudFailureReason | null>(null)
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

  if (!text) return null

  // OPS-080: no static clip and no browser voice. The button used to vanish
  // entirely, so a child could not even tell read-aloud existed. It now stays
  // visible but disabled, with the reason next to it.
  if (!supported) {
    return (
      <span>
        <button
          type="button"
          disabled
          className={`kc-read-aloud${className ? ` ${className}` : ''}`}
          data-testid={testId}
          data-speaking="false"
          data-readaloud-state="unavailable"
          aria-label={`${label}：把这段话读出来`}
          aria-disabled="true"
        >
          {`🔊 ${label}`}
        </button>{' '}
        <span data-testid={`${testId}-unavailable`} style={{ color: '#a15c00', fontSize: 13, fontWeight: 700 }}>
          {readAloudFailureText('no-source')}
        </span>
      </span>
    )
  }

  return (
    <span>
      <button
        type="button"
        className={`kc-read-aloud${className ? ` ${className}` : ''}`}
        data-testid={testId}
        data-speaking={speaking ? 'true' : 'false'}
        data-audio-source={source ?? undefined}
        data-readaloud-state={failure ? 'failed' : speaking ? 'speaking' : 'idle'}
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
          setFailure(null)
          let reported = false
          const started = playCoachAudio({
            text,
            speaker,
            audioKey,
            onSource: setSource,
            onError: (reason) => {
              reported = true
              setFailure(reason)
            },
            onEnd: () => {
              ownsPlayback.current = false
              setSpeaking(false)
              setSource(null)
            },
          })
          if (started) {
            ownsPlayback.current = true
            setSpeaking(true)
          } else if (!reported) {
            // Defensive: playCoachAudio reports every failure itself, but a
            // future path that returns false silently must still say so.
            setFailure('no-source')
          }
        }}
      >
        {speaking ? '⏹ 停一停' : `🔊 ${label}`}
      </button>
      {failure ? (
        <span
          data-testid={`${testId}-failure`}
          role="status"
          style={{ color: '#a15c00', fontSize: 13, fontWeight: 700, marginLeft: 6 }}
        >
          {readAloudFailureText(failure)}
        </span>
      ) : null}
    </span>
  )
}

