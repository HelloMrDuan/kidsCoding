import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import { emptyG2Observations, g2ScratchLessons } from '@/content/curriculum/g2-u1-scratch-lessons'
import { decodeSampleArchive } from '@/features/scratch-g2/scratch-g2-draft'

import { G2_LEGACY_GOLDEN_PRACTICE_LESSONS } from './g2-golden-lessons'
import { createG2LegacyPracticeSession, mergeG2Observations, parkFriendsAsG2Observations } from './g2-golden-legacy-practice'
import { getPracticeExerciseById, listPracticeLessons } from './practice-registry'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Blocks = Record<string, Record<string, any>>

function starter(lessonId: string) {
  return decodeSampleArchive(readFileSync(`public${g2ScratchLessons[lessonId].sample}`, 'utf8'))
}

/** Edit the classroom starter's real project.json, the way a learner changes block values. */
async function edited(lessonId: string, edit: (sprites: Record<string, Blocks>) => void) {
  const zip = await JSZip.loadAsync(starter(lessonId))
  const project = JSON.parse(await zip.file('project.json')!.async('string'))
  edit(Object.fromEntries(project.targets.map((target: { name: string; blocks: Blocks }) => [target.name, target.blocks])))
  zip.file('project.json', JSON.stringify(project))
  return zip.generateAsync({ type: 'arraybuffer' })
}

const setInput = (block: Record<string, any>, name: string, value: string) => { block.inputs[name][1][1] = value }

function session(exerciseId: string, project = false) {
  const exercise = getPracticeExerciseById(exerciseId)
  const lessonId = exercise?.lessonId ?? exerciseId.split('/')[0]
  return createG2LegacyPracticeSession({ exerciseId, lessonId, goal: exercise?.goal ?? '项目目标', project })
}

describe('OPS-088 G2 golden practice sessions judged by real VM runs', () => {
  it('only migrated lessons with a registered real-VM check get a session', () => {
    const migrated = listPracticeLessons()
      .flatMap((level) => level.exercises)
      .filter((exercise) => (G2_LEGACY_GOLDEN_PRACTICE_LESSONS as readonly string[]).includes(exercise.lessonId))
    expect(migrated).toHaveLength(33)
    for (const exercise of migrated) expect(session(exercise.id), exercise.id).not.toBeNull()

    expect(session('G2-U2-L02/basic')).toBeNull() // classroom not migrated yet (OPS-090)
    expect(session('G2-U1-L03/basic')).toBeNull() // has its own golden practice judge
    expect(createG2LegacyPracticeSession({ exerciseId: 'G2-U1-L04/unknown', lessonId: 'G2-U1-L04', goal: '', project: false })).toBeNull()

    expect(createG2LegacyPracticeSession({ exerciseId: 'G2-U1/project', lessonId: 'G2-U1-L06', goal: '项目', project: true })).not.toBeNull()
    expect(createG2LegacyPracticeSession({ exerciseId: 'G2-U2/project', lessonId: 'G2-U2-L06', goal: '项目', project: true })).not.toBeNull()
  })

  it('no migrated practice or unit project passes on the untouched classroom starter', async () => {
    const migrated = listPracticeLessons()
      .flatMap((level) => level.exercises)
      .filter((exercise) => (G2_LEGACY_GOLDEN_PRACTICE_LESSONS as readonly string[]).includes(exercise.lessonId))
    const passedOnStarter: string[] = []
    for (const exercise of migrated) {
      const result = await session(exercise.id)!.judge(starter(exercise.lessonId))
      if (result.passed) passedOnStarter.push(exercise.id)
    }
    for (const [projectId, lessonId] of [['G2-U1/project', 'G2-U1-L06'], ['G2-U2/project', 'G2-U2-L06']] as const) {
      const project = createG2LegacyPracticeSession({ exerciseId: projectId, lessonId, goal: '项目', project: true })!
      if ((await project.judge(starter(lessonId))).passed) passedOnStarter.push(projectId)
    }
    expect(passedOnStarter).toEqual([])
  }, 300_000)

  it('G2-U1-L04 advanced needs a left run then a right run in the same page load', async () => {
    const fixed = await edited('G2-U1-L04', (s) => {
      setInput(s['小橘猫'].cat_point, 'DIRECTION', '90')
      setInput(s['小橘猫'].cat_move, 'STEPS', '240')
    })

    const same = session('G2-U1-L04/advanced')!
    const first = await same.judge(starter('G2-U1-L04'))
    expect(first.passed).toBe(false)
    expect(first.detail).toContain('已累计 1 次真实运行')
    const second = await same.judge(fixed)
    expect(second).toMatchObject({ passed: true })
    expect(same.runs()).toBe(2)

    // A fresh page load has no earlier left run: the fixed work alone is not enough.
    const fresh = session('G2-U1-L04/advanced')!
    expect((await fresh.judge(fixed)).passed).toBe(false)
    expect(fresh.runs()).toBe(1)
  })

  it('G2-U3-L01 keyboard practice restarts from the green flag on every check', async () => {
    const keyboard = session('G2-U3-L01/basic')!
    const bytes = starter('G2-U3-L01')
    const first = await keyboard.judge(bytes)
    const second = await keyboard.judge(bytes)
    // Accumulated key presses would turn 4 presses into 8 and change the verdict text.
    expect(second).toEqual(first)
    if (!first.passed) expect(first.detail).toContain('按了 4 次方向键')
    expect(keyboard.runs()).toBe(2)
  })

  it('unit project sessions use the classroom create judge of the source lesson', async () => {
    const project = createG2LegacyPracticeSession({ exerciseId: 'G2-U1/project', lessonId: 'G2-U1-L06', goal: '做一张生日贺卡。', project: true })!
    const result = await project.judge(starter('G2-U1-L06'))
    expect(result.passed).toBe(false)
    expect(result.detail).toContain('还没有达到目标：做一张生日贺卡。')
  })
})

