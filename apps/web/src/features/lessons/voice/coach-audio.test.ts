import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { buildAudioSourcePlan } from '../../../../scripts/ops-059-audio-source'
import ops095Recorded from '../../../../scripts/ops-059-audio-source-ops095-recorded.json'
import ops097Recorded from '../../../../scripts/ops-059-audio-source-ops097-recorded.json'
import ops102Frozen from '../../../../scripts/ops-102-audio-manifest.json'
import rawManifest from '../../../../public/audio/coach/manifest.json'
import { EVENT_V3_LESSON_IDS } from '../event-v3/event-v3-lessons'
import { GRID_V3_LESSON_IDS } from '../grid-v3/grid-v3-lessons'
import { LAUNCH_V3_LESSON_IDS } from '../launch-v3/launch-v3-lessons'
import { G1_U1_REST_LESSONS } from '../story/g1-u1-story-lessons-rest'
import { G1_U2_LESSONS } from '../story/g1-u2-story-lessons'
import { G1_U3_LESSONS } from '../story/g1-u3-story-lessons'
import { G1_U4_LESSONS } from '../story/g1-u4-story-lessons'
import { listStoryLessons } from '../story/story-registry'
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
  summary: {
    lessons: number
    steps: number
    occurrences: number
    uniqueClips: number
    availableClips: number
    missingClips: number
  }
  usage: string
  productionApproved: boolean
  entries: ManifestEntry[]
}
const coachAudioManifest = rawManifest as unknown as Manifest

