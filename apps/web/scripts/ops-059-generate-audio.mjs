#!/usr/bin/env node
/**
 * OPS-059 batch audio generator.
 *
 * Usage (from apps/web):
 *   node scripts/ops-059-generate-audio.mjs --dry-run
 *   node scripts/ops-059-generate-audio.mjs
 *   node scripts/ops-059-generate-audio.mjs --only=error --limit=10
 *   node scripts/ops-059-generate-audio.mjs --keys=audio-keys.txt --force
 *   node scripts/ops-059-generate-audio.mjs --force --concurrency=6
 *   node scripts/ops-059-generate-audio.mjs --check
 *
 * Pipeline:
 *   real curriculum + StepCoach -> normalized text -> content hash
 *   -> dedupe identical (speaker, voice, rate, pitch, text, generator)
 *   -> skip valid existing MP3s -> generate missing with retry
 *   -> ffprobe decode/duration check -> manifest + report
 *
 * The player only consumes the manifest; it never calls a TTS provider.
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { access, mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createServer } from 'vite'

import { providers } from './ops-059-provider-edge.mjs'

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const APP_ROOT = path.resolve(SCRIPT_DIR, '..')
const PUBLIC_DIR = path.join(APP_ROOT, 'public', 'audio', 'coach')
const AUDIO_DIR = path.join(PUBLIC_DIR, 'v1')
const MANIFEST_PATH = path.join(PUBLIC_DIR, 'manifest.json')
const REPORT_PATH = path.join(PUBLIC_DIR, 'generation-report.json')
const INDEX_PATH = path.join(APP_ROOT, 'src', 'features', 'lessons', 'voice', 'coach-audio-index.json')
const SOURCE_MODULE = '/scripts/ops-059-audio-source.ts'
const AUDIO_URL_PREFIX = '/audio/coach/v1/'

const VOICES = {
  xiaoxiao: {
    label: '晓晓',
    voice: 'zh-CN-XiaoxiaoNeural',
    byCategory: {
      opening: { rate: '+2%', pitch: '+2Hz' },
      error: { rate: '-6%', pitch: '-3Hz' },
      default: { rate: '-4%', pitch: '-2Hz' },
    },
  },
  xiaoyi: {
    label: '晓伊',
    voice: 'zh-CN-XiaoyiNeural',
    byCategory: {
      completion: { rate: '+6%', pitch: '+5Hz' },
      default: { rate: '+2%', pitch: '+3Hz' },
    },
  },
}

function parseArgs(argv) {
  const options = {
    dryRun: false,
    check: false,
    force: false,
    prune: false,
    concurrency: 4,
    retries: 2,
    limit: 0,
    only: '',
    keys: '',
    provider: 'edge',
  }
  for (const arg of argv) {
    if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--check') options.check = true
    else if (arg === '--force') options.force = true
    else if (arg === '--prune') options.prune = true
    else if (arg.startsWith('--concurrency=')) options.concurrency = Math.max(1, Number(arg.split('=')[1]) || 4)
    else if (arg.startsWith('--retries=')) options.retries = Math.max(0, Number(arg.split('=')[1]) || 0)
    else if (arg.startsWith('--limit=')) options.limit = Math.max(0, Number(arg.split('=')[1]) || 0)
    else if (arg.startsWith('--only=')) options.only = arg.slice('--only='.length)
    else if (arg.startsWith('--keys=')) options.keys = arg.slice('--keys='.length)
    else if (arg.startsWith('--provider=')) options.provider = arg.slice('--provider='.length)
    else throw new Error(`Unknown argument: ${arg}`)
  }
  return options
}

function voiceFor(speaker, category) {
  const voice = VOICES[speaker]
  if (!voice) throw new Error(`Unknown speaker: ${speaker}`)
  const prosody = voice.byCategory[category] ?? voice.byCategory.default
  return { voice: voice.voice, label: voice.label, ...prosody }
}

function audioHash(entry, prosody, generatorVersion) {
  const payload = [
    entry.text,
    entry.speaker,
    prosody.voice,
    prosody.rate,
    prosody.pitch,
    generatorVersion,
  ].join('\n')
  return createHash('sha256').update(payload, 'utf8').digest('hex')
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr })
      else reject(new Error(`${command} exited ${code}: ${stderr.trim() || stdout.trim()}`))
    })
  })
}

async function probe(file) {
  const { stdout } = await run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,bit_rate,size',
    '-of', 'json',
    file,
  ])
  const format = JSON.parse(stdout).format ?? {}
  const seconds = Number(format.duration)
  const bytes = Number(format.size)
  if (!Number.isFinite(seconds) || seconds <= 0.2) throw new Error(`Decoded duration too short: ${format.duration}`)
  if (!Number.isFinite(bytes) || bytes < 1000) throw new Error(`Decoded file too small: ${format.size}`)
  return { seconds: Math.round(seconds * 100) / 100, bytes }
}

async function exists(file) {
  try {
    await access(file)
    return true
  } catch {
    return false
  }
}

async function loadSource() {
  const server = await createServer({
    root: APP_ROOT,
    configFile: false,
    logLevel: 'error',
    resolve: { alias: { '@': path.join(APP_ROOT, 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
  })
  try {
    const loaded = await server.ssrLoadModule(SOURCE_MODULE)
    return loaded.buildAudioSourcePlan()
  } finally {
    await server.close()
  }
}

async function mapLimit(items, limit, worker) {
  let next = 0
  const results = new Array(items.length)
  async function runWorker() {
    while (true) {
      const index = next
      next += 1
      if (index >= items.length) return
      results[index] = await worker(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runWorker))
  return results
}

function summarize(plan, records) {
  const uniqueClips = new Set(records.map((record) => record.hash)).size
  const availableByHash = new Map()
  for (const record of records) {
    if (record.available && !availableByHash.has(record.hash)) availableByHash.set(record.hash, record)
  }
  const available = [...availableByHash.values()]
  return {
    lessons: plan.lessons.length,
    steps: plan.steps,
    occurrences: records.length,
    uniqueClips,
    availableClips: available.length,
    missingClips: uniqueClips - available.length,
    totalBytes: available.reduce((sum, record) => sum + (record.bytes ?? 0), 0),
    totalDurationSeconds: Math.round(available.reduce((sum, record) => sum + (record.durationSeconds ?? 0), 0) * 100) / 100,
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const providerFactory = providers[options.provider]
  if (!providerFactory) throw new Error(`Unknown provider: ${options.provider}. Known: ${Object.keys(providers).join(', ')}`)
  const provider = providerFactory()

  console.log(`[OPS-059] loading real curriculum via ${SOURCE_MODULE}`)
  const plan = await loadSource()
  const categoryCounts = {}
  for (const entry of plan.entries) categoryCounts[entry.category] = (categoryCounts[entry.category] ?? 0) + 1
  console.log(`[OPS-059] ${plan.lessons.length} lessons / ${plan.steps} steps / ${plan.entries.length} audio occurrences`)
  console.log(`[OPS-059] categories: ${JSON.stringify(categoryCounts)}`)

  const allRecords = plan.entries.map((entry) => {
    const prosody = voiceFor(entry.speaker, entry.category)
    const hash = audioHash(entry, prosody, provider.generatorVersion)
    return {
      audioKey: entry.audioKey,
      lessonId: entry.lessonId,
      lessonTitle: entry.lessonTitle,
      stepId: entry.stepId,
      stepIndex: entry.stepIndex,
      category: entry.category,
      speaker: entry.speaker,
      text: entry.text,
      voice: prosody.voice,
      rate: prosody.rate,
      pitch: prosody.pitch,
      hash,
      file: `${AUDIO_URL_PREFIX}${hash.slice(0, 24)}.mp3`,
      available: false,
      bytes: 0,
      durationSeconds: 0,
    }
  })
  let keyFilter = null
  if (options.keys) {
    const rawKeys = await readFile(path.resolve(options.keys), 'utf8')
    const keys = rawKeys.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
    const knownKeys = new Set(allRecords.map((record) => record.audioKey))
    const unknownKeys = keys.filter((key) => !knownKeys.has(key))
    if (unknownKeys.length) throw new Error(`Unknown audio keys in ${options.keys}: ${unknownKeys.join(', ')}`)
    keyFilter = new Set(keys)
    console.log(`[OPS-059] exact key list: ${keyFilter.size} audio keys from ${options.keys}`)
  }
  const records = allRecords.filter((record) => {
    if (keyFilter) return keyFilter.has(record.audioKey)
    if (!options.only) return true
    return record.category === options.only || record.lessonId === options.only || record.lessonId.startsWith(`${options.only}-`)
  })
  const fileNameByHash = new Map(allRecords.map((record) => [record.hash, path.basename(record.file)]))
  const unique = new Map()
  for (const record of records) if (!unique.has(record.hash)) unique.set(record.hash, record)
  const jobs = [...unique.values()].slice(0, options.limit || undefined)

  console.log(`[OPS-059] ${allRecords.length} occurrences / ${unique.size} unique clips in scope; ${records.length} occurrences selected; ${jobs.length} in this run`)

  if (options.dryRun) {
    console.log(JSON.stringify({ categoryCounts, occurrences: records.length, uniqueClips: unique.size, jobs: jobs.length }, null, 2))
    return
  }

  await mkdir(AUDIO_DIR, { recursive: true })

  const outcomes = new Map()
  const failures = []
  let generated = 0
  let skipped = 0

  await mapLimit(jobs, options.concurrency, async (job) => {
    const target = path.join(AUDIO_DIR, fileNameByHash.get(job.hash))
    if (options.check) {
      try {
        outcomes.set(job.hash, await probe(target))
      } catch (error) {
        failures.push({ hash: job.hash, text: job.text.slice(0, 40), stage: 'check', error: String(error) })
      }
      return
    }
    if (!options.force && await exists(target)) {
      try {
        const info = await probe(target)
        outcomes.set(job.hash, info)
        skipped += 1
        return
      } catch (error) {
        failures.push({ hash: job.hash, text: job.text.slice(0, 40), stage: 'existing', error: String(error) })
      }
    }

    const tmp = path.join(AUDIO_DIR, `.tmp-${job.hash.slice(0, 12)}-${process.pid}.mp3`)
    let lastError = null
    for (let attempt = 0; attempt <= options.retries; attempt += 1) {
      try {
        await unlink(tmp).catch(() => {})
        await provider.generate({ text: job.text, voice: job.voice, rate: job.rate, pitch: job.pitch }, tmp)
        const info = await probe(tmp)
        await rename(tmp, target)
        outcomes.set(job.hash, info)
        generated += 1
        console.log(`[OPS-059] generated ${path.basename(target)} ${info.seconds}s ${info.bytes}B ${job.category} ${job.lessonId}`)
        return
      } catch (error) {
        lastError = error
        console.error(`[OPS-059] attempt ${attempt + 1}/${options.retries + 1} failed for ${job.hash.slice(0, 12)}: ${error.message}`)
      }
    }
    await unlink(tmp).catch(() => {})
    failures.push({ hash: job.hash, text: job.text.slice(0, 40), stage: 'generate', error: String(lastError) })
  })

  for (const record of allRecords) {
    if (outcomes.has(record.hash)) continue
    const target = path.join(AUDIO_DIR, fileNameByHash.get(record.hash))
    if (!await exists(target)) continue
    try {
      outcomes.set(record.hash, await probe(target))
    } catch {
      // A corrupt existing file stays unavailable; --check reports it in scope.
    }
  }

  for (const record of allRecords) {
    const info = outcomes.get(record.hash)
    if (info) {
      record.available = true
      record.bytes = info.bytes
      record.durationSeconds = info.seconds
    }
  }

  const summary = summarize(plan, allRecords)
  const manifest = {
    schemaVersion: 1,
    generatorVersion: provider.generatorVersion,
    usage: 'internal-acceptance-only',
    productionApproved: provider.productionApproved,
    generatedAt: new Date().toISOString(),
    provider: { id: provider.id, engine: provider.engine },
    voices: VOICES,
    summary,
    lessons: plan.lessons,
    entries: allRecords.sort((a, b) => a.audioKey.localeCompare(b.audioKey)),
  }
  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

  // The player only needs these five fields. Keeping the full audit manifest out
  // of the client bundle avoids shipping hashes, voices and durations to every
  // lesson page; the audio files themselves are still fetched one click at a time.
  const indexEntries = allRecords
    .filter((record) => record.available)
    .map(({ audioKey, speaker, category, text, file }) => ({ audioKey, speaker, category, text, file }))
    .sort((a, b) => a.audioKey.localeCompare(b.audioKey))
  await writeFile(
    INDEX_PATH,
    `${JSON.stringify({ schemaVersion: 1, generatedAt: manifest.generatedAt, entries: indexEntries }, null, 2)}\n`,
    'utf8',
  )

  const report = {
    generatedAt: manifest.generatedAt,
    provider: manifest.provider,
    options: {
      force: options.force,
      only: options.only || null,
      keysFile: options.keys || null,
      keys: keyFilter ? [...keyFilter].sort() : null,
      limit: options.limit || null,
      concurrency: options.concurrency,
      retries: options.retries,
    },
    requestedOccurrences: allRecords.length,
    selectedOccurrences: records.length,
    uniqueClips: new Set(allRecords.map((record) => record.hash)).size,
    generated,
    skipped,
    failed: failures,
    missing: jobs.filter((job) => !outcomes.has(job.hash)).map((job) => ({ hash: job.hash, text: job.text.slice(0, 40), category: job.category })),
    summary,
  }
  await writeFile(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`, 'utf8')

  if (options.prune) {
    const wanted = new Set([...fileNameByHash.values()])
    for (const name of await readdir(AUDIO_DIR)) {
      if (name.startsWith('.tmp-')) continue
      if (!name.endsWith('.mp3') || wanted.has(name)) continue
      await unlink(path.join(AUDIO_DIR, name))
      console.log(`[OPS-059] pruned orphan ${name}`)
    }
  }

  const missingFiles = []
  for (const record of allRecords.filter((item) => item.available)) {
    const onDisk = path.join(APP_ROOT, 'public', record.file.replace(/^\//, ''))
    if (!await exists(onDisk)) missingFiles.push(record.audioKey)
  }

  console.log(`[OPS-059] summary ${JSON.stringify(summary)}`)
  console.log(`[OPS-059] generated=${generated} skipped=${skipped} failed=${failures.length} manifest=${MANIFEST_PATH} index=${INDEX_PATH}`)
  if (missingFiles.length) {
    console.error(`[OPS-059] manifest paths missing on disk: ${missingFiles.length}`)
    process.exitCode = 1
  }
  if (failures.length) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
