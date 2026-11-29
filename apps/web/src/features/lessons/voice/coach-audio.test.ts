import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { buildAudioSourcePlan } from '../../../../scripts/ops-059-audio-source'
import rawManifest from '../../../../public/audio/coach/manifest.json'
import { coachAudioIndex, findCoachAudio } from './coach-audio'

const WEB_ROOT = process.cwd()

type ManifestEntry = {
  audioKey: string
  text: string
  speaker: 'xiaoxiao' | 'xiaoyi'
  category: string
  file: string
  hash: string
  voice: string
  rate: string
  pitch: string
  available: boolean
  bytes: number
}
type Manifest = {
  summary: { lessons: number; steps: number; missingClips: number }
  usage: string
  productionApproved: boolean
  entries: ManifestEntry[]
}
const coachAudioManifest = rawManifest as unknown as Manifest

describe('OPS-059 static coach audio', () => {
  it('covers all 29 V3 courses and 137 real steps', () => {
    const plan = buildAudioSourcePlan()
    expect(plan.lessons).toHaveLength(29)
    expect(plan.steps).toBe(137)
    expect(coachAudioManifest.summary.lessons).toBe(29)
    expect(coachAudioManifest.summary.steps).toBe(137)
    expect(coachAudioManifest.entries).toHaveLength(plan.entries.length)
    expect(coachAudioIndex.entries).toHaveLength(plan.entries.length)
  })

  it('has one manifest record per current teaching occurrence, all generated and on disk', () => {
    const plan = buildAudioSourcePlan()
    const byKey = new Map(coachAudioManifest.entries.map((entry) => [entry.audioKey, entry]))
    const indexByKey = new Map(coachAudioIndex.entries.map((entry) => [entry.audioKey, entry]))
    expect(byKey.size).toBe(coachAudioManifest.entries.length)
    for (const source of plan.entries) {
      const entry = byKey.get(source.audioKey)
      expect(entry, source.audioKey).toBeDefined()
      expect(entry!.text).toBe(source.text)
      expect(entry!.speaker).toBe(source.speaker)
      expect(entry!.category).toBe(source.category)
      expect(entry!.available, `${source.audioKey} was not generated`).toBe(true)
      expect(entry!.file).toMatch(/^\/audio\/coach\/v1\/[a-f0-9]{24}\.mp3$/)
      const onDisk = path.join(WEB_ROOT, 'public', entry!.file.replace(/^\//, ''))
      expect(existsSync(onDisk), onDisk).toBe(true)
      expect(entry!.bytes).toBeGreaterThan(0)
      expect(statSync(onDisk).size).toBe(entry!.bytes)
      const indexed = indexByKey.get(source.audioKey)
      expect(indexed, `${source.audioKey} missing from runtime index`).toBeDefined()
      expect(indexed!.text).toBe(source.text)
      expect(indexed!.file).toBe(entry!.file)
    }
    expect(coachAudioManifest.summary.missingClips).toBe(0)
  })

  it('has no orphan MP3 outside the manifest and one file per unique hash', () => {
    const manifestFiles = new Set(coachAudioManifest.entries.map((entry) => entry.file))
    const diskFiles = readdirSync(path.join(WEB_ROOT, 'public/audio/coach/v1'))
      .filter((name) => name.endsWith('.mp3'))
      .map((name) => `/audio/coach/v1/${name}`)
    expect(manifestFiles.size).toBe(742)
    expect(diskFiles.sort()).toEqual([...manifestFiles].sort())
  })

  it('deduplicates identical text+voice to one hash and one file', () => {
    const byHash = new Map<string, { file: string; voice: string; rate: string; pitch: string }>()
    for (const entry of coachAudioManifest.entries) {
      const previous = byHash.get(entry.hash)
      if (previous) {
        expect(entry.file).toBe(previous.file)
        expect(entry.voice).toBe(previous.voice)
        expect(entry.rate).toBe(previous.rate)
        expect(entry.pitch).toBe(previous.pitch)
      } else {
        byHash.set(entry.hash, entry)
      }
    }
    expect(byHash.size).toBeLessThan(coachAudioManifest.entries.length)
  })

  it('looks up by audio key, exact text, and the longest contained diagnosis', () => {
    const task = coachAudioManifest.entries.find((entry) => entry.category === 'task' && entry.available)!
    expect(findCoachAudio({ text: 'other text', audioKey: task.audioKey })?.audioKey).toBe(task.audioKey)
    expect(findCoachAudio({ text: `  ${task.text}  `, speaker: task.speaker })?.text).toBe(task.text)

    const diagnosis = coachAudioManifest.entries.find(
      (entry) => entry.category === 'error' && entry.available && entry.text.length > 12,
    )!
    const dynamic = `你猜“向右走一格”，猜对了！${diagnosis.text}（看看小狐狸的积木）`
    expect(findCoachAudio({ text: dynamic, speaker: diagnosis.speaker })?.text).toBe(diagnosis.text)
  })

  it('keeps the unverified Edge-TTS batch out of production approval', () => {
    expect(coachAudioManifest.usage).toBe('internal-acceptance-only')
    expect(coachAudioManifest.productionApproved).toBe(false)
  })

  it('returns nothing for a text that no clip teaches', () => {
    expect(findCoachAudio({ text: '完全无关的一句测试文本', speaker: 'xiaoxiao' })).toBeNull()
  })
})
