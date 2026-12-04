/**
 * RELEASE-105 G1 goal checks and judging.
 *
 * Checks read the real simulated event log/states. They are composed by lesson
 * data, so the same runtime judges scene order, entrances, subtitles,
 * coordinates, rotation, variables, clicks, collision and branches without a
 * per-lesson judge copy.
 */
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import type {
  StoryActorId,
  StoryCheck,
  StoryEvent,
  StoryJudgment,
  StoryLesson,
  StorySim,
  StoryStep,
  StoryVarValue,
} from './story-model'
import { simulateStory } from './story-runtime'

type Predicate = (event: StoryEvent, index: number) => boolean

export const eventsOf = (sim: StorySim, type: StoryEvent['type']) =>
  sim.events.filter((event) => event.type === type)

export const eventIndex = (sim: StorySim, predicate: Predicate) => sim.events.findIndex(predicate)

export function hasOrder(sim: StorySim, predicates: Predicate[]): boolean {
  let from = 0
  for (const predicate of predicates) {
    const index = sim.events.findIndex((event, i) => i >= from && predicate(event, i))
    if (index < 0) return false
    from = index + 1
  }
  return true
}

export function sceneSequence(sim: StorySim): string[] {
  return [
    String(sim.frames[0]?.state.scene ?? ''),
    ...eventsOf(sim, 'scene').map((event) => String(event.value)),
  ]
}

export const saidBy = (actor: StoryActorId): Predicate => (event) =>
  event.type === 'say' && event.actor === actor

export const saidLine = (lineId: string): Predicate => (event) =>
  event.type === 'say' && event.value === lineId

export const entered = (actor: StoryActorId, side?: string): Predicate => (event) =>
  event.type === 'enter' && event.actor === actor && (!side || event.value === side)

export const exited = (actor: StoryActorId, side?: string): Predicate => (event) =>
  event.type === 'exit' && event.actor === actor && (!side || event.value === side)

export const sceneIs = (scene: string): Predicate => (event) =>
  event.type === 'scene' && event.value === scene

export function finalScene(scene: string): StoryCheck {
  return check(`final_scene_${scene}`, `最后停在 ${scene}`, 'wrong_final_scene',
    `程序结束时背景应为“${scene}”。`,
    (sim) => sim.final.scene === scene)
}

export function check(
  id: string,
  label: string,
  failure: string,
  detail: string,
  test: (sim: StorySim) => boolean,
): StoryCheck {
  return { id, label, failure, detail, test }
}

export function atLeast(type: StoryEvent['type'], count: number, label = `${type} ≥ ${count}`): StoryCheck {
  return check(`count_${type}`, label, `too_few_${type}`, `还需要至少 ${count} 次“${label}”。`, (sim) =>
    eventsOf(sim, type).length >= count)
}

export function scenesInOrder(scenes: string[], failure = 'wrong_scene_order'): StoryCheck {
  return check(
    `scenes_${scenes.join('_')}`,
    `背景顺序：${scenes.join(' → ')}`,
    failure,
    `背景要按“${scenes.join(' → ')}”的顺序出现，先运行看看实际顺序。`,
    (sim) => {
      const actual = sceneSequence(sim).filter((scene, index, list) => index === 0 || scene !== list[index - 1])
      let cursor = 0
      for (const scene of actual) if (scene === scenes[cursor]) cursor += 1
      return cursor >= scenes.length
    },
  )
}

export function sceneAtStart(scene: string): StoryCheck {
  return check('scene_start', `开场背景是 ${scene}`, 'wrong_start_scene',
    `开场背景应为“${scene}”，不要一开始就切到结尾背景。`,
    (sim) => {
      if (sim.frames[0]?.state.scene !== scene) return false
      const moveIndex = sim.events.findIndex((event) => event.type === 'move')
      if (moveIndex < 0) return sim.final.scene === scene
      // At the moment the first move happens, the story must still be in the
      // opening scene; an immediate switch would already have changed it.
      return sim.frames[Math.min(moveIndex + 1, sim.frames.length - 1)]?.state.scene === scene
    })
}

export function sceneAfterLastMove(scene: string): StoryCheck {
  return check('scene_after_move', `走动后切到 ${scene}`, 'scene_not_after_move',
    `转场要放在走动之后；最后一处背景应为“${scene}”。`,
    (sim) => {
      const moves = sim.events.filter((event) => event.type === 'move')
      const switches = sim.events.filter((event) => event.type === 'scene' && event.value === scene)
      const lastMove = moves[moves.length - 1]
      const lastSwitch = switches[switches.length - 1]
      return Boolean(lastMove && lastSwitch && lastSwitch.t >= lastMove.t)
    })
}

