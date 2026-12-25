/**
 * OPS-095: guards for the opt-in OPS-059 supplement.
 *
 * (a) the default plan is the frozen OPS-059 plan (1,734 entries, pinned by digest) followed by
 *     exactly the 1,118 recorded OPS-095 occurrences of ops-059-audio-source-ops095-recorded.json
 *     (pinned by digest; source: OPS-095-batch-1052-b8/manifest.json available entries);
 * (b)/(c) supplement entries are normalized, unique and never collide with default keys; an
 *     enumeration against the default keys collides on exactly the recorded keys, nothing else;
 * (d) generator flag guards (parsed only, no provider, no network);
 * (B) runtime/generator parity: an in-memory index built from the composed plan with the
 *     generator's own hash/file naming is served to the real findCoachAudio, which must
 *     resolve every control family from the runtime's raw (pre-normalization) text, with
 *     the speaker/category (prosody) the control implies;
 * (F1) completeness: the enumerator visits every registered practice exercise, unit
 *     project, G2-U4 lesson, G1-U1 slot lesson and the Studio forest contract.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { beforeAll, describe, expect, it, vi } from 'vitest'

import { G1_U1_L01_STORY_LESSON, G1_U1_L02_STORY_LESSON } from '@/content/curriculum/g1-u1-story-lessons'
import { buildEventCoach } from '@/features/lessons/event-v3/event-v3-coach'
import { FOREST_WORKSPACE_CONTRACT } from '@/features/lessons/forest-hello/forest-hello-contract'
import { U4_LESSONS } from '@/features/lessons/g2-u4/lessons'
import { buildGridCoach } from '@/features/lessons/grid-v3/grid-v3-coach'
import { coachOpeningText } from '@/features/lessons/voice/coach-opening'
import { speakableText } from '@/features/lessons/voice/speakable-text'
import { practiceHintStepCoach } from '@/features/lessons/workspace/practice-hint-coach'
import { u4PracticeLesson } from '@/features/practice/g2-u4-practice'
import type { PracticeExercise } from '@/features/practice/practice-model'
import { listPracticeLessons, listUnitPracticeProjects } from '@/features/practice/practice-registry'
import { selectPracticeRunner } from '@/features/practice/practice-runner-select'
import { eventPracticeLesson, gridPracticeLesson, practiceHintCoachFor } from '@/features/practice/practice-v3'
import { dialoguePracticeLesson } from '@/features/practice/practice-v3-dialogue'
import { storyPracticeLesson } from '@/features/practice/practice-v3-story'
import { projectAsPracticeExercise } from '@/features/practice/unit-project-exercise'
import { toGridBlocks, type GridLesson } from '@/content/curriculum/g0-u1-grid-lessons'
import { toEventScripts, type EventLesson } from '@/content/curriculum/g0-u2-event-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { checkEventGoal } from '@/features/lessons/event/event-engine'
import type { EventActorPrograms } from '@/features/lessons/event-v3/event-v3-draft'
import { eventFeedbackVoice, eventTeachingFeedback } from '@/features/lessons/event-v3/event-v3-feedback'
import { EVENT_V3_LESSON_IDS, getEventV3Lesson } from '@/features/lessons/event-v3/event-v3-lessons'
import { eventStepGoal, eventStepScripts } from '@/features/lessons/event-v3/event-v3-run-adapter'
import { runGridProgram } from '@/features/lessons/grid/grid-engine'
import { stepLevel } from '@/features/lessons/grid/grid-lab'
import { gridStarterProgram } from '@/features/lessons/grid-v3/grid-v3-draft'
import { gridFeedbackVoice, gridTeachingFeedback } from '@/features/lessons/grid-v3/grid-v3-feedback'
import { GRID_V3_LESSON_IDS, getGridV3Lesson } from '@/features/lessons/grid-v3/grid-v3-lessons'

import { buildAudioSourcePlan } from './ops-059-audio-source'
import { createPlanBuilder, type AudioSourceEntry } from './ops-059-audio-source-core'
import { appendOps095Supplement, OPS095_FAMILIES } from './ops-059-audio-source-ops095'
import ops095Recorded from './ops-059-audio-source-ops095-recorded.json'
import ops097Recorded from './ops-059-audio-source-ops097-recorded.json'
import ops098Recorded from './ops-059-audio-source-ops098-recorded.json'
import ops099Recorded from './ops-059-audio-source-ops099-recorded.json'
import ops102Recorded from './ops-059-audio-source-ops102-recorded.json'

// The historical OPS-095 freeze predates this existing two-clip
// pilot addition. Treat it as a separate recorded batch, not as OPS-059/095
// material, and pin its exact keys + hashes and actual on-disk bytes below.
const P0_WEATHER_RECORDED = [
  { audioKey: 'P0-U2-L01/opening', category: 'opening', hash: 'cab890648b787f3dae9548d95132a2596ec3c10222ca83f1c5e350261b807025', file: '/audio/coach/v1/cab890648b787f3dae9548d9.mp3', bytes: 42336, fileSha256: 'af07eb5c1493f1a204e04ee7c36daf21841f6168f221899434b210ca290feb94' },
  { audioKey: 'P0-U2-L01/task-1/task', category: 'task', hash: '2a02f595d12b36cc0062763e19decc756aed3a2bc2e58834bb15ea656fa115f0', file: '/audio/coach/v1/2a02f595d12b36cc0062763e.mp3', bytes: 83808, fileSha256: '267a9aba822f6910d3954066936817b6e363e662fc3873ba12e2ad9a29e7b303' },
] as const
const p0WeatherKeys = new Set<string>(P0_WEATHER_RECORDED.map((entry) => entry.audioKey))
const followUpKeys = new Set([...ops097Recorded.entries, ...ops098Recorded.entries, ...ops099Recorded.entries, ...ops102Recorded.entries].map((entry) => entry.audioKey))
const ops098Keys = new Set([...ops098Recorded.entries, ...ops099Recorded.entries, ...ops102Recorded.entries].map((entry) => entry.audioKey))
const isWorkspaceHint = (entry: AudioSourceEntry) => entry.family?.startsWith('workspace-')

// Expected values below are literals taken from the frozen / approved recordings, never from
// the functions under test:
// - OPS059_PREFIX_DIGEST: sha256 of JSON.stringify of the frozen OPS-059 manifest (3677bcac...)
//   entries as [audioKey, text, speaker, category, voice, rate, pitch, hash], sorted by audioKey.
// - OPS095_RECORDED_DIGEST: sha256 of JSON.stringify of OPS-095-batch-1052-b8/manifest.json
//   available entries as [audioKey, lessonId, family, speaker, category, hash], sorted by audioKey;
//   the committed ops-059-audio-source-ops095-recorded.json must reproduce it.
// Full-text parity for recorded entries uses generator.audioHash (text + prosody -> hash).
const OPS059_ORIGINAL_ENTRIES = 1734
const OPS059_PREFIX_DIGEST = '10f2c0f8134bef5eb7898ce9395c3d66f56dc2f7fe3148b3b11a7da2b9d8459a'
const OPS095_RECORDED_OCCURRENCES = 1118
const OPS095_RECORDED_CLIPS = 1052
const OPS095_RECORDED_FEEDBACK = 182
const OPS095_RECORDED_DIGEST = '1a6095af5d87328f84a3d84beeac0d85695584d8f63507b6cf12bef284aaf0e6'
const OPS095_RUNTIME_FAMILIES = [
  'feedback-course-event',
  'feedback-course-grid',
  'feedback-practice-event',
  'feedback-practice-grid',
  'feedback-project-event',
  'feedback-project-grid',
  'g1-u1-slot',
  'g2-u4-course',
  'practice-dialogue',
  'practice-event',
  'practice-grid',
  'practice-story',
  'practice-u4',
  'project-event',
  'project-grid',
  'project-story',
  'project-u4',
  'studio-forest',
]

type RecordedRow = { audioKey: string; lessonId: string; family: string; speaker: string; category: string; hash: string }
const recordedRows = ops095Recorded.entries as RecordedRow[]
const recordedByKey = new Map(recordedRows.map((row) => [row.audioKey, row]))
const byAudioKey = (a: unknown[], b: unknown[]) => (String(a[0]) < String(b[0]) ? -1 : String(a[0]) > String(b[0]) ? 1 : 0)
const digest = (rows: unknown[][]) => createHash('sha256').update(JSON.stringify([...rows].sort(byAudioKey)), 'utf8').digest('hex')

type Speaker = 'xiaoxiao' | 'xiaoyi'
type IndexEntry = { audioKey: string; speaker: Speaker; category: string; text: string; file: string }
type Generator = {
  parseArgs: (argv: string[]) => Record<string, unknown>
  voiceFor: (speaker: string, category: string) => { voice: string; rate: string; pitch: string }
  audioHash: (entry: { text: string; speaker: string }, prosody: { voice: string; rate: string; pitch: string }, version: string) => string
}

const holder = vi.hoisted(() => ({ entries: [] as IndexEntry[] }))
vi.mock('@/features/lessons/voice/coach-audio-index.json', () => ({
  default: { schemaVersion: 1, generatedAt: 'ops-095-test', entries: holder.entries },
}))

const GENERATOR_VERSION = 'ops-059-v1'
const CATEGORIES = new Set(['opening', 'task', 'question', 'hint', 'error', 'completion', 'creative'])
const SPEAKERS = new Set(['xiaoxiao', 'xiaoyi'])
const KNOWN_RUNNERS = new Set([
  'GridPracticeRunner',
  'EventPracticeRunner',
  'StoryV3PracticeRunner',
  'U4PracticeRunner',
  'StoryPracticeRunner',
  'SharedStoryPracticeRunner',
  'G3PracticeRunner',
  'G2GoldenPracticeRunner',
  'ScratchPracticeRunner',
  'WorkspacePracticeRunner',
])
const NO_VOICE_RUNNERS = new Set(['StoryPracticeRunner', 'SharedStoryPracticeRunner', 'G3PracticeRunner', 'G2GoldenPracticeRunner', 'ScratchPracticeRunner', 'WorkspacePracticeRunner'])

let generator: Generator
let defaultPlan: ReturnType<typeof buildAudioSourcePlan>
let composed: ReturnType<typeof buildAudioSourcePlan>
let supplement: AudioSourceEntry[]
let findCoachAudio: (options: { text: string; speaker?: Speaker; audioKey?: string }) => IndexEntry | null

/** An enumeration against the default keys must collide on exactly the recorded keys: none extra, none missing, none different. */
function expectExactlyRecordedCollisions(result: { keyCollisions: string[]; collidedEntries: AudioSourceEntry[] }) {
  expect([...result.keyCollisions].sort()).toEqual(recordedRows.map((row) => row.audioKey).sort())
  expect(result.keyCollisions).toHaveLength(OPS095_RECORDED_OCCURRENCES)
  expect(result.collidedEntries.map((entry) => entry.audioKey)).toEqual(result.keyCollisions)
  const mismatches = result.collidedEntries.filter((entry) => {
    const row = recordedByKey.get(entry.audioKey)
    const prosody = generator.voiceFor(entry.speaker, entry.category)
    return !row
      || entry.lessonId !== row.lessonId
      || entry.family !== row.family
      || entry.speaker !== row.speaker
      || entry.category !== row.category
      || generator.audioHash(entry, prosody, GENERATOR_VERSION) !== row.hash
  })
  expect(mismatches.map((entry) => entry.audioKey)).toEqual([])
}

