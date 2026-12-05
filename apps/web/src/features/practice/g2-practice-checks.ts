/**
 * G2 课后练习判定：与课堂任务不同的目标 / 初始状态 / 运行条件。
 *
 * 编辑器、积木、真实 Scratch VM、草稿和 .sb3 保存全部复用 scratch-g2；
 * 这里只读 VM 真正产生的观察值，为每道练习定义比课堂更进一步的组合条件：
 * 同一题目要把两个角色的结果放在同一次运行里、要连续完成两次、要同时
 * 修复错误并达到目标，或在课堂阈值之上再提高一档。禁止仅改标题/故事
 * 后直接复用课堂判定。
 */
import {
  DEFAULT_CAT_GREETING,
  inBirdNest,
  inCenterZone,
  inFishZone,
  inRibbonZone,
  L03_WELCOME,
  L04_ARRIVAL,
  L04_CAT_START,
  L05_BIRD_LINE,
  L06_CAT_LINE,
  type G2Observations,
} from '@/content/curriculum/g2-u1-scratch-lessons'
import {
  atDoor,
  beatSummary,
  filmSummary,
  flightSummary,
  syncSummary,
  L07_CAT_LINE,
  L07_VISIBLE_MS,
  L08_LONG_PHASE_MS,
  L08_OWL_LINE,
  L09_CAT_LINE,
  L10_FLY_LINE,
  L11_FOX_LINE,
  L11_RABBIT_LINE,
  L12_BYE,
  L12_FILM_MAX_MS,
  L12_FILM_MIN_MS,
  L12_HELLO,
  L12_SCENES,
  type BeatSummary,
  type FilmSummary,
  type FlightSummary,
  type SyncSummary,
} from '@/content/curriculum/g2-u2-scratch-lessons'
import { U3_BOAT_START_X } from '@/content/curriculum/g2-u3-scratch-lessons'

export type G2PracticeCheck = (obs: G2Observations, boatX: number | null) => boolean

const customLine = (said: string | undefined, fallback: string) =>
  typeof said === 'string' && said.length > 0 && said !== fallback

/* ---------------- G2-U1（课堂基础单元） ---------------- */

const u1l01 = {
  basic: (obs: G2Observations) => inBirdNest(obs.positionsAfterRun?.['小鸟']) && obs.clickedSpeakers.includes('小橘猫'),
  advanced: (obs: G2Observations) => obs.stageMoveRejected && inBirdNest(obs.positionsAfterRun?.['小鸟']),
  creative: (obs: G2Observations) => customLine(obs.lastSaid['小橘猫'], DEFAULT_CAT_GREETING) && inBirdNest(obs.positionsAfterRun?.['小鸟']),
}

const u1l02 = {
  basic: (obs: G2Observations) => (obs.clickCostumeChanges['小橘猫'] ?? 0) >= 3 && (obs.clickCostumeChanges['小鸟'] ?? 0) >= 1,
  advanced: (obs: G2Observations) => obs.stageCostumeRejected && obs.costumesAfterRun?.['小橘猫'] === '挥手',
  creative: (obs: G2Observations) => obs.costumesAfterRun?.['小鸟'] === '展翅' && (obs.clickCostumeChanges['小橘猫'] ?? 0) >= 4,
}

const u1l03 = {
  basic: (obs: G2Observations) => obs.flagRuns.some(r => r.backdrop === '绿色草地') && (obs.clickSounds['小鸟'] ?? []).includes('啾啾'),
  advanced: (obs: G2Observations) => {
    const firstRepeat = obs.flagRuns.findIndex(r => r.stagePlays >= 2)
    return firstRepeat >= 0 && obs.flagRuns.slice(firstRepeat + 1).some(r => r.stagePlays === 1 && r.backdrop === '绿色草地')
  },
  creative: (obs: G2Observations) => customLine(obs.lastSaid['小橘猫'], L03_WELCOME) &&
    obs.flagRuns.some(r => r.backdrop === '绿色草地' && r.stagePlays === 1) &&
    (obs.clickSounds['小鸟'] ?? []).includes('啾啾'),
}

const u1l04 = {
  basic: (obs: G2Observations) => (obs.clickTurns['风车'] ?? []).includes(90) &&
    obs.flagRuns.some(r => inFishZone(r.positions?.['小橘猫'])),
  advanced: (obs: G2Observations) => {
    const catX = obs.flagRuns.map(r => r.positions?.['小橘猫']?.x).filter((x): x is number => typeof x === 'number')
    const firstLeft = catX.findIndex(x => x < L04_CAT_START.x)
    return firstLeft >= 0 && catX.slice(firstLeft + 1).some(x => x > L04_CAT_START.x) &&
      obs.flagRuns.some(r => inFishZone(r.positions?.['小橘猫']))
  },
  creative: (obs: G2Observations) => {
    const turns = obs.clickTurns['风车'] ?? []
    return customLine(obs.lastSaid['小橘猫'], L04_ARRIVAL) && turns.includes(360) && turns.includes(90) &&
      obs.flagRuns.some(r => inFishZone(r.positions?.['小橘猫']))
  },
}

