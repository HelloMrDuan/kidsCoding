/**
 * G2-U4 六节课共用的 Scratch 3 工程构造器。
 *
 * 只做一件事：把课程配置编译成 Scratch VM 原生认识的 project.json / .sb3。
 * 积木行为全部交给真实 VM，不在本模块模拟；生成的工程在真实 Scratch GUI
 * 里可以正常打开、拖拽、修改、保存。
 */

import JSZip from 'jszip'

import { ASSETS, type AssetName } from './assets'

export type FieldValue =
  | [string, string | null]
  | { var: string }
  | { broadcast: string }

export type InputNode =
  | { k: 'lit'; code: number; v: string | number | boolean }
  | { k: 'block'; node: BlockNode }
  | { k: 'bool'; node: BlockNode }
  | { k: 'menu'; node: BlockNode }
  | { k: 'substack'; nodes: BlockNode[] }
  | { k: 'broadcast'; name: string }
  | { k: 'var'; name: string }

export type BlockNode = {
  opcode: string
  fields?: Record<string, FieldValue>
  inputs?: Record<string, InputNode>
  mutation?: Record<string, unknown>
}

export type Val = string | number | BlockNode | { varRef: string }

export type ScriptSpec = { x: number; y: number; blocks: BlockNode[] }

export type SpriteSpec = {
  name: string
  costume: AssetName
  x?: number
  y?: number
  size?: number
  direction?: number
  visible?: boolean
  rotationStyle?: 'all around' | 'left-right' | 'don\'t rotate'
  scripts: ScriptSpec[]
}

export type ProjectSpec = {
  agent: string
  stageCostume: AssetName
  variables: { name: string; value: string | number }[]
  monitors?: string[]
  stageScripts?: ScriptSpec[]
  sprites: SpriteSpec[]
}

type SbBlock = {
  opcode: string
  next: string | null
  parent: string | null
  inputs: Record<string, unknown>
  fields: Record<string, [string, string | null] | undefined>
  shadow: boolean
  topLevel: boolean
  x?: number
  y?: number
  mutation?: Record<string, unknown>
}

class BlockBuilder {
  readonly blocks: Record<string, SbBlock> = {}
  private n = 0
  private readonly vars: Map<string, string>
  private readonly broadcasts: Map<string, string>

  constructor(vars: Map<string, string>, broadcasts: Map<string, string>) {
    this.vars = vars
    this.broadcasts = broadcasts
  }

  private nextId(): string {
    this.n += 1
    return `u4b${this.n}`
  }

  private fieldValue(value: FieldValue): [string, string | null] {
    if (Array.isArray(value)) return value
    if ('var' in value) {
      const id = this.vars.get(value.var)
      if (!id) throw new Error(`未知变量：${value.var}`)
      return [value.var, id]
    }
    const id = this.broadcasts.get(value.broadcast)
    if (!id) throw new Error(`未知广播：${value.broadcast}`)
    return [value.broadcast, id]
  }

  private encodeInput(input: InputNode, parentId: string): unknown {
    switch (input.k) {
      case 'lit':
        return [1, [input.code, input.v]]
      case 'block': {
        const id = this.emit(input.node, parentId)
        return [3, id, [10, '']]
      }
      case 'bool': {
        const id = this.emit(input.node, parentId)
        return [2, id]
      }
      case 'menu': {
        const id = this.emit(input.node, parentId, undefined, true)
        return [1, id]
      }
      case 'substack': {
        if (input.nodes.length === 0) return null
        const first = this.emitChain(input.nodes, parentId)
        return [2, first]
      }
      case 'broadcast': {
        const id = this.broadcasts.get(input.name)
        if (!id) throw new Error(`未知广播：${input.name}`)
        return [1, [11, input.name, id]]
      }
      case 'var': {
        const varId = this.vars.get(input.name)
        if (!varId) throw new Error(`未知变量：${input.name}`)
        const blockId = this.emit(
          { opcode: 'data_variable', fields: { VARIABLE: [input.name, varId] } },
          parentId,
        )
        return [3, blockId, [12, input.name, varId]]
      }
      default:
        throw new Error('未知输入类型')
    }
  }

  private emit(
    node: BlockNode,
    parentId: string | null,
    top?: { x: number; y: number },
    shadow = false,
  ): string {
    const id = this.nextId()
    const fields: Record<string, [string, string | null] | undefined> = {}
    for (const [name, value] of Object.entries(node.fields ?? {})) {
      fields[name] = this.fieldValue(value)
    }
    const block: SbBlock = {
      opcode: node.opcode,
      next: null,
      parent: parentId,
      inputs: {},
      fields,
      shadow,
      topLevel: top !== undefined,
    }
    if (top) {
      block.x = top.x
      block.y = top.y
    }
    if (node.mutation) block.mutation = node.mutation
    this.blocks[id] = block
    for (const [name, input] of Object.entries(node.inputs ?? {})) {
      const encoded = this.encodeInput(input, id)
      if (encoded !== null) block.inputs[name] = encoded
    }
    return id
  }

