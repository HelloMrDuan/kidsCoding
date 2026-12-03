/**
 * SYS-107: a lesson program is a list of blocks; a “重复 N 次” block carries its
 * own body (the blocks inside its mouth). Flat programs from older drafts have no
 * body field and keep working unchanged.
 *
 * Pure module (no Blockly import) so engines, drafts and tests share it.
 */
export type ProgramBlock = {
  type: string
  disconnected?: boolean
  /** TQ-008: preset line id chosen on a say block. */
  line?: string
  /** SYS-107: repeat count on a `repeat_times` block. */
  times?: number
  /** SYS-107: blocks inside a `repeat_times` block, in order. */
  body?: ProgramBlock[]
  /** OPS-060: condition chosen on an `if_else` block. */
  condition?: string
  /** OPS-060: blocks in the “就” branch. */
  then?: ProgramBlock[]
  /** OPS-060: blocks in the “否则” branch (optional). */
  else?: ProgramBlock[]
  /**
   * RELEASE-105 G1: dropdown/number choices on story blocks (scene, actor side,
   * coordinate, rotation, speed, condition, variable value...). Old lessons
   * never set this field and keep parsing unchanged.
   */
  fields?: Record<string, string | number | boolean>
  /** RELEASE-105 G1: the otherwise branch of a story if/else block. */
  elseBody?: ProgramBlock[]
  /** RELEASE-105 G1: the second actor's lane of a story parallel block. */
  bodyB?: ProgramBlock[]
}

export const REPEAT_BLOCK = 'repeat_times'
/** OPS-060: the conditional block shared by G0-U4 grid lessons. */
export const IF_BLOCK = 'if_else'
/** Condition field on the if block, and its child input names. */
export const IF_CONDITION_FIELD = 'CONDITION'
export const IF_THEN_INPUT = 'THEN'
export const IF_ELSE_INPUT = 'ELSE'

export const IF_CONDITIONS = [
  'front_clear',
  'bridge_open',
  'signal_green',
  'pinecone_here',
  'pinecones_done',
  'has_key',
] as const
export type IfCondition = (typeof IF_CONDITIONS)[number]
export const DEFAULT_IF_CONDITION: IfCondition = 'front_clear'
/** A condition inside a condition is allowed once (two levels), never deeper. */
export const MAX_BRANCH_DEPTH = 2

export function isIf(block: ProgramBlock) {
  return block.type === IF_BLOCK
}

export function ifCondition(block: ProgramBlock): IfCondition {
  return (IF_CONDITIONS as readonly string[]).includes(block.condition ?? '')
    ? (block.condition as IfCondition)
    : DEFAULT_IF_CONDITION
}

/** RELEASE-105 G1 story branches. Kept here so drafts/engines share one name. */
export const STORY_IF_BLOCK = 'story_if'
export const STORY_PARALLEL_BLOCK = 'story_parallel'
/** Counts a child may pick on the repeat block (kept small for 5–7 year olds). */
export const REPEAT_TIMES_OPTIONS = [2, 3, 4, 5, 6, 8] as const
export const DEFAULT_REPEAT_TIMES = 2
/** A repeat inside a repeat is allowed once (two levels), never deeper. */
export const MAX_REPEAT_DEPTH = 2

export function isRepeat(block: ProgramBlock) {
  return block.type === REPEAT_BLOCK
}

export function repeatTimes(block: ProgramBlock) {
  const n = Number(block.times)
  return (REPEAT_TIMES_OPTIONS as readonly number[]).includes(n) ? n : DEFAULT_REPEAT_TIMES
}

/** Every block in the program, bodies included (for counting and allow-lists). */
export function walkProgram(blocks: ProgramBlock[], visit: (block: ProgramBlock, depth: number) => void, depth = 0) {
  for (const block of blocks) {
    visit(block, depth)
    if (block.body) walkProgram(block.body, visit, depth + 1)
    if (block.then) walkProgram(block.then, visit, depth + 1)
    if (block.else) walkProgram(block.else, visit, depth + 1)
    if (block.elseBody) walkProgram(block.elseBody, visit, depth + 1)
    if (block.bodyB) walkProgram(block.bodyB, visit, depth + 1)
  }
}

export function countBlocks(blocks: ProgramBlock[]) {
  let n = 0
  walkProgram(blocks, () => { n += 1 })
  return n
}

export function programDepth(blocks: ProgramBlock[]) {
  let max = 0
  walkProgram(blocks, (block, depth) => {
    if (isRepeat(block) || block.type === STORY_IF_BLOCK || block.type === STORY_PARALLEL_BLOCK) {
      max = Math.max(max, depth + 1)
    }
  })
  return max
}

/** OPS-060: deepest nesting of if blocks (a condition inside a condition). */
export function branchDepth(blocks: ProgramBlock[]) {
  let max = 0
  walkProgram(blocks, (block, depth) => { if (isIf(block)) max = Math.max(max, depth + 1) })
  return max
}


