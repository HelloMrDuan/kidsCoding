// SYS-106: G0 grid path-finding engine (direction, path_obstacles).
// Pure and deterministic: the stage animates the trace, and lesson checks
// judge the observed outcome, never a pre-recorded answer animation.

import { branchDepth, countBlocks, expandProgram, ifCondition, isIf, isRepeat, programDepth, repeatTimes, walkProgram, MAX_BRANCH_DEPTH, type ProgramBlock } from '../blockly/program-tree'

export type Facing = 'up' | 'right' | 'down' | 'left'
export type Cell = { x: number; y: number }

export type GridLevel = {
  cols: number
  rows: number
  start: Cell & { facing: Facing }
  goal: Cell
  rocks?: Cell[]
  water?: Cell[]
  key?: Cell
  door?: Cell
  /** Story decoration drawn under the start cell; never affects a run. */
  /** Original story art drawn beside the map (never a cell): L01 treehouse, L02 forest post signpost, L03 squirrel's acorn counting board, L04 turn sign, L05 key hook board, L06 forest guide's map. */
  scenery?: 'treehouse' | 'signpost' | 'counting' | 'turnsign' | 'keyhook' | 'guidemap' | 'mushroompath' | 'puddlesign' | 'wateringplan'
  /** G0-U3-L02: who walks the grid (default the fox). */
  actor?: 'fox' | 'rabbit' | 'robot'
  /** G0-U3-L03: flower pots that each need exactly one watering. */
  pots?: Cell[]
  /** G0-U3: footprints the program must leave, in path order (colour on each cell). */
  footprints?: Footprint[]
  /** OPS-060 G0-U4: cells covered by a drawbridge; closed they are water, open they are dry. */
  bridge?: Cell[]
  /** OPS-060: the lever cell; “拉下木桥开关” works only here. */
  lever?: Cell
  /** OPS-060: pinecones to collect with “捡起松果”. */
  pinecones?: Cell[]
  /** OPS-060: how many pinecones the goal needs (defaults to all). */
  needPinecones?: number
  /** OPS-060: crosswalk cells; crossing is only allowed while the signal is green. */
  crosswalk?: Cell[]
  /** OPS-060: initial signal state (defaults to red when a crosswalk exists). */
  signal?: 'green' | 'red'
  /** OPS-060: the button cell that toggles the signal. */
  signalButton?: Cell
  /** The exact route to trace, including the starting cell. Closed routes accept either direction. */
  route?: Cell[]
  goalFacing?: Facing
  repeatMode?: 'single-layer' | 'single-layer-required'
}

/** G0-U3 pattern lessons: a coloured footprint the fox leaves on its current cell. */
export type FootColor = 'red' | 'blue'
export type Footprint = Cell & { color: FootColor }
const FOOT_WORD: Record<FootColor, string> = { red: '红', blue: '蓝' }

export const GRID_BLOCK_TYPES = [
  'move_up',
  'move_down',
  'move_left',
  'move_right_cell',
  'move_forward',
  'turn_left',
  'turn_right',
  'pick_key',
  'open_door',
  'stamp_red',
  'stamp_blue',
  'jump_forward',
  'water_plant',
  'pull_lever',
  'pick_pinecone',
  'press_signal',
] as const

export type GridBlockType = (typeof GRID_BLOCK_TYPES)[number]
export const GRID_MAX_ACTIONS = 40
/** SYS-107: most actions an unrolled program may run (a loop can multiply blocks). */
export const GRID_MAX_STEPS = 80

export type GridFailure =
  | 'no_start'
  | 'disconnected'
  | 'unknown_block'
  | 'too_many'
  | 'out_of_bounds'
  | 'hit_rock'
  | 'fell_in_water'
  | 'door_locked'
  | 'no_key_here'
  | 'not_at_door'
  | 'need_key'
  | 'not_at_goal'
  | 'empty_repeat'
  | 'too_deep'
  | 'repeat_required'
  | 'stamp_twice'
  | 'no_pot_here'
  | 'watered_twice'
  | 'pots_missed'
  | 'wrong_pattern'
  | 'pattern_short'
  | 'wrong_route'
  | 'wrong_facing'
  | 'bridge_closed'
  | 'no_lever_here'
  | 'no_pinecone_here'
  | 'pinecone_twice'
  | 'pinecones_missed'
  | 'red_light'
  | 'no_signal_here'