beforeAll(async () => {
  // @ts-expect-error -- plain .mjs generator script has no type declarations; the shape is pinned by Generator.
  generator = (await import('./ops-059-generate-audio.mjs')) as unknown as Generator
  defaultPlan = buildAudioSourcePlan()
  composed = buildAudioSourcePlan({ include: ['ops-095'] })
  // Keep the historical baseline and family checks. The follow-up has its own coverage tests.
  defaultPlan.entries = defaultPlan.entries.filter((entry) => !followUpKeys.has(entry.audioKey) && !p0WeatherKeys.has(entry.audioKey))
  composed.entries = composed.entries.filter((entry) => !isWorkspaceHint(entry) && !ops098Keys.has(entry.audioKey) && !p0WeatherKeys.has(entry.audioKey))
  supplement = composed.entries.slice(defaultPlan.entries.length)
  // Same speaker, normalized text, hash and file naming as ops-059-generate-audio.mjs.
  holder.entries.splice(0, holder.entries.length, ...composed.entries.map((entry) => {
    const prosody = generator.voiceFor(entry.speaker, entry.category)
    const hash = generator.audioHash(entry, prosody, GENERATOR_VERSION)
    return { audioKey: entry.audioKey, speaker: entry.speaker, category: entry.category, text: entry.text, file: `/audio/coach/v1/${hash.slice(0, 24)}.mp3` }
  }))
  // Load the real runtime lookup fresh, so it indexes the composed plan.
  vi.resetModules()
  findCoachAudio = (await import('@/features/lessons/voice/coach-audio')).findCoachAudio as typeof findCoachAudio
}, 120_000)

