/**
 * G3 课程工程构造器（RELEASE-105）。
 *
 * 把课程脚本编译成 Scratch 3 原生 project.json 并打包 .sb3。积木行为
 * 全部由真实 scratch-vm 执行，本文件不模拟任何积木结果。生成物可直接
 * 在 Scratch GUI 中打开、拖动、修改、保存。
 *
 * 这是测试与素材生成工具（Node），不进入浏览器运行时代码；课程页面只
 * 读取已生成的 .sb3，判定走真实 VM。
 */

import { createHash } from 'node:crypto'
import JSZip from 'jszip'

import { ASSETS } from './assets-u3.mjs'

const md5 = (text) => createHash('md5').update(text).digest('hex')

let serial = 0
const nextId = (prefix) => `${prefix}${++serial}`

// ---- 值 / 输入 ----

export const V = (name) => ({ varRef: name })
export const B = (name) => ({ broadcastRef: name })

const varField = (name) => ({ var: name })

function valInput(value) {
  if (typeof value === 'string') return { k: 'lit', code: 10, v: value }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return { k: 'lit', code: typeof value === 'boolean' ? 10 : 4, v: String(value) }
  }
  if (value && typeof value === 'object' && 'varRef' in value) return { k: 'var', name: value.varRef }
  if (value && typeof value === 'object' && 'broadcastRef' in value) {
    return { k: 'broadcast', name: value.broadcastRef }
  }
  return { k: 'block', node: value }
}
const bool = (node) => ({ k: 'bool', node })
const menu = (opcode, fields) => ({ k: 'menu', node: { opcode, fields } })
const sub = (nodes) => ({ k: 'substack', nodes })

const block = (opcode, extra = {}) => ({ opcode, ...extra })

// ---- 事件 ----
export const flag = () => block('event_whenflagclicked')
export const whenKey = (key) => block('event_whenkeypressed', { fields: { KEY_OPTION: [key, null] } })
export const whenClicked = () => block('event_whenthisspriteclicked')
export const whenClone = () => block('control_start_as_clone')
export const whenBroadcast = (name) => block('event_whenbroadcastreceived', { fields: { BROADCAST_OPTION: B(name) } })
export const whenBackdrop = (name) => block('event_whenbackdropswitchesto', { fields: { BACKDROP: [name, null] } })
export const broadcast = (name) => block('event_broadcast', { inputs: { BROADCAST_INPUT: { k: 'broadcast', name } } })
export const broadcastAndWait = (name) =>
  block('event_broadcastandwait', { inputs: { BROADCAST_INPUT: { k: 'broadcast', name } } })

// ---- 外观 ----
export const say = (message) => block('looks_say', { inputs: { MESSAGE: valInput(message) } })
export const sayFor = (message, secs) =>
  block('looks_sayforsecs', { inputs: { MESSAGE: valInput(message), SECS: valInput(secs) } })
export const think = (message) => block('looks_think', { inputs: { MESSAGE: valInput(message) } })
export const show = () => block('looks_show')
export const hide = () => block('looks_hide')
export const switchCostume = (name) =>
  block('looks_switchcostumeto', { inputs: { COSTUME: menu('looks_costume', { COSTUME: [name, null] }) } })
export const nextCostume = () => block('looks_nextcostume')
export const costumeNumber = () => block('looks_costumenumbername', { fields: { NUMBER_NAME: ['number', null] } })
export const costumeName = () => block('looks_costumenumbername', { fields: { NUMBER_NAME: ['name', null] } })
export const setSize = (size) => block('looks_setsizeto', { inputs: { SIZE: valInput(size) } })
export const changeSize = (size) => block('looks_changesizeby', { inputs: { CHANGE: valInput(size) } })
export const switchBackdrop = (name) =>
  block('looks_switchbackdropto', { inputs: { BACKDROP: menu('looks_backdrops', { BACKDROP: [name, null] }) } })

// ---- 运动 ----
export const gotoXY = (x, y) => block('motion_gotoxy', { inputs: { X: valInput(x), Y: valInput(y) } })
export const setX = (x) => block('motion_setx', { inputs: { X: valInput(x) } })
export const setY = (y) => block('motion_sety', { inputs: { Y: valInput(y) } })
export const changeXBy = (dx) => block('motion_changexby', { inputs: { DX: valInput(dx) } })
export const changeYBy = (dy) => block('motion_changeyby', { inputs: { DY: valInput(dy) } })
export const moveSteps = (steps) => block('motion_movesteps', { inputs: { STEPS: valInput(steps) } })
export const pointInDirection = (direction) =>
  block('motion_pointindirection', { inputs: { DIRECTION: valInput(direction) } })
