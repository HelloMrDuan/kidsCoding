// SYS-105: build a CurriculumSnapshot from the real repository (node only; used by tests/CI).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import assetLicenses from '@/content/curriculum/asset-licenses-v1.json'
import { a0u1L01SnapshotSteps } from '@/content/curriculum/a0-u1-ai-lessons'
import { g0u1GridLessons } from '@/content/curriculum/g0-u1-grid-lessons'
import { g0u2EventLessons } from '@/content/curriculum/g0-u2-event-lessons'
import { g0u3EventLessons } from '@/content/curriculum/g0-u3-event-loop-lessons'
import { g0u3LoopLessons } from '@/content/curriculum/g0-u3-loop-lessons'
import { openingStoryChecks } from '@/content/curriculum/g1-u1-story-lessons'
import { g2ScratchLessons } from '@/content/curriculum/g2-u1-scratch-lessons'
import { g3U1GoldenLessons } from '@/content/curriculum/g3-u1-golden-lessons'
import { g3U2GoldenLessons } from '@/content/curriculum/g3-u2-golden-lessons'
import { g3U3GoldenLessons } from '@/content/curriculum/g3-u3-golden-lessons'
import { g3U4GoldenLessons } from '@/content/curriculum/g3-u4-golden-lessons'
import { launchLessons } from '@/content/curriculum/launch-lessons'
import { g2u3L03SnapshotSteps } from '@/features/lessons/g2-u3-l03/snapshot-steps'
import { g2u3L04SnapshotSteps } from '@/features/lessons/g2-u3-l04/snapshot-steps'
import { g2u3L05SnapshotSteps } from '@/features/lessons/g2-u3-l05/snapshot-steps'
import { g2u3L06SnapshotSteps } from '@/features/lessons/g2-u3-l06/snapshot-steps'
import { G1_MIGRATED_SNAPSHOT_STEPS } from '@/features/lessons/story/g1-migrated-snapshot-steps'
import { blocklyEngineCapabilities } from './engine-capabilities'
import { EXAMPLE_DEBT_BASELINE, type CurriculumSnapshot } from './lesson-schema'
import { getLessonMaturity, trialIntegrations } from './lesson-maturity'

const WEB = join(__dirname, '..', '..', '..')

