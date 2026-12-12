import {
  emptyG2Observations, g2u1L04, g2u1L05, g2u1L06, type G2Observations, type G2Point,
} from '@/content/curriculum/g2-u1-scratch-lessons'
import { g2u2L06, L12_FILM_MAX_MS, L12_TAIL_AFTER_MS } from '@/content/curriculum/g2-u2-scratch-lessons'
import { g2u3L01, U3_BOAT_START_X } from '@/content/curriculum/g2-u3-scratch-lessons'
import { loadVmEngine } from '@/features/lessons/g2-u3-l02/studio/run-trace'
import { CourseClock, createSoundBankFactory, FRAME_MS, type CourseSound } from './legacy-g2-clock'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Target = {
  isStage: boolean
  isOriginal: boolean
  x: number
  y: number
  direction: number
  currentCostume: number
  sprite: { sounds: CourseSound[]; soundBank?: unknown }
  soundEffects?: { pitch?: number }
  getName(): string
  getCostumes(): { name: string }[]
  getCustomState(name: string): { text?: string } | undefined
  lookupBroadcastMsg(id: unknown, name: unknown): { name: string } | undefined
}

type Thread = { target: Target }

type Util = {
  target: Target
  thread: Thread
  stackFrame?: { startedThreads?: unknown }
}

type Primitive = (args: Record<string, any>, util: Util) => unknown

type Runtime = {
  targets: Target[]
  threads: Thread[]
  currentStepTime: number
  currentMSecs: number
  updateCurrentMSecs(): void
  _primitives: Record<string, Primitive>
  _step(): void
  startHats(opcode: string, fields: Record<string, string> | null, target?: Target): Thread[] | undefined
  on(event: string, listener: (...args: any[]) => void): void
  getTargetForStage(): Target
  sequencer: { timer: { start(): void; timeElapsed(): number } }
}

type Vm = {
  runtime: Runtime
  attachStorage(storage: unknown): void
  loadProject(bytes: ArrayBuffer): Promise<void>
  greenFlag(): void
  stopAll(): void
  quit?(): void
}

type FrameTrack = { count: number; first: number; last: number; end: string }

export type BoatPress = { key: 'right arrow' | 'left arrow'; from: number; to: number }

/**
 * One step of a keyboard-lesson check: a real arrow-key hat, a green flag, or
 * `back-left` — press left until the boat is back at (or past) the start, or a
 * left press stops bringing it closer.
 */
export type BoatPlanAction = BoatPress['key'] | 'flag' | 'back-left'

export type LegacyG2Options = {
  /** Keyboard lessons only: replaces the classroom step's key plan (practice goals). */
  boatPlan?: readonly BoatPlanAction[]
}

export type LegacyG2Run = {
  observations: G2Observations
  reachedFrameCap: boolean
  /** The VM was still running after the observation window following the cat's ending stop. */
  filmTailTruncated?: true
  /** Time from the start of 小橘猫's say-for-secs to “开场” in the same click thread. */
  openingDelayMs: number | null
  /** Real executions of 蝴蝶's “move steps” during the green-flag run. */
  butterflyMoves: number
  /** Each arrow key press with the boat's x before and after its scripts ran. */
  boatPresses: BoatPress[]
  /** The boat's live x after the last press. */
  boatX?: number
}

const MAX_FRAMES = 600
// One sequencer pass counts as this much of the frame's 75% work budget (about 37 passes).
const PASS_MS = FRAME_MS / 50
// The film runs 30–60 s; allow its longest length plus the ending.
const FILM_MAX_FRAMES = Math.ceil((L12_FILM_MAX_MS + 5_000) / FRAME_MS)
// After the film's stop block, keep watching long enough to see loops that kept going.
const FILM_TAIL_MS = L12_TAIL_AFTER_MS + 1_200
const MAX_BOAT_PRESSES = 25
const BUTTERFLY = '蝴蝶'
const CAT = '小橘猫'