export const turnRight = (degrees) => block('motion_turnright', { inputs: { DEGREES: valInput(degrees) } })
export const turnLeft = (degrees) => block('motion_turnleft', { inputs: { DEGREES: valInput(degrees) } })
export const xPosition = () => block('motion_xposition')
export const yPosition = () => block('motion_yposition')
export const direction = () => block('motion_direction')
export const ifOnEdgeBounce = () => block('motion_ifonedgebounce')
export const setRotationStyle = (style) =>
  block('motion_setrotationstyle', { fields: { STYLE: [style, null] } })

// ---- 控制 ----
export const wait = (secs) => block('control_wait', { inputs: { DURATION: valInput(secs) } })
export const repeat = (times, body) =>
  block('control_repeat', { inputs: { TIMES: valInput(times), SUBSTACK: sub(body) } })
export const forever = (body) => block('control_forever', { inputs: { SUBSTACK: sub(body) } })
export const ifThen = (condition, body) =>
  block('control_if', { inputs: { CONDITION: bool(condition), SUBSTACK: sub(body) } })
export const ifElse = (condition, thenBody, elseBody) =>
  block('control_if_else', {
    inputs: { CONDITION: bool(condition), SUBSTACK: sub(thenBody), SUBSTACK2: sub(elseBody) },
  })
export const waitUntil = (condition) => block('control_wait_until', { inputs: { CONDITION: bool(condition) } })
export const repeatUntil = (condition, body) =>
  block('control_repeat_until', { inputs: { CONDITION: bool(condition), SUBSTACK: sub(body) } })
export const createCloneOf = (name) =>
  block('control_create_clone_of', {
    inputs: { CLONE_OPTION: menu('control_create_clone_of_menu', { CLONE_OPTION: [name, null] }) },
  })
export const deleteClone = () => block('control_delete_this_clone')
export const stopAll = () => block('control_stop', { fields: { STOP_OPTION: ['all', null] }, mutation: { tagName: 'mutation', children: [], hasnext: 'false' } })
export const stopThisScript = () => block('control_stop', { fields: { STOP_OPTION: ['this script', null] }, mutation: { tagName: 'mutation', children: [], hasnext: 'false' } })
export const stopOtherScripts = () => block('control_stop', { fields: { STOP_OPTION: ['other scripts in sprite', null] }, mutation: { tagName: 'mutation', children: [], hasnext: 'true' } })
export const createCloneOfName = createCloneOf

// ---- 变量 / 列表 ----
export const varOf = (name) => block('data_variable', { fields: { VARIABLE: varField(name) } })
export const setVar = (name, value) =>
  block('data_setvariableto', { fields: { VARIABLE: varField(name) }, inputs: { VALUE: valInput(value) } })
export const changeVar = (name, delta) =>
  block('data_changevariableby', { fields: { VARIABLE: varField(name) }, inputs: { VALUE: valInput(delta) } })
export const showVar = (name) => block('data_showvariable', { fields: { VARIABLE: varField(name) } })
export const hideVar = (name) => block('data_hidevariable', { fields: { VARIABLE: varField(name) } })
export const listField = (name) => block('data_list', { fields: { LIST: { listRef: name } } })
export const addToList = (name, item) =>
  block('data_addtolist', { fields: { LIST: { listRef: name } }, inputs: { ITEM: valInput(item) } })
export const deleteOfList = (name, index) =>
  block('data_deleteoflist', { fields: { LIST: { listRef: name } }, inputs: { INDEX: indexInput(index) } })
export const deleteAllOfList = (name) => deleteOfList(name, 'all')
export const insertAtList = (name, index, item) =>
  block('data_insertatlist', {
    fields: { LIST: { listRef: name } },
    inputs: { INDEX: indexInput(index), ITEM: valInput(item) },
  })
export const replaceItemOfList = (name, index, item) =>
  block('data_replaceitemoflist', {
    fields: { LIST: { listRef: name } },
    inputs: { INDEX: indexInput(index), ITEM: valInput(item) },
  })