export type GridFrame = {
  blockIndex: number
  action: GridBlockType
  x: number
  y: number
  facing: Facing
  hasKey: boolean
  doorOpen: boolean
  bump?: Cell
  /** SYS-107: which round of each enclosing repeat this action ran in (outermost first). */
  rounds?: number[]
  /** G0-U3: the footprint this action left. */
  stamp?: Footprint
  /** G0-U3-L03: the pot this frame watered. */
  water?: Cell
  /** OPS-060: live condition state after the action. */
  bridgeOpen?: boolean
  pinecones?: number
  signal?: 'green' | 'red'
  /** OPS-060: the pinecone this action collected. */
  pinecone?: Cell
}

export type GridRun = {
  passed: boolean
  failure?: GridFailure
  message: string
  frames: GridFrame[]
  final: {
    x: number
    y: number
    facing: Facing
    hasKey: boolean
    doorOpen: boolean
    bridgeOpen?: boolean
    pinecones?: number
    signal?: 'green' | 'red'
  }
  steps: number
  /** G0-U3: every footprint left, in the order they were stamped. */
  trail: Footprint[]
}

const ORDER: Facing[] = ['up', 'right', 'down', 'left']
const DELTA: Record<Facing, Cell> = { up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 } }
const ABSOLUTE: Partial<Record<GridBlockType, Facing>> = { move_up: 'up', move_down: 'down', move_left: 'left', move_right_cell: 'right' }
const FACING_WORD: Record<Facing, string> = { up: '上', right: '右', down: '下', left: '左' }

const same = (a: Cell | undefined, b: Cell) => !!a && a.x === b.x && a.y === b.y
const has = (list: Cell[] | undefined, c: Cell) => !!list?.some(item => same(item, c))

export function turn(facing: Facing, dir: 'left' | 'right'): Facing {
  const i = ORDER.indexOf(facing)
  return ORDER[(i + (dir === 'right' ? 1 : 3)) % 4]
}

function result(passed: boolean, failure: GridFailure | undefined, message: string, frames: GridFrame[], state: GridRun['final'], steps: number): GridRun {
  return { passed, failure, message, frames, final: { ...state }, steps, trail: frames.flatMap(f => (f.stamp ? [f.stamp] : [])) }
}

/** Run a connected program (first block must be when_start) on a level. */
export function runGridProgram(level: GridLevel, blocks: ProgramBlock[]): GridRun {
  if (usesConditionEngine(level, blocks)) return runConditionalGridProgram(level, blocks)
  return runClassicGridProgram(level, blocks)
}