const CLICK_TARGET: Record<string, string> = {
  [g2u1L04.id]: '风车',
  [g2u1L05.id]: CAT,
  [g2u1L06.id]: '蛋糕',
}

function costumeOf(target: Target) {
  return String(target.getCostumes()[target.currentCostume]?.name ?? '').slice(0, 40)
}

function summarizeFrames(frames: Record<string, FrameTrack>) {
  return Object.fromEntries(Object.entries(frames).map(([name, f]) => [name, {
    count: f.count, avgMs: f.count >= 2 ? (f.last - f.first) / (f.count - 1) : null, end: f.end,
  }]))
}

const pause = () => new Promise<void>(resolve => setTimeout(resolve, 0))

/**
 * Runs one of the nine legacy G2 projects in an isolated Scratch VM on a frame
 * clock and records the same observations the classroom lab records from its
 * sandbox. Every value comes from executed VM primitives; nothing is inferred
 * from which blocks exist.
 *
 * stopWhen（G2-U2-L02 v2.1）：可选的重跑观测停止条件——每步后检查，为真
 * 则停掉重跑里的线程并 settle、返回 true。只决定重跑“观测多久”，不改
 * 任何判据：L02 用它在 3 次背景切换后停（预测需要 ≥3 次切换；见
 * l02-v2.1-revision.md §1.5）。settle() 的 cycle.stopped 保持 false
 * （重跑里的停是观测控制，不是学生按停止；practiceA 的 stopped 语义
 * 由 live 证据承担）。
 */