export const itemOfList = (name, index) =>
  block('data_itemoflist', { fields: { LIST: { listRef: name } }, inputs: { INDEX: indexInput(index) } })
export const listLength = (name) => block('data_lengthoflist', { fields: { LIST: { listRef: name } } })
export const listContains = (name, item) =>
  block('data_listcontainsitem', { fields: { LIST: { listRef: name } }, inputs: { ITEM: valInput(item) } })
export const showList = (name) => block('data_showlist', { fields: { LIST: { listRef: name } } })
export const hideList = (name) => block('data_hidelist', { fields: { LIST: { listRef: name } } })

function indexInput(index) {
  if (typeof index === 'number') return { k: 'lit', code: 7, v: String(index) }
  if (typeof index === 'string' && /^(all|last|random)$/.test(index)) return { k: 'lit', code: 7, v: index }
  return valInput(index)
}

// ---- 侦测 ----
export const keyPressed = (key) =>
  block('sensing_keypressed', { inputs: { KEY_OPTION: menu('sensing_keyoptions', { KEY_OPTION: [key, null] }) } })
export const mouseDown = () => block('sensing_mousedown')
export const mouseX = () => block('sensing_mousex')
export const mouseY = () => block('sensing_mousey')
export const timer = () => block('sensing_timer')
export const resetTimer = () => block('sensing_resettimer')
export const touching = (who) =>
  block('sensing_touchingobject', {
    inputs: { TOUCHINGOBJECTMENU: menu('sensing_touchingobjectmenu', { TOUCHINGOBJECTMENU: [who, null] }) },
  })
export const distanceTo = (who) =>
  block('sensing_distanceto', {
    inputs: { DISTANCETOMENU: menu('sensing_distancetomenu', { DISTANCETOMENU: [who, null] }) },
  })
export const ofObject = (property, object) =>
  block('sensing_of', {
    fields: { PROPERTY: [property, null] },
    inputs: { OBJECT: menu('sensing_of_object_menu', { OBJECT: [object, null] }) },
  })

// ---- 运算 ----
export const add = (a, b) => block('operator_add', { inputs: { NUM1: valInput(a), NUM2: valInput(b) } })
export const subtract = (a, b) => block('operator_subtract', { inputs: { NUM1: valInput(a), NUM2: valInput(b) } })
export const multiply = (a, b) => block('operator_multiply', { inputs: { NUM1: valInput(a), NUM2: valInput(b) } })
export const divide = (a, b) => block('operator_divide', { inputs: { NUM1: valInput(a), NUM2: valInput(b) } })
export const mod = (a, b) => block('operator_mod', { inputs: { NUM1: valInput(a), NUM2: valInput(b) } })
export const round = (a) => block('operator_round', { inputs: { NUM: valInput(a) } })
export const mathop = (op, a) => block('operator_mathop', { fields: { OPERATOR: [op, null] }, inputs: { NUM: valInput(a) } })
export const random = (from, to) => block('operator_random', { inputs: { FROM: valInput(from), TO: valInput(to) } })
export const eq = (a, b) => block('operator_equals', { inputs: { OPERAND1: valInput(a), OPERAND2: valInput(b) } })
export const lt = (a, b) => block('operator_lt', { inputs: { OPERAND1: valInput(a), OPERAND2: valInput(b) } })
export const gt = (a, b) => block('operator_gt', { inputs: { OPERAND1: valInput(a), OPERAND2: valInput(b) } })
export const and = (a, b) => block('operator_and', { inputs: { OPERAND1: bool(a), OPERAND2: bool(b) } })
export const or = (a, b) => block('operator_or', { inputs: { OPERAND1: bool(a), OPERAND2: bool(b) } })
export const not = (a) => block('operator_not', { inputs: { OPERAND: bool(a) } })
export const join = (a, b) => block('operator_join', { inputs: { STRING1: valInput(a), STRING2: valInput(b) } })

