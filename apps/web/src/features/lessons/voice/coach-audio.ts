/**
 * OPS-059: static coach-audio manifest lookup.
 *
 * The manifest is generated from the current curriculum and StepCoach data.
 * Runtime lookup is exact by audioKey first, then exact normalized text, then
 * the longest static clip contained in dynamic feedback (e.g. a diagnosis with
 * a guess note appended). If nothing matches, the player falls back to the
 * browser voice; learning never depends on a clip existing.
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
const bySpeaker = new Map<CoachSpeakerId, CoachAudioEntry[]>()

for (const entry of availableEntries) {
  if (!byKey.has(entry.audioKey)) byKey.set(entry.audioKey, entry)
  if (!byText.has(`${entry.speaker}\u0000${entry.text}`)) byText.set(`${entry.speaker}\u0000${entry.text}`, entry)
  // Substring matching exists only for a runtime diagnosis wrapped in a
  // dynamic guess/run message. Hints/tasks/questions must never be played in
  // place of a different sentence just because they happen to be contained.
  if (entry.category === 'error' && entry.text.length >= 8) {
    const list = bySpeaker.get(entry.speaker) ?? []
    list.push(entry)
    bySpeaker.set(entry.speaker, list)
  }
}
for (const list of bySpeaker.values()) list.sort((a, b) => b.text.length - a.text.length)

export const coachAudioIndex = data

/** Find the clip that exactly teaches this text, or the longest contained clip. */
export function findCoachAudio(options: {
  text: string
  speaker?: CoachSpeakerId
  audioKey?: string
}): CoachAudioEntry | null {
  if (options.audioKey) {
    const keyed = byKey.get(options.audioKey)
    if (keyed) return keyed
  }
  const speaker = options.speaker ?? 'xiaoxiao'
  const normalized = speakableText(options.text)
  if (!normalized) return null
  const exact = byText.get(`${speaker}\u0000${normalized}`)
  if (exact) return exact
  const contained = (bySpeaker.get(speaker) ?? []).find((entry) => normalized.includes(entry.text))
  return contained ?? null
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