describe('P0-U2-L01 pilot static recordings stay exact and separate from the frozen batches', () => {
  it('pins the two committed keys, manifests, runtime index, and existing file bytes', () => {
    const planned = buildAudioSourcePlan().entries
    const composedPlan = buildAudioSourcePlan({ include: ['ops-095'] }).entries
    const manifest = JSON.parse(readFileSync(path.resolve(process.cwd(), 'public/audio/coach/manifest.json'), 'utf8')) as {
      entries: Array<{ audioKey: string; speaker: string; category: string; text: string; file: string; hash: string; bytes: number; available: boolean }>
    }
    const runtimeIndex = JSON.parse(readFileSync(path.resolve(process.cwd(), 'src/features/lessons/voice/coach-audio-index.json'), 'utf8')) as {
      entries: IndexEntry[]
    }
    const weather = planned.filter((entry) => entry.audioKey.startsWith('P0-U2-L01/'))
    expect(weather.map((entry) => entry.audioKey)).toEqual(P0_WEATHER_RECORDED.map((entry) => entry.audioKey))
    for (const { audioKey, category, hash, file, bytes, fileSha256 } of P0_WEATHER_RECORDED) {
      expect(followUpKeys.has(audioKey)).toBe(false)
      expect(recordedByKey.has(audioKey)).toBe(false)
      const matches = weather.filter((entry) => entry.audioKey === audioKey)
      expect(matches).toHaveLength(1)
      const entry = matches[0]
      expect(entry).toMatchObject({ speaker: 'xiaoxiao', category })
      expect(generator.audioHash(entry, generator.voiceFor(entry.speaker, entry.category), GENERATOR_VERSION)).toBe(hash)
      expect(composedPlan.filter((row) => row.audioKey === audioKey)).toEqual([entry])
      const recordings = manifest.entries.filter((row) => row.audioKey === audioKey)
      expect(recordings).toHaveLength(1)
      expect(recordings[0]).toMatchObject({ speaker: 'xiaoxiao', category, text: entry.text, file, hash, bytes, available: true })
      expect(runtimeIndex.entries.filter((row) => row.audioKey === audioKey)).toEqual([
        { audioKey, speaker: 'xiaoxiao', category, text: entry.text, file },
      ])
      const audioBytes = readFileSync(path.resolve(process.cwd(), 'public', file.slice(1)))
      expect(audioBytes.length).toBe(bytes)
      expect(createHash('sha256').update(audioBytes).digest('hex')).toBe(fileSha256)
    }
  })
})