// ---- 画笔 ----
export const penClear = () => block('pen_clear')
export const penDown = () => block('pen_penDown')
export const penUp = () => block('pen_penUp')
export const setPenSize = (size) => block('pen_setPenSizeTo', { inputs: { SIZE: valInput(size) } })
export const setPenColor = (color) => block('pen_setPenColorToColor', { inputs: { COLOR: valInput(color) } })
export const changePenColorParam = (param, value) =>
  block('pen_changePenColorParamBy', {
    inputs: {
      COLOR_PARAM: menu('pen_menu_colorParam', { colorParam: [param, null] }),
      VALUE: valInput(value),
    },
  })
export const setPenColorParam = (param, value) =>
  block('pen_setPenColorParamTo', {
    inputs: {
      COLOR_PARAM: menu('pen_menu_colorParam', { colorParam: [param, null] }),
      VALUE: valInput(value),
    },
  })
export const stamp = () => block('pen_stamp')

// ---- 自制积木 ----
/**
 * 定义自制积木。
 * @param {string} proccode 例如 "画星形 %s"
 * @param {{id:string,name:string,default:string}[]} args
 * @param {object[]} body
 */
export const defineProc = (proccode, args, body) => ({
  opcode: 'procedures_definition',
  inputs: {
    custom_block: {
      k: 'menu',
      node: {
        opcode: 'procedures_prototype',
        shadow: true,
        mutation: {
          tagName: 'mutation',
          children: [],
          proccode,
          argumentids: JSON.stringify(args.map((arg) => arg.id)),
          argumentnames: JSON.stringify(args.map((arg) => arg.name)),
          argumentdefaults: JSON.stringify(args.map((arg) => arg.default ?? '')),
          warp: 'false',
        },
        inputs: Object.fromEntries(
          args.map((arg) => [
            arg.id,
            { k: 'menu', node: { opcode: 'argument_reporter_string_number', fields: { VALUE: [arg.name, null] }, shadow: true } },
          ]),
        ),
      },
    },
  },
  procBody: body,
})

export const callProc = (proccode, args = [], warp = false) => ({
  opcode: 'procedures_call',
  mutation: {
    tagName: 'mutation',
    children: [],
    proccode,
    argumentids: JSON.stringify(args.map((arg) => arg.id)),
    warp: String(warp),
  },
  inputs: Object.fromEntries(args.map((arg) => [arg.id, valInput(arg.value)])),
})

export const argOf = (name) => block('argument_reporter_string_number', { fields: { VALUE: [name, null] } })

// ---- 编译 ----

class BlockWriter {
  constructor(vars, lists, broadcasts, targetName) {
    this.blocks = {}
    this.vars = vars
    this.lists = lists
    this.broadcasts = broadcasts
    this.prefix = targetName.replace(/\W/g, '').slice(0, 4) || 't'
  }

  id() {
    return nextId(`g3${this.prefix}`)
  }

  fieldValue(value) {
    if (Array.isArray(value)) return value
    if ('var' in value) {
      const id = this.vars.get(value.var)
      if (!id) throw new Error(`未知变量：${value.var}`)
      return [value.var, id]
    }
    if ('listRef' in value) {
      const id = this.lists.get(value.listRef)
      if (!id) throw new Error(`未知列表：${value.listRef}`)
      return [value.listRef, id]
    }
    if ('broadcastRef' in value) {
      const id = this.broadcasts.get(value.broadcastRef)
      if (!id) throw new Error(`未知广播：${value.broadcastRef}`)
      return [value.broadcastRef, id]
    }
    throw new Error(`未知字段值：${JSON.stringify(value)}`)
  }