describe('OPS-059 static coach audio', () => {
  it('covers every course and step in the current audio plan', () => {
    const plan = buildAudioSourcePlan()
    const plannedLessonIds = new Set(plan.entries.map((entry) => entry.lessonId))
    const plannedStepKeys = new Set(
      plan.entries
        .filter((entry) => entry.stepId)
        .map((entry) => `${entry.lessonId}:${entry.stepId}`),
    )
    // The plan is generated from the real curriculum, so these totals follow new
    // courses automatically instead of pinning a hand-maintained number.
    expect(plan.lessons.map((lesson) => lesson.lessonId).sort()).toEqual([...plannedLessonIds].sort())
    expect(plan.steps).toBe(plan.lessons.reduce((sum, lesson) => sum + lesson.steps, 0))
    expect(plannedStepKeys.size).toBeGreaterThan(0)
    expect(coachAudioManifest.summary.lessons).toBe(plan.lessons.length)
    expect(coachAudioManifest.summary.steps).toBe(plan.steps)
    expect(coachAudioManifest.entries).toHaveLength(plan.entries.length)
    expect(coachAudioIndex.entries).toHaveLength(plan.entries.length)
  })

  it('includes the complete expected course ID set, not just a self-consistent plan', () => {
    const plan = buildAudioSourcePlan()
    const storyUnits = [G1_U1_REST_LESSONS, G1_U2_LESSONS, G1_U3_LESSONS, G1_U4_LESSONS]
    const storyUnitIds = storyUnits.flatMap((unit) => unit.map((lesson) => lesson.id))
    const storyRegistryIds = listStoryLessons().map((lesson) => lesson.id)
    const expected = new Set([
      ...GRID_V3_LESSON_IDS,
      ...EVENT_V3_LESSON_IDS,
      ...LAUNCH_V3_LESSON_IDS,
      ...storyUnitIds,
      // OPS-095: lessons of the recorded supplement occurrences folded into the default plan
      // (approved recording list, sourced from OPS-095-batch-1052-b8/manifest.json).
      ...ops095Recorded.entries.map((entry) => entry.lessonId),
      ...ops097Recorded.entries.map((entry) => entry.audioKey.split('/')[0]),
      // OPS-102: 44 lessons + python-shared shared error hints, all recorded.
      ...ops102Frozen.entries.map((entry) => entry.lessonId),
      'P0-U2-L01',
    ])
    const plannedIds = plan.lessons.map((lesson) => lesson.lessonId)

    for (const unit of storyUnits) expect(unit.length).toBeGreaterThan(0)
    expect(new Set(storyUnitIds)).toEqual(new Set(storyRegistryIds))
    expect(new Set(plannedIds).size).toBe(plannedIds.length)
    expect(new Set(plannedIds)).toEqual(expected)
    for (const lesson of listStoryLessons()) {
      expect(plannedIds, lesson.id).toContain(lesson.id)
      expect(lesson.steps.length).toBeGreaterThan(0)
    }
  })

  it('resolves every story task card to its generated static clip', () => {
    for (const lesson of listStoryLessons()) {
      for (const step of lesson.steps) {
        const audioKey = `${lesson.id}/${step.id}/task`
        const entry = findCoachAudio({ text: step.instruction, audioKey })
        expect(entry, audioKey).not.toBeNull()
        expect(entry!.audioKey).toBe(audioKey)
        expect(entry!.file).toMatch(/^\/audio\/coach\/v1\/[a-f0-9]{24}\.mp3$/)
      }
    }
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
    expect(coachAudioManifest.summary.occurrences).toBe(plan.entries.length)
    expect(coachAudioManifest.summary.availableClips).toBe(
      new Set(coachAudioManifest.entries.map((entry) => entry.hash)).size,
    )
  })

  it('has no orphan MP3 outside the manifest and one file per unique hash', () => {
    const manifestFiles = new Set(coachAudioManifest.entries.map((entry) => entry.file))
    const manifestHashes = new Set(coachAudioManifest.entries.map((entry) => entry.hash))
    const diskFiles = readdirSync(path.join(WEB_ROOT, 'public/audio/coach/v1'))
      .filter((name) => name.endsWith('.mp3'))
      .map((name) => `/audio/coach/v1/${name}`)
    // Unique clip totals are read from the generated data, not hand-maintained:
    // a new course only needs its missing audio generated.
    expect(manifestFiles.size).toBeGreaterThan(0)
    expect(manifestFiles.size).toBeLessThanOrEqual(coachAudioManifest.entries.length)
    expect(manifestFiles.size).toBe(manifestHashes.size)
    expect(coachAudioManifest.summary.uniqueClips).toBe(manifestHashes.size)
    expect(coachAudioManifest.summary.availableClips).toBe(manifestHashes.size)
    expect(diskFiles).toHaveLength(manifestFiles.size)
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

  it('requires the complete teaching text and requested role even for an explicit key', () => {
    const task = coachAudioManifest.entries.find((entry) => entry.category === 'task' && entry.available)!
    const otherSpeaker = task.speaker === 'xiaoxiao' ? 'xiaoyi' : 'xiaoxiao'
    expect(findCoachAudio({ text: task.text, audioKey: task.audioKey, speaker: task.speaker })?.audioKey).toBe(task.audioKey)
    expect(findCoachAudio({ text: '完全无关的文案', audioKey: task.audioKey, speaker: task.speaker })).toBeNull()
    expect(findCoachAudio({ text: task.text, audioKey: task.audioKey, speaker: otherSpeaker })?.audioKey).not.toBe(task.audioKey)
    expect(findCoachAudio({ text: `  ${task.text}  `, speaker: task.speaker, audioKey: 'unrelated-key' })?.text).toBe(task.text)

    const diagnosis = coachAudioManifest.entries.find(
      (entry) => entry.category === 'error' && entry.available && entry.text.length > 12,
    )!
    const dynamic = `你猜“向右走一格”，猜对了！${diagnosis.text}（看看小狐狸的积木）`
    expect(findCoachAudio({ text: dynamic, speaker: diagnosis.speaker, audioKey: diagnosis.audioKey })).toBeNull()
  })

  it('resolves Launch practice feedback to the step recording even with a stale completion key', () => {
    const lesson = 'lesson-02-forest-greeting'
    const audioKey = `${lesson}/step-3/practice-done`
    const step = coachAudioIndex.entries.find((entry) => entry.audioKey === audioKey)!
    const result = findCoachAudio({ text: step.text, speaker: step.speaker, audioKey: `${lesson}/completion` })
    expect(result?.file).toBe(step.file)
  })

  it('keeps the unverified Edge-TTS batch out of production approval', () => {
    expect(coachAudioManifest.usage).toBe('internal-acceptance-only')
    expect(coachAudioManifest.productionApproved).toBe(false)
  })

  it('returns nothing for a text that no clip teaches', () => {
    expect(findCoachAudio({ text: '完全无关的一句测试文本', speaker: 'xiaoxiao' })).toBeNull()
  })
})
