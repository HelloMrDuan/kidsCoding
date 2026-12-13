/**
 * OPS-059: static coach-audio manifest lookup.
 *
 * The manifest is generated from the current curriculum and StepCoach data.
 * Runtime lookup requires the complete normalized teaching text and speaker.
 * A matching key preserves the recorded scene's delivery. Otherwise the player
 * can reuse an exact same-speaker recording or read the complete text locally.
 */
import index from './coach-audio-index.json'

import { speakableText } from './speakable-text'

export type CoachSpeakerId = 'xiaoxiao' | 'xiaoyi'

export type CoachAudioCategory =
  | 'opening'
  | 'task'
  | 'question'
  | 'hint'
  | 'error'
  | 'completion'
  | 'creative'

export type CoachAudioEntry = {
  audioKey: string
  speaker: CoachSpeakerId
  category: CoachAudioCategory
  text: string
  file: string
}

export type CoachAudioIndex = {
  schemaVersion: number
  generatedAt: string
  entries: CoachAudioEntry[]
}

const data = index as CoachAudioIndex

const availableEntries = data.entries
const byKey = new Map<string, CoachAudioEntry>()
const byText = new Map<string, CoachAudioEntry>()

for (const entry of availableEntries) {
  if (!byKey.has(entry.audioKey)) byKey.set(entry.audioKey, entry)
  const textKey = `${entry.speaker}\u0000${entry.text}`
  if (!byText.has(textKey)) byText.set(textKey, entry)
}

export const coachAudioIndex = data

/** Find a recording of the complete text in the requested role. */
export function findCoachAudio(options: {
  text: string
  speaker?: CoachSpeakerId
  audioKey?: string
}): CoachAudioEntry | null {
  const speaker = options.speaker ?? 'xiaoxiao'
  const normalized = speakableText(options.text)
  if (!normalized) return null
  const keyed = options.audioKey && byKey.get(options.audioKey)
  if (keyed && keyed.speaker === speaker && keyed.text === normalized) return keyed
  return byText.get(`${speaker}\u0000${normalized}`) ?? null
}

/** True when a static clip exists or the browser can speak the fallback. */
export function canPlayCoachAudio(options: {
  text: string
  speaker?: CoachSpeakerId
  audioKey?: string
}): boolean {
  if (typeof window === 'undefined') return false
  if (findCoachAudio(options)) return true
  return !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'
}

/** Which path a click will use; useful for tests and diagnostics. */
export function coachAudioSourceFor(options: {
  text: string
  speaker?: CoachSpeakerId
  audioKey?: string
}): 'static' | 'speech' | null {
  if (findCoachAudio(options)) return 'static'
  if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function') {
    return 'speech'
  }
  return null
}
