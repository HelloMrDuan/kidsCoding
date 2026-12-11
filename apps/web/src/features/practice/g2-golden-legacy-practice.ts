/**
 * OPS-088：G2 旧 scratch-g2 实验台练习迁移到 golden 工作台后的真实 VM 判定会话。
 *
 * 不新增判定：每次“检查任务”都用课堂同一个真实 VM 观测器跑一遍作品
 * （`observeLegacyG2` / `observeParkFriends` / `observeCatCostumes`），再按旧实验台
 * 的口径把本次观测累积进同一份 `G2Observations`，最后原样交给
 * `G2_PRACTICE_CHECKS`（单元项目交给课堂 `evaluateG2Lesson(...).create`，与旧
 * 运行器的退回口径相同）。
 *
 * 旧实验台在同一次载入里持续记录每次绿旗、点击和按键，只在作品重新载入时清空；
 * 这里一个会话对应“一位学习者的一份已载入作品”：作品装进 GUI（首载、重试、
 * 重挂载、导入）时清空，学习身份变化时整个会话重建。因此“先向左再向右”
 * “至少两次完整广播”等需要前后对比的条件仍然要真的检查多次才成立。
 *
 * 候选与正式提交（#656 复审 P1-01）：`judge` 只算出候选累计结果，不改会话；
 * 编辑器在 #650 的提交点正式接受本次判定后调用返回的 `commit`，候选才成为
 * 会话历史。被拒收的判定（作品或运行变了、身份失效、保存失败、会话已重建）
 * 不会被提交，也就进不了下一次检查。
 *
 * 例外：键盘课（G2-U3-L01）每次检查都从绿旗重新开始，按练习目标原文规定的按键
 * 顺序按真实方向键积木，只看本次检查的按键记录与小船的实时 x。
 */
import {
  emptyG2Observations,
  evaluateG2Lesson,
  type G2Observations,
} from '@/content/curriculum/g2-u1-scratch-lessons'
import { observeCatCostumes } from '@/features/lessons/golden-scratch/cat-costumes-runtime'
import { observeLegacyG2, type BoatPlanAction } from '@/features/lessons/golden-scratch/legacy-g2-runtime'
import { observeParkFriends, type ParkFriendsObservation } from '@/features/lessons/golden-scratch/park-friends-runtime'
import type { CourseJudgment } from '@/features/lessons/golden-scratch/scratch-course-editor'

import { isG2LegacyGoldenPracticeLesson, type G2LegacyGoldenPracticeLesson } from './g2-golden-lessons'
import { practiceCheckFor } from './g2-practice-checks'

const KEYBOARD_LESSON = 'G2-U3-L01'
const FILM_LESSON = 'G2-U2-L06'

/**
 * 键盘课练习的按键顺序，逐字对应练习目标原文：
 * - basic：先点绿旗回到 x 0，按 3 次右方向键，再按 1 次左方向键；
 * - advanced / creative：先按 2 次右键，再按左键直到小船回到起点（或某一下不再靠近起点）。
 * 步数、终点和按键次数仍由 `G2_PRACTICE_CHECKS` 读真实 VM 结果判定。
 */
export const G2_KEYBOARD_PRACTICE_PLANS: Record<string, readonly BoatPlanAction[]> = {
  'G2-U3-L01/basic': ['right arrow', 'right arrow', 'right arrow', 'left arrow'],
  'G2-U3-L01/advanced': ['right arrow', 'right arrow', 'back-left'],
  'G2-U3-L01/creative': ['right arrow', 'right arrow', 'back-left'],
}

/** 与课堂 golden 判定相同的运行时限提示。 */
export const G2_PRACTICE_INCOMPLETE_RUN = '这次检查到了运行时限。请检查循环和等待时间，再检查任务。'

/**
 * G2-U1-L01 公园课的观测映射：`observeParkFriends` 的每个字段都来自同一次真实 VM 运行。
 * golden 工作台没有旧实验台的“移动舞台”按钮，`stageMoveRejected` 改为由 VM 确认
 * 舞台没有 x/y 坐标、舞台积木里也没有任何运动积木。
 */
export function parkFriendsAsG2Observations(run: ParkFriendsObservation): G2Observations {
  const obs = emptyG2Observations()
  if (run.catLine !== null) {
    obs.clickedSpeakers.push('小橘猫')
    obs.lastSaid['小橘猫'] = run.catLine
  }
  if (run.birdLine !== null) {
    obs.clickedSpeakers.push('小鸟')
    obs.lastSaid['小鸟'] = run.birdLine
  }
  if (run.birdPosition) obs.positionsAfterRun = { 小鸟: run.birdPosition }
  obs.stageMoveRejected = !run.stageHasPosition && run.stageMotionOpcodes.length === 0
  return obs
}