describe('OPS-095 default plan stays the committed OPS-059 plan', () => {
  it('matches manifest.json entry for entry (key, text, speaker, category, prosody, hash)', () => {
    const manifestPath = path.resolve(process.cwd(), 'public/audio/coach/manifest.json')
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      entries: Array<{ audioKey: string; text: string; speaker: string; category: string; voice: string; rate: string; pitch: string; hash: string; family?: string }>
    }
    expect(defaultPlan.entries).toHaveLength(OPS059_ORIGINAL_ENTRIES + OPS095_RECORDED_OCCURRENCES)
    expect(manifest.entries).toHaveLength(OPS059_ORIGINAL_ENTRIES + OPS095_RECORDED_OCCURRENCES + followUpKeys.size + p0WeatherKeys.size)
    // Prefix: the frozen OPS-059 plan, field for field (pinned digest of the frozen manifest).
    const prefix = defaultPlan.entries.slice(0, OPS059_ORIGINAL_ENTRIES)
    const prefixRows = prefix.map((entry) => {
      const prosody = generator.voiceFor(entry.speaker, entry.category)
      return [entry.audioKey, entry.text, entry.speaker, entry.category, prosody.voice, prosody.rate, prosody.pitch, generator.audioHash(entry, prosody, GENERATOR_VERSION)]
    })
    expect(digest(prefixRows)).toBe(OPS059_PREFIX_DIGEST)
    const manifestOriginal = manifest.entries.filter((entry) => !('family' in entry) && !p0WeatherKeys.has(entry.audioKey))
    expect(manifestOriginal).toHaveLength(OPS059_ORIGINAL_ENTRIES)
    expect(digest(manifestOriginal.map((entry) => [entry.audioKey, entry.text, entry.speaker, entry.category, entry.voice, entry.rate, entry.pitch, entry.hash]))).toBe(OPS059_PREFIX_DIGEST)
    // Recorded part: exactly the approved recordings (pinned digest of the b8 batch manifest).
    expect(digest(recordedRows.map((row) => [row.audioKey, row.lessonId, row.family, row.speaker, row.category, row.hash]))).toBe(OPS095_RECORDED_DIGEST)
    expect(recordedRows).toHaveLength(OPS095_RECORDED_OCCURRENCES)
    expect(new Set(recordedRows.map((row) => row.hash)).size).toBe(OPS095_RECORDED_CLIPS)
    expect(recordedRows.filter((row) => row.family.startsWith('feedback-'))).toHaveLength(OPS095_RECORDED_FEEDBACK)
    const recordedPart = defaultPlan.entries.slice(OPS059_ORIGINAL_ENTRIES)
    expect(digest(recordedPart.map((entry) => [entry.audioKey, entry.lessonId, entry.family, entry.speaker, entry.category, generator.audioHash(entry, generator.voiceFor(entry.speaker, entry.category), GENERATOR_VERSION)]))).toBe(OPS095_RECORDED_DIGEST)
    const manifestRecorded = manifest.entries.filter((entry) => 'family' in entry && !followUpKeys.has(entry.audioKey))
    expect(manifestRecorded.map((entry) => entry.audioKey).sort()).toEqual(recordedRows.map((row) => row.audioKey).sort())
    const byKey = new Map(manifest.entries.map((entry) => [entry.audioKey, entry]))
    const mismatches = defaultPlan.entries.filter((entry) => {
      const recorded = byKey.get(entry.audioKey)
      const prosody = generator.voiceFor(entry.speaker, entry.category)
      return !recorded
        || recorded.text !== entry.text
        || recorded.speaker !== entry.speaker
        || recorded.category !== entry.category
        || recorded.voice !== prosody.voice
        || recorded.rate !== prosody.rate
        || recorded.pitch !== prosody.pitch
        || recorded.hash !== generator.audioHash(entry, prosody, GENERATOR_VERSION)
    })
    expect(mismatches.map((entry) => entry.audioKey)).toEqual([])
    expect(prefix.some((entry) => 'family' in entry)).toBe(false)
    expect(recordedPart.every((entry) => typeof entry.family === 'string' && entry.family.length > 0)).toBe(true)
  })

  it('composes the supplement strictly after an unchanged default prefix', () => {
    expect(JSON.stringify(composed.entries.slice(0, defaultPlan.entries.length))).toBe(JSON.stringify(defaultPlan.entries))
    expect(supplement.length).toBeGreaterThan(0)
  })
})