function repositoryPath(root: string, file: string) {
  return relative(root, file).split(sep).join('/')
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap(name => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

export function readCurriculumSnapshot(): CurriculumSnapshot {
  const curriculum = join(WEB, 'src/content/curriculum')
  const catalog = JSON.parse(readFileSync(join(curriculum, 'full-catalog-v1.json'), 'utf8')) as { tracks: Array<{ units: Array<{ lessons: Array<{ id: string }> }> }> }
  const detailedFiles = readdirSync(curriculum).filter(f => /^track-.*-detailed-lessons-v\d+\.json$/.test(f))
  const detailedLessons = detailedFiles.flatMap(f => {
    const track = JSON.parse(readFileSync(join(curriculum, f), 'utf8')) as { trackId: string; lessons: Array<{ id: string; engine: string; playable?: boolean; requiredEngineCapabilities?: string[] }> }
    return track.lessons.map(l => ({ id: l.id, trackId: track.trackId, engine: l.engine, playable: !!l.playable, requiredEngineCapabilities: l.requiredEngineCapabilities ?? [] }))
  })
  const assetFiles = readdirSync(curriculum).filter(f => /asset-requirements-v\d+\.json$/.test(f))
  const lessonAssets = assetFiles.flatMap(f => (JSON.parse(readFileSync(join(curriculum, f), 'utf8')).assets ?? []) as CurriculumSnapshot['lessonAssets'])
  const appDir = join(WEB, 'src/app')
  const routes = walk(appDir).filter(f => /page\.tsx$/.test(f)).map(f => repositoryPath(appDir, f).split('/').slice(0, 2).join('/'))
  const e2eSpecs = walk(join(WEB, 'tests/e2e')).map(f => repositoryPath(WEB, f))
  const publicDir = join(WEB, 'public')
  // OPS-024: build artefacts regenerated from npm packages on every build
  // (public/blockly-media/, public/scratch-vm/) are not shipped curriculum
  // assets — their licences live in package.json / package-lock.json — so
  // they must not be scanned as unlicensed assets. Without this exclusion
  // the gate fails after any local `npm run build` (proven on pristine
  // main: 16 blockly-media errors), even though CI runs vitest before build.
  // OPS-059: the coach MP3s are generated from the approved curriculum text
  // and are tracked by public/audio/coach/manifest.json, which records the
  // provider and marks the batch internal-acceptance-only until the TTS
  // service/audio usage licence is confirmed.
  const GENERATED_DIRS = ['blockly-media/', 'scratch-vm/', 'python-create-runtime/', 'audio/coach/']
  const publicAssets = walk(publicDir).map(f => repositoryPath(publicDir, f)).filter(f => !f.endsWith('-sandbox.html') && !GENERATED_DIRS.some(d => f.startsWith(d)))
  const trialIds = Object.keys(trialIntegrations)
  const allIds = [...catalog.tracks.flatMap(t => t.units.flatMap(u => u.lessons.map(l => l.id))), ...launchLessons.map(l => l.id)]

  return {
    catalogLessonIds: catalog.tracks.flatMap(t => t.units.flatMap(u => u.lessons.map(l => l.id))),
    detailedLessons,
    launchLessonIds: launchLessons.map(l => l.id),
    trials: trialIds.map(id => ({ id, ...trialIntegrations[id] })),
    engineCapabilities: Object.keys(blocklyEngineCapabilities),
    routes: [...new Set(routes)],
    e2eSpecs,
    publicAssets,
    assetLicenses: assetLicenses.assets,
    lessonAssets,
    publishedLessonIds: allIds.filter(id => getLessonMaturity(id)?.published),
    steps: [...Object.values(g0u1GridLessons), ...Object.values(g0u3LoopLessons)].flatMap(lesson => lesson.steps.map(step => ({
      lessonId: lesson.id, stepId: step.id, positiveExamples: step.solutions.length, negativeExamples: step.counterExamples.length,
    }))).concat([...Object.values(g0u2EventLessons), ...Object.values(g0u3EventLessons)].flatMap(lesson => lesson.steps.map(step => ({
      lessonId: lesson.id, stepId: step.id, positiveExamples: step.solutions.length, negativeExamples: step.counterExamples.length,
    })))).concat(Object.values(g2ScratchLessons).flatMap(lesson => lesson.steps.map(step => ({
      lessonId: lesson.id, stepId: step.id, positiveExamples: step.solutions.length, negativeExamples: step.counterExamples.length,
    })))).concat(openingStoryChecks.map(step => ({
      lessonId: 'G1-U1-L01', stepId: step.id, positiveExamples: step.solutions.length, negativeExamples: step.counterExamples.length,
    }))).concat(a0u1L01SnapshotSteps.map(step => ({
      lessonId: 'A0-U1-L01', stepId: step.id, positiveExamples: step.positiveExamples.length, negativeExamples: step.negativeExamples.length,
    }))).concat(Object.values(g3U1GoldenLessons).flatMap(lesson => lesson.steps.map(step => ({
      lessonId: lesson.id, stepId: step.id, positiveExamples: step.solutions.length, negativeExamples: step.counterExamples.length,
    })))).concat(Object.values(g3U2GoldenLessons).flatMap(lesson => lesson.steps.map(step => ({
      lessonId: lesson.id, stepId: step.id, positiveExamples: step.solutions.length, negativeExamples: step.counterExamples.length,
    })))).concat(Object.values(g3U3GoldenLessons).flatMap(lesson => lesson.steps.map(step => ({
      lessonId: lesson.id, stepId: step.id, positiveExamples: step.solutions.length, negativeExamples: step.counterExamples.length,
    })))).concat(Object.values(g3U4GoldenLessons).flatMap(lesson => lesson.steps.map(step => ({
      lessonId: lesson.id, stepId: step.id, positiveExamples: step.solutions.length, negativeExamples: step.counterExamples.length,
    })))).concat(g2u3L03SnapshotSteps.map(step => ({
      lessonId: 'G2-U3-L03', stepId: step.id, positiveExamples: step.positiveExamples.length, negativeExamples: step.negativeExamples.length,
    }))).concat(g2u3L04SnapshotSteps.map(step => ({
      lessonId: 'G2-U3-L04', stepId: step.id, positiveExamples: step.positiveExamples.length, negativeExamples: step.negativeExamples.length,
    }))).concat(g2u3L05SnapshotSteps.map(step => ({
      lessonId: 'G2-U3-L05', stepId: step.id, positiveExamples: step.positiveExamples.length, negativeExamples: step.negativeExamples.length,
    }))).concat(g2u3L06SnapshotSteps.map(step => ({
      lessonId: 'G2-U3-L06', stepId: step.id, positiveExamples: step.positiveExamples.length, negativeExamples: step.negativeExamples.length,
    }))).concat(G1_MIGRATED_SNAPSHOT_STEPS.map(step => ({
      lessonId: step.lessonId, stepId: step.stepId, positiveExamples: step.positiveExamples.length, negativeExamples: step.negativeExamples.length,
    }))),
    exampleDebt: [...EXAMPLE_DEBT_BASELINE],
  }
}