import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'

import { emptyG2Observations, g2ScratchLessons } from '@/content/curriculum/g2-u1-scratch-lessons'
import { decodeSampleArchive } from '@/features/scratch-g2/scratch-g2-draft'
import { observeLegacyG2 } from '@/features/lessons/golden-scratch/legacy-g2-runtime'

import { G2_LEGACY_GOLDEN_PRACTICE_LESSONS } from './g2-golden-lessons'
import type { CourseJudgment } from '@/features/lessons/golden-scratch/scratch-course-editor'

import {
  createG2LegacyPracticeSession, G2_PRACTICE_INCOMPLETE_RUN, G2_PRACTICE_SESSION_RESET, mergeG2Observations, parkFriendsAsG2Observations,
} from './g2-golden-legacy-practice'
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
const setField = (block: Record<string, any>, name: string, value: string) => { block.fields[name][0] = value }

/** G2-U1-L06 birthday card fixed like a learner (same edits as the classroom VM test). */
const fixedCard = () => edited('G2-U1-L06', (s) => {
  setField(s['蛋糕'].cake_costume_menu, 'COSTUME', '蜡烛点亮')
  setInput(s['气球'].balloon_wait, 'DURATION', '2')
  setInput(s['气球'].balloon_repeat, 'TIMES', '6')
  setInput(s['小橘猫'].cat_say, 'MESSAGE', '祝你天天开心！')
})

/** G2-U2-L06 music film fixed like a learner (same edits as the classroom VM test). */
const fixedFilm = () => edited('G2-U2-L06', (s) => {
  setField(s['小橘猫'].cat_stop, 'STOP_OPTION', 'all')
  setInput(s.Stage.stage_wait1, 'DURATION', '5')
  setInput(s.Stage.stage_wait2, 'DURATION', '35')
  setInput(s['小橘猫'].cat_wait, 'DURATION', '0.5')
  setInput(s['小橘猫'].cat_hello, 'MESSAGE', '欢迎来看我们的短片！')
  setInput(s['小橘猫'].cat_bye, 'MESSAGE', '下次再见！')
})

function session(exerciseId: string, project = false) {
  const exercise = getPracticeExerciseById(exerciseId)
  const lessonId = exercise?.lessonId ?? exerciseId.split('/')[0]
  return createG2LegacyPracticeSession({ exerciseId, lessonId, goal: exercise?.goal ?? '项目目标', project })
}

/** What the editor does when it formally accepts a judgment (#650 commit point passed). */
function accept(result: CourseJudgment) {
  result.commit?.()
  return result
}

const verdict = ({ passed, detail }: CourseJudgment) => ({ passed, detail })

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
    const first = accept(await same.judge(starter('G2-U1-L04')))
    expect(first.passed).toBe(false)
    expect(first.detail).toContain('已累计 1 次真实运行')
    const second = accept(await same.judge(fixed))
    expect(second).toMatchObject({ passed: true })
    expect(same.runs()).toBe(2)

    // A fresh page load has no earlier left run: the fixed work alone is not enough.
    const fresh = session('G2-U1-L04/advanced')!
    expect(accept(await fresh.judge(fixed)).passed).toBe(false)
    expect(fresh.runs()).toBe(1)
  })

  it('G2-U3-L01 keyboard practice restarts from the green flag on every check', async () => {
    const keyboard = session('G2-U3-L01/basic')!
    const bytes = starter('G2-U3-L01')
    const first = accept(await keyboard.judge(bytes))
    const second = accept(await keyboard.judge(bytes))
    // Accumulated key presses would turn 4 presses into 8 and change the verdict text.
    expect(verdict(second)).toEqual(verdict(first))
    if (!first.passed) expect(first.detail).toContain('按了 4 次方向键')
    expect(keyboard.runs()).toBe(2)
  })
})

/**
 * #656 复审 P1-01 / P1-02：候选观测与正式提交、累计会话生命周期。
 * 全部用真实 Scratch VM 跑课堂起始作品与按学生方式改过积木值的作品。
 */