describe('OPS-095 supplement entries', () => {
  it('are speakableText-normalized, non-empty, with valid speaker / category / family', () => {
    const families = new Set<string>(OPS095_FAMILIES)
    for (const entry of supplement) {
      expect(entry.text).not.toBe('')
      expect(speakableText(entry.text)).toBe(entry.text)
      expect(SPEAKERS.has(entry.speaker)).toBe(true)
      expect(CATEGORIES.has(entry.category)).toBe(true)
      expect(families.has(entry.family ?? '')).toBe(true)
    }
  })

  it('are unique by key and never collide with a default key', () => {
    const keys = composed.entries.map((entry) => entry.audioKey)
    expect(new Set(keys).size).toBe(keys.length)
    const defaultKeys = new Set(defaultPlan.entries.map((entry) => entry.audioKey))
    expect(supplement.filter((entry) => defaultKeys.has(entry.audioKey))).toEqual([])
    const builder = createPlanBuilder()
    for (const key of defaultKeys) builder.seenKeys.add(key)
    expectExactlyRecordedCollisions(appendOps095Supplement(builder))
  })

  it('folded into the default plan are normalized, valid and stage-keyed like the opt-in rest', () => {
    const families = new Set<string>(OPS095_FAMILIES)
    const recordedPart = defaultPlan.entries.slice(OPS059_ORIGINAL_ENTRIES)
    expect(recordedPart).toHaveLength(OPS095_RECORDED_OCCURRENCES)
    for (const entry of recordedPart) {
      expect(entry.text).not.toBe('')
      expect(speakableText(entry.text)).toBe(entry.text)
      expect(SPEAKERS.has(entry.speaker)).toBe(true)
      expect(CATEGORIES.has(entry.category)).toBe(true)
      expect(families.has(entry.family ?? '')).toBe(true)
    }
    const feedback = recordedPart.filter((entry) => entry.family?.startsWith('feedback-'))
    expect(feedback).toHaveLength(OPS095_RECORDED_FEEDBACK)
    for (const entry of feedback) {
      expect(`${entry.speaker}/${entry.category}`).toMatch(/^(xiaoyi\/completion|xiaoxiao\/error)$/)
      expect(entry.audioKey).toMatch(/\/feedback\/(starter|solution\d+|counter\d+)\/(goal|target)-(none|\d+)\/guess-(none|\d+)$/)
      expect(entry.stepId && entry.audioKey.startsWith(`${entry.lessonId}/${entry.stepId}/feedback/`)).toBe(true)
    }
    expect(feedback.filter((entry) => !entry.family?.startsWith('feedback-course-') && !entry.audioKey.endsWith('/guess-none'))).toEqual([])
    // Opt-in rest never repeats a recorded key.
    expect(supplement.filter((entry) => recordedByKey.has(entry.audioKey))).toEqual([])
  })
})

describe('OPS-095 generator flags (parse only)', () => {
  it('keeps the default and accepts the opt-in plan', () => {
    expect(generator.parseArgs(['--dry-run'])).toMatchObject({ dryRun: true, plan: 'default', outDir: '' })
    expect(generator.parseArgs(['--plan=ops-095', '--dry-run', '--dry-run-out=jobs.json'])).toMatchObject({ plan: 'ops-095', dryRunOut: 'jobs.json' })
    expect(generator.parseArgs(['--coverage-report=cov.json'])).toMatchObject({ coverageReport: true, coverageReportFile: 'cov.json' })
    expect(generator.parseArgs(['--out-dir=../isolated-audition'])).toMatchObject({ outDir: '../isolated-audition', prune: false })
  })

  it('rejects unsafe combinations', () => {
    expect(() => generator.parseArgs(['--out-dir=../isolated', '--prune'])).toThrow(/--prune/)
    expect(() => generator.parseArgs(['--plan=everything'])).toThrow(/Unknown plan/)
    expect(() => generator.parseArgs(['--out-dir=public/audio/coach/v1'])).toThrow(/--out-dir/)
    expect(() => generator.parseArgs(['--dry-run-out=x.json'])).toThrow(/requires --dry-run/)
    expect(() => generator.parseArgs(['--dry-run', '--dry-run-out=public/audio/coach/x.json'])).toThrow(/--dry-run-out/)
  })
})

type RuntimeCall = { family: string; audioKey?: string; speaker: Speaker; text: string; category: string }

