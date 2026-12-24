'use client'

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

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

/**
 * OPS-093 playback state machine. `loading` means play()/speak() was called
 * but no sound has actually started; `playing` is only reported from the
 * media `playing` event / utterance `onstart`, never from the call itself.
 * `stopped` (user or a newer clip), `ended` (natural finish) and `failed`
 * are distinct terminal states.
 */
export type ReadAloudPlaybackState = 'idle' | 'loading' | 'playing' | 'stopped' | 'ended' | 'failed'

type PlayOptions = {
  text: string
  speaker?: CoachSpeakerId
  audioKey?: string
  /** Permit fallback only through a voice the browser marks as local. */
  localSpeechOnly?: boolean
  staticOnly?: boolean
  owner?: symbol
  onEnd?: () => void
  onSource?: (source: 'static' | 'speech') => void
  /** Called exactly once per failed attempt, with the reason above. */
  onError?: (reason: ReadAloudFailureReason) => void
  /** Actual playback state transitions (see ReadAloudPlaybackState). */
  onState?: (state: ReadAloudPlaybackState) => void
}

type ActiveSession = {
  owner?: symbol
  stop: () => void
  onEnd?: () => void
  clearWatchdog: () => void
  state: ReadAloudPlaybackState
  emit: (state: ReadAloudPlaybackState) => void
}

function makeSession(options: PlayOptions, stop: () => void, clearWatchdog: () => void): ActiveSession {
  const session: ActiveSession = {
    owner: options.owner,
    stop,
    onEnd: () => options.onEnd?.(),
    clearWatchdog,
    state: 'idle',
    emit: (state) => {
      if (session.state === state) return
      session.state = state
      options.onState?.(state)
    },
  }
  return session
}

let activeSession: ActiveSession | null = null

function canSpeech(): boolean {
  return typeof window !== 'undefined' && !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'
}

/** Browser fallback support, kept for existing callers/tests. */
export function canReadAloud(): boolean {
  return canSpeech()
}

/** Stop the one teaching clip (or fallback utterance) that is playing. */
export function stopCoachAudio(notify = true, owner?: symbol): void {
  const session = activeSession
  if (!session || (owner !== undefined && session.owner !== owner)) return
  activeSession = null
  session.clearWatchdog()
  if (session.state === 'loading' || session.state === 'playing') session.emit('stopped')
  try {
    session.stop()
  } catch {
    // A stopped or disposed media element must never break the lesson.
  }
  if (notify) session.onEnd?.()
}

function finish(session: ActiveSession): void {
  if (activeSession !== session) return
  session.clearWatchdog()
  activeSession = null
  session.emit('ended')
  session.onEnd?.()
}