const u1l05 = {
  basic: (obs: G2Observations) => obs.broadcastRuns.some(r =>
    r.message === '开场' && r.backdrop === '灯光舞台' && inCenterZone(r.positions['小白兔'])),
  advanced: (obs: G2Observations) => {
    const runs = obs.broadcastRuns.filter(r => r.message === '开场')
    const firstSilent = runs.findIndex(r => !r.speakers.includes('小鸟'))
    return firstSilent >= 0 && runs.slice(firstSilent + 1).some(r => r.speakers.includes('小鸟')) &&
      customLine(obs.lastSaid['小鸟'], L05_BIRD_LINE)
  },
  creative: (obs: G2Observations) => {
    const full = (r: G2Observations['broadcastRuns'][number]) => r.message === '开场' &&
      r.speakers.includes('小鸟') && r.backdrop === '灯光舞台' && inCenterZone(r.positions['小白兔'])
    return customLine(obs.lastSaid['小鸟'], L05_BIRD_LINE) && obs.broadcastRuns.filter(full).length >= 2
  },
}

const u1l06 = {
  basic: (obs: G2Observations) => obs.soundCostumes.some(s => s.target === '蛋糕' && s.sound === '生日歌' && s.costume === '蜡烛点亮') &&
    obs.speechRuns.some(r => inRibbonZone(r.positions['气球'])),
  advanced: (obs: G2Observations) => {
    const runs = obs.speechRuns.filter(r => r.speakers.includes('小橘猫') && r.speakers.includes('气球'))
    const firstOverlap = runs.findIndex(r => r.overlaps > 0)
    const turnTaking = (r: G2Observations['speechRuns'][number]) => r.overlaps === 0 && r.speakers.indexOf('小橘猫') < r.speakers.indexOf('气球')
    return firstOverlap >= 0 && runs.slice(firstOverlap + 1).some(turnTaking) &&
      customLine(obs.lastSaid['小橘猫'], L06_CAT_LINE)
  },
  creative: (obs: G2Observations) => {
    const turnTaking = (r: G2Observations['speechRuns'][number]) => r.overlaps === 0 && r.speakers.indexOf('小橘猫') < r.speakers.indexOf('气球')
    const full = (r: G2Observations['speechRuns'][number]) => turnTaking(r) && inRibbonZone(r.positions['气球'])
    const litSong = obs.soundCostumes.some(s => s.target === '蛋糕' && s.sound === '生日歌' && s.costume === '蜡烛点亮')
    return customLine(obs.lastSaid['小橘猫'], L06_CAT_LINE) && litSong && obs.speechRuns.filter(full).length >= 2
  },
}

/* ---------------- G2-U2（动画单元，同一真实 VM 实验台） ---------------- */

type FrameRun = G2Observations['frameRuns'][number]
const catFrames = (run: FrameRun) => run.frames['小橘猫']
const fullCycle = (run: FrameRun) => {
  const f = catFrames(run)
  return !!f && f.count >= 4 && f.end === '走路1'
}
const visible = (run: FrameRun) => {
  const f = catFrames(run)
  return !!f && f.avgMs !== null && f.avgMs >= L07_VISIBLE_MS
}

const u2l01 = {
  basic: (obs: G2Observations) => obs.frameRuns.some(r => fullCycle(r) && visible(r)),
  advanced: (obs: G2Observations) => obs.frameRuns.some(r => fullCycle(r) && visible(r) && atDoor(r.positions['小橘猫'])),
  creative: (obs: G2Observations) => {
    const line = obs.lastSaid['小橘猫']
    return customLine(line, L07_CAT_LINE) && obs.frameRuns.some(r => {
      const f = catFrames(r)
      return !!f && f.count >= 8 && f.end === '走路1' && visible(r) && atDoor(r.positions['小橘猫'])
    })
  },
}

type CycleRun = G2Observations['cycleRuns'][number]
const spokeOn = (run: CycleRun, target: string, backdrop: string) => run.speech.some(s => s.target === target && s.backdrop === backdrop)
const longPhases = (run: CycleRun) => run.switches >= 2 && run.avgMs !== null && run.avgMs >= L08_LONG_PHASE_MS
const owlOnlyAtNight = (run: CycleRun) => spokeOn(run, '猫头鹰', '夜晚') && !spokeOn(run, '猫头鹰', '白天')