function runtimeCalls(): RuntimeCall[] {
  const calls: RuntimeCall[] = []
  const push = (call: RuntimeCall) => calls.push(call)
  const stepCoach = (family: string, prefix: string | undefined, coach: { kind: string; question?: string; hints: readonly string[] }) => {
    // step-coach-card.tsx: question → xiaoyi; hints → xiaoxiao.
    if (coach.question) {
      const create = coach.kind === 'create'
      push({ family, audioKey: prefix && `${prefix}/${create ? 'creative-question' : 'question'}`, speaker: 'xiaoyi', text: coach.question, category: create ? 'creative' : 'question' })
    }
    coach.hints.forEach((hint, index) => push({ family, audioKey: prefix && `${prefix}/hint-${index + 1}`, speaker: 'xiaoxiao', text: hint, category: 'hint' }))
  }
  const exercise = (raw: PracticeExercise, project: boolean) => {
    const prefix = project ? 'project' : 'practice'
    const choice = selectPracticeRunner(raw, project)
    if (choice.runner === 'GridPracticeRunner' || choice.runner === 'EventPracticeRunner') {
      const grid = choice.runner === 'GridPracticeRunner'
      const lesson = grid ? gridPracticeLesson(choice.exercise) : eventPracticeLesson(choice.exercise)
      const family = `${prefix}-${grid ? 'grid' : 'event'}`
      // grid-v3-slot / event-v3-slot: opening + task use the default speaker (xiaoxiao).
      push({ family, audioKey: `${lesson.id}/opening`, speaker: 'xiaoxiao', text: coachOpeningText(lesson.title, lesson.story), category: 'opening' })
      lesson.steps.forEach((step, index) => {
        const coach = grid
          ? buildGridCoach(lesson as Parameters<typeof buildGridCoach>[0], step as Parameters<typeof buildGridCoach>[1], index)
          : buildEventCoach(lesson as Parameters<typeof buildEventCoach>[0], step as Parameters<typeof buildEventCoach>[1], index)
        if (coach.task) push({ family, audioKey: `${lesson.id}/${step.id}/task`, speaker: 'xiaoxiao', text: coach.task, category: 'task' })
        stepCoach(family, `${lesson.id}/${step.id}`, coach)
        // grid-v3-stage / event-v3-stage creative card: raw prompt, xiaoyi.
        if (step.creative?.prompt) push({ family, audioKey: `${lesson.id}/${step.id}/creative-prompt`, speaker: 'xiaoyi', text: step.creative.prompt, category: 'creative' })
      })
    } else if (choice.runner === 'StoryV3PracticeRunner') {
      const dialogue = dialoguePracticeLesson(choice.exercise)
      const lesson = dialogue ?? storyPracticeLesson(choice.exercise)
      if (!lesson) return
      const family = `${prefix}-${dialogue ? 'dialogue' : 'story'}`
      for (const step of lesson.steps) push({ family, audioKey: `${lesson.id}/${step.id}/task`, speaker: 'xiaoxiao', text: step.instruction, category: 'task' })
      // PracticeHintCoachCard → StepCoachCard without audioKeyPrefix.
      stepCoach(family, undefined, practiceHintStepCoach(practiceHintCoachFor(choice.exercise)))
    } else if (choice.runner === 'U4PracticeRunner') {
      const lesson = u4PracticeLesson(choice.exercise)
      for (const level of lesson.levels) stepCoach(`${prefix}-u4`, `${lesson.slug}/${level.id}`, level)
    }
  }
  for (const level of listPracticeLessons()) for (const item of level.exercises) exercise(item, false)
  for (const project of listUnitPracticeProjects()) exercise(projectAsPracticeExercise(project), true)
  // scratch-course-page.tsx
  for (const lesson of U4_LESSONS) for (const level of lesson.levels) stepCoach('g2-u4-course', `${lesson.slug}/${level.id}`, level)
  // g1-u1-l01-slot.tsx / g1-u1-l02-slot.tsx (classroom; raw emoji completion template as rendered inline)
  for (const lesson of [G1_U1_L01_STORY_LESSON, G1_U1_L02_STORY_LESSON]) {
    const family = 'g1-u1-slot'
    for (const step of lesson.steps) {
      push({ family, audioKey: `${lesson.id}/${step.id}/task`, speaker: 'xiaoxiao', text: step.instruction, category: 'task' })
      if (step.predict) push({ family, audioKey: `${lesson.id}/${step.id}/predict`, speaker: 'xiaoyi', text: step.predict, category: 'question' })
      if (step.creative?.prompt) push({ family, audioKey: `${lesson.id}/${step.id}/creative-prompt`, speaker: 'xiaoyi', text: step.creative.prompt, category: 'creative' })
      if (step.kind === 'review') push({ family, audioKey: `${lesson.id}/${step.id}/question`, speaker: 'xiaoyi', text: lesson.reflection.question, category: 'question' })
    }
    push({ family, audioKey: `${lesson.id}/completion`, speaker: 'xiaoyi', text: `🎉 ${lesson.title}：${lesson.steps.length} 关全部真的跑通了！`, category: 'completion' })
  }
  // lesson-workspace.tsx three-tier hints (structuredHints win), default speaker.
  const contract = FOREST_WORKSPACE_CONTRACT
  const hints = contract.structuredHints && contract.structuredHints.length > 0 ? contract.structuredHints.map((hint) => hint.text) : contract.hints
  hints.forEach((hint, index) => push({ family: 'studio-forest', audioKey: `${contract.lessonId}/hint-${index + 1}`, speaker: 'xiaoxiao', text: hint, category: 'hint' }))
  runFeedbackCalls().forEach(push)
  return calls
}

/**
 * grid-v3-stage / event-v3-stage finished-run feedback: ReadAloudButton gets the raw
 * feedback text, no audioKey, speaker success -> xiaoyi / error -> xiaoxiao; warnings
 * render no control. Inputs: starter / authored solutions / counterExamples × every
 * goal or role choice × (classroom only) every prediction choice.
 */