export function dialogueOrder(actor: StoryActorId, lineId: string): StoryCheck {
  return check(`said_${actor}_${lineId}`, `${actor} 说 ${lineId}`, 'wrong_dialogue',
    `让 ${actor} 在正确的顺序说出“${lineId}”。`,
    (sim) => sim.events.some((event) => event.type === 'say' && event.actor === actor && event.value === lineId))
}

export function enterBeforeSayBeforeExit(actor: StoryActorId, sideIn?: string, sideOut?: string): StoryCheck {
  return check('enter_say_exit', `${actor} 先出场、再说话、最后退场`, 'wrong_enter_exit_order',
    '正确顺序是：先从舞台边上场，再打招呼，最后从另一侧退场。',
    (sim) => hasOrder(sim, [entered(actor, sideIn), saidBy(actor), exited(actor, sideOut)]))
}

export function subtitleBeforeFirstSay(): StoryCheck {
  return check('subtitle_first', '字幕在对白之前出现', 'subtitle_after_dialogue',
    '片头字幕要先出现，再让角色说话。',
    (sim) => {
      const subtitle = eventIndex(sim, (event) => event.type === 'subtitle')
      const say = eventIndex(sim, (event) => event.type === 'say')
      return subtitle >= 0 && (say < 0 || subtitle < say)
    })
}

export function subtitleThenNarration(): StoryCheck {
  return check('subtitle_then_narration', '先字幕，再旁白', 'narration_order',
    '先显示片头字幕，剧情开始后再用旁白补充。',
    (sim) => hasOrder(sim, [(event) => event.type === 'subtitle', (event) => event.type === 'narrate']))
}

export function fourPartStory(firstScene: string, secondScene: string): StoryCheck {
  return check('four_part', '开场 → 相遇 → 冲突 → 结尾', 'incomplete_story',
    '故事要完整：开场、相遇、冲突、结尾四部分都要真的运行出来。',
    (sim) => {
      const order = hasOrder(sim, [
        saidBy('fox'),
        saidBy('rabbit'),
        (event) => event.type === 'scene' && event.value === secondScene,
        (event) => event.type === 'say' || event.type === 'announce',
      ])
      return order && sceneSequence(sim)[0] === firstScene
    })
}

export function finalPosition(actor: StoryActorId, x: number, y = 0, tolerance = 8): StoryCheck {
  return check(`final_${actor}_${x}_${y}`, `${actor} 到达 (${x}, ${y})`, 'wrong_position',
    `最后 ${actor} 应停在 (${x}, ${y}) 附近。`,
    (sim) => {
      const state = sim.final.actors[actor]
      return Boolean(state && Math.abs(state.x - x) <= tolerance && Math.abs(state.y - y) <= tolerance)
    })
}

export function passesPoints(
  actor: StoryActorId,
  points: Array<[number, number]>,
  tolerance = 8,
  failure = 'wrong_path',
  detail = '按顺序经过每个目标点，别跳步也别人走错方向。',
): StoryCheck {
  return check(`path_${actor}`, `沿路线经过 ${points.map((point) => point.join(',')).join(' → ')}`,
    failure, detail,
    (sim) => {
      let from = 0
      for (const [x, y] of points) {
        const index = sim.frames.findIndex((frame, i) => i >= from && (() => {
          const state = frame.state.actors[actor]
          return Boolean(state && Math.abs(state.x - x) <= tolerance && Math.abs(state.y - y) <= tolerance)
        })())
        if (index < 0) return false
        from = index + 1
      }
      return true
    })
}

export function finalHeading(actor: StoryActorId, degrees: number): StoryCheck {
  return check(`heading_${actor}_${degrees}`, `${actor} 最后面向 ${degrees}°`, 'wrong_final_heading',
    `转完一圈后要回到起始朝向 ${degrees}°。`,
    (sim) => {
      const rotation = sim.final.actors[actor]?.rotation
      if (rotation === undefined) return false
      return Math.abs(((rotation - degrees + 540) % 360) - 180) <= 1
    })
}

