/**
 * RELEASE-105 G1 story runtime (pure, no React/DOM).
 *
 * A student program is simulated into a timed event log. The stage animates
 * the frames; judging reads the same event log. Nothing here plays a preseen
 * answer: positions, scenes, dialogue, variables, collision and branch choice
 * all come from the blocks the child assembled.
 */
import { sanitizeProgram, type ProgramBlock } from '@/features/lessons/blockly/program-tree'

import {
  cloneStoryState,
  emptyStoryState,
  type StoryActorId,
  type StoryEvent,
  type StoryFrame,
  type StoryLesson,
  type StorySceneId,
  type StorySim,
  type StoryState,
  type StoryStep,
  type StoryVarValue,
} from './story-model'

const KNOWN_BLOCKS = new Set([
  'when_start',
  'when_clicked',
  'say_line',
  'switch_character',
  'repeat_times',
  'repeat_twice',
  'story_switch_scene',
  'story_enter',
  'story_exit',
  'story_subtitle',
  'story_narrate',
  'story_set_x',
  'story_change_x',
  'story_set_y',
  'story_change_y',
  'story_set_rotation',
  'story_turn',
  'story_set_speed',
  'story_move_forward',
  'story_wait',
  'story_parallel',
  'story_if',
  'story_set_var',
  'story_change_var',
  'story_pick_star',
  'story_pick_key',
  'story_open_door',
  'story_announce',
  'story_apply_scene_mode',
  'story_open_chest',
])

const MAX_BLOCKS = 80
const MAX_STEPS = 400
const PICKUP_RADIUS = 18

type Op = {
  t: number
  event: StoryEvent
  apply: (state: StoryState) => void
}

type Ctx = {
  lesson: StoryLesson
  step: StoryStep
  ops: Op[]
  clock: { t: number }
  actor: StoryActorId
  state: StoryState
  errors: string[]
  actorOrder: StoryActorId[]
  opsLimitHit: boolean
}

function field(block: ProgramBlock, name: string): string | undefined {
  const value = block.fields?.[name]
  return value === undefined ? undefined : String(value)
}

function numberField(block: ProgramBlock, name: string): number {
  return Number(field(block, name) ?? 0) || 0
}

function lineText(step: StoryStep, block: ProgramBlock): string | undefined {
  return step.sayChoices.find((choice) => choice.id === block.line)?.text
}

function addOp(ctx: Ctx, duration: number, event: StoryEvent, apply: (state: StoryState) => void) {
  const t = ctx.clock.t + duration
  ctx.clock.t = t
  const op: Op = { t, event: { ...event, t }, apply }
  ctx.ops.push(op)
  // Keep the planning state in lockstep with replay so later branches and
  // collision checks see exactly the state a child sees on stage.
  apply(ctx.state)
  if (ctx.ops.length > MAX_STEPS) ctx.opsLimitHit = true
}

function currentActor(ctx: Ctx) {
  return ctx.state.actors[ctx.actor]
}

function distance(ax: number, ay: number, bx: number, by: number) {
  return Math.hypot(ax - bx, ay - by)
}

function nearestProp(ctx: Ctx, kind: string) {
  const actor = currentActor(ctx)
  return ctx.lesson.props
    .filter((prop) => prop.kind === kind && !ctx.state.collected.includes(prop.id))
    .filter((prop) => !prop.scene || prop.scene === ctx.state.scene)
    .map((prop) => ({ prop, d: distance(actor.x, actor.y, prop.x, prop.y) }))
    .sort((a, b) => a.d - b.d)[0]
}

function conditionHolds(ctx: Ctx, condition: string): boolean {
  const vars = ctx.state.variables
  switch (condition) {
    case 'has_key':
      return vars.hasKey === true
    case 'score_3':
      return Number(vars.score ?? 0) >= 3
    case 'collided':
      return ctx.state.collided
    case 'choice_river':
      return vars.choice === 'river'
    case 'scene_night':
      return ctx.state.scene === 'night_forest'
    case 'clicked':
      return ctx.state.clicked !== null
    default:
      return false
  }
}

function parseVarValue(raw: string | undefined): StoryVarValue {
  if (raw === 'true') return true
  if (raw === 'false') return false
  const n = Number(raw)
  return raw !== undefined && raw !== '' && Number.isFinite(n) ? n : (raw ?? '')
}

function executeSequence(blocks: ProgramBlock[], ctx: Ctx, depth: number): void {
  if (depth > 3) {
    ctx.errors.push('too_deep')
    return
  }
  for (const block of blocks) {
    if (ctx.opsLimitHit) return
    executeBlock(block, ctx, depth)
  }
}