function runFeedbackCalls(): RuntimeCall[] {
  const calls: RuntimeCall[] = []
  const voiced = (family: string, feedback: { tone: string; text: string }, voice: { speaker: Speaker; category: string } | null) => {
    if (voice) calls.push({ family, speaker: voice.speaker, text: feedback.text, category: voice.category })
  }
  const guesses = (classroom: boolean, count: number) => (classroom ? [null, ...Array.from({ length: count }, (_, i) => i)] : [null])
  const grid = (lesson: GridLesson, programs: (step: GridLesson['steps'][number]) => ProgramBlock[][], family: string, classroom: boolean) => {
    for (const step of lesson.steps) {
      for (const goal of step.creative?.goalChoices ?? [undefined]) {
        const level = stepLevel(step, goal ? { creative: { [step.id]: { goal } } } : {})
        for (const blocks of programs(step)) {
          const run = runGridProgram(level, blocks)
          for (const guess of guesses(classroom, step.predictChoices?.length ?? 0)) {
            const feedback = gridTeachingFeedback({ diagnoses: lesson.diagnoses, step, run, blocks, guess, observedHere: true, actor: step.level.actor })
            voiced(family, feedback, gridFeedbackVoice(feedback.tone))
          }
        }
      }
    }
  }
  const event = (lesson: EventLesson, programs: (step: EventLesson['steps'][number]) => Array<EventActorPrograms | null>, family: string, classroom: boolean) => {
    for (const step of lesson.steps) {
      for (const target of step.creative?.choices ?? [undefined]) {
        const { goal, checkPlan } = eventStepGoal(step, target)
        for (const program of programs(step)) {
          const scripts = eventStepScripts(step, { programs: program ? { [step.id]: program } : {} })
          const check = checkEventGoal(step.level, scripts, goal.expectations, goal.probes)
          for (const guess of guesses(classroom, step.predictChoices?.length ?? 0)) {
            const feedback = eventTeachingFeedback({ lesson, step, check, checkPlan, guess, observedHere: true })
            voiced(family, feedback, eventFeedbackVoice(feedback.tone))
          }
        }
      }
    }
  }
  const scripts = (spec: Parameters<typeof toEventScripts>[0]) => toEventScripts(spec) as EventActorPrograms
  for (const id of GRID_V3_LESSON_IDS) {
    grid(getGridV3Lesson(id)!, (step) => [gridStarterProgram(step), ...step.solutions.map(toGridBlocks), ...step.counterExamples.map((item) => toGridBlocks(item.program))], 'feedback-course-grid', true)
  }
  for (const id of EVENT_V3_LESSON_IDS) {
    event(getEventV3Lesson(id)!, (step) => [null, ...step.solutions.map(scripts), ...step.counterExamples.map((item) => scripts(item.scripts))], 'feedback-course-event', true)
  }
  const exercise = (raw: PracticeExercise, project: boolean) => {
    const prefix = project ? 'project' : 'practice'
    const choice = selectPracticeRunner(raw, project)
    if (choice.runner === 'GridPracticeRunner') {
      const ex = choice.exercise
      grid(gridPracticeLesson(ex), () => [ex.starterBlocks ?? [], ...(ex.solutions ?? []), ...(ex.counterExamples ?? []).map((item) => item.program)], `feedback-${prefix}-grid`, false)
    } else if (choice.runner === 'EventPracticeRunner') {
      const ex = choice.exercise
      event(eventPracticeLesson(ex), () => [null, ...(ex.solutions ?? []).map(scripts), ...(ex.counterExamples ?? []).map((item) => scripts(item.scripts))], `feedback-${prefix}-event`, false)
    }
  }
  for (const level of listPracticeLessons()) for (const item of level.exercises) exercise(item, false)
  for (const project of listUnitPracticeProjects()) exercise(projectAsPracticeExercise(project), true)
  return calls
}

describe('OPS-095 runtime/generator parity (real findCoachAudio)', () => {
  it('resolves every runtime control of every family to a composed-plan clip with matching speaker and category', () => {
    const calls = runtimeCalls()
    const families = new Set(calls.map((call) => call.family))
    // Every family of the full composed plan (recorded entries folded into the default plan plus
    // the opt-in rest) must be exercised by a runtime control, and vice versa: all 18, literally.
    expect([...families].sort()).toEqual(OPS095_RUNTIME_FAMILIES)
    expect([...new Set(composed.entries.filter((entry) => entry.family).map((entry) => entry.family))].sort()).toEqual(OPS095_RUNTIME_FAMILIES)
    const failures: string[] = []
    for (const call of calls) {
      const found = findCoachAudio({ text: call.text, speaker: call.speaker, audioKey: call.audioKey })
      if (!found) failures.push(`unresolved ${call.family} ${call.audioKey ?? '(no key)'} ${call.text.slice(0, 24)}`)
      else if (
        found.speaker !== call.speaker
        || JSON.stringify(generator.voiceFor(found.speaker, found.category)) !== JSON.stringify(generator.voiceFor(call.speaker, call.category))
      ) {
        // Prosody parity = same voice/rate/pitch the generator derives for the control's (speaker, category).
        failures.push(`prosody ${call.family} ${call.audioKey ?? '(no key)'} want ${call.speaker}/${call.category} got ${found.speaker}/${found.category} (${found.audioKey})`)
      } else if (!/^\/audio\/coach\/v1\/[0-9a-f]{24}\.mp3$/.test(found.file)) failures.push(`file ${found.file}`)
    }
    expect(failures).toEqual([])
    // Same speaker+text reached with two category labels that share one prosody (e.g. the fixed
    // u4PracticeLesson question under question/creative-question): one clip serves both.
    const labelOnly = calls.filter((call) => {
      const found = findCoachAudio({ text: call.text, speaker: call.speaker, audioKey: call.audioKey })
      return found && found.category !== call.category
    })
    expect(labelOnly.every((call) => call.speaker === 'xiaoyi' && ['question', 'creative'].includes(call.category))).toBe(true)
  })

  it('exercises normalization: the raw emoji completion differs from the stored text but still resolves', () => {
    const lesson = G1_U1_L01_STORY_LESSON
    const raw = `🎉 ${lesson.title}：${lesson.steps.length} 关全部真的跑通了！`
    const found = findCoachAudio({ text: raw, speaker: 'xiaoyi', audioKey: `${lesson.id}/completion` })
    expect(found?.text).toBe(speakableText(raw))
    expect(findCoachAudio({ text: raw, speaker: 'xiaoxiao' })?.speaker ?? 'xiaoxiao').toBe('xiaoxiao')
  })
})