export function rotationSequence(actor: StoryActorId, values: number[]): StoryCheck {
  return check('rotation_sequence', `依次面向 ${values.join('° → ')}°`, 'wrong_rotation',
    '按路线依次转向；每个方向都要在舞台上真的执行。',
    (sim) => {
      const turns = sim.events.filter((event) => event.type === 'turn' && event.actor === actor)
      let cursor = 0
      for (const turn of turns) {
        if (Number(turn.value) === values[cursor]) cursor += 1
        if (cursor >= values.length) return true
      }
      return false
    })
}

export function speedDifference(slow: StoryActorId, fast: StoryActorId): StoryCheck {
  return check('speed_difference', `${fast} 比 ${slow} 走得快`, 'same_speed',
    '给两位角色设置不同速度，再同时出发，比较谁先到。',
    (sim) => {
      const moved = (actor: StoryActorId) =>
        sim.events.some((event) => event.type === 'move' && event.actor === actor)
      const slowSpeed = sim.final.actors[slow]?.speed ?? 0
      const fastSpeed = sim.final.actors[fast]?.speed ?? 0
      return moved(slow) && moved(fast) && fastSpeed > slowSpeed
    })
}

export function sameTimeDoubleDisplacement(fast: StoryActorId, slow: StoryActorId, steps = 40): StoryCheck {
  return check('same_distance_double_speed', `${fast} 用一半时间走完同样的 ${steps} 步`, 'wrong_displacement_ratio',
    '两位角色要走同样的步数；速度 4 的角色用时应是速度 2 的一半，同一时间里位移才是两倍。',
    (sim) => {
      const moveOf = (actor: StoryActorId) => sim.events.find((event) => event.type === 'move' && event.actor === actor)
      const fastMove = moveOf(fast)
      const slowMove = moveOf(slow)
      if (!fastMove?.from || !fastMove.to || !slowMove?.from || !slowMove.to) return false
      const distanceOf = (event: StoryEvent) => Math.hypot(event.to!.x - event.from!.x, event.to!.y - event.from!.y)
      const speedOf = (actor: StoryActorId) => sim.final.actors[actor]?.speed ?? 0
      const fastSpeed = speedOf(fast)
      const slowSpeed = speedOf(slow)
      if (fastSpeed <= 0 || slowSpeed <= 0) return false
      const fastMs = (distanceOf(fastMove) / fastSpeed) * 20
      const slowMs = (distanceOf(slowMove) / slowSpeed) * 20
      return distanceOf(fastMove) >= steps - 1
        && Math.abs(distanceOf(fastMove) - distanceOf(slowMove)) <= 2
        && Math.abs(fastMs * 2 - slowMs) <= 12
    })
}

export function clickedProp(target: string): StoryCheck {
  return check('clicked_target', `点击了 ${target}`, 'not_clicked',
    `这次要真的点击舞台上的 ${target}，程序才会触发。`,
    (sim) => sim.events.some((event) => event.type === 'click' && event.value === target && event.value !== '__missing__'))
}

export function variableIs(name: string, value: StoryVarValue): StoryCheck {
  return check(`var_${name}`, `${name} = ${String(value)}`, 'wrong_variable',
    `把变量 ${name} 设为 ${String(value)} 后再运行。`,
    (sim) => sim.final.variables[name] === value)
}

export function scoreAtLeast(value: number): StoryCheck {
  return check('score', `分数至少 ${value}`, 'score_not_enough',
    `分数要真的加到 ${value}；每颗星星只能收集一次。`,
    (sim) => Number(sim.final.variables.score ?? 0) >= value)
}

export function doorOpenedAfterKey(): StoryCheck {
  return check('key_then_door', '先拿钥匙，再开门', 'door_before_key',
    '要先走到钥匙旁拿钥匙，再用钥匙开门。',
    (sim) => hasOrder(sim, [(event) => event.type === 'key', (event) => event.type === 'door']))
}

export function branchTaken(condition: string, branch: 'then' | 'else'): StoryCheck {
  return check(`branch_${condition}_${branch}`, `走进“${branch === 'then' ? '就' : '否则'}”分支`, 'branch_not_taken',
    `条件“${condition}”这次应走${branch === 'then' ? '“就”' : '“否则”'}分支。`,
    (sim) => sim.events.some((event) => event.type === 'branch' && event.value === condition && event.text === branch))
}

export function collisionStopped(): StoryCheck {
  return check('collision_stop', '碰到障碍后真的停下', 'did_not_stop',
    '碰到障碍后速度要变成 0，不能再继续穿过去。',
    (sim) => {
      const collide = sim.events.find((event) => event.type === 'collide')
      if (!collide) return false
      const laterMoves = sim.events.filter((event) => event.type === 'move' && event.t > collide.t)
      return laterMoves.length === 0 && sim.final.actors[collide.actor ?? 'fox']?.speed === 0
    })
}