const u2l02 = {
  basic: (obs: G2Observations) => obs.cycleRuns.some(r => longPhases(r) && owlOnlyAtNight(r) && r.stopped),
  advanced: (obs: G2Observations) => obs.cycleRuns.some(r => longPhases(r) && owlOnlyAtNight(r) && spokeOn(r, '小橘猫', '白天')),
  creative: (obs: G2Observations) => customLine(obs.lastSaid['猫头鹰'], L08_OWL_LINE) &&
    obs.cycleRuns.some(r => longPhases(r) && owlOnlyAtNight(r) && spokeOn(r, '小橘猫', '白天') && r.stopped),
}

const fourFour = (b: BeatSummary) => b.bars >= 2 && b.beatsPerBar.every(n => n === 4)

const u2l03 = {
  basic: (obs: G2Observations) => obs.beatRuns.filter(r => r.finished).map(beatSummary).some(b => b.bars === 4 && b.steady),
  advanced: (obs: G2Observations) => obs.beatRuns.filter(r => r.finished).map(beatSummary).some(b => b.bars === 4 && fourFour(b) && b.steady),
  creative: (obs: G2Observations) => {
    const runs = obs.beatRuns.filter(r => r.finished).map(beatSummary)
    const full = (b: BeatSummary) => b.bars === 4 && fourFour(b) && b.steady && b.accents.every(a => a === '啪')
    return customLine(obs.lastSaid['小橘猫'], L09_CAT_LINE) && runs.filter(full).length >= 2
  },
}

const flightsOf = (obs: G2Observations) =>
  obs.frameRuns.map(flightSummary).filter((f): f is FlightSummary => !!f && f.turn > 0)

const u2l04 = {
  basic: (obs: G2Observations) => flightsOf(obs).some(f => f.closed && f.frames >= 10),
  advanced: (obs: G2Observations) => flightsOf(obs).some(f => f.closed && f.turn === 720 && f.frames >= 10),
  creative: (obs: G2Observations) => customLine(obs.lastSaid['蝴蝶'], L10_FLY_LINE) &&
    flightsOf(obs).some(f => f.closed && f.turn >= 720 && f.frames >= 20),
}

const showRuns = (obs: G2Observations) => obs.broadcastRuns.filter(r => r.message === '开演').map(syncSummary)
const both = (s: SyncSummary) => s.entered.length === 2

const u2l05 = {
  basic: (obs: G2Observations) => showRuns(obs).some(s => s.together && both(s)) &&
    customLine(obs.lastSaid['小狐狸'], L11_FOX_LINE) && customLine(obs.lastSaid['小白兔'], L11_RABBIT_LINE),
  advanced: (obs: G2Observations) => showRuns(obs).some(s => s.late && both(s)) &&
    customLine(obs.lastSaid['小狐狸'], L11_FOX_LINE) && customLine(obs.lastSaid['小白兔'], L11_RABBIT_LINE),
  creative: (obs: G2Observations) => {
    const runs = showRuns(obs)
    return runs.some(s => s.together && both(s)) && runs.some(s => s.late && both(s)) &&
      customLine(obs.lastSaid['小狐狸'], L11_FOX_LINE) && customLine(obs.lastSaid['小白兔'], L11_RABBIT_LINE)
  },
}

const filmsOf = (obs: G2Observations) => obs.filmRuns.map(filmSummary)
const allScenes = (s: FilmSummary) => L12_SCENES.every(m => s.scenes.includes(m))
const longEnough = (s: FilmSummary) => s.totalMs !== null && s.totalMs >= L12_FILM_MIN_MS && s.totalMs <= L12_FILM_MAX_MS

const u2l06 = {
  basic: (obs: G2Observations) => filmsOf(obs).some(s => s.synced && allScenes(s) && longEnough(s)),
  advanced: (obs: G2Observations) => filmsOf(obs).some(s => allScenes(s) && longEnough(s) && s.stoppedAll),
  creative: (obs: G2Observations) => {
    const lines = filmsOf(obs).flatMap(s => s.lines)
    return lines.length >= 2 && lines[0] !== L12_HELLO && lines[lines.length - 1] !== L12_BYE &&
      filmsOf(obs).some(s => s.synced && allScenes(s) && longEnough(s) && s.stoppedAll)
  },
}

/* ---------------- G2-U3-L01（键盘单元，同一真实 VM 实验台） ---------------- */

type KeyPress = G2Observations['keyPresses'][number]