describe('OPS-095 enumerator completeness (newly registered content must be enumerated)', () => {
  it('visits every registered exercise, project, G2-U4 lesson, G1-U1 slot lesson and the Studio contract', () => {
    const builder = createPlanBuilder()
    const { visits } = appendOps095Supplement(builder)
    const ids = (source: string) => visits.filter((visit) => visit.source === source).map((visit) => visit.id).sort()
    expect(ids('practice-exercise')).toEqual(listPracticeLessons().flatMap((level) => level.exercises.map((item) => item.id)).sort())
    expect(ids('unit-project')).toEqual(listUnitPracticeProjects().map((project) => project.id).sort())
    expect(ids('g2-u4-lesson')).toEqual(U4_LESSONS.map((lesson) => lesson.id).sort())
    expect(ids('g1-u1-slot-lesson')).toEqual([G1_U1_L01_STORY_LESSON.id, G1_U1_L02_STORY_LESSON.id].sort())
    expect(ids('studio-contract')).toEqual([FOREST_WORKSPACE_CONTRACT.lessonId])
    for (const visit of visits) {
      if (visit.runner) expect(KNOWN_RUNNERS.has(visit.runner), `unknown runner ${visit.runner}`).toBe(true)
      if (visit.family) expect(visit.emitted, `${visit.source} ${visit.id} emitted nothing`).toBeGreaterThan(0)
      else expect(NO_VOICE_RUNNERS.has(visit.runner ?? '') || /依赖/.test(visit.note ?? ''), `${visit.source} ${visit.id}: ${visit.note}`).toBe(true)
    }
  })
})

describe('OPS-095 run feedback (gridTeachingFeedback / eventTeachingFeedback)', () => {
  it('enumerates every finite input without engine errors or prosody conflicts', () => {
    const builder = createPlanBuilder()
    for (const entry of defaultPlan.entries) builder.seenKeys.add(entry.audioKey)
    builder.entries.push(...defaultPlan.entries)
    const result = appendOps095Supplement(builder)
    const { feedback } = result
    expectExactlyRecordedCollisions(result)
    const feedbackCollisions = result.collidedEntries.filter((entry) => entry.family?.startsWith('feedback-')).map((entry) => entry.audioKey)
    expect([...feedbackCollisions].sort()).toEqual(recordedRows.filter((row) => row.family.startsWith('feedback-')).map((row) => row.audioKey).sort())
    expect(feedbackCollisions).toHaveLength(OPS095_RECORDED_FEEDBACK)
    expect(feedback.errors).toEqual([])
    expect(feedback.prosodyConflicts).toEqual([])
    expect(feedback.gridRuns).toBeGreaterThan(0)
    expect(feedback.eventChecks).toBeGreaterThan(0)
    expect(feedback.emitted).toBeGreaterThan(0)
    expect(feedback.voicedInputs).toBe(feedback.emitted + feedback.duplicateInFamily + feedbackCollisions.length)
  })

  it('stores feedback as completion (success, xiaoyi) or error (xiaoxiao) with stage-step keys', () => {
    const entries = supplement.filter((entry) => entry.family?.startsWith('feedback-'))
    expect(entries.length).toBeGreaterThan(0)
    for (const entry of entries) {
      expect(`${entry.speaker}/${entry.category}`).toMatch(/^(xiaoyi\/completion|xiaoxiao\/error)$/)
      expect(entry.audioKey).toMatch(/\/feedback\/(starter|solution\d+|counter\d+)\/(goal|target)-(none|\d+)\/guess-(none|\d+)$/)
      expect(entry.stepId && entry.audioKey.startsWith(`${entry.lessonId}/${entry.stepId}/feedback/`)).toBe(true)
    }
    // Practice / unit projects render no prediction bar: no guess-prefixed keys there.
    expect(entries.filter((entry) => !entry.family?.startsWith('feedback-course-') && !entry.audioKey.endsWith('/guess-none'))).toEqual([])
  })
})