export function chestOpenedOnce(): StoryCheck {
  return check('chest_once', '宝箱只打开一次', 'chest_reopened',
    '宝箱第一次点击后应保持打开，再点不能重复触发。',
    (sim) => eventsOf(sim, 'chest').length === 1 && eventsOf(sim, 'chest_again').length === 0)
}

export function announcement(lineId: string): StoryCheck {
  return check('announcement', `播报“${lineId}”`, 'no_announcement',
    `结尾要真的播报“${lineId}”。`,
    (sim) => sim.events.some((event) => event.type === 'announce' && event.value === lineId))
}

export function announcementBeforeFirstMove(lineId: string): StoryCheck {
  return check('announce_before_move', `出发前先播报“${lineId}”`, 'start_announcement_missing',
    '比赛开始时先播报出发口令，再让角色移动。',
    (sim) => hasOrder(sim, [
      (event) => event.type === 'announce' && event.value === lineId,
      (event) => event.type === 'move',
    ]))
}

export function announcementAfterLastMove(lineId: string): StoryCheck {
  return check('announce_after_move', `到达终点后再播报“${lineId}”`, 'result_before_finish',
    '要等角色真的到达终点，最后才播报比赛结果。',
    (sim) => {
      const announceIndex = sim.events.findIndex((event) => event.type === 'announce' && event.value === lineId)
      const lastMove = sim.events.map((event) => event.type).lastIndexOf('move')
      return announceIndex >= 0 && lastMove >= 0 && announceIndex > lastMove
    })
}

export function waitedAtLeast(ms: number): StoryCheck {
  return check('waited_at_least', `至少等待 ${ms} 毫秒`, 'wait_not_long_enough',
    `把计时等待调到 ${ms} 毫秒以上，让比赛真的经过一段时间。`,
    (sim) => sim.events.some((event) => event.type === 'wait' && Number(event.value) >= ms))
}

export function reachedAtLeastX(actor: StoryActorId, x: number): StoryCheck {
  return check(`reached_x_${x}`, `${actor} 跑到 x ≥ ${x}`, 'not_at_finish',
    `让 ${actor} 真的跑到终点线 x = ${x} 附近再播报结果。`,
    (sim) => (sim.final.actors[actor]?.x ?? -Infinity) >= x)
}

/** RELEASE-105 G1-U4: the storyboard caption must appear before its backdrop. */
export function subtitleBeforeScene(scene: string): StoryCheck {
  return check(`subtitle_before_${scene}`, `进入 ${scene} 前先出现分镜字幕`, 'caption_after_scene',
    `把这一场的分镜字幕放在切换“${scene}”之前。`,
    (sim) => {
      const sceneIndex = sim.events.findIndex((event) => event.type === 'scene' && event.value === scene)
      if (sceneIndex < 0) return false
      return sim.events.slice(0, sceneIndex).some((event) => event.type === 'subtitle')
    })
}

/** Dialogue lines must be spoken in the planned order, by any assigned actor. */
export function linesInOrder(lineIds: string[]): StoryCheck {
  return check(`lines_${lineIds.join('_')}`, `台词顺序：${lineIds.join(' → ')}`, 'wrong_line_order',
    `按“${lineIds.join(' → ')}”的顺序说台词，别让后面的句子先出现。`,
    (sim) => {
      let from = 0
      for (const line of lineIds) {
        const index = sim.events.findIndex((event, i) => i >= from && event.type === 'say' && event.value === line)
        if (index < 0) return false
        from = index + 1
      }
      return true
    })
}

/**
 * OPS-078: caption lines must appear in the planned order, across
 * subtitle / narrate / say events. `linesInOrder` only matches say events;
 * a subtitle or a narration carrying the right text is a different event
 * type, so the type must be matched as well as the line id.
 */
export function captionLinesInOrder(steps: Array<{ type: 'subtitle' | 'narrate' | 'say'; line: string }>): StoryCheck {
  return check(`caption_lines_${steps.map((step) => step.line).join('_')}`,
    `台词顺序：${steps.map((step) => step.line).join(' → ')}`, 'wrong_caption_line_order',
    '按字幕、旁白、对白的顺序，用规定的台词，别让后面的句子先出现。',
    (sim) => hasOrder(sim, steps.map((step) => (event) => event.type === step.type && event.value === step.line)))
}