/** OPS-060: the classic engine keeps serving every G0-U1/U3 lesson unchanged. */
function runClassicGridProgram(level: GridLevel, blocks: ProgramBlock[]): GridRun {
  const state = { x: level.start.x, y: level.start.y, facing: level.start.facing, hasKey: false, doorOpen: !level.door }
  const frames: GridFrame[] = []
  if (blocks[0]?.type !== 'when_start') return result(false, 'no_start', '先放“开始时”，小狐狸才知道什么时候出发。', frames, state, 0)
  if (blocks.some(b => b.disconnected)) return result(false, 'disconnected', '有积木没接在“开始时”下面，掉队的积木不会运行。', frames, state, 0)
  const program = blocks.slice(1)
  if (countBlocks(program) > GRID_MAX_ACTIONS) return result(false, 'too_many', `一次最多 ${GRID_MAX_ACTIONS} 块积木。`, frames, state, 0)
  if (level.repeatMode) {
    const depth = programDepth(program)
    if (depth > 1) return result(false, 'too_deep', '这一课只用一层重复。把每边的前进积木和右转直接接进重复里。', frames, state, 0)
    if (!depth && level.repeatMode === 'single-layer-required') {
      return result(false, 'repeat_required', '这一关请用一个重复积木来围花圃。把走一边和转弯的动作放进重复里。', frames, state, 0)
    }
  }
  // SYS-107: unroll “重复 N 次” into the actions that really run.
  const expanded = expandProgram(program, GRID_MAX_STEPS)
  if (!expanded.ok) {
    if (expanded.reason === 'empty_repeat') return result(false, 'empty_repeat', '“重复”积木里面是空的：把要重复的动作放进它的大嘴巴里。', frames, state, 0)
    if (expanded.reason === 'too_deep') return result(false, 'too_deep', '重复里面最多再放一层重复。', frames, state, 0)
    return result(false, 'too_many', `重复的次数太多啦，一次最多走 ${GRID_MAX_STEPS} 步。`, frames, state, 0)
  }
  let steps = 0
  for (const { block, topIndex, rounds } of expanded.steps) {
    const type = block.type as GridBlockType
    if (!GRID_BLOCK_TYPES.includes(type)) return result(false, 'unknown_block', '这块积木不能在网格森林里用。', frames, state, steps)
    const push = (bump?: Cell) => frames.push({ blockIndex: topIndex + 1, action: type, ...state, bump, ...(rounds.length ? { rounds } : {}) })
    if (type === 'turn_left' || type === 'turn_right') {
      state.facing = turn(state.facing, type === 'turn_left' ? 'left' : 'right')
      push()
      continue
    }
    if (type === 'stamp_red' || type === 'stamp_blue') {
      // G0-U3: leave a footprint on the current cell; one footprint per cell.
      const color: FootColor = type === 'stamp_red' ? 'red' : 'blue'
      if (frames.some(fr => fr.stamp && fr.stamp.x === state.x && fr.stamp.y === state.y)) {
        push()
        return result(false, 'stamp_twice', '这一格已经有脚印了。放好一个脚印后，先往前走一格再放下一个。', frames, state, steps)
      }
      frames.push({ blockIndex: topIndex + 1, action: type, ...state, stamp: { x: state.x, y: state.y, color }, ...(rounds.length ? { rounds } : {}) })
      continue
    }
    if (type === 'water_plant') {
      // G0-U3-L03: water the pot on the current cell; each pot exactly once.
      if (!has(level.pots, state)) {
        push()
        return result(false, 'no_pot_here', '这里没有花盆，水洒在地上了。先走到花盆那一格，再浇水。', frames, state, steps)
      }
      if (frames.some(fr => fr.water && same(fr.water, state))) {
        push()
        return result(false, 'watered_twice', '这盆花已经浇过了，再浇会淹坏它。浇完一盆，就往前走到下一盆。', frames, state, steps)
      }
      frames.push({ blockIndex: topIndex + 1, action: type, ...state, water: { x: state.x, y: state.y }, ...(rounds.length ? { rounds } : {}) })
      continue
    }
    if (type === 'pick_key') {
      if (!same(level.key, state) || state.hasKey) {
        push()
        return result(false, 'no_key_here', '这里没有钥匙。先走到金钥匙的格子上，再捡钥匙。', frames, state, steps)
      }
      state.hasKey = true
      push()
      continue
    }
    if (type === 'open_door') {
      const door = level.door
      const near = !!door && ORDER.some(f => same(door, { x: state.x + DELTA[f].x, y: state.y + DELTA[f].y }))
      if (!near) {
        push()
        return result(false, 'not_at_door', '离树洞门太远了。走到门旁边的格子再开门。', frames, state, steps)
      }
      if (!state.hasKey) {
        push()
        return result(false, 'need_key', '门锁着，小狐狸手里还没有钥匙。先去捡钥匙再回来开门。', frames, state, steps)
      }
      state.doorOpen = true
      push()
      continue
    }
    if (type === 'jump_forward') {
      // G0-U3-L02: hop two cells forward, over the middle one (a puddle is fine, a rock or a locked door is not).
      const d = DELTA[state.facing]
      const mid = { x: state.x + d.x, y: state.y + d.y }
      const land = { x: state.x + 2 * d.x, y: state.y + 2 * d.y }
      if (land.x < 0 || land.y < 0 || land.x >= level.cols || land.y >= level.rows) {
        push(land)
        return result(false, 'out_of_bounds', `再跳就跳出森林地图了。数一数还要跳几下。`, frames, state, steps)
      }
      if (has(level.rocks, mid) || has(level.rocks, land)) {
        push(has(level.rocks, mid) ? mid : land)
        return result(false, 'hit_rock', '石头太高，跳不过去。', frames, state, steps)
      }
      if ((same(level.door, mid) || same(level.door, land)) && !state.doorOpen) {
        push(same(level.door, mid) ? mid : land)
        return result(false, 'door_locked', '树洞门还关着，跳不过去。', frames, state, steps)
      }
      state.x = land.x
      state.y = land.y
      steps += 2
      if (has(level.water, land)) {
        push()
        return result(false, 'fell_in_water', '扑通！这一跳落进了水坑里。看看落脚的地方是不是干的。', frames, state, steps)
      }
      push()
      continue
    }
    const facing = ABSOLUTE[type] ?? state.facing
    state.facing = facing
    const next = { x: state.x + DELTA[facing].x, y: state.y + DELTA[facing].y }
    if (next.x < 0 || next.y < 0 || next.x >= level.cols || next.y >= level.rows) {
      push(next)
      return result(false, 'out_of_bounds', `再往${FACING_WORD[facing]}就走出森林地图了。数一数还剩几格。`, frames, state, steps)
    }
    if (has(level.rocks, next)) {
      push(next)
      return result(false, 'hit_rock', `前面有石头，小狐狸撞到了。在石头前先转弯，绕过去。`, frames, state, steps)
    }
    if (same(level.door, next) && !state.doorOpen) {
      push(next)
      return result(false, 'door_locked', '树洞门还关着，撞门过不去。先拿钥匙、再开门，最后才往前走。', frames, state, steps)
    }
    state.x = next.x
    state.y = next.y
    steps += 1
    if (has(level.water, next)) {
      push()
      return result(false, 'fell_in_water', '掉进小河啦！河边要绕开走，换一条路线试试。', frames, state, steps)
    }
    push()
  }
  if (level.pots) {
    // G0-U3-L03: every pot gets its one watering.
    const done = frames.filter(fr => fr.water).length
    if (done < level.pots.length) return result(false, 'pots_missed', `只浇了 ${done} 盆花，还有 ${level.pots.length - done} 盆没喝到水。数一数重复了几次、重复里有没有“浇水”。`, frames, state, steps)
  }
  if (level.footprints) {
    // G0-U3: the footprints must follow the pattern in path order.
    const trail = frames.flatMap(fr => (fr.stamp ? [fr.stamp] : []))
    const want = level.footprints
    for (let i = 0; i < trail.length; i++) {
      const w = want[i]
      if (!w) return result(false, 'wrong_pattern', `脚印多放了：规律只要 ${want.length} 个脚印，现在放了 ${trail.length} 个。`, frames, state, steps)
      if (w.color !== trail[i].color) return result(false, 'wrong_pattern', `第 ${i + 1} 个脚印应该是${FOOT_WORD[w.color]}色，放成了${FOOT_WORD[trail[i].color]}色。找一找规律从哪里乱了。`, frames, state, steps)
      if (w.x !== trail[i].x || w.y !== trail[i].y) return result(false, 'wrong_pattern', `第 ${i + 1} 个脚印放错了格子：每放一个脚印，要往前走一格。`, frames, state, steps)
    }
    if (trail.length < want.length) return result(false, 'pattern_short', `只放了 ${trail.length} 个脚印，规律要 ${want.length} 个，还差 ${want.length - trail.length} 个。数一数重复了几次。`, frames, state, steps)
  }
  if (level.route) {
    const route = frames.reduce<Cell[]>((cells, frame) => {
      if (!same(cells[cells.length - 1], frame)) cells.push({ x: frame.x, y: frame.y })
      return cells
    }, [level.start])
    const matches = (target: Cell[]) => route.length === target.length && route.every((cell, i) => same(target[i], cell))
    const closed = level.route.length > 1 && same(level.route[0], level.route[level.route.length - 1])
    if (!matches(level.route) && !(closed && matches([...level.route].reverse()))) {
      return result(false, 'wrong_route', '实线没有沿着虚线围栏走完。找一找从哪里开始偏离，或者还差哪一条边。', frames, state, steps)
    }
  }
  if (!same(level.goal, state)) {
    const dx = level.goal.x - state.x
    const dy = level.goal.y - state.y
    const hint = [dx ? `往${dx > 0 ? '右' : '左'}还差 ${Math.abs(dx)} 格` : '', dy ? `往${dy > 0 ? '下' : '上'}还差 ${Math.abs(dy)} 格` : ''].filter(Boolean).join('，')
    return result(false, 'not_at_goal', `小狐狸停下了，但还没到目标：${hint}。`, frames, state, steps)
  }
  if (level.goalFacing && state.facing !== level.goalFacing) {
    return result(false, 'wrong_facing', '路线画对了。看一看小狐狸的箭头方向，最后是不是还少一次转弯？', frames, state, steps)
  }
  return result(true, undefined, `到达目标！一共走了 ${steps} 格。`, frames, state, steps)
}