describe('OPS-088 G2 observation merge (old lab accumulation rules)', () => {
  it('appends runs, keeps the latest positions and lines, and keeps stage rejections', () => {
    const prev = emptyG2Observations()
    prev.clickedSpeakers.push('小鸟')
    prev.lastSaid['小鸟'] = '旧'
    prev.positionsAfterRun = { 小鸟: { x: 1, y: 1 } }
    prev.stageMoveRejected = true
    prev.clickCostumeChanges['小橘猫'] = 3
    prev.firstClickTransition['小橘猫'] = { from: 'a', to: 'b' } as any
    prev.clickTurns['风车'] = [90]

    const next = emptyG2Observations()
    next.clickedSpeakers.push('小鸟', '小橘猫')
    next.lastSaid['小鸟'] = '新'
    next.positionsAfterRun = { 小鸟: { x: 2, y: 2 } }
    next.clickCostumeChanges['小橘猫'] = 1
    next.firstClickTransition['小橘猫'] = { from: 'c', to: 'd' } as any
    next.clickTurns['风车'] = [360]

    const merged = mergeG2Observations(prev, next)
    expect(merged.clickedSpeakers).toEqual(['小鸟', '小橘猫'])
    expect(merged.lastSaid['小鸟']).toBe('新')
    expect(merged.positionsAfterRun).toEqual({ 小鸟: { x: 2, y: 2 } })
    expect(merged.stageMoveRejected).toBe(true)
    expect(merged.clickCostumeChanges['小橘猫']).toBe(3)
    expect(merged.firstClickTransition['小橘猫']).toEqual({ from: 'a', to: 'b' })
    expect(merged.clickTurns['风车']).toEqual([90, 360])
  })

  it('maps a park-friends VM run onto the old lab observations', () => {
    const obs = parkFriendsAsG2Observations({
      catLine: '你好', birdLine: null, birdPosition: { x: 10, y: 20 },
      stageHasPosition: false, stageMotionOpcodes: [], reachedFrameCap: false,
    } as any)
    expect(obs.clickedSpeakers).toEqual(['小橘猫'])
    expect(obs.lastSaid['小橘猫']).toBe('你好')
    expect(obs.positionsAfterRun).toEqual({ 小鸟: { x: 10, y: 20 } })
    expect(obs.stageMoveRejected).toBe(true)

    const moved = parkFriendsAsG2Observations({
      catLine: null, birdLine: null, birdPosition: null,
      stageHasPosition: false, stageMotionOpcodes: ['motion_movesteps'], reachedFrameCap: false,
    } as any)
    expect(moved.stageMoveRejected).toBe(false)
  })
})