function executeBlock(block: ProgramBlock, ctx: Ctx, depth: number): void {
  const actor = currentActor(ctx)
  switch (block.type) {
    case 'when_start':
    case 'when_clicked':
    case 'repeat_twice':
      return
    case 'repeat_times': {
      const times = Math.max(0, Math.min(8, Number(block.times) || 2))
      for (let i = 0; i < times; i += 1) {
        executeSequence(block.body ?? [], ctx, depth + 1)
        if (ctx.opsLimitHit) return
      }
      return
    }
    case 'say_line': {
      const text = lineText(ctx.step, block)
      addOp(ctx, 900, { t: 0, type: 'say', actor: ctx.actor, value: block.line, text }, (state) => {
        state.speaker = ctx.actor
        state.bubble = text ?? ''
      })
      return
    }
    case 'switch_character': {
      const index = ctx.actorOrder.indexOf(ctx.actor)
      ctx.actor = ctx.actorOrder[(index + 1) % ctx.actorOrder.length]
      return
    }
    case 'story_switch_scene': {
      const scene = (field(block, 'SCENE') ?? 'forest') as StorySceneId
      addOp(ctx, 600, { t: 0, type: 'scene', value: scene }, (state) => {
        state.scene = scene
      })
      return
    }
    case 'story_enter': {
      const side = field(block, 'SIDE') === 'right' ? 'right' : 'left'
      const x = side === 'left' ? -90 : 90
      addOp(ctx, 500, { t: 0, type: 'enter', actor: ctx.actor, value: side }, (state) => {
        const target = state.actors[ctx.actor]
        target.visible = true
        target.x = x
      })
      return
    }
    case 'story_exit': {
      const side = field(block, 'SIDE') === 'right' ? 'right' : 'left'
      const x = side === 'left' ? -110 : 110
      addOp(ctx, 500, { t: 0, type: 'exit', actor: ctx.actor, value: side }, (state) => {
        const target = state.actors[ctx.actor]
        target.x = x
        target.visible = false
      })
      return
    }
    case 'story_subtitle': {
      const text = lineText(ctx.step, block)
      addOp(ctx, 1200, { t: 0, type: 'subtitle', value: block.line, text }, (state) => {
        state.subtitle = text ?? ''
      })
      return
    }
    case 'story_narrate': {
      const text = lineText(ctx.step, block)
      addOp(ctx, 1200, { t: 0, type: 'narrate', value: block.line, text }, (state) => {
        state.narration = text ?? ''
      })
      return
    }
    case 'story_announce': {
      const text = lineText(ctx.step, block)
      addOp(ctx, 1200, { t: 0, type: 'announce', value: block.line, text }, (state) => {
        state.announcement = text ?? ''
      })
      return
    }
    case 'story_set_x':
    case 'story_change_x':
    case 'story_set_y':
    case 'story_change_y': {
      const absolute = block.type === 'story_set_x' || block.type === 'story_set_y'
      const axis = block.type.endsWith('_x') ? 'x' : 'y'
      const raw = absolute ? numberField(block, axis.toUpperCase()) : numberField(block, axis === 'x' ? 'DX' : 'DY')
      const x = axis === 'x' ? (absolute ? raw : actor.x + raw) : actor.x
      const y = axis === 'y' ? (absolute ? raw : actor.y + raw) : actor.y
      addOp(ctx, 300, { t: 0, type: 'set', actor: ctx.actor, from: { x: actor.x, y: actor.y }, to: { x, y } }, (state) => {
        const target = state.actors[ctx.actor]
        target.x = x
        target.y = y
      })
      return
    }
    case 'story_set_rotation':
    case 'story_turn': {
      const raw = numberField(block, 'DEG')
      const rotation = block.type === 'story_turn' ? (actor.rotation + raw + 360) % 360 : (raw + 360) % 360
      addOp(ctx, 300, { t: 0, type: 'turn', actor: ctx.actor, value: rotation }, (state) => {
        state.actors[ctx.actor].rotation = rotation
      })
      return
    }
    case 'story_set_speed': {
      const speed = Math.max(1, numberField(block, 'SPEED') || 2)
      addOp(ctx, 200, { t: 0, type: 'speed', actor: ctx.actor, value: speed }, (state) => {
        state.actors[ctx.actor].speed = speed
      })
      return
    }
    case 'story_move_forward': {
      if (ctx.state.collided) {
        addOp(ctx, 100, { t: 0, type: 'blocked', actor: ctx.actor }, () => {})
        return
      }
      const steps = Math.max(1, numberField(block, 'STEPS') || 20)
      const radians = (actor.rotation * Math.PI) / 180
      let to = {
        x: Math.max(-100, Math.min(100, actor.x + Math.cos(radians) * steps)),
        y: Math.max(0, Math.min(90, actor.y + Math.sin(radians) * steps)),
      }
      let collided = false
      for (const prop of ctx.lesson.props) {
        if (prop.kind !== 'obstacle') continue
        if (prop.scene && prop.scene !== ctx.state.scene) continue
        if (distance(to.x, to.y, prop.x, prop.y) < PICKUP_RADIUS) {
          collided = true
          const angle = Math.atan2(to.y - prop.y, to.x - prop.x)
          to = { x: prop.x + Math.cos(angle) * PICKUP_RADIUS, y: prop.y + Math.sin(angle) * PICKUP_RADIUS }
          break
        }
      }
      const duration = Math.max(300, Math.round((steps / actor.speed) * 20))
      const event: StoryEvent = {
        t: 0,
        type: collided ? 'collide' : 'move',
        actor: ctx.actor,
        from: { x: actor.x, y: actor.y },
        to,
      }
      addOp(ctx, duration, event, (state) => {
        const target = state.actors[ctx.actor]
        target.x = to.x
        target.y = to.y
        if (collided) {
          state.collided = true
          target.speed = 0
        }
      })
      return
    }
    case 'story_wait': {
      const ms = Math.max(0, numberField(block, 'MS') || 500)
      addOp(ctx, ms, { t: 0, type: 'wait', actor: ctx.actor, value: ms }, () => {})
      return
    }
    case 'story_parallel': {
      const base = ctx.clock.t
      const laneA: ProgramBlock[] = block.body ?? []
      const laneB: ProgramBlock[] = block.bodyB ?? []
      ctx.ops.push({ t: base, event: { t: base, type: 'parallel' }, apply: () => {} })
      const laneCtx = (actorId: StoryActorId): Ctx => ({
        ...ctx,
        actor: actorId,
        clock: { t: base },
        ops: [],
      })
      const a = laneCtx('fox')
      executeSequence(laneA, a, depth + 1)
      const b = laneCtx('rabbit')
      executeSequence(laneB, b, depth + 1)
      // Lane plans were made against the shared planning state; replaying the
      // merged log on a fresh state keeps both actors' timelines.
      ctx.ops.push(...a.ops, ...b.ops)
      ctx.clock.t = Math.max(a.clock.t, b.clock.t)
      ctx.errors.push(...a.errors, ...b.errors)
      return
    }
    case 'story_if': {
      const condition = field(block, 'CONDITION') ?? ''
      const result = conditionHolds(ctx, condition)
      ctx.ops.push({
        t: ctx.clock.t,
        event: { t: ctx.clock.t, type: 'branch', value: condition, text: result ? 'then' : 'else' },
        apply: () => {},
      })
      executeSequence(result ? (block.body ?? []) : (block.elseBody ?? []), ctx, depth + 1)
      return
    }
    case 'story_set_var': {
      const name = field(block, 'VAR') ?? 'score'
      const value = parseVarValue(field(block, 'VALUE'))
      addOp(ctx, 100, { t: 0, type: 'var', value: name, text: String(value) }, (state) => {
        state.variables[name] = value
      })
      return
    }
    case 'story_change_var': {
      const name = field(block, 'VAR') ?? 'score'
      const delta = numberField(block, 'DELTA') || 1
      addOp(ctx, 100, { t: 0, type: 'var', value: name, text: String(delta) }, (state) => {
        state.variables[name] = Number(state.variables[name] ?? 0) + delta
      })
      return
    }
    case 'story_pick_star': {
      const nearest = nearestProp(ctx, 'star')
      const hit = nearest && nearest.d <= PICKUP_RADIUS ? nearest.prop : null
      if (hit) {
        addOp(ctx, 300, { t: 0, type: 'pickup', actor: ctx.actor, value: hit.id }, (state) => {
          state.variables.score = Number(state.variables.score ?? 0) + 1
          state.collected.push(hit.id)
        })
      } else {
        addOp(ctx, 300, { t: 0, type: 'pickup_miss', actor: ctx.actor }, () => {})
      }
      return
    }
    case 'story_pick_key': {
      const nearest = nearestProp(ctx, 'key')
      const hit = nearest && nearest.d <= PICKUP_RADIUS ? nearest.prop : null
      if (hit) {
        addOp(ctx, 300, { t: 0, type: 'key', actor: ctx.actor, value: hit.id }, (state) => {
          state.variables.hasKey = true
          state.collected.push(hit.id)
        })
      } else {
        addOp(ctx, 300, { t: 0, type: 'key_miss', actor: ctx.actor }, () => {})
      }
      return
    }
    case 'story_open_door': {
      const hasKey = ctx.state.variables.hasKey === true
      addOp(ctx, 500, { t: 0, type: hasKey ? 'door' : 'door_blocked', actor: ctx.actor }, (state) => {
        state.doorOpen = hasKey
      })
      return
    }
    case 'story_open_chest': {
      const already = ctx.state.chestOpen
      addOp(ctx, 500, { t: 0, type: already ? 'chest_again' : 'chest', actor: ctx.actor }, (state) => {
        if (!already) {
          state.chestOpen = true
          state.actors[ctx.actor].costume = 'open'
        }
      })
      return
    }
    case 'story_apply_scene_mode': {
      const night = ctx.state.variables.sceneMode === 'night'
      const scene: StorySceneId = night ? 'night_forest' : 'forest'
      addOp(ctx, 600, { t: 0, type: 'scene_mode', value: scene }, (state) => {
        state.scene = scene
      })
      return
    }
    default:
      ctx.errors.push(`unknown_block:${block.type}`)
  }
}