describe('OPS-088 #656 judged observations commit only when the editor accepts them', () => {
  const fixedL04 = () => edited('G2-U1-L04', (s) => {
    setInput(s['小橘猫'].cat_point, 'DIRECTION', '90')
    setInput(s['小橘猫'].cat_move, 'STEPS', '240')
  })

  it('a rejected run never takes part in the next pass judgment', async () => {
    const practice = session('G2-U1-L04/advanced')!
    // The left run is judged, but the editor rejects it (work/run changed, save failed…): no commit.
    const rejected = await practice.judge(starter('G2-U1-L04'))
    expect(rejected.passed).toBe(false)
    expect(practice.runs()).toBe(0)
    // The right run alone does not meet “left first, then right”.
    const next = accept(await practice.judge(await fixedL04()))
    expect(next.passed).toBe(false)
    expect(next.detail).toContain('已累计 1 次真实运行')
    expect(practice.runs()).toBe(1)
  })

  it('control: the same two runs, both accepted, still accumulate and pass', async () => {
    const practice = session('G2-U1-L04/advanced')!
    expect(accept(await practice.judge(starter('G2-U1-L04'))).passed).toBe(false)
    expect(accept(await practice.judge(await fixedL04())).passed).toBe(true)
    expect(practice.runs()).toBe(2)
  })

  it('an ordinary real VM run cut off in a forever loop leaves no accepted history', async () => {
    const practice = session('G2-U1-L04/advanced')!
    const loops = await edited('G2-U1-L04', (s) => {
      const cat = s['小橘猫']
      cat.cat_say.next = 'test_forever'
      cat.test_forever = {
        opcode: 'control_forever', next: null, parent: 'cat_say',
        inputs: {}, fields: {}, shadow: false, topLevel: false,
      }
    })
    expect(accept(await practice.judge(loops))).toEqual({ passed: false, detail: G2_PRACTICE_INCOMPLETE_RUN })
    expect(practice.runs()).toBe(0)
    expect(accept(await practice.judge(await fixedL04())).passed).toBe(false)
    expect(practice.runs()).toBe(1)
  })

  it('a late commit computed on an older history is dropped', async () => {
    const practice = session('G2-U1-L04/advanced')!
    const stale = await practice.judge(starter('G2-U1-L04'))
    accept(await practice.judge(starter('G2-U1-L04')))
    stale.commit?.() // base changed since it was computed: must not overwrite or double count
    expect(practice.runs()).toBe(1)
  })

  it('loading or importing another work drops the old observations', async () => {
    const practice = session('G2-U1-L04/advanced')!
    accept(await practice.judge(starter('G2-U1-L04'))) // a legal left run of the first work
    practice.reset() // the editor loaded another work into the GUI
    expect(practice.runs()).toBe(0)
    const afterImport = accept(await practice.judge(await fixedL04()))
    expect(afterImport.passed).toBe(false)
    expect(afterImport.detail).toContain('已累计 1 次真实运行')
  })

  it('a judgment still running when the work is reloaded is refused and cannot commit', async () => {
    const practice = session('G2-U1-L04/advanced')!
    accept(await practice.judge(starter('G2-U1-L04')))
    const inFlight = practice.judge(await fixedL04())
    practice.reset()
    const result = accept(await inFlight)
    expect(result).toEqual({ passed: false, detail: G2_PRACTICE_SESSION_RESET })
    expect(practice.runs()).toBe(0)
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

/**
 * #656 复审补充：按迁移判定类型的代表性真实 VM 正向测试。作品都由课堂起始作品
 * 按学生方式改积木值得到（与课堂 golden 的 VM / Chrome 测试同一组改动），
 * 每次检查都由编辑器正式接受（commit）。
 */
describe('OPS-088 #656 representative real-VM passes per migrated judgment type', () => {
  /** Set the only number of a one-input motion block (the boat's step). */
  const setOnlyNumber = (block: Record<string, any>, value: string) => {
    const [input] = Object.values(block.inputs) as any[]
    input[1][1] = value
  }

  it('G2-U1-L02 basic passes after the cat and bird both change costumes on real VM clicks', async () => {
    const catOnly = await edited('G2-U1-L02', s => {
      setInput(s['小橘猫'].cat_repeat, 'TIMES', '3')
      s['小鸟'].bird_click.next = null
      delete s['小鸟'].bird_next
    })
    expect(accept(await session('G2-U1-L02/basic')!.judge(catOnly)).passed).toBe(false)

    const bytes = await edited('G2-U1-L02', s => setInput(s['小橘猫'].cat_repeat, 'TIMES', '3'))
    const practice = session('G2-U1-L02/basic')!
    expect(accept(await practice.judge(bytes)).passed).toBe(true)
    expect(practice.runs()).toBe(1)
  })

  it('G2-U1 unit project (classroom create of G2-U1-L06): the fixed birthday card passes', async () => {
    const project = createG2LegacyPracticeSession({ exerciseId: 'G2-U1/project', lessonId: 'G2-U1-L06', goal: '项目', project: true })!
    const result = accept(await project.judge(await fixedCard()))
    expect(result).toMatchObject({ passed: true, detail: '真实 Scratch VM 的运行结果达到了这个项目能自动确认的验收条件。' })
  }, 120_000)

  it('G2-U2 unit project (classroom create of G2-U2-L06): the fixed music film passes', async () => {
    const project = createG2LegacyPracticeSession({ exerciseId: 'G2-U2/project', lessonId: 'G2-U2-L06', goal: '项目', project: true })!
    const result = accept(await project.judge(await fixedFilm()))
    expect(result).toMatchObject({ passed: true, detail: '真实 Scratch VM 的运行结果达到了这个项目能自动确认的验收条件。' })
  }, 240_000)

  it('film practice (G2-U2-L06 advanced): three scenes, the right length and a full stop pass', async () => {
    const practice = session('G2-U2-L06/advanced')!
    expect(accept(await practice.judge(await fixedFilm())).passed).toBe(true)
  }, 240_000)

  it('film practice accepts the observed tail after the ending stop, while the advanced goal still fails', async () => {
    const bytes = starter('G2-U2-L06')
    const run = await observeLegacyG2(bytes, 'G2-U2-L06', 0)
    expect(run).toMatchObject({ reachedFrameCap: true, filmTailTruncated: true })
    expect(run.observations.filmRuns.at(-1)).toMatchObject({ stop: { option: 'this script' }, ended: false })
    const result = accept(await session('G2-U2-L06/advanced')!.judge(bytes))
    expect(result.detail).toContain('已累计 1 次真实运行')
    expect(result.passed).toBe(false)
  }, 240_000)

  it('film practice refuses a real frame-budget timeout before the ending and keeps no history', async () => {
    const bytes = await edited('G2-U2-L06', (s) => setInput(s.Stage.stage_wait2, 'DURATION', '120'))
    const run = await observeLegacyG2(bytes, 'G2-U2-L06', 0)
    expect(run.reachedFrameCap).toBe(true)
    expect(run.filmTailTruncated).toBeUndefined()
    expect(run.observations.filmRuns.at(-1)?.stop).toBeNull()
    const practice = session('G2-U2-L06/advanced')!
    expect(accept(await practice.judge(bytes))).toEqual({ passed: false, detail: G2_PRACTICE_INCOMPLETE_RUN })
    expect(practice.runs()).toBe(0)
  }, 240_000)

  it('film practice refuses a no-op stop option in an imported project', async () => {
    const bytes = await edited('G2-U2-L06', (s) => setField(s['小橘猫'].cat_stop, 'STOP_OPTION', 'unknown option'))
    const practice = session('G2-U2-L06/advanced')!
    expect(accept(await practice.judge(bytes))).toEqual({ passed: false, detail: G2_PRACTICE_INCOMPLETE_RUN })
    expect(practice.runs()).toBe(0)
  }, 240_000)

  it('accumulated speech/position practice (G2-U1-L06 creative): two accepted full runs pass', async () => {
    // The goal needs the full turn-taking card at least twice: one accepted check is not enough.
    const practice = session('G2-U1-L06/creative')!
    const card = await fixedCard()
    expect(accept(await practice.judge(card)).passed).toBe(false)
    expect(accept(await practice.judge(card)).passed).toBe(true)
    expect(practice.runs()).toBe(2)
  }, 120_000)

  it('accumulated practice: a rejected first run leaves the second check one short', async () => {
    const practice = session('G2-U1-L06/creative')!
    const card = await fixedCard()
    await practice.judge(card) // judged, then rejected by the editor: never committed
    expect(accept(await practice.judge(card)).passed).toBe(false)
    expect(practice.runs()).toBe(1)
  }, 120_000)

  it('keyboard practice (G2-U3-L01 creative): new step sizes that bring the boat back pass', async () => {
    const boat = await edited('G2-U3-L01', (s) => {
      const sprite = Object.values(s).find(blocks => blocks.boat_right_move)!
      setOnlyNumber(sprite.boat_right_move, '20')
      setOnlyNumber(sprite.boat_left_move, '-5')
    })
    const result = accept(await session('G2-U3-L01/creative')!.judge(boat))
    expect(result).toMatchObject({ passed: true })
  }, 120_000)
})