  encodeInput(input, parentId) {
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
        return [2, this.emitChain(input.nodes, parentId)]
      }
      case 'broadcast': {
        const id = this.broadcasts.get(input.name)
        if (!id) throw new Error(`未知广播：${input.name}`)
        return [1, [11, input.name, id]]
      }
      case 'var': {
        const varId = this.vars.get(input.name)
        if (!varId) throw new Error(`未知变量：${input.name}`)
        const id = this.emit({ opcode: 'data_variable', fields: { VARIABLE: [input.name, varId] } }, parentId)
        return [3, id, [12, input.name, varId]]
      }
      default:
        throw new Error(`未知输入：${input.k}`)
    }
  }

  emit(node, parentId, top, shadow = node.shadow === true) {
    if (node.opcode === 'procedures_definition') return this.emitProcedure(node, top)
    const id = this.id()
    const fields = {}
    for (const [name, value] of Object.entries(node.fields ?? {})) fields[name] = this.fieldValue(value)
    const out = {
      opcode: node.opcode,
      next: null,
      parent: parentId,
      inputs: {},
      fields,
      shadow,
      topLevel: top !== undefined,
    }
    if (top) {
      out.x = top.x
      out.y = top.y
    }
    if (node.mutation) out.mutation = node.mutation
    this.blocks[id] = out
    for (const [name, input] of Object.entries(node.inputs ?? {})) {
      const encoded = this.encodeInput(input, id)
      if (encoded !== null) out.inputs[name] = encoded
    }
    return id
  }

  emitProcedure(node, top) {
    const id = this.id()
    const out = {
      opcode: 'procedures_definition',
      next: null,
      parent: null,
      inputs: {},
      fields: {},
      shadow: false,
      topLevel: top !== undefined,
      x: top?.x ?? 0,
      y: top?.y ?? 0,
    }
    this.blocks[id] = out
    const proto = node.inputs.custom_block.node
    const protoId = this.id()
    const protoOut = {
      opcode: proto.opcode,
      next: null,
      parent: id,
      inputs: {},
      fields: {},
      shadow: true,
      topLevel: false,
      mutation: proto.mutation,
    }
    this.blocks[protoId] = protoOut
    for (const [argId, input] of Object.entries(proto.inputs ?? {})) {
      const argId2 = this.emit(input.node, protoId, undefined, true)
      protoOut.inputs[argId] = [1, argId2]
    }
    out.inputs.custom_block = [1, protoId]
    if (node.procBody?.length) {
      // 定义里的脚本是“顶层定义块”的 next 链。
      let prev = id
      for (const child of node.procBody) {
        const childId = this.emit(child, prev)
        this.blocks[prev].next = childId
        prev = childId
      }
    }
    return id
  }

  emitChain(nodes, parentId) {
    let first = null
    let prev = null
    for (const node of nodes) {
      const id = this.emit(node, prev ?? parentId)
      if (prev) this.blocks[prev].next = id
      else first = id
      prev = id
    }
    return first
  }

  emitScript(script) {
    const first = this.emit(script.blocks[0], null, { x: script.x, y: script.y })
    let prev = first
    for (const node of script.blocks.slice(1)) {
      const id = this.emit(node, prev)
      this.blocks[prev].next = id
      prev = id
    }
  }
}

function costume(assetName, name) {
  const asset = ASSETS[assetName]
  if (!asset) throw new Error(`未知素材：${assetName}`)
  const digest = md5(asset.svg)
  return {
    assetId: digest,
    name: name ?? asset.name,
    md5ext: `${digest}.svg`,
    dataFormat: 'svg',
    rotationCenterX: asset.cx,
    rotationCenterY: asset.cy,
  }
}

function collectBroadcasts(nodes, out) {
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue
    for (const field of Object.values(node.fields ?? {})) {
      if (!Array.isArray(field) && field && 'broadcastRef' in field) out.set(field.broadcastRef, '')
    }
    for (const input of Object.values(node.inputs ?? {})) {
      if (input.k === 'broadcast') out.set(input.name, '')
      if (input.k === 'block' || input.k === 'bool' || input.k === 'menu') collectBroadcasts([input.node], out)
      if (input.k === 'substack') collectBroadcasts(input.nodes, out)
    }
    if (node.procBody) collectBroadcasts(node.procBody, out)
  }
}

/**
 * @param {object} spec
 * @param {string} spec.agent
 * @param {string} spec.stageCostume
 * @param {{name:string,value:string|number}[]} [spec.variables]
 * @param {{name:string,value:unknown[]}[]} [spec.lists]
 * @param {{name:string}[]} [spec.monitors] 变量监视器
 * @param {{name:string,width?:number,height?:number,x?:number,y?:number}[]} [spec.listMonitors]
 * @param {object[]} [spec.stageScripts]
 * @param {object[]} spec.sprites
 * @param {string[]} [spec.extensions]
 */