/**
 * OPS-060: true only for levels/programs that need the condition/state engine.
 * G0-U1/U3 levels have none of these fields and no if block, so they keep the
 * exact classic path (and its tests) untouched.
 */
function usesConditionEngine(level: GridLevel, blocks: ProgramBlock[]): boolean {
  if (level.bridge || level.lever || level.pinecones || level.crosswalk || level.signalButton) return true
  let found = false
  walkProgram(blocks, (block) => { if (isIf(block)) found = true })
  return found
}

/**
 * OPS-060 G0-U4: a real executor for “如果…就…否则…”, a drawbridge lever,
 * pinecone counting and a traffic signal. Conditions read the live level and
 * state during the run; branches execute ordinary grid actions, and a repeat
 * around an if re-evaluates the condition on every round.
 */
function runConditionalGridProgram(level: GridLevel, blocks: ProgramBlock[]): GridRun {
  const state = {
    x: level.start.x,
    y: level.start.y,
    facing: level.start.facing,
    hasKey: false,
    doorOpen: !level.door,
    bridgeOpen: false,
    pinecones: 0,
    signal: (level.signal ?? (level.crosswalk ? 'red' : 'green')) as 'green' | 'red',
  }
  const collected = new Set<string>()
  const frames: GridFrame[] = []
  let steps = 0
  let actions = 0
  let failure: GridFailure | undefined
  let failureMessage = ''

  const snap = () => ({
    x: state.x,
    y: state.y,
    facing: state.facing,
    hasKey: state.hasKey,
    doorOpen: state.doorOpen,
    bridgeOpen: state.bridgeOpen,
    pinecones: state.pinecones,
    signal: state.signal,
  })

  const resultOf = (passed: boolean, message: string): GridRun => ({
    passed,
    failure,
    message,
    frames,
    final: { ...snap() },
    steps,
    trail: frames.flatMap((frame) => (frame.stamp ? [frame.stamp] : [])),
  })

  /** Emit one real action frame at the current state. */
  const emit = (top: number, rounds: number[], action: GridBlockType, extra?: Partial<GridFrame>) => {
    actions += 1
    frames.push({
      blockIndex: top + 1,
      action,
      ...snap(),
      ...(rounds.length ? { rounds } : {}),
      ...extra,
    })
  }

  if (blocks[0]?.type !== 'when_start') return resultAt(false, 'no_start', '先放“开始时”，小狐狸才知道什么时候出发。')
  if (blocks.some((block) => block.disconnected)) {
    return resultAt(false, 'disconnected', '有积木没接在“开始时”下面，掉队的积木不会运行。')
  }
  const program = blocks.slice(1)
  if (countBlocks(program) > GRID_MAX_ACTIONS) {
    return resultAt(false, 'too_many', `一次最多 ${GRID_MAX_ACTIONS} 块积木。`)
  }
  if (programDepth(program) > 2 || branchDepth(program) > MAX_BRANCH_DEPTH) {
    return resultAt(false, 'too_deep', '“重复”或“如果”最多套两层，先把里面的一层做完。')
  }
  let emptyRepeat = false
  walkProgram(program, (block) => {
    if (isRepeat(block) && !(block.body && block.body.length > 0)) emptyRepeat = true
  })
  if (emptyRepeat) {
    return resultAt(false, 'empty_repeat', '“重复”积木里面是空的：把要重复的动作放进它的大嘴巴里。')
  }

  function resultAt(passed: boolean, code: GridFailure | undefined, message: string): GridRun {
    failure = code
    failureMessage = message
    return resultOf(passed, message)
  }

  const needsPinecones = level.needPinecones ?? level.pinecones?.length ?? 0

  const conditionHolds = (condition: string): boolean => {
    const d = DELTA[state.facing]
    const next = { x: state.x + d.x, y: state.y + d.y }
    const inBounds = next.x >= 0 && next.y >= 0 && next.x < level.cols && next.y < level.rows
    const bridged = has(level.bridge, next) && state.bridgeOpen
    switch (condition) {
      case 'front_clear':
        return (
          inBounds &&
          !has(level.rocks, next) &&
          !(same(level.door, next) && !state.doorOpen) &&
          (!has(level.water, next) || bridged)
        )
      case 'bridge_open':
        return state.bridgeOpen
      case 'signal_green':
        return state.signal === 'green'
      case 'pinecone_here':
        return has(level.pinecones, state) && !collected.has(`${state.x},${state.y}`)
      case 'pinecones_done':
        return state.pinecones >= needsPinecones
      case 'has_key':
        return state.hasKey
      default:
        return false
    }
  }

  function executeList(list: ProgramBlock[], topIndex: number | null, rounds: number[], ifDepth: number): boolean {
    for (let i = 0; i < list.length; i++) {
      const block = list[i]
      const top = topIndex ?? i
      if (isRepeat(block)) {
        const n = repeatTimes(block)
        for (let round = 1; round <= n; round++) {
          if (!executeList(block.body ?? [], top, [...rounds, round], ifDepth)) return false
        }
        continue
      }
      if (isIf(block)) {
        if (ifDepth >= MAX_BRANCH_DEPTH) {
          failure = 'too_deep'
          failureMessage = '“如果”里面最多再放一层“如果”。'
          return false
        }
        const branch = conditionHolds(ifCondition(block)) ? block.then ?? [] : block.else ?? []
        // An empty branch is a legal “do nothing”; it is not a fake pass.
        if (branch.length > 0 && !executeList(branch, top, rounds, ifDepth + 1)) return false
        continue
      }
      const type = block.type as GridBlockType
      if (!GRID_BLOCK_TYPES.includes(type)) {
        failure = 'unknown_block'
        failureMessage = '这块积木不能在网格森林里用。'
        return false
      }
      if (actions >= GRID_MAX_STEPS) {
        failure = 'too_many'
        failureMessage = `一次最多执行 ${GRID_MAX_STEPS} 个动作。`
        return false
      }
      const fail = (code: GridFailure, message: string, bump?: Cell, extra?: Partial<GridFrame>) => {
        emit(top, rounds, type, { ...(bump ? { bump } : {}), ...extra })
        failure = code
        failureMessage = message
        return false
      }

      if (type === 'turn_left' || type === 'turn_right') {
        state.facing = turn(state.facing, type === 'turn_left' ? 'left' : 'right')
        emit(top, rounds, type)
        continue
      }
      if (type === 'stamp_red' || type === 'stamp_blue') {
        const color: FootColor = type === 'stamp_red' ? 'red' : 'blue'
        if (frames.some((frame) => frame.stamp && frame.stamp.x === state.x && frame.stamp.y === state.y)) {
          return fail('stamp_twice', '这一格已经有脚印了。放好一个脚印后，先往前走一格再放下一个。')
        }
        emit(top, rounds, type, { stamp: { x: state.x, y: state.y, color } })
        continue
      }
      if (type === 'water_plant') {
        if (!has(level.pots, state)) return fail('no_pot_here', '这里没有花盆，水洒在地上了。先走到花盆那一格，再浇水。')
        if (frames.some((frame) => frame.water && same(frame.water, state))) {
          return fail('watered_twice', '这盆花已经浇过了，再浇会淹坏它。浇完一盆，就往前走到下一盆。')
        }
        emit(top, rounds, type, { water: { x: state.x, y: state.y } })
        continue
      }
      if (type === 'pull_lever') {
        if (!same(level.lever, state)) return fail('no_lever_here', '这里没有木桥开关。先走到开关那一格，再拉下它。')
        state.bridgeOpen = !state.bridgeOpen
        emit(top, rounds, type)
        continue
      }
      if (type === 'pick_pinecone') {
        if (!has(level.pinecones, state)) return fail('no_pinecone_here', '脚下没有松果。先走到松果那一格，再捡起来。')
        if (collected.has(`${state.x},${state.y}`)) return fail('pinecone_twice', '这颗松果已经捡过了，再捡一次不会变多。')
        collected.add(`${state.x},${state.y}`)
        state.pinecones += 1
        emit(top, rounds, type, { pinecone: { x: state.x, y: state.y } })
        continue
      }
      if (type === 'press_signal') {
        if (!same(level.signalButton, state)) return fail('no_signal_here', '这里没有信号灯按钮。走到按钮旁边再按。')
        state.signal = state.signal === 'green' ? 'red' : 'green'
        emit(top, rounds, type)
        continue
      }
      if (type === 'pick_key') {
        if (!same(level.key, state) || state.hasKey) return fail('no_key_here', '这里没有钥匙。先走到金钥匙的格子上，再捡钥匙。')
        state.hasKey = true
        emit(top, rounds, type)
        continue
      }
      if (type === 'open_door') {
        const door = level.door
        const near = !!door && ORDER.some((facing) => same(door, { x: state.x + DELTA[facing].x, y: state.y + DELTA[facing].y }))
        if (!near) return fail('not_at_door', '离树洞门太远了。走到门旁边的格子再开门。')
        if (!state.hasKey) return fail('need_key', '门锁着，小狐狸手里还没有钥匙。先去捡钥匙再回来开门。')
        state.doorOpen = true
        emit(top, rounds, type)
        continue
      }
      if (type === 'jump_forward') {
        const d = DELTA[state.facing]
        const mid = { x: state.x + d.x, y: state.y + d.y }
        const land = { x: state.x + 2 * d.x, y: state.y + 2 * d.y }
        if (land.x < 0 || land.y < 0 || land.x >= level.cols || land.y >= level.rows) {
          return fail('out_of_bounds', '再跳就跳出森林地图了。数一数还要跳几下。', land)
        }
        if (has(level.rocks, mid) || has(level.rocks, land)) {
          return fail('hit_rock', '石头太高，跳不过去。', has(level.rocks, mid) ? mid : land)
        }
        if (same(level.door, land) && !state.doorOpen) return fail('door_locked', '树洞门还关着，跳不过去。', land)
        state.x = land.x
        state.y = land.y
        steps += 2
        if (has(level.water, land) && !(has(level.bridge, land) && state.bridgeOpen)) {
          return fail('fell_in_water', '扑通！这一跳落进了水坑里。看看落脚的地方是不是干的。')
        }
        if (has(level.crosswalk, land) && state.signal !== 'green') {
          return fail('red_light', '红灯亮着，不能过马路。等信号灯变成绿色再走。')
        }
        emit(top, rounds, type)
        continue
      }

      const facing = ABSOLUTE[type] ?? state.facing
      state.facing = facing
      const next = { x: state.x + DELTA[facing].x, y: state.y + DELTA[facing].y }
      if (next.x < 0 || next.y < 0 || next.x >= level.cols || next.y >= level.rows) {
        return fail('out_of_bounds', `再往${FACING_WORD[facing]}就走出森林地图了。数一数还剩几格。`, next)
      }
      if (has(level.rocks, next)) {
        return fail('hit_rock', '前面有石头，小狐狸撞到了。在石头前先转弯，绕过去。', next)
      }
      if (same(level.door, next) && !state.doorOpen) {
        return fail('door_locked', '树洞门还关着，撞门过不去。先拿钥匙、再开门，最后才往前走。', next)
      }
      if (has(level.bridge, next) && !state.bridgeOpen) {
        return fail('bridge_closed', '木桥还没有放下，前面是小河。先找到开关、拉下木桥，再往前走。', next)
      }
      if (has(level.crosswalk, next) && state.signal !== 'green') {
        return fail('red_light', '红灯亮着，不能过马路。按一下信号灯，等它变绿再走。', next)
      }
      state.x = next.x
      state.y = next.y
      steps += 1
      if (has(level.water, next) && !(has(level.bridge, next) && state.bridgeOpen)) {
        return fail('fell_in_water', '掉进小河啦！河边要绕开走，换一条路线试试。')
      }
      emit(top, rounds, type)
    }
    return true
  }

  const ok = executeList(program, null, [], 0)
  if (!ok) return resultOf(false, failureMessage)

  if (level.pots) {
    const done = frames.filter((frame) => frame.water).length
    if (done < level.pots.length) {
      return resultAt(false, 'pots_missed', `只浇了 ${done} 盆花，还有 ${level.pots.length - done} 盆没喝到水。数一数重复了几次、重复里有没有“浇水”。`)
    }
  }
  if (level.footprints) {
    const trail = frames.flatMap((frame) => (frame.stamp ? [frame.stamp] : []))
    const want = level.footprints
    for (let i = 0; i < trail.length; i++) {
      const target = want[i]
      if (!target) return resultAt(false, 'wrong_pattern', `脚印多放了：规律只要 ${want.length} 个脚印，现在放了 ${trail.length} 个。`)
      if (target.color !== trail[i].color) {
        return resultAt(false, 'wrong_pattern', `第 ${i + 1} 个脚印应该是${FOOT_WORD[target.color]}色，放成了${FOOT_WORD[trail[i].color]}色。找一找规律从哪里乱了。`)
      }
      if (target.x !== trail[i].x || target.y !== trail[i].y) {
        return resultAt(false, 'wrong_pattern', `第 ${i + 1} 个脚印放错了格子：每放一个脚印，要往前走一格。`)
      }
    }
    if (trail.length < want.length) {
      return resultAt(false, 'pattern_short', `只放了 ${trail.length} 个脚印，规律要 ${want.length} 个，还差 ${want.length - trail.length} 个。`)
    }
  }
  if (level.route) {
    const route = frames.reduce<Cell[]>((cells, frame) => {
      if (!same(cells[cells.length - 1], frame)) cells.push({ x: frame.x, y: frame.y })
      return cells
    }, [level.start])
    const matches = (target: Cell[]) => route.length === target.length && route.every((cell, i) => same(target[i], cell))
    const closed = level.route.length > 1 && same(level.route[0], level.route[level.route.length - 1])
    if (!matches(level.route) && !(closed && matches([...level.route].reverse()))) {
      return resultAt(false, 'wrong_route', '实线没有沿着虚线围栏走完。找一找从哪里开始偏离，或者还差哪一条边。')
    }
  }
  if (level.pinecones && state.pinecones < needsPinecones) {
    return resultAt(false, 'pinecones_missed', `只捡到 ${state.pinecones} 颗松果，这一关要捡 ${needsPinecones} 颗。数一数还有哪一颗漏掉了。`)
  }
  if (!same(level.goal, state)) {
    const dx = level.goal.x - state.x
    const dy = level.goal.y - state.y
    const hint = [
      dx ? `往${dx > 0 ? '右' : '左'}还差 ${Math.abs(dx)} 格` : '',
      dy ? `往${dy > 0 ? '下' : '上'}还差 ${Math.abs(dy)} 格` : '',
    ].filter(Boolean).join('，')
    return resultAt(false, 'not_at_goal', `小狐狸停下了，但还没到目标：${hint}。`)
  }
  if (level.goalFacing && state.facing !== level.goalFacing) {
    return resultAt(false, 'wrong_facing', '路线画对了。看一看小狐狸的箭头方向，最后是不是还少一次转弯？')
  }
  return resultAt(true, undefined, level.pinecones
    ? `到达目标！一共走了 ${steps} 格，捡到 ${state.pinecones} 颗松果。`
    : `到达目标！一共走了 ${steps} 格。`)
}

