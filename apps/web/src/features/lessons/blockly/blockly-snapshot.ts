/**
 * 纯 Blockly 快照逻辑（SYS-107）：把工作区上的积木读成程序树（ProgramBlock[]）。
 *
 * 本模块是纯的：只用 Blockly 的数据 API（getTopBlocks / getNextBlock /
 * getField / getInputTargetBlock），不碰 DOM、navigator、window，不 import
 * 任何浏览器组件。`blockly` 只以 `import type` 引入（编译时擦除），
 * 因此服务端渲染（SSR 预渲染）也可安全 import 本模块。
 *
 * 背景（OPS-041 P0）：@blockly/keyboard-navigation 在模块顶层读
 * `navigator.platform`，Node 20（CI）下 SSR 预渲染会抛
 * `ReferenceError: navigator is not defined`；旧路由用 dynamic ssr:false
 * 挂载 BlocklyWorkspace 组件，但 forest-hello 的 ops 模块曾静态 import
 * `buildSnapshot` 自 blockly-workspace.tsx，把整个组件模块（含
 * keyboard-navigation）拉回服务端包。buildSnapshot 抽到本模块后，
 * SSR 路径不再经过 blockly-workspace.tsx；组件本身仍沿用旧路由的
 * dynamic ssr:false 挂载模式。
 */
import type * as Blockly from 'blockly'

import { DEFAULT_IF_CONDITION, DEFAULT_REPEAT_TIMES, IF_BLOCK, IF_CONDITION_FIELD, IF_ELSE_INPUT, IF_THEN_INPUT, REPEAT_BLOCK, STORY_IF_BLOCK, STORY_PARALLEL_BLOCK, type ProgramBlock } from './program-tree'

/** say_line 积木的台词字段名。 */
export const LINE_FIELD = 'LINE'
/** repeat 积木的次数值字段名。 */
export const REPEAT_TIMES_FIELD = 'TIMES'
/** repeat 积木的“身体”输入名。 */
export const REPEAT_BODY_INPUT = 'DO'

/**
 * RELEASE-105 G1: dropdown/number fields that must survive save and restore.
 * Old blocks keep their original serialisation path (type/line/times/body).
 */
export const STORY_BLOCK_FIELDS: Record<string, readonly string[]> = {
  story_switch_scene: ['SCENE'],
  story_enter: ['SIDE'],
  story_exit: ['SIDE'],
  story_set_x: ['X'],
  story_change_x: ['DX'],
  story_set_y: ['Y'],
  story_change_y: ['DY'],
  story_set_rotation: ['DEG'],
  story_turn: ['DEG'],
  story_set_speed: ['SPEED'],
  story_move_forward: ['STEPS'],
  story_wait: ['MS'],
  story_if: ['CONDITION'],
  story_set_var: ['VAR', 'VALUE'],
  story_change_var: ['VAR', 'DELTA'],
}

/** Blocks whose LINE dropdown is filled from the lesson's preset lines. */
export const STORY_LINE_BLOCKS = new Set(['say_line', 'story_subtitle', 'story_narrate', 'story_announce'])

function snapshotFields(block: Blockly.Block): Record<string, string | number> | undefined {
  const names = STORY_BLOCK_FIELDS[block.type]
  if (!names) return undefined
  const fields: Record<string, string | number> = {}
  for (const name of names) {
    const field = block.getField(name)
    const value = field?.getValue()
    if (typeof value === 'string' || typeof value === 'number') fields[name] = value
  }
  return Object.keys(fields).length > 0 ? fields : undefined
}

function collectSequence(block: Blockly.Block | null, result: ProgramBlock[]) {
  let current = block

  while (current) {
    const line = current.getField(LINE_FIELD)?.getValue()
    const item: ProgramBlock = typeof line === 'string' && line ? { type: current.type, line } : { type: current.type }
    const fields = snapshotFields(current)
    if (fields) item.fields = fields
    if (current.type === REPEAT_BLOCK) {
      // SYS-107: the count and the blocks inside the repeat's mouth.
      item.times = Number(current.getFieldValue(REPEAT_TIMES_FIELD)) || DEFAULT_REPEAT_TIMES
      const body: ProgramBlock[] = []
      collectSequence(current.getInputTargetBlock(REPEAT_BODY_INPUT), body)
      item.body = body
    }
    if (current.type === STORY_IF_BLOCK) {
      const body: ProgramBlock[] = []
      collectSequence(current.getInputTargetBlock('DO'), body)
      const elseBody: ProgramBlock[] = []
      collectSequence(current.getInputTargetBlock('ELSE'), elseBody)
      item.body = body
      item.elseBody = elseBody
    }
    if (current.type === STORY_PARALLEL_BLOCK) {
      const body: ProgramBlock[] = []
      collectSequence(current.getInputTargetBlock('DO_A'), body)
      const bodyB: ProgramBlock[] = []
      collectSequence(current.getInputTargetBlock('DO_B'), bodyB)
      item.body = body
      item.bodyB = bodyB
    }
    if (current.type === IF_BLOCK) {
      // OPS-060: the chosen condition and both real branches.
      item.condition = String(current.getFieldValue(IF_CONDITION_FIELD) || DEFAULT_IF_CONDITION)
      const thenBlocks: ProgramBlock[] = []
      collectSequence(current.getInputTargetBlock(IF_THEN_INPUT), thenBlocks)
      item.then = thenBlocks
      const elseBlocks: ProgramBlock[] = []
      collectSequence(current.getInputTargetBlock(IF_ELSE_INPUT), elseBlocks)
      item.else = elseBlocks
    }
    result.push(item)
    current = current.getNextBlock()
  }
}

/** SYS-107: exported for the headless serialisation test. */
export function buildSnapshot(workspace: Blockly.Workspace) {
  const snapshot: ProgramBlock[] = []

  workspace.getTopBlocks(true).forEach((block, index) => {
    const start = snapshot.length
    collectSequence(block, snapshot)
    if (index > 0) snapshot[start].disconnected = true
  })

  return snapshot
}