export async function observeLegacyG2(
  bytes: ArrayBuffer,
  lessonId: string,
  stepIndex: number,
  stopWhen?: (obs: G2Observations) => boolean,
  options: LegacyG2Options = {},
): Promise<LegacyG2Run> {
  const { VirtualMachine, ScratchStorage } = await loadVmEngine()
  const vm: Vm = new VirtualMachine()
  const runtime = vm.runtime
  const clock = new CourseClock()
  const obs = emptyG2Observations()
  const showFilm = lessonId === g2u2L06.id
  const result: LegacyG2Run = { observations: obs, reachedFrameCap: false, openingDelayMs: null, butterflyMoves: 0, boatPresses: [] }

  let flagRun: {
    stagePlays: number; speakers: string[]; overlaps: number; frames: Record<string, FrameTrack>
    switches: number[]; beatT0: number | null; turns: Record<string, number>
  } | null = null
  let broadcastRun: { message: string; speakers: string[]; t0: number; saidAt: Record<string, number> } | null = null
  let clickTurn: Map<string, number> | null = null
  let clickedName: string | null = null
  let clickThreads = new Set<Thread>()
  let filmStopPending = false
  let flagSeen = false
  const sayStarted = new Map<string, number>()
  const bubbleUse = new Map<Target, number>()
  const saidForSecs = new Map<Thread, number>()
  /** Threads started by each broadcast, keyed by thread: which message it received. */
  const broadcastReceivers = new Map<Thread, string>()
  /** Thread running the looks_say / looks_think primitive that is showing a bubble
   * right now. The SAY event carries no thread, and it fires synchronously inside
   * the primitive, so this is exact while the bubble is being shown. */
  let sayingThread: Thread | null = null

  try {
    vm.attachStorage(new ScratchStorage())
    await vm.loadProject(bytes.slice(0))
    const stage = runtime.getTargetForStage()
    if (!stage) throw new Error('请保留舞台，再检查。')

    // Isolated time: VM waits read currentMSecs, timed block effects use the course clock.
    runtime.currentStepTime = FRAME_MS
    runtime.updateCurrentMSecs = () => { runtime.currentMSecs = clock.now }
    runtime.updateCurrentMSecs()
    // The sequencer re-runs yielding threads until 75% of a frame of real time has
    // passed. Count passes instead, so a check does not spend real time per frame and
    // every run of the same project steps the same number of passes.
    let passes = 0
    runtime.sequencer.timer = { start() { passes = 0 }, timeElapsed() { return passes++ * PASS_MS } }

    // Sounds last as long as their real audio data on the judge clock.
    const createSoundBank = createSoundBankFactory<Target>(clock, () => {})
    for (const sprite of new Set(runtime.targets.map(target => target.sprite))) {
      sprite.soundBank = await createSoundBank(sprite.sounds ?? [])
    }

    const originals = () => runtime.targets.filter(target => !target.isStage && target.isOriginal)
    const positions = () => {
      const out: Record<string, G2Point> = {}
      for (const target of originals()) out[target.getName()] = { x: Number(target.x), y: Number(target.y) }
      return out
    }
    const backdrop = () => costumeOf(runtime.getTargetForStage())
    const lastFilm = () => obs.filmRuns.at(-1)

    // Speech: the VM's own bubble updates (say, say for secs, and their clearing).
    runtime.on('SAY', (target: Target, _type: string, text: unknown) => {
      bubbleUse.set(target, (bubbleUse.get(target) ?? 0) + 1)
      const name = target.getName()
      const line = String(text ?? '')
      if (!line) { sayStarted.delete(name); return }
      const now = clock.now
      const overlap = originals().filter(other => {
        if (other === target) return false
        const since = sayStarted.get(other.getName())
        return !!other.getCustomState('Scratch.looks')?.text && since !== undefined && now - since < 1800
      })
      sayStarted.set(name, now)
      const said = line.slice(0, 60)
      // Only a thread that actually received this broadcast counts as responding
      // to it: speech from an independent green-flag script, or from the
      // broadcaster's own thread, must not impersonate a broadcast response.
      if (broadcastRun && sayingThread !== null && broadcastReceivers.get(sayingThread) === broadcastRun.message
        && !broadcastRun.speakers.includes(name)) {
        broadcastRun.speakers.push(name)
        broadcastRun.saidAt[name] = Math.round(now - broadcastRun.t0)
      }
      const film = lastFilm()
      if (showFilm && name === CAT && film) film.lines = [...film.lines, said].slice(-10)
      if (flagRun) {
        const cycle = obs.cycleRuns.at(-1)
        if (cycle) cycle.speech = [...cycle.speech, { target: name, backdrop: backdrop() }].slice(-40)
        if (!flagRun.speakers.includes(name)) flagRun.speakers.push(name)
        if (overlap.length > 0) flagRun.overlaps += 1
      }
      if (clickedName === name && !obs.clickedSpeakers.includes(name)) obs.clickedSpeakers.push(name)
      obs.lastSaid[name] = said
    })
    runtime.on('PROJECT_STOP_ALL', () => sayStarted.clear())

    const primitives = runtime._primitives
    const wrap = (opcode: string, make: (original: Primitive) => Primitive) => {
      const original = primitives[opcode]
      if (typeof original === 'function') primitives[opcode] = make(original)
    }

    // Speech bubbles are shown by looks_say / looks_think; remember which thread
    // is speaking while the primitive runs (see sayingThread). This wrap must
    // come before the say-for-secs wrap below, so its showBubble calls the
    // wrapped primitive and the thread is recorded for those lines too.
    for (const opcode of ['looks_say', 'looks_think']) {
      wrap(opcode, original => (args, util) => {
        sayingThread = util.thread ?? null
        try {
          return original(args, util)
        } finally {
          sayingThread = null
        }
      })
    }

    // Say/think for secs: the VM shows the bubble; the course clock decides when it ends.
    for (const [opcode, show] of [['looks_sayforsecs', 'looks_say'], ['looks_thinkforsecs', 'looks_think']] as const) {
      const showBubble = primitives[show]
      wrap(opcode, () => (args, util) => {
        const target = util.target
        const thread = util.thread
        const startedAt = clock.now
        showBubble({ MESSAGE: args.MESSAGE }, util)
        const use = bubbleUse.get(target)
        const secs = Number(args.SECS)
        return clock.wait(Number.isFinite(secs) ? 1000 * secs : 0, () => {
          if (bubbleUse.get(target) === use) showBubble({ MESSAGE: '' }, { target } as Util)
          if (opcode === 'looks_sayforsecs') saidForSecs.set(thread, startedAt)
        }).promise
      })
    }

    for (const opcode of ['sound_play', 'sound_playuntildone']) {
      wrap(opcode, original => (args, util) => {
        const target = util.target
        const sound = String(args?.SOUND_MENU ?? '')
        if ((target.sprite?.sounds ?? []).some(s => s.name === sound)) {
          const now = clock.now
          if (target.isStage) {
            if (flagRun) flagRun.stagePlays += 1
          } else if (sound) {
            const name = target.getName()
            const film = lastFilm()
            if (showFilm && film) film.sounds = [...film.sounds, now].slice(-400)
            if (flagRun) {
              flagRun.beatT0 ??= now
              const beat = obs.beatRuns.at(-1)
              if (beat) beat.hits = [...beat.hits, { target: name, sound: sound.slice(0, 40), ms: Math.round(now - flagRun.beatT0) }].slice(-120)
            }
            obs.clickSounds[name] = [...(obs.clickSounds[name] ?? []), sound.slice(0, 40)].slice(-20)
            obs.soundCostumes = [...obs.soundCostumes, { target: name, sound: sound.slice(0, 40), costume: costumeOf(target) }].slice(-20)
          }
        }
        return original(args, util)
      })
    }

    for (const opcode of ['event_broadcast', 'event_broadcastandwait']) {
      wrap(opcode, original => (args, util) => {
        const option = args?.BROADCAST_OPTION
        const found = runtime.getTargetForStage().lookupBroadcastMsg(option?.id, option?.name)
        const firstCall = !!found && !(util.stackFrame && util.stackFrame.startedThreads)
        const before = firstCall ? new Set(runtime.threads) : null
        const value = original(args, util)
        if (firstCall && before) {
          const message = String(found.name).slice(0, 40)
          // The VM starts the receiving threads synchronously inside the
          // broadcast primitive; remember which message each new thread received.
          for (const thread of runtime.threads) {
            if (!before.has(thread)) broadcastReceivers.set(thread, message)
          }
          const now = clock.now
          const film = lastFilm()
          if (showFilm && film) film.broadcasts = [...film.broadcasts, { message, t: now }].slice(-10)
          if (!broadcastRun) broadcastRun = { message, speakers: [], t0: now, saidAt: {} }
          // The opening line and “开场” must come from the same click thread, in that order.
          const said = saidForSecs.get(util.thread)
          if (message === '开场' && result.openingDelayMs === null && clickThreads.has(util.thread) && said !== undefined) {
            result.openingDelayMs = Math.round(now - said)
          }
        }
        return value
      })
    }

    wrap('control_stop', original => (args, util) => {
      const option = String(args?.STOP_OPTION ?? '').slice(0, 30)
      const film = lastFilm()
      // The finale stop must come from the cat's own thread that received "结尾":
      // a stop block on any other thread (the stage, the drum, a dance loop) is
      // not the ending, even if it fires first.
      if (showFilm && option && film && broadcastReceivers.get(util.thread) === '结尾' && util.target.getName() === CAT) {
        filmStopPending = true
        if (!film.stop) film.stop = { option, t: clock.now }
      }
      return original(args, util)
    })

    wrap('looks_nextcostume', original => (args, util) => {
      const value = original(args, util)
      const target = util.target
      if (!target.isStage) {
        const now = clock.now
        const film = lastFilm()
        if (showFilm && film) film.frames = [...film.frames, now].slice(-400)
        if (flagRun) {
          const name = target.getName()
          const prev = flagRun.frames[name]
          flagRun.frames[name] = prev
            ? { count: prev.count + 1, first: prev.first, last: now, end: costumeOf(target) }
            : { count: 1, first: now, last: now, end: costumeOf(target) }
        }
      }
      return value
    })

    wrap('looks_nextbackdrop', original => (args, util) => {
      const value = original(args, util)
      if (flagRun) {
        flagRun.switches.push(clock.now)
        const times = flagRun.switches
        const cycle = obs.cycleRuns.at(-1)
        if (cycle) {
          cycle.switches = times.length
          cycle.avgMs = times.length >= 2 ? (times[times.length - 1] - times[0]) / (times.length - 1) : null
        }
      }
      return value
    })

    for (const [opcode, sign] of [['motion_turnright', 1], ['motion_turnleft', -1]] as const) {
      wrap(opcode, original => (args, util) => {
        const degrees = Number(args?.DEGREES)
        const target = util.target
        if (!target.isStage && Number.isFinite(degrees)) {
          const name = target.getName()
          if (flagRun) flagRun.turns[name] = (flagRun.turns[name] ?? 0) + sign * degrees
          if (clickTurn?.has(name)) clickTurn.set(name, (clickTurn.get(name) ?? 0) + sign * degrees)
        }
        return original(args, util)
      })
    }

    wrap('motion_movesteps', original => (args, util) => {
      if (flagRun && !util.target.isStage && util.target.getName() === BUTTERFLY) result.butterflyMoves += 1
      return original(args, util)
    })

    /** Step the VM until every thread ends; false when the frame cap or the film tail cut it short. */
    async function runToEnd(maxFrames = MAX_FRAMES) {
      for (let steps = 1; steps <= maxFrames && runtime.threads.length > 0; steps++) {
        // Let block promises resolved by the clock settle before the next VM step.
        if (clock.advance() || steps % 30 === 0) await pause()
        runtime._step()
        const stop = lastFilm()?.stop
        if (showFilm && stop && clock.now > stop.t + FILM_TAIL_MS) {
          // Scratch treats an unknown STOP_OPTION in an imported archive as a no-op.
          const validStop = stop.option === 'all' || stop.option === 'this script' ||
            stop.option === 'other scripts in sprite' || stop.option === 'other scripts in stage'
          if (validStop && runtime.threads.length > 0) result.filmTailTruncated = true
          break
        }
        if (stopWhen?.(obs)) {
          vm.stopAll()
          settle()
          return true
        }
      }
      if (runtime.threads.length > 0) return false
      settle()
      return true
    }

    /** The lab's bookkeeping when the VM reports no active threads. */
    function settle() {
      const now = positions()
      if (clickTurn) {
        for (const [name, total] of clickTurn) obs.clickTurns[name] = [...(obs.clickTurns[name] ?? []), total].slice(-20)
        clickTurn = null
      }
      const film = lastFilm()
      if (filmStopPending && film) film.ended = true
      filmStopPending = false
      if (broadcastRun) {
        const { message, speakers, saidAt } = broadcastRun
        obs.broadcastRuns = [...obs.broadcastRuns, { message, speakers: [...speakers], saidAt: { ...saidAt }, backdrop: backdrop(), positions: now }].slice(-20)
        broadcastRun = null
      }
      if (flagRun) {
        const directions: Record<string, number> = {}
        for (const target of originals()) if (Number.isFinite(Number(target.direction))) directions[target.getName()] = Number(target.direction)
        const cycle = obs.cycleRuns.at(-1)
        if (cycle) { cycle.finished = true; cycle.stopped = false }
        const beat = obs.beatRuns.at(-1)
        if (beat) beat.finished = true
        obs.flagRuns = [...obs.flagRuns, { backdrop: backdrop(), stagePlays: flagRun.stagePlays, positions: now }].slice(-20)
        obs.speechRuns = [...obs.speechRuns, { speakers: [...flagRun.speakers], overlaps: flagRun.overlaps, positions: now }].slice(-20)
        obs.frameRuns = [...obs.frameRuns, { frames: summarizeFrames(flagRun.frames), positions: now, turns: { ...flagRun.turns }, directions }].slice(-20)
        flagRun = null
      }
      if (flagSeen) {
        const costumes: Record<string, string> = {}
        for (const target of originals()) costumes[target.getName()] = costumeOf(target)
        obs.positionsAfterRun = now
        obs.costumesAfterRun = costumes
      }
      clickedName = null
      clickThreads = new Set()
    }

    async function greenFlag(maxFrames = MAX_FRAMES) {
      vm.greenFlag()
      flagSeen = true
      flagRun = { stagePlays: 0, speakers: [], overlaps: 0, frames: {}, switches: [], beatT0: null, turns: {} }
      obs.cycleRuns = [...obs.cycleRuns, { switches: 0, avgMs: null, speech: [], finished: false, stopped: false }].slice(-20)
      obs.beatRuns = [...obs.beatRuns, { hits: [], finished: false }].slice(-20)
      if (showFilm) obs.filmRuns = [...obs.filmRuns, { broadcasts: [], frames: [], sounds: [], lines: [], stop: null, ended: false }].slice(-10)
      filmStopPending = false
      return runToEnd(maxFrames)
    }

    async function click(name: string) {
      const target = originals().find(t => t.getName() === name)
      if (!target) throw new Error(`请保留${name}，再检查。`)
      clickTurn = new Map([[name, 0]])
      clickedName = name
      clickThreads = new Set(runtime.startHats('event_whenthisspriteclicked', null, target) ?? [])
      return runToEnd()
    }

    const boat = () => originals()[0]
    async function press(key: BoatPress['key']) {
      const target = boat()
      if (!target) throw new Error('请保留小船，再检查。')
      const from = Math.round(Number(target.x))
      obs.keyPresses = [...obs.keyPresses, { key, x: from }].slice(-40)
      runtime.startHats('event_whenkeypressed', { KEY_OPTION: key })
      const finished = await runToEnd()
      const to = Math.round(Number(target.x))
      result.boatPresses.push({ key, from, to })
      result.boatX = to
      return finished
    }

    // Press left until the boat is back at (or past) the start, or a left press stops
    // bringing it closer; one check never presses more than MAX_BOAT_PRESSES keys.
    async function backLeft() {
      while (result.boatPresses.length < MAX_BOAT_PRESSES && (result.boatX ?? U3_BOAT_START_X) > U3_BOAT_START_X) {
        const before = result.boatX ?? U3_BOAT_START_X
        if (!await press('left arrow')) return false
        if ((result.boatX ?? before) >= before) break
      }
      return true
    }

    async function boatRoute() {
      // Each check starts from the green flag; the prediction resets once more between keys.
      const plans: BoatPlanAction[][] = [
        ['right arrow', 'flag', 'left arrow'],
        ['right arrow', 'right arrow', 'right arrow'],
        ['right arrow', 'left arrow'],
        ['left arrow'],
      ]
      if (!await greenFlag()) return false
      const plan = options.boatPlan ?? plans[stepIndex]
      if (plan) {
        for (const action of plan) {
          const done = action === 'flag' ? await greenFlag() : action === 'back-left' ? await backLeft() : await press(action)
          if (!done) return false
        }
        return true
      }
      // Patrol: drive out with the right key, then press left until the boat is back.
      if (!await press('right arrow')) return false
      return backLeft()
    }

    let finished: boolean
    if (lessonId === g2u3L01.id) {
      finished = await boatRoute()
    } else if (showFilm) {
      finished = await greenFlag(FILM_MAX_FRAMES)
    } else {
      finished = await greenFlag()
      const clickName = CLICK_TARGET[lessonId]
      if (finished && clickName) finished = await click(clickName)
    }
    result.reachedFrameCap = !finished
    return result
  } finally {
    clock.clear()
    vm.stopAll()
    vm.quit?.()
  }
}