/** Report a failure only while this session is still the active one. */
function fail(session: ActiveSession, reason: ReadAloudFailureReason, onError?: PlayOptions['onError']): void {
  if (activeSession !== session) return
  // OPS-080 lifecycle: a failed session must actually stop its playback.
  // Without this, a watchdog timeout leaves the utterance queued in the
  // speech engine and it can play late, overlapping the next clip.
  activeSession = null
  session.clearWatchdog()
  try {
    session.stop()
  } catch {
    // A stopped or disposed media element must never break the lesson.
  }
  session.emit('failed')
  onError?.(reason)
  session.onEnd?.()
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
    options.onState?.('failed')
    options.onError?.('no-source')
    return false
  }
  const synth = window.speechSynthesis
  const chineseVoices = synth.getVoices?.().filter((voice) => voice.lang?.toLowerCase().startsWith('zh')) ?? []
  const roleName = options.speaker === 'xiaoyi' ? /\bxiaoyi(?:neural)?\b|晓伊/i : /\bxiaoxiao(?:neural)?\b|晓晓/i
  const preferredVoice = chineseVoices.find((voice) => voice.localService && roleName.test(voice.name))
  const fallbackVoice = options.localSpeechOnly
    ? chineseVoices.find((voice) => voice.localService && voice.lang.toLowerCase() === 'zh-cn')
    : chineseVoices[0]
  const voice = preferredVoice ?? fallbackVoice
  if (options.localSpeechOnly && !voice) {
    options.onState?.('failed')
    options.onError?.('no-source')
    return false
  }
  const utterance = new window.SpeechSynthesisUtterance(speakableText(options.text))
  utterance.lang = 'zh-CN'
  utterance.rate = 0.9
  utterance.pitch = 1.05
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
  const session = makeSession(
    options,
    () => {
      clearWatchdog()
      try {
        synth.cancel()
      } catch {
        // Ignore; the button state still resets through onEnd / unmount.
      }
    },
    clearWatchdog,
  )
  utterance.onstart = () => {
    if (activeSession === session) session.emit('playing')
  }
  utterance.onend = () => finish(session)
  utterance.onerror = () => fail(session, 'speech-error', options.onError)
  activeSession = session
  session.emit('loading')
  try {
    synth.speak(utterance)
    if (activeSession === session) {
      watchdog = setTimeout(() => fail(session, 'speech-timeout', options.onError), speechWatchdogMs(options.text))
      options.onSource?.('speech')
    }
    return true
  } catch {
    if (activeSession === session) {
      activeSession = null
      session.clearWatchdog()
      session.emit('failed')
      options.onError?.('speech-error')
    }
    return false
  }
}

function trySpeech(options: PlayOptions): boolean {
  if (!options.staticOnly) return playSpeech(options)
  options.onError?.('no-source')
  return false
}