  /** 菜单积木是 shadow 块：由输入槽 `[1, id]` 引用。 */
  menu(opcode: string, fields: Record<string, [string, string | null]>): InputNode {
    return { k: 'menu', node: { opcode, fields } }
  }

  emitMenu(opcode: string, fields: Record<string, [string, string | null]>): InputNode {
    return this.menu(opcode, fields)
  }

  emitChain(nodes: BlockNode[], parentId: string | null): string {
    if (nodes.length === 0) throw new Error('空脚本')
    let first: string | null = null
    let prev: string | null = null
    for (const node of nodes) {
      const id = this.emit(node, prev ?? parentId)
      if (prev) this.blocks[prev].next = id
      else first = id
      prev = id
    }
    return first as string
  }

  emitScript(script: ScriptSpec): void {
    const first = this.emit(script.blocks[0], null, { x: script.x, y: script.y })
    let prev = first
    for (const node of script.blocks.slice(1)) {
      const id = this.emit(node, prev)
      this.blocks[prev].next = id
      prev = id
    }
  }
}

// ---- 变量 / 广播占位构造（真正的 id 在 Builder 里解析） ----

const varField = (name: string): FieldValue => ({ var: name })
const bool = (node: BlockNode): InputNode => ({ k: 'bool', node })
const menuInput = (opcode: string, fields: Record<string, [string, string | null]>): InputNode => ({
  k: 'menu',
  node: { opcode, fields },
})
const sub = (nodes: BlockNode[]): InputNode => ({ k: 'substack', nodes })

function valInput(value: Val): InputNode {
  if (typeof value === 'string') return { k: 'lit', code: 10, v: value }
  if (typeof value === 'number') return { k: 'lit', code: 4, v: String(value) }
  if ('varRef' in value) return { k: 'var', name: value.varRef }
  return { k: 'block', node: value }
}

const block = (opcode: string, extra: Partial<BlockNode> = {}): BlockNode => ({ opcode, ...extra })

// ---- 事件 ----
export const flag = () => block('event_whenflagclicked')
export const whenBroadcast = (name: string) =>
  block('event_whenbroadcastreceived', { fields: { BROADCAST_OPTION: { broadcast: name } } })
export const whenClone = () => block('control_start_as_clone')
export const broadcast = (name: string): BlockNode =>
  block('event_broadcast', { inputs: { BROADCAST_INPUT: { k: 'broadcast', name } } })
export const broadcastAndWait = (name: string): BlockNode =>
  block('event_broadcastandwait', { inputs: { BROADCAST_INPUT: { k: 'broadcast', name } } })

// ---- 外观 ----
export const say = (message: Val) => block('looks_say', { inputs: { MESSAGE: valInput(message) } })
export const sayFor = (message: Val, secs: Val) =>
  block('looks_sayforsecs', { inputs: { MESSAGE: valInput(message), SECS: valInput(secs) } })
export const show = () => block('looks_show')
export const hide = () => block('looks_hide')
export const switchCostume = (name: string) =>
  block('looks_switchcostumeto', {
    inputs: { COSTUME: menuInput('looks_costume', { COSTUME: [name, null] }) },
  })
export const setSize = (size: Val) => block('looks_setsizeto', { inputs: { SIZE: valInput(size) } })
export const changeSize = (size: Val) => block('looks_changesizeby', { inputs: { CHANGE: valInput(size) } })

// ---- 控制 ----
export const wait = (secs: Val) => block('control_wait', { inputs: { DURATION: valInput(secs) } })
export const repeat = (times: Val, body: BlockNode[]) =>
  block('control_repeat', { inputs: { TIMES: valInput(times), SUBSTACK: sub(body) } })
export const forever = (body: BlockNode[]) =>
  block('control_forever', { inputs: { SUBSTACK: sub(body) } })
export const ifThen = (cond: BlockNode, body: BlockNode[]) =>
  block('control_if', { inputs: { CONDITION: bool(cond), SUBSTACK: sub(body) } })
export const ifElse = (cond: BlockNode, thenBody: BlockNode[], elseBody: BlockNode[]) =>
  block('control_if_else', {
    inputs: { CONDITION: bool(cond), SUBSTACK: sub(thenBody), SUBSTACK2: sub(elseBody) },
  })
export const waitUntil = (cond: BlockNode) =>
  block('control_wait_until', { inputs: { CONDITION: bool(cond) } })
export const repeatUntil = (cond: BlockNode, body: BlockNode[]) =>
  block('control_repeat_until', { inputs: { CONDITION: bool(cond), SUBSTACK: sub(body) } })