const tail = <T>(items: T[], max: number) => items.slice(-max)

function appendPerSprite(prev: Record<string, string[]>, next: Record<string, string[]>): Record<string, string[]>
function appendPerSprite(prev: Record<string, number[]>, next: Record<string, number[]>): Record<string, number[]>
function appendPerSprite(prev: Record<string, unknown[]>, next: Record<string, unknown[]>) {
  const merged: Record<string, unknown[]> = { ...prev }
  for (const [name, items] of Object.entries(next)) merged[name] = tail([...(merged[name] ?? []), ...items], 20)
  return merged
}

/**
 * 按旧实验台（scratch-g2-lab）的累积口径合并两次真实运行的观测：
 * 运行记录追加（同样的条数上限）；最近一次运行的位置、造型和台词覆盖旧值；
 * 每个角色单次点击的最多换装次数取最大；首次点击造型变化只记第一次；
 * 舞台拒绝移动 / 换装一旦被 VM 确认就保持。
 */
export function mergeG2Observations(prev: G2Observations, next: G2Observations): G2Observations {
  const clickCostumeChanges = { ...prev.clickCostumeChanges }
  for (const [name, count] of Object.entries(next.clickCostumeChanges)) {
    clickCostumeChanges[name] = Math.max(clickCostumeChanges[name] ?? 0, count)
  }
  const firstClickTransition = { ...prev.firstClickTransition }
  for (const [name, transition] of Object.entries(next.firstClickTransition)) {
    if (!firstClickTransition[name]) firstClickTransition[name] = transition
  }
  return {
    clickedSpeakers: [...prev.clickedSpeakers, ...next.clickedSpeakers.filter(name => !prev.clickedSpeakers.includes(name))],
    stageMoveRejected: prev.stageMoveRejected || next.stageMoveRejected,
    positionsAfterRun: next.positionsAfterRun ?? prev.positionsAfterRun,
    lastSaid: { ...prev.lastSaid, ...next.lastSaid },
    costumesAfterRun: next.costumesAfterRun ?? prev.costumesAfterRun,
    clickCostumeChanges,
    firstClickTransition,
    stageCostumeRejected: prev.stageCostumeRejected || next.stageCostumeRejected,
    flagRuns: tail([...prev.flagRuns, ...next.flagRuns], 20),
    clickSounds: appendPerSprite(prev.clickSounds, next.clickSounds),
    clickTurns: appendPerSprite(prev.clickTurns, next.clickTurns),
    broadcastRuns: tail([...prev.broadcastRuns, ...next.broadcastRuns], 20),
    speechRuns: tail([...prev.speechRuns, ...next.speechRuns], 20),
    soundCostumes: tail([...prev.soundCostumes, ...next.soundCostumes], 20),
    frameRuns: tail([...prev.frameRuns, ...next.frameRuns], 20),
    cycleRuns: tail([...prev.cycleRuns, ...next.cycleRuns], 20),
    beatRuns: tail([...prev.beatRuns, ...next.beatRuns], 20),
    filmRuns: tail([...prev.filmRuns, ...next.filmRuns], 10),
    keyPresses: tail([...prev.keyPresses, ...next.keyPresses], 40),
  }
}

type OneRun = { observations: G2Observations; boatX: number | null; reachedFrameCap: boolean }

/** One real VM run of the learner's archive with the classroom observer of that lesson. */
async function observeOnce(lessonId: G2LegacyGoldenPracticeLesson, exerciseId: string, bytes: ArrayBuffer): Promise<OneRun> {
  if (lessonId === 'G2-U1-L01') {
    const run = await observeParkFriends(bytes)
    return { observations: parkFriendsAsG2Observations(run), boatX: null, reachedFrameCap: run.reachedFrameCap }
  }
  if (lessonId === 'G2-U1-L02') {
    const run = await observeCatCostumes(bytes)
    return { observations: run.observations, boatX: null, reachedFrameCap: run.reachedFrameCap }
  }
  const boatPlan = lessonId === KEYBOARD_LESSON ? G2_KEYBOARD_PRACTICE_PLANS[exerciseId] : undefined
  const run = await observeLegacyG2(bytes, lessonId, 0, undefined, boatPlan ? { boatPlan } : {})
  return { observations: run.observations, boatX: run.boatX ?? null, reachedFrameCap: run.reachedFrameCap }
}

function keyLog(obs: G2Observations, boatX: number | null) {
  const keys = obs.keyPresses.map(p => (p.key === 'right arrow' ? '右' : '左')).join('、')
  const end = boatX === null ? '没有读到小船的位置' : `小船最后停在 x ${Math.round(boatX)}`
  return keys ? `这次检查按了 ${obs.keyPresses.length} 次方向键（${keys}），${end}。` : `这次检查没有按到方向键，${end}。`
}