export function buildProject(spec) {
  serial = 0
  const vars = new Map()
  const lists = new Map()
  const broadcasts = new Map()
  for (const v of spec.variables ?? []) vars.set(v.name, `g3var_${vars.size + 1}`)
  for (const l of spec.lists ?? []) lists.set(l.name, `g3list_${lists.size + 1}`)
  for (const script of spec.stageScripts ?? []) collectBroadcasts(script.blocks, broadcasts)
  for (const sprite of spec.sprites) for (const script of sprite.scripts ?? []) collectBroadcasts(script.blocks, broadcasts)
  let bcIndex = 0
  for (const name of [...broadcasts.keys()]) broadcasts.set(name, `g3bc_${++bcIndex}`)

  const stageVars = {}
  for (const v of spec.variables ?? []) stageVars[vars.get(v.name)] = [v.name, v.value]
  const stageLists = {}
  for (const l of spec.lists ?? []) stageLists[lists.get(l.name)] = [l.name, l.value ?? []]

  const stageWriter = new BlockWriter(vars, lists, broadcasts, 'stage')
  for (const script of spec.stageScripts ?? []) stageWriter.emitScript(script)

  const targets = [
    {
      isStage: true,
      name: 'Stage',
      variables: stageVars,
      lists: stageLists,
      broadcasts: Object.fromEntries([...broadcasts].map(([name, id]) => [id, name])),
      blocks: stageWriter.blocks,
      comments: {},
      currentCostume: 0,
      costumes: (spec.stageCostumes ?? [spec.stageCostume]).map((assetName) => costume(assetName)),
      sounds: [],
      volume: 100,
      layerOrder: 0,
      tempo: 60,
      videoTransparency: 50,
      videoState: 'on',
      textToSpeechLanguage: null,
    },
  ]

  spec.sprites.forEach((sprite, index) => {
    const writer = new BlockWriter(vars, lists, broadcasts, sprite.name)
    for (const script of sprite.scripts ?? []) writer.emitScript(script)
    const costumes = [sprite.costume ?? spec.defaultCostume, ...(sprite.extraCostumes ?? [])]
    targets.push({
      isStage: false,
      name: sprite.name,
      variables: sprite.localVariables ?? {},
      lists: {},
      broadcasts: {},
      blocks: writer.blocks,
      comments: {},
      currentCostume: 0,
      costumes: costumes.map((assetName) => costume(assetName)),
      sounds: [],
      volume: 100,
      layerOrder: index + 1,
      visible: sprite.visible ?? true,
      x: sprite.x ?? 0,
      y: sprite.y ?? 0,
      size: sprite.size ?? 100,
      direction: sprite.direction ?? 90,
      draggable: false,
      rotationStyle: sprite.rotationStyle ?? 'all around',
    })
  })

  const monitors = []
  for (const name of spec.monitors ?? []) {
    monitors.push({
      id: vars.get(name),
      mode: 'default',
      opcode: 'data_variable',
      params: { VARIABLE: name },
      spriteName: null,
      value: 0,
      width: 0,
      height: 0,
      x: 5,
      y: 5 + monitors.length * 26,
      visible: true,
      sliderMin: 0,
      sliderMax: 100,
      isDiscrete: true,
    })
  }
  for (const list of spec.listMonitors ?? []) {
    monitors.push({
      id: lists.get(list.name),
      mode: 'list',
      opcode: 'data_listcontents',
      params: { LIST: list.name },
      spriteName: null,
      value: [],
      width: list.width ?? 180,
      height: list.height ?? 140,
      x: list.x ?? 5,
      y: list.y ?? 5,
      visible: true,
    })
  }

  return {
    targets,
    monitors,
    extensions: spec.extensions ?? [],
    meta: { semver: '3.0.0', vm: '5.0.300', agent: spec.agent ?? 'KidsCoding G3' },
  }
}

export async function buildSb3(spec) {
  const project = buildProject(spec)
  const zip = new JSZip()
  // 固定时间戳：同一课程配置每次生成的 .sb3 字节完全一致，便于复核。
  const date = new Date('2020-01-01T00:00:00Z')
  zip.file('project.json', JSON.stringify(project), { date })
  const used = new Set()
  const collect = (target) => {
    for (const c of target.costumes) used.add(c.md5ext)
  }
  project.targets.forEach(collect)
  for (const [key, asset] of Object.entries(ASSETS)) {
    const digest = md5(asset.svg)
    if (used.has(`${digest}.svg`)) zip.file(`${digest}.svg`, asset.svg, { date })
  }
  return zip.generateAsync({ type: 'arraybuffer' })
}

export { ASSETS }