export const GRID_FAILURE_LABELS: Record<GridFailure, string> = {
  wrong_route: '围栏还没画对',
  wrong_facing: '最后朝向不对',
  no_start: '缺少开始',
  disconnected: '积木没连上',
  empty_repeat: '重复里是空的',
  too_deep: '重复套得太深',
  stamp_twice: '同一格放两个脚印',
  no_pot_here: '在没有花盆的地方浇水',
  watered_twice: '同一盆花浇了两次',
  pots_missed: '有花盆漏浇了',
  wrong_pattern: '脚印规律不对',
  repeat_required: '还没用重复积木',
  pattern_short: '脚印不够',
  unknown_block: '积木不能用',
  too_many: '积木太多',
  out_of_bounds: '走出地图',
  hit_rock: '撞到石头',
  fell_in_water: '掉进河里',
  door_locked: '门还锁着',
  no_key_here: '这里没钥匙',
  not_at_door: '离门太远',
  need_key: '还没拿钥匙',
  not_at_goal: '没到目标',
  bridge_closed: '木桥还没放下',
  no_lever_here: '这里没有开关',
  no_pinecone_here: '这里没有松果',
  pinecone_twice: '同一颗松果捡了两次',
  pinecones_missed: '松果没捡够',
  red_light: '红灯不能过马路',
  no_signal_here: '这里没有信号灯',
}