function playStatic(entry: { file: string }, options: PlayOptions): boolean {
  if (typeof window === 'undefined' || typeof Audio !== 'function') return trySpeech(options)
  let audio: HTMLAudioElement
  try {
    audio = new Audio(entry.file)
  } catch {
    return trySpeech(options)
  }
  audio.preload = 'auto'
  let watchdog: ReturnType<typeof setTimeout> | undefined
  const clearWatchdog = () => clearTimeout(watchdog)
  const session = makeSession(
    options,
    () => {
      try {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      } catch {
        // Never let media cleanup throw into React.
      }
    },
    clearWatchdog,
  )
  const fallback = (): boolean => {
    if (activeSession !== session) return false
    // Internal handover to the browser voice: not a user stop, so no
    // 'stopped' state; the speech session continues from 'loading'.
    activeSession = null
    session.clearWatchdog()
    try {
      session.stop()
    } catch {
      // Never let media cleanup throw into React.
    }
    // The clip exists in the manifest but its file cannot play. The browser
    // voice is the only remaining path: if it cannot start either, the
    // failure is the missing/unplayable resource, not a generic no-source.
    // A speech error of its own is reported once, as itself.
    if (options.staticOnly) {
      session.emit('failed')
      options.onError?.('static-failed')
      options.onEnd?.()
      return false
    }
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
  function watchForStall() {
    if (activeSession !== session) return
    clearWatchdog()
    watchdog = setTimeout(fallback, 30_000)
  }
  let lastPosition = 0
  audio.ontimeupdate = () => {
    if (audio.currentTime <= lastPosition) return
    lastPosition = audio.currentTime
    watchForStall()
  }
  audio.onplaying = () => {
    if (activeSession === session) session.emit('playing')
  }
  audio.onended = () => finish(session)
  audio.onerror = fallback
  activeSession = session
  session.emit('loading')
  watchForStall()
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
  return trySpeech(options)
}

/** Backwards-compatible wrapper used by existing stage buttons. */
export function readAloud(
  text: string,
  onEnd?: () => void,
  options: {
    speaker?: CoachSpeakerId
    audioKey?: string
    localSpeechOnly?: boolean
    staticOnly?: boolean
    onError?: PlayOptions['onError']
    onState?: PlayOptions['onState']
  } = {},
): boolean {
  return playCoachAudio({
    text,
    onEnd,
    speaker: options.speaker ?? 'xiaoxiao',
    audioKey: options.audioKey,
    localSpeechOnly: options.localSpeechOnly,
    staticOnly: options.staticOnly,
    onError: options.onError,
    onState: options.onState,
  })
}

/** No external subscription: capability is static for the life of the page. */
function subscribeNoop() {
  return () => {}
}

type ReadAloudButtonProps = {
  text: string
  testId: string
  label?: string
  speaker?: CoachSpeakerId
  audioKey?: string
  localSpeechOnly?: boolean
  staticOnly?: boolean
  className?: string
}

export function ReadAloudButton(props: ReadAloudButtonProps) {
  const { audioKey, localSpeechOnly, staticOnly, speaker = 'xiaoxiao', text } = props
  return <ReadAloudClipButton key={JSON.stringify([audioKey, localSpeechOnly, staticOnly, speaker, text])} {...props} />
}

function ReadAloudClipButton({
  text,
  testId,
  label = '听一听',
  speaker = 'xiaoxiao',
  audioKey,
  localSpeechOnly,
  staticOnly,
  className = '',
}: ReadAloudButtonProps) {
  const supported = useSyncExternalStore(
    subscribeNoop,
    () => !!text && (staticOnly ? !!findCoachAudio({ text, speaker, audioKey }) : coachAudioSourceFor({ text, speaker, audioKey }) !== null),
    () => false,
  )
  const [playback, setPlayback] = useState<ReadAloudPlaybackState>('idle')
  const [source, setSource] = useState<'static' | 'speech' | null>(null)
  // OPS-080: a failed attempt leaves a one-line, child-readable note instead
  // of silence. Cleared on the next click.
  const [failure, setFailure] = useState<ReadAloudFailureReason | null>(null)
  const [owner] = useState(() => Symbol())
  const button = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => () => stopCoachAudio(false, owner), [owner])
  const active = playback === 'loading' || playback === 'playing'

  useLayoutEffect(() => {
    const element = button.current
    if (!active || !element) return

    const stopIfHidden = () => {
      if (element.getClientRects().length === 0) stopCoachAudio(true, owner)
    }
    const onDisclosureToggle = (event: Event) => {
      if (event.target instanceof HTMLDetailsElement && !event.target.open && event.target.contains(element)) {
        stopCoachAudio(true, owner)
      }
    }
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(stopIfHidden) : undefined
    resize?.observe(element)
    document.addEventListener('toggle', onDisclosureToggle, true)
    return () => {
      resize?.disconnect()
      document.removeEventListener('toggle', onDisclosureToggle, true)
    }
  }, [active, owner])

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
          {staticOnly ? '这段录音还没准备好，可以先读文字。' : readAloudFailureText('no-source')}
        </span>
      </span>
    )
  }

  return (
    <span>
      <button
        ref={button}
        type="button"
        className={`kc-read-aloud${className ? ` ${className}` : ''}`}
        data-testid={testId}
        data-speaking={playback === 'playing' ? 'true' : 'false'}
        data-audio-source={source ?? undefined}
        data-readaloud-state={failure ? 'failed' : playback}
        aria-label={`${label}：把这段话读出来`}
        aria-pressed={active}
        aria-busy={playback === 'loading'}
        onClick={() => {
          if (active) {
            stopCoachAudio(false, owner)
            setSource(null)
            return
          }
          setFailure(null)
          setSource(null)
          const started = playCoachAudio({
            text,
            speaker,
            audioKey,
            localSpeechOnly,
            staticOnly,
            owner,
            onSource: setSource,
            onError: setFailure,
            onState: (state) => {
              setPlayback(state)
              if (state !== 'loading' && state !== 'playing') setSource(null)
            },
          })
          if (!started) {
            setPlayback('failed')
            setSource(null)
            setFailure((reason) => reason ?? 'no-source')
          }
        }}
      >
        {playback === 'loading' ? '⏳ 加载中…' : playback === 'playing' ? '⏹ 停一停' : `🔊 ${label}`}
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