export type G2LegacyPracticeTarget = {
  /** Practice exercise id (`G2-U1-L04/basic`) or unit project id (`G2-U1/project`). */
  exerciseId: string
  lessonId: string
  goal: string
  project: boolean
}

export type G2LegacyPracticeSession = {
  /**
   * Judges one real VM run against the observations already accepted in this
   * session. Nothing in the session changes here: the merged observations are a
   * candidate, and they become the session's history only when the editor
   * accepts this judgment and calls the returned `commit`. A judgment the editor
   * rejects (identity or work changed, save failed, a newer session started) is
   * simply never committed and cannot reach a later check.
   */
  judge(bytes: ArrayBuffer): Promise<CourseJudgment>
  /** Drops every accepted observation; a judgment started before this can no longer commit. */
  reset(): void
  /** Real VM runs accepted in this session (capped and rejected runs are not counted). */
  runs(): number
}

/** 会话已重建（作品重新载入、导入或身份变化）时，进行中的旧判定只返回这句话，不落账。 */
export const G2_PRACTICE_SESSION_RESET = '作品已重新载入，这次运行不计入。请用当前作品再检查一次。'

/**
 * 影片课（G2-U2-L06）触达帧上限的唯一有效例外：本次运行的最后一段影片里，
 * 小橘猫收到“结尾”广播后真的执行了停止积木（`filmRuns[-1].stop`）。之后运行器
 * 再看一段尾巴以发现仍在跑的循环，所以会在尾巴处截断而触达上限。
 * 影片没有放到结尾就用完帧数的运行不属于例外，与普通课一样按运行时限处理。
 */
export function filmEndedBeforeCap(observations: G2Observations): boolean {
  const film = observations.filmRuns.at(-1)
  return !!film && film.stop !== null
}

/**
 * A judging session for one loaded work of one learner. Returns null when the
 * lesson has not moved to the golden workbench or the exercise has no registered
 * real-VM check. The runner creates a new session per owner and calls `reset`
 * whenever the editor loads a work into the GUI.
 */
export function createG2LegacyPracticeSession(target: G2LegacyPracticeTarget): G2LegacyPracticeSession | null {
  const { exerciseId, lessonId, goal, project } = target
  if (!isG2LegacyGoldenPracticeLesson(lessonId)) return null
  const check = project ? null : practiceCheckFor(exerciseId)
  if (!project && !check) return null
  const keyboard = lessonId === KEYBOARD_LESSON

  // Accepted history only. `generation` changes on every reset, so a judgment
  // computed against an older history can never be written over a newer one.
  let observations = emptyG2Observations()
  let runs = 0
  let generation = 0

  const passed = (obs: G2Observations, boatX: number | null) => project
    ? !!evaluateG2Lesson(lessonId, obs, boatX ?? undefined)?.create
    : !!check?.(obs, boatX)

  return {
    runs: () => runs,
    reset() {
      generation += 1
      observations = emptyG2Observations()
      runs = 0
    },
    async judge(bytes) {
      const startedIn = generation
      const base = observations
      const baseRuns = runs
      const run = await observeOnce(lessonId, exerciseId, bytes)
      // The work was reloaded while the VM ran: this run belongs to the old work.
      if (generation !== startedIn) return { passed: false, detail: G2_PRACTICE_SESSION_RESET }
      const filmException = lessonId === FILM_LESSON && filmEndedBeforeCap(run.observations)
      if (run.reachedFrameCap && !filmException) return { passed: false, detail: G2_PRACTICE_INCOMPLETE_RUN }

      const candidateRuns = baseRuns + 1
      const judged = keyboard ? run.observations : mergeG2Observations(base, run.observations)
      // Accept only onto the exact history this judgment was computed from.
      const commit = () => {
        if (generation !== startedIn || observations !== base || runs !== baseRuns) return
        observations = judged
        runs = candidateRuns
      }
      if (passed(judged, run.boatX)) {
        return {
          passed: true,
          detail: project
            ? '真实 Scratch VM 的运行结果达到了这个项目能自动确认的验收条件。'
            : '真实 Scratch VM 的运行结果达到了这道练习的目标。',
          commit,
        }
      }
      const evidence = keyboard
        ? keyLog(judged, run.boatX)
        : `本次练习已累计 ${candidateRuns} 次真实运行；需要前后对比的目标，要按目标改好后再检查一次。`
      return { passed: false, detail: `还没有达到目标：${goal} ${evidence}`, commit }
    },
  }
}