export type ExpandedStep = {
  block: ProgramBlock
  /** Index of the top-level block this action came from (stage highlights it). */
  topIndex: number
  /** 1-based round of each enclosing repeat, outermost first (empty outside a repeat). */
  rounds: number[]
}

export type ExpandResult =
  | { ok: true; steps: ExpandedStep[] }
  | { ok: false; reason: 'empty_repeat' | 'too_deep' | 'too_many' }

/**
 * Unroll repeats into the actions that actually run. Stops early (too_many) once
 * the unrolled length passes `limit`, so a 8×8 loop cannot freeze the stage.
 */
export function expandProgram(blocks: ProgramBlock[], limit: number): ExpandResult {
  if (programDepth(blocks) > MAX_REPEAT_DEPTH) return { ok: false, reason: 'too_deep' }
  let empty = false
  walkProgram(blocks, block => { if (isRepeat(block) && !(block.body && block.body.length > 0)) empty = true })
  if (empty) return { ok: false, reason: 'empty_repeat' }
  const steps: ExpandedStep[] = []
  const visit = (list: ProgramBlock[], topIndex: number | null, rounds: number[]): boolean => {
    for (let i = 0; i < list.length; i++) {
      const block = list[i]
      const top = topIndex ?? i
      if (isRepeat(block)) {
        const n = repeatTimes(block)
        for (let r = 1; r <= n; r++) if (!visit(block.body ?? [], top, [...rounds, r])) return false
      } else {
        steps.push({ block, topIndex: top, rounds })
        if (steps.length > limit) return false
      }
    }
    return true
  }
  if (!visit(blocks, null, [])) return { ok: false, reason: 'too_many' }
  return { ok: true, steps }
}

/**
 * Parse a stored program defensively (local drafts are editable by anyone):
 * unknown blocks are dropped, repeat counts are clamped to the offered options,
 * bodies deeper than MAX_REPEAT_DEPTH are cut. Older flat drafts parse unchanged.
 */
export function sanitizeProgram(raw: unknown, known: ReadonlySet<string>, maxBlocks: number): ProgramBlock[] {
  let budget = maxBlocks
  const parse = (list: unknown, depth: number, top: boolean): ProgramBlock[] => {
    if (!Array.isArray(list)) return []
    const out: ProgramBlock[] = []
    for (const item of list) {
      if (budget <= 0) break
      const b = item as {
        type?: unknown
        disconnected?: unknown
        times?: unknown
        body?: unknown
        condition?: unknown
        then?: unknown
        else?: unknown
        elseBody?: unknown
        bodyB?: unknown
        fields?: unknown
        line?: unknown
      }
      if (!b || typeof b.type !== 'string' || !known.has(b.type)) continue
      budget -= 1
      const block: ProgramBlock = { type: b.type }
      if (top && b.disconnected === true) block.disconnected = true
      if (typeof b.line === 'string' && b.line) block.line = b.line
      if (b.fields && typeof b.fields === 'object' && !Array.isArray(b.fields)) {
        const fields: Record<string, string | number | boolean> = {}
        for (const [key, value] of Object.entries(b.fields)) {
          if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
            fields[key] = value
          }
        }
        if (Object.keys(fields).length > 0) block.fields = fields
      }
      if (b.type === REPEAT_BLOCK) {
        block.times = repeatTimes({ type: b.type, times: b.times as number })
        block.body = depth + 1 < MAX_REPEAT_DEPTH + 1 ? parse(b.body, depth + 1, false) : []
      }
      if (b.type === STORY_IF_BLOCK) {
        block.body = depth + 1 < MAX_REPEAT_DEPTH + 1 ? parse(b.body, depth + 1, false) : []
        block.elseBody = depth + 1 < MAX_REPEAT_DEPTH + 1 ? parse(b.elseBody, depth + 1, false) : []
      }
      if (b.type === STORY_PARALLEL_BLOCK) {
        block.body = depth + 1 < MAX_REPEAT_DEPTH + 1 ? parse(b.body, depth + 1, false) : []
        block.bodyB = depth + 1 < MAX_REPEAT_DEPTH + 1 ? parse(b.bodyB, depth + 1, false) : []
      }
      if (b.type === IF_BLOCK) {
        block.condition = (IF_CONDITIONS as readonly string[]).includes(String(b.condition ?? ''))
          ? String(b.condition)
          : DEFAULT_IF_CONDITION
        if (depth + 1 <= MAX_BRANCH_DEPTH) {
          block.then = parse(b.then, depth + 1, false)
          block.else = parse(b.else, depth + 1, false)
        } else {
          block.then = []
          block.else = []
        }
      }
      out.push(block)
    }
    return out
  }
  return parse(raw, 0, true)
}