export const createCloneOf = (name: string) =>
  block('control_create_clone_of', {
    inputs: { CLONE_OPTION: menuInput('control_create_clone_of_menu', { CLONE_OPTION: [name, null] }) },
  })
export const deleteClone = () => block('control_delete_this_clone')

// ---- 变量 ----
export const varOf = (name: string) => block('data_variable', { fields: { VARIABLE: varField(name) } })
export const setVar = (name: string, value: Val) =>
  block('data_setvariableto', { fields: { VARIABLE: varField(name) }, inputs: { VALUE: valInput(value) } })
export const changeVar = (name: string, delta: Val) =>
  block('data_changevariableby', { fields: { VARIABLE: varField(name) }, inputs: { VALUE: valInput(delta) } })
export const showVar = (name: string) => block('data_showvariable', { fields: { VARIABLE: varField(name) } })
export const hideVar = (name: string) => block('data_hidevariable', { fields: { VARIABLE: varField(name) } })

// ---- 侦测 ----
export const mouseX = () => block('sensing_mousex')
export const mouseY = () => block('sensing_mousey')
export const mouseDown = () => block('sensing_mousedown')
export const timer = () => block('sensing_timer')
export const resetTimer = () => block('sensing_resettimer')
export const touching = (who: string) =>
  block('sensing_touchingobject', {
    inputs: {
      TOUCHINGOBJECTMENU: menuInput('sensing_touchingobjectmenu', { TOUCHINGOBJECTMENU: [who, null] }),
    },
  })
export const keyPressed = (key: string) =>
  block('sensing_keypressed', {
    inputs: { KEY_OPTION: menuInput('sensing_keyoptions', { KEY_OPTION: [key, null] }) },
  })

// ---- 运算 ----
export const add = (a: Val, b: Val) => block('operator_add', { inputs: { NUM1: valInput(a), NUM2: valInput(b) } })
export const subtract = (a: Val, b: Val) =>
  block('operator_subtract', { inputs: { NUM1: valInput(a), NUM2: valInput(b) } })
export const multiply = (a: Val, b: Val) =>
  block('operator_multiply', { inputs: { NUM1: valInput(a), NUM2: valInput(b) } })
export const divide = (a: Val, b: Val) =>
  block('operator_divide', { inputs: { NUM1: valInput(a), NUM2: valInput(b) } })
export const random = (from: Val, to: Val) =>
  block('operator_random', { inputs: { FROM: valInput(from), TO: valInput(to) } })
export const eq = (a: Val, b: Val) =>
  block('operator_equals', { inputs: { OPERAND1: valInput(a), OPERAND2: valInput(b) } })
export const lt = (a: Val, b: Val) =>
  block('operator_lt', { inputs: { OPERAND1: valInput(a), OPERAND2: valInput(b) } })
export const gt = (a: Val, b: Val) =>
  block('operator_gt', { inputs: { OPERAND1: valInput(a), OPERAND2: valInput(b) } })
export const and = (a: BlockNode, b: BlockNode) =>
  block('operator_and', { inputs: { OPERAND1: bool(a), OPERAND2: bool(b) } })
export const or = (a: BlockNode, b: BlockNode) =>
  block('operator_or', { inputs: { OPERAND1: bool(a), OPERAND2: bool(b) } })
export const not = (a: BlockNode) => block('operator_not', { inputs: { OPERAND: bool(a) } })
export const join = (a: Val, b: Val) =>
  block('operator_join', { inputs: { STRING1: valInput(a), STRING2: valInput(b) } })

// ---- 运动 ----
export const gotoXY = (x: Val, y: Val) =>
  block('motion_gotoxy', { inputs: { X: valInput(x), Y: valInput(y) } })
export const setX = (x: Val) => block('motion_setx', { inputs: { X: valInput(x) } })
export const setY = (y: Val) => block('motion_sety', { inputs: { Y: valInput(y) } })
export const changeXBy = (dx: Val) => block('motion_changexby', { inputs: { DX: valInput(dx) } })
export const changeYBy = (dy: Val) => block('motion_changeyby', { inputs: { DY: valInput(dy) } })
export const moveSteps = (steps: Val) => block('motion_movesteps', { inputs: { STEPS: valInput(steps) } })
export const pointInDirection = (dir: Val) =>
  block('motion_pointindirection', { inputs: { DIRECTION: valInput(dir) } })
export const xPosition = () => block('motion_xposition')
export const yPosition = () => block('motion_yposition')

// ---- 工程组装 ----

function costume(assetName: AssetName, name: string) {
  const asset = ASSETS[assetName]
  return {
    assetId: asset.md5,
    name,
    md5ext: `${asset.md5}.svg`,
    dataFormat: 'svg',
    rotationCenterX: asset.cx,
    rotationCenterY: asset.cy,
  }
}