function expandParallelOps(ops: Op[]) {
  return [...ops].sort((a, b) => a.t - b.t)
}

export function programNeedsClick(program: ProgramBlock[]): boolean {
  const visit = (blocks: ProgramBlock[]): boolean =>
    blocks.some((block) =>
      block.type === 'when_clicked' ||
      visit(block.body ?? []) ||
      visit(block.elseBody ?? []) ||
      visit(block.bodyB ?? []),
    )
  return visit(program)
}

export function simulateStory(
  lesson: StoryLesson,
  step: StoryStep,
  program: ProgramBlock[],
  options: { clicked?: string | null; clicks?: string[] } = {},
): StorySim {
  const clean = sanitizeProgram(program, KNOWN_BLOCKS, MAX_BLOCKS)
  const clicks = options.clicks?.length
    ? options.clicks
    : options.clicked
      ? [options.clicked]
      : []
  // OPS-085: a level may open on its own backdrop (L03 practice "雪山到
  // forest"); judge and stage must see the same first frame.
  const initial = emptyStoryState(lesson, clicks[0] ?? null, step.startScene)
  const planning = cloneStoryState(initial)
  const ops: Op[] = []
  const ctx: Ctx = {
    lesson,
    step,
    ops,
    clock: { t: 0 },
    actor: lesson.actors[0]?.id ?? 'fox',
    state: planning,
    errors: [],
    actorOrder: lesson.actors.map((actor) => actor.id),
    opsLimitHit: false,
  }
  // Each real click runs the clicked program once, on the state left by the
  // previous click. That is what lets a toggle really return to day on the
  // second click. Without any click the program still simulates once so the
  // editor can show the diagnosis, but judging reports not_clicked.
  if (clicks.length > 0) {
    for (const id of clicks) {
      ops.push({
        t: ctx.clock.t,
        event: { t: ctx.clock.t, type: 'click', value: id },
        apply: (state) => { state.clicked = id },
      })
      executeSequence(clean, ctx, 0)
    }
  } else {
    executeSequence(clean, ctx, 0)
  }
  if (ctx.opsLimitHit) ctx.errors.push('too_many_steps')

  // A click-triggered program only runs after a real click. Without one the
  // editor never fakes a click; judging reports not_clicked.
  const requiresClick = programNeedsClick(clean)
  const sorted = expandParallelOps(ctx.ops)
  const replay = cloneStoryState(initial)
  const frames: StoryFrame[] = [{ t: 0, duration: 0, state: cloneStoryState(replay) }]
  let previous = 0
  for (const op of sorted) {
    op.apply(replay)
    const duration = Math.max(0, op.t - previous)
    previous = op.t
    frames.push({ t: op.t, duration, state: cloneStoryState(replay) })
  }
  replay.finished = true
  const duration = sorted.length > 0 ? sorted[sorted.length - 1].t : 0
  frames.push({ t: duration, duration: 0, state: cloneStoryState(replay) })
  const events = sorted.map((op) => op.event)
  if (requiresClick && clicks.length === 0) events.unshift({ t: 0, type: 'click', value: '__missing__' })

  return {
    events,
    frames,
    final: replay,
    duration,
    runtimeErrors: ctx.errors,
    clicked: clicks[clicks.length - 1] ?? null,
    clicks,
    requiresClick,
  }
}