/** A subtitle event must carry exactly this line (accessibility caption). */
export function subtitleLine(lineId: string, text = lineId): StoryCheck {
  return check(`subtitle_line_${lineId}`, `说明字幕“${text}”`, 'missing_subtitle_line',
    `加一句说明字幕“${text}”，说清楚画面里在发生什么。`,
    (sim) => sim.events.some((event) => event.type === 'subtitle' && event.value === lineId))
}

/** An actor really moved or was placed somewhere new. */
export function actorMoved(actor: StoryActorId): StoryCheck {
  return check(`moved_${actor}`, `${actor} 完成了一个动作`, 'actor_not_moved',
    `给 ${actor} 分配一个移动任务，让它真的在舞台上动起来。`,
    (sim) => sim.events.some((event) =>
      (event.type === 'move' || event.type === 'set') && event.actor === actor
      && (!event.from || !event.to || event.from.x !== event.to.x || event.from.y !== event.to.y)))
}

export function raceWonBy(actor: StoryActorId, finishX: number): StoryCheck {
  return check(`race_${actor}`, `${actor} 先到终点`, 'wrong_race_winner',
    '按速度和计时比较到达终点的先后，检查谁真的先到。',
    (sim) => {
      const arrival = (id: StoryActorId) => {
        const frame = sim.frames.find((item) => (item.state.actors[id]?.x ?? -Infinity) >= finishX)
        return frame?.t ?? Infinity
      }
      const actorTime = arrival(actor)
      if (!Number.isFinite(actorTime)) return false
      return Object.keys(sim.final.actors)
        .filter((id) => id !== actor)
        .every((id) => actorTime < arrival(id as StoryActorId))
    })
}

export function extension(checkToUse: StoryCheck): StoryCheck {
  return checkToUse
}

export function judgeStory(
  lesson: StoryLesson,
  step: StoryStep,
  program: ProgramBlock[],
  options: { clicked?: string | null; clicks?: string[] } = {},
): StoryJudgment {
  const sim = simulateStory(lesson, step, program, options)
  const results = step.goal.checks.map((item) => {
    let passed = false
    try {
      passed = item.test(sim)
    } catch {
      passed = false
    }
    return { item, passed }
  })
  const firstFailure = results.find((result) => !result.passed)
  const extensionResult = step.goal.extension
    ? (() => {
        try {
          return step.goal.extension!.test(sim)
        } catch {
          return false
        }
      })()
    : true
  const requiredClicks = Math.max(1, step.requiredClicks ?? 1)
  const clickMissing = sim.requiresClick && sim.clicks.length < requiredClicks
  const runPassed = !clickMissing && sim.runtimeErrors.length === 0 && sim.events.some((event) => event.type !== 'click')
  const goalPassed = results.every((result) => result.passed)
  const passed = runPassed && goalPassed && extensionResult
  const failure = clickMissing
    ? 'not_clicked'
    : !runPassed
      ? sim.runtimeErrors[0] ?? 'no_run'
      : firstFailure?.item.failure ?? (!extensionResult ? 'no_extension' : null)
  const message = clickMissing
    ? requiredClicks > 1
      ? `这次要真的点击舞台上的按钮 ${requiredClicks} 次，程序才会开始切换。`
      : '这次要真的点击舞台上的宝箱/按钮，程序才会开始。'
    : !runPassed
      ? '程序还没有产生可观察的舞台结果。'
      : firstFailure
        ? firstFailure.item.detail
        : !extensionResult
          ? `再加一步创意拓展：${lesson.extension}`
          : `通过：${step.goalText}`
  return {
    passed,
    extensionPassed: extensionResult,
    failure,
    message,
    sim,
    layers: [
      {
        id: 'run',
        label: '程序真的运行',
        passed: runPassed,
        detail: clickMissing ? '还没有点击触发' : runPassed ? `产生 ${sim.events.length} 个舞台事件` : '没有可观察结果',
      },
      {
        id: 'goal',
        label: '任务目标',
        passed: goalPassed,
        detail: firstFailure ? firstFailure.item.detail : step.goalText,
      },
      {
        id: 'extension',
        label: '创意拓展',
        passed: extensionResult,
        detail: step.goal.extension ? (extensionResult ? '拓展已出现' : lesson.extension) : '本关不要求拓展',
      },
    ],
  }
}