/** The step of press i, proved by the next pre-move x or the live final x. */
function keyboardStep(presses: KeyPress[], index: number, finalX: number | null): number | null {
  const pre = presses[index]?.x
  if (pre === undefined) return null
  if (index < presses.length - 1) {
    const next = presses[index + 1].x
    if (next === U3_BOAT_START_X && pre !== U3_BOAT_START_X) return null
    return next - pre
  }
  return finalX === null ? null : finalX - pre
}

const u3l01 = {
  basic: (obs: G2Observations, boatX: number | null) => {
    const p = obs.keyPresses
    const finalX = boatX === null ? null : Math.round(boatX)
    return p.length >= 4 &&
      p[0].key === 'right arrow' && p[0].x === 0 &&
      p[1].key === 'right arrow' && p[1].x === 10 &&
      p[2].key === 'right arrow' && p[2].x === 20 &&
      p[3].key === 'left arrow' && p[3].x === 30 &&
      finalX === 20
  },
  advanced: (obs: G2Observations, boatX: number | null) => {
    const finalX = boatX === null ? null : Math.round(boatX)
    const rights = obs.keyPresses.filter(p => p.key === 'right arrow').length
    const lefts = obs.keyPresses.filter(p => p.key === 'left arrow').length
    return finalX === U3_BOAT_START_X && rights >= 2 && lefts >= 2 &&
      obs.keyPresses[obs.keyPresses.length - 1]?.key === 'left arrow'
  },
  creative: (obs: G2Observations, boatX: number | null) => {
    const finalX = boatX === null ? null : Math.round(boatX)
    const steps = obs.keyPresses.map((press, index) => ({ key: press.key, step: keyboardStep(obs.keyPresses, index, finalX) }))
    return finalX === U3_BOAT_START_X &&
      obs.keyPresses.length >= 4 &&
      steps.some(s => s.key === 'right arrow' && s.step !== null && s.step !== 0 && s.step !== 10) &&
      steps.some(s => s.key === 'left arrow' && s.step !== null && s.step !== 0 && s.step !== -10)
  },
}

/** Exercise id → practice-specific evaluator. Missing keys fall back to the classroom task (none should). */
export const G2_PRACTICE_CHECKS: Record<string, G2PracticeCheck> = {
  'G2-U1-L01/basic': u1l01.basic,
  'G2-U1-L01/advanced': u1l01.advanced,
  'G2-U1-L01/creative': u1l01.creative,
  'G2-U1-L02/basic': u1l02.basic,
  'G2-U1-L02/advanced': u1l02.advanced,
  'G2-U1-L02/creative': u1l02.creative,
  'G2-U1-L03/basic': u1l03.basic,
  'G2-U1-L03/advanced': u1l03.advanced,
  'G2-U1-L03/creative': u1l03.creative,
  'G2-U1-L04/basic': u1l04.basic,
  'G2-U1-L04/advanced': u1l04.advanced,
  'G2-U1-L04/creative': u1l04.creative,
  'G2-U1-L05/basic': u1l05.basic,
  'G2-U1-L05/advanced': u1l05.advanced,
  'G2-U1-L05/creative': u1l05.creative,
  'G2-U1-L06/basic': u1l06.basic,
  'G2-U1-L06/advanced': u1l06.advanced,
  'G2-U1-L06/creative': u1l06.creative,
  'G2-U2-L01/basic': u2l01.basic,
  'G2-U2-L01/advanced': u2l01.advanced,
  'G2-U2-L01/creative': u2l01.creative,
  'G2-U2-L02/basic': u2l02.basic,
  'G2-U2-L02/advanced': u2l02.advanced,
  'G2-U2-L02/creative': u2l02.creative,
  'G2-U2-L03/basic': u2l03.basic,
  'G2-U2-L03/advanced': u2l03.advanced,
  'G2-U2-L03/creative': u2l03.creative,
  'G2-U2-L04/basic': u2l04.basic,
  'G2-U2-L04/advanced': u2l04.advanced,
  'G2-U2-L04/creative': u2l04.creative,
  'G2-U2-L05/basic': u2l05.basic,
  'G2-U2-L05/advanced': u2l05.advanced,
  'G2-U2-L05/creative': u2l05.creative,
  'G2-U2-L06/basic': u2l06.basic,
  'G2-U2-L06/advanced': u2l06.advanced,
  'G2-U2-L06/creative': u2l06.creative,
  'G2-U3-L01/basic': u3l01.basic,
  'G2-U3-L01/advanced': u3l01.advanced,
  'G2-U3-L01/creative': u3l01.creative,
}

export function practiceCheckFor(exerciseId: string): G2PracticeCheck | undefined {
  return G2_PRACTICE_CHECKS[exerciseId]
}