function baseTarget() {
  return {
    variables: {} as Record<string, [string, string | number]>,
    lists: {},
    broadcasts: {} as Record<string, string>,
    comments: {},
    currentCostume: 0,
    sounds: [] as unknown[],
    volume: 100,
    tempo: 60,
  }
}

export type ScratchProjectJson = {
  targets: Record<string, unknown>[]
  monitors: Record<string, unknown>[]
  extensions: unknown[]
  meta: { semver: string; vm: string; agent: string }
}

export function buildProject(spec: ProjectSpec): ScratchProjectJson {
  const vars = new Map<string, string>()
  const broadcasts = new Map<string, string>()
  for (const v of spec.variables) vars.set(v.name, `u4var_${vars.size + 1}`)
  for (const s of spec.sprites) {
    for (const script of s.scripts) {
      collectBroadcasts(script.blocks, broadcasts)
    }
  }
  for (const script of spec.stageScripts ?? []) collectBroadcasts(script.blocks, broadcasts)
  // 重写为名字索引的稳定 id（Map 迭代顺序确定）。
  let bi = 0
  for (const name of broadcasts.keys()) broadcasts.set(name, `u4bc_${++bi}`)

  const builder = new BlockBuilder(vars, broadcasts)
  const stageBlocks: Record<string, SbBlock> = {}
  for (const script of spec.stageScripts ?? []) builder.emitScript(script)
  Object.assign(stageBlocks, builder.blocks)

  const stageVars: Record<string, [string, string | number]> = {}
  for (const v of spec.variables) stageVars[vars.get(v.name) as string] = [v.name, v.value]

  const targets: Record<string, unknown>[] = [
    {
      isStage: true,
      name: 'Stage',
      ...baseTarget(),
      variables: stageVars,
      broadcasts: Object.fromEntries([...broadcasts].map(([name, id]) => [id, name])),
      blocks: stageBlocks,
      costumes: [costume(spec.stageCostume, '背景')],
      layerOrder: 0,
    },
  ]

  spec.sprites.forEach((sprite, index) => {
    const spriteBuilder = new BlockBuilder(vars, broadcasts)
    for (const script of sprite.scripts) spriteBuilder.emitScript(script)
    targets.push({
      isStage: false,
      name: sprite.name,
      ...baseTarget(),
      blocks: spriteBuilder.blocks,
      layerOrder: index + 1,
      visible: sprite.visible ?? true,
      x: sprite.x ?? 0,
      y: sprite.y ?? 0,
      size: sprite.size ?? 100,
      direction: sprite.direction ?? 90,
      draggable: false,
      rotationStyle: sprite.rotationStyle ?? 'all around',
      costumes: [costume(sprite.costume, sprite.name)],
    })
  })

  const monitors = (spec.monitors ?? []).map((name, index) => ({
    id: vars.get(name),
    mode: 'default',
    opcode: 'data_variable',
    params: { VARIABLE: name },
    spriteName: null,
    value: 0,
    width: 0,
    height: 0,
    x: 5,
    y: 5 + index * 26,
    visible: true,
    sliderMin: 0,
    sliderMax: 100,
    isDiscrete: true,
  }))

  return {
    targets,
    monitors,
    extensions: [],
    meta: { semver: '3.0.0', vm: '5.0.300', agent: spec.agent },
  }
}

/** 扫描脚本里出现的广播名；按首次出现顺序固定 id，保证每次生成一致。 */
function collectBroadcasts(nodes: BlockNode[], out: Map<string, string>): void {
  for (const node of nodes) {
    for (const field of Object.values(node.fields ?? {})) {
      if (!Array.isArray(field) && 'broadcast' in field) out.set(field.broadcast, '')
    }
    for (const input of Object.values(node.inputs ?? {})) {
      if (input.k === 'broadcast') out.set(input.name, '')
      if (input.k === 'block' || input.k === 'bool' || input.k === 'menu') collectBroadcasts([input.node], out)
      if (input.k === 'substack') collectBroadcasts(input.nodes, out)
    }
  }
}

/** 生成真实 .sb3 字节（project.json + 用到的全部 SVG）。 */
export async function buildSb3(spec: ProjectSpec): Promise<ArrayBuffer> {
  const project = buildProject(spec)
  const zip = new JSZip()
  zip.file('project.json', JSON.stringify(project))
  const used = new Set<AssetName>([spec.stageCostume])
  for (const sprite of spec.sprites) used.add(sprite.costume)
  for (const name of used) zip.file(`${ASSETS[name].md5}.svg`, ASSETS[name].svg)
  return zip.generateAsync({ type: 'arraybuffer' })
}
