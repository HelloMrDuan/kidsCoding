/**
 * G3 高阶课程的真实执行观察器（RELEASE-105）。
 *
 * 只使用仓库既有 loadVmEngine 加载的官方 scratch-vm，在 30fps 虚拟时钟下
 * 逐帧运行孩子导出的 .sb3，并包裹 VM 原生原语采集真实执行轨迹：
 * 变量/列表操作、广播、克隆生灭、造型切换、说话、画笔、自制积木调用、
 * 碰撞检查、按键与停止。判定只使用这些真实记录，绝不用“积木存在”冒充
 * “积木运行过”。
 *
 * 与浏览器 GUI 的差别只有两点，均如实记录在课程说明里：
 * 1. 没有 scratch-render，碰撞用角色造型尺寸的矩形包围盒计算（课程素材
 *    都是矩形/圆形轮廓，真实 GUI 中另有视觉验收）；
 * 2. 时间按虚拟 30fps 推进，`等待`、滑行、计时器都走 runtime.currentMSecs，
 *    与 Scratch 3 的块定义一致；`说 2 秒` 也用同一虚拟时钟重写，避免真实
 *    定时器把课堂判定拖到 30 秒以外。
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
import JSZip from 'jszip'

import { loadVmEngine } from '@/features/lessons/g2-u3-l02/studio/run-trace'

export type G3CheckLayer = 'stage' | 'task' | 'knowledge'

export type G3Basic = {
  id: string
  name: string
  clone: boolean
  x: number
  y: number
  size: number
  direction: number
  costume: string
  visible: boolean
}

export type G3Event =
  | { type: 'flag'; run: number; frame: number }
  | { type: 'key'; run: number; frame: number; key: string; down: boolean }
  | { type: 'var'; run: number; frame: number; target: string; name: string; value: unknown; previous: unknown; by: number | null }
  | { type: 'list'; run: number; frame: number; target: string; name: string; op: 'add' | 'delete' | 'insert' | 'replace' | 'clear'; item?: unknown; index?: unknown; value: unknown[] }
  | { type: 'broadcast'; run: number; frame: number; target: string; name: string }
  | { type: 'say'; run: number; frame: number; target: string; text: string }
  | { type: 'costume'; run: number; frame: number; target: string; costume: string; index: number }
  | { type: 'backdrop'; run: number; frame: number; name: string }
  | { type: 'motion'; run: number; frame: number; target: string; op: string; from: [number, number]; to: [number, number]; steps: number | null; direction: number; penDown: boolean }
  | { type: 'pen'; run: number; frame: number; target: string; op: 'down' | 'up' | 'clear' | 'color' | 'colorParam' | 'size' | 'stamp'; value: unknown; down: boolean }
  | { type: 'clone'; run: number; frame: number; actor: string; action: 'create' | 'delete'; clone: string; name: string; x: number; y: number }
  | { type: 'touch'; run: number; frame: number; target: string; who: string; result: boolean }
  | { type: 'procedure'; run: number; frame: number; target: string; proccode: string; vars: Record<string, unknown> }
  | { type: 'stop'; run: number; frame: number; target: string; option: string }

export type G3Sample = { run: number; frame: number; targets: Record<string, { x: number; y: number; direction: number; costume: string; size: number; visible: boolean }> }

export type G3Trace = {
  frames: number
  runs: number
  finished: boolean
  endReason: 'finished' | 'frames' | 'driver' | 'error'
  error: string | null
  events: G3Event[]
  samples: G3Sample[]
  finalTargets: G3Basic[]
  finalVars: Record<string, unknown>
  finalLists: Record<string, unknown[]>
}

export type G3DriveContext = {
  frame: number
  run: number
  targets: () => G3Basic[]
  vars: () => Record<string, unknown>
  lists: () => Record<string, unknown[]>
  pressed: (key: string) => boolean
}

export type G3Drive = (context: G3DriveContext) => { keys?: Record<string, boolean>; done?: boolean } | void

export type G3RunOptions = {
  frames?: number
  runs?: number
  seed?: number
  drive?: G3Drive
  yieldEvery?: number
  stopWhen?: (trace: G3Trace) => boolean
}

const FRAME_MS = 1000 / 30
const DEFAULT_FRAMES = 600

function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const KEY_TO_IO: Record<string, string> = {
  space: ' ',
  'left arrow': 'ArrowLeft',
  'right arrow': 'ArrowRight',
  'up arrow': 'ArrowUp',
  'down arrow': 'ArrowDown',
  enter: 'Enter',
}

function toIoKey(key: string) {
  return KEY_TO_IO[key] ?? key
}

function nameOf(target: any): string {
  return String(target?.sprite?.name ?? '')
}

function labelOf(target: any): string {
  const name = nameOf(target)
  return target?.isOriginal === false ? `${name}#${String(target.id ?? '').slice(-4)}` : name
}

/** 角色包围盒（造型旋转中心是半宽/半高，素材都以此绘制）。 */
function box(target: any): { x: number; y: number; w: number; h: number } | null {
  if (!target || target.isStage || target.visible === false) return null
  const costume = target.sprite?.costumes?.[target.currentCostume]
  if (!costume) return null
  const scale = (target.size ?? 100) / 100
  const w = Math.max(2, Math.abs(costume.rotationCenterX * 2) * scale)
  const h = Math.max(2, Math.abs(costume.rotationCenterY * 2) * scale)
  return { x: target.x, y: target.y, w, h }
}

function overlaps(a: ReturnType<typeof box>, b: ReturnType<typeof box>) {
  if (!a || !b) return false
  return Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h
}

function touchingTarget(runtime: any, target: any, who: string): boolean {
  if (who === '_mouse_') {
    const mouse = runtime.ioDevices?.mouse
    const bounds = box(target)
    if (!bounds || !mouse) return false
    return Math.abs(bounds.x - (mouse.getX?.() ?? 0)) * 2 < bounds.w &&
      Math.abs(bounds.y - (mouse.getY?.() ?? 0)) * 2 < bounds.h
  }
  const self = box(target)
  if (!self) return false
  if (who === '_edge_') {
    return self.x - self.w / 2 < -240 || self.x + self.w / 2 > 240 ||
      self.y - self.h / 2 < -180 || self.y + self.h / 2 > 180
  }
  return runtime.targets.some((other: any) => other !== target && nameOf(other) === who && overlaps(self, box(other)))
}

/* =====================================================================
 * OPS-061（RELEASE-105 产品问题 2）：悬空积木引用的前置校验。
 *
 * 事故：学生作品里某块积木的输入引用了已被删除的积木（输入槽里留着
 * 不存在的块 id，如 V5/V8）时，judge VM 在执行到这块积木时直接崩溃，
 * 报错是英文原文 `Cannot read properties of null (reading '_isHat')`
 * （scratch-vm 执行缓存里取不到被引用的块），检查抽取 0 次，学生看到
 * 的就是这句英文报错。
 *
 * 修复：VM 读工程之前，先读 project.json 做纯数据校验——每个角色的
 * 每块积木的输入引用（块 id 与影子 id）、next、parent 必须指向本角色
 * 已有的块 id；有一处悬空就直接抛中文错，不让 VM 去读这份坏工程，
 * 也不让英文报错原样抛给学生。校验只读不改，不放宽任何判定标准：
 * 悬空的作品本来就跑不起来，中文提示只是把“崩溃”换成“告诉孩子
 * 去编辑器里重新连好这块积木”。
 * ===================================================================== */

export type DanglingReferenceKind = 'input' | 'shadow' | 'next' | 'parent'
export type DanglingReference = {
  /** 引用所在的角色名。 */
  target: string
  /** 引用所在的积木 id。 */
  blockId: string
  kind: DanglingReferenceKind
  /** 悬空的输入槽名（kind 为 input/shadow 时才有）。 */
  input?: string
  /** 被引用但不存在的积木 id。 */
  ref: string
}

/**
 * 找出工程里全部悬空的积木引用（纯函数，不读 VM、不改工程）。
 * 覆盖原始 sb3 的输入数组描述（[1, id]、[2, 块 id, 影子 id]、
 * [3, 块 id, 影子]，影子是原始值数组时不校验）与已反序列化的
 * {block, shadow} 对象两种形态，以及 next / parent。
 */
export function findDanglingBlockReferences(project: unknown): DanglingReference[] {
  const found: DanglingReference[] = []
  if (!project || typeof project !== 'object') return found
  const targets = (project as { targets?: unknown }).targets
  if (!Array.isArray(targets)) return found
  for (const target of targets) {
    if (!target || typeof target !== 'object') continue
    const t = target as { name?: unknown; blocks?: unknown }
    const targetName = typeof t.name === 'string' ? t.name : '（未命名角色）'
    const blocks = t.blocks
    if (!blocks || typeof blocks !== 'object') continue
    const byId = blocks as Record<string, unknown>
    const ids = new Set(Object.keys(byId))
    for (const [blockId, raw] of Object.entries(byId)) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue
      const block = raw as { inputs?: unknown; next?: unknown; parent?: unknown }
      if (block.inputs && typeof block.inputs === 'object') {
        for (const [inputName, desc] of Object.entries(block.inputs as Record<string, unknown>)) {
          if (Array.isArray(desc)) {
            const kind = desc[0]
            if (kind === 1 && typeof desc[1] === 'string' && !ids.has(desc[1])) {
              found.push({ target: targetName, blockId, kind: 'input', input: inputName, ref: desc[1] })
            } else if ((kind === 2 || kind === 3) && typeof desc[1] === 'string' && !ids.has(desc[1])) {
              found.push({ target: targetName, blockId, kind: 'input', input: inputName, ref: desc[1] })
            }
            if ((kind === 2 || kind === 3) && typeof desc[2] === 'string' && !ids.has(desc[2])) {
              found.push({ target: targetName, blockId, kind: 'shadow', input: inputName, ref: desc[2] })
            }
          } else if (desc && typeof desc === 'object') {
            const d = desc as { block?: unknown; shadow?: unknown }
            if (typeof d.block === 'string' && !ids.has(d.block)) {
              found.push({ target: targetName, blockId, kind: 'input', input: inputName, ref: d.block })
            }
            if (typeof d.shadow === 'string' && !ids.has(d.shadow)) {
              found.push({ target: targetName, blockId, kind: 'shadow', input: inputName, ref: d.shadow })
            }
          }
        }
      }
      if (typeof block.next === 'string' && !ids.has(block.next)) {
        found.push({ target: targetName, blockId, kind: 'next', ref: block.next })
      }
      if (typeof block.parent === 'string' && !ids.has(block.parent)) {
        found.push({ target: targetName, blockId, kind: 'parent', ref: block.parent })
      }
    }
  }
  return found
}

/** 有一处悬空引用就抛中文错（附前 3 处定位，不贴英文原文）。 */
export function validateProjectBlocks(project: unknown): void {
  const dangling = findDanglingBlockReferences(project)
  if (dangling.length === 0) return
  const first = dangling.slice(0, 3).map((d) => {
    const where =
      d.kind === 'input' ? `输入「${d.input ?? ''}」` :
      d.kind === 'shadow' ? `输入「${d.input ?? ''}」的影子积木` :
      d.kind === 'next' ? '下一块' : '上一块'
    return `「${d.target}」的积木${where}引用了不存在的积木`
  }).join('；')
  throw new Error(
    `作品里有积木引用了已经被删除的积木（${first}${dangling.length > 3 ? `，共 ${dangling.length} 处` : ''}），请在编辑器里找到断开的积木、重新连接后保存，再点检查。`,
  )
}

/** 从 .sb3 里读 project.json（读不到或解析失败同样给中文错）。 */
export async function readProjectJson(bytes: ArrayBuffer): Promise<unknown> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(bytes)
  } catch {
    throw new Error('作品文件损坏，读不到工程内容，请重新保存作品再检查。')
  }
  const file = zip.file('project.json')
  if (!file) throw new Error('作品里没有 project.json，请重新保存作品再检查。')
  try {
    return JSON.parse(await file.async('string')) as unknown
  } catch {
    throw new Error('作品里的 project.json 损坏，请重新保存作品再检查。')
  }
}

export async function runG3Project(bytes: ArrayBuffer, options: G3RunOptions = {}): Promise<G3Trace> {
  const { VirtualMachine, ScratchStorage } = await loadVmEngine()
  const vm: any = new VirtualMachine()
  const trace: G3Trace = {
    frames: 0,
    runs: 0,
    finished: false,
    endReason: 'frames',
    error: null,
    events: [],
    samples: [],
    finalTargets: [],
    finalVars: {},
    finalLists: {},
  }
  let frame = 0
  let run = 0
  const pressed = new Set<string>()
  const realRandom = Math.random
  const realError = console.error
  const errors: string[] = []
  const costumeById = new Map<string, string>()
  const penDown = new Set<string>()
  const clones = new Map<string, G3Basic>()
  let runtime: any

  const globals = () => {
    const vars: Record<string, unknown> = {}
    const lists: Record<string, unknown[]> = {}
    const targets = [...(runtime?.targets ?? [])]
    const stage = runtime?.getTargetForStage() ?? targets.find((t: any) => t.isStage)
    for (const target of stage ? [stage, ...targets] : targets) {
      for (const variable of Object.values(target?.variables ?? {}) as any[]) {
        if (variable?.type === 'list') lists[variable.name] = [...variable.value]
        else if (variable && (!variable.type || variable.type === '')) vars[variable.name] = variable.value
      }
    }
    return { vars, lists }
  }

  const basics = () => (runtime?.targets ?? [])
    .filter((target: any) => !target.isStage)
    .map((target: any) => ({
      id: String(target.id),
      name: nameOf(target),
      clone: target.isOriginal === false,
      x: Number(target.x) || 0,
      y: Number(target.y) || 0,
      size: Number(target.size) || 100,
      direction: Number(target.direction) || 90,
      costume: String(target.getCostumes?.()?.[target.currentCostume]?.name ?? ''),
      visible: target.visible !== false,
    }))

  function push(event: G3Event) {
    trace.events.push(event)
  }

  function observeNewClones() {
    for (const target of runtime.targets as any[]) {
      if (target.isStage) continue
      const id = String(target.id)
      if (clones.has(id)) continue
      const info = basics().find((item: G3Basic) => item.id === id)
      if (!info) continue
      clones.set(id, info)
      if (!target.isOriginal) {
        push({ type: 'clone', run, frame, actor: nameOf(target), action: 'create', clone: labelOf(target), name: info.name, x: info.x, y: info.y })
      }
    }
  }

  function observeCostumes() {
    for (const target of runtime.targets as any[]) {
      if (target.isStage) continue
      const id = String(target.id)
      const costume = String(target.getCostumes?.()?.[target.currentCostume]?.name ?? '')
      if (costumeById.get(id) === costume) continue
      costumeById.set(id, costume)
      push({ type: 'costume', run, frame, target: labelOf(target), costume, index: target.currentCostume })
    }
  }

  function observeProcedures() {
    // 旧版按帧扫描线程栈；紧凑程序会在同一帧跑完整段，因此改为在
    // procedures_call 原语里逐次记录（见 wrapPrimitives）。
  }

  function sample() {
    const targets: G3Sample['targets'] = {}
    for (const target of runtime.targets as any[]) {
      if (target.isStage || target.isOriginal === false) continue
      targets[nameOf(target)] = {
        x: Number(target.x) || 0,
        y: Number(target.y) || 0,
        direction: Number(target.direction) || 90,
        costume: String(target.getCostumes?.()?.[target.currentCostume]?.name ?? ''),
        size: Number(target.size) || 100,
        visible: target.visible !== false,
      }
    }
    trace.samples.push({ run, frame, targets })
  }

  function wrapPrimitives() {
    const primitives = runtime._primitives as Record<string, (args: any, util: any) => any>
    const wrap = (name: string, record: (args: any, util: any, before: any) => void) => {
      const original = primitives[name]
      if (typeof original !== 'function') return
      primitives[name] = function (this: unknown, args: any, util: any) {
        const before = util?.target ? { x: util.target.x, y: util.target.y, direction: util.target.direction } : null
        const out = original.call(this, args, util)
        try {
          record(args, util, before)
        } catch {
          /* 观测失败不能影响孩子的脚本 */
        }
        return out
      }
    }

    const variableOf = (args: any, util: any) => {
      const ref = args?.VARIABLE
      if (!ref || typeof ref !== 'object') return null
      return util?.target?.lookupVariableById?.(ref.id) ?? null
    }
    const listOf = (args: any, util: any) => {
      const ref = args?.LIST
      if (!ref || typeof ref !== 'object') return null
      // scratch-vm 把列表也存成变量（type: 'list'），没有 lookupListById。
      const live = util?.target?.lookupVariableById?.(ref.id) ?? null
      return live && Array.isArray(live.value) ? live : null
    }

    wrap('data_setvariableto', (args, util) => {
      const live = variableOf(args, util)
      if (!live) return
      push({ type: 'var', run, frame, target: labelOf(util.target), name: live.name, value: live.value, previous: undefined, by: null })
    })
    wrap('data_changevariableby', (args, util) => {
      const live = variableOf(args, util)
      if (!live) return
      push({ type: 'var', run, frame, target: labelOf(util.target), name: live.name, value: live.value, previous: undefined, by: Number(args.VALUE) || 0 })
    })
    for (const [opcode, op] of [
      ['data_addtolist', 'add'],
      ['data_deleteoflist', 'delete'],
      ['data_insertatlist', 'insert'],
      ['data_replaceitemoflist', 'replace'],
    ] as const) {
      wrap(opcode, (args, util) => {
        const live = listOf(args, util)
        if (!live) return
        // 编辑器把“删除全部项目”编译成 delete 块 + INDEX=all。
        const kind = op === 'delete' && String(args.INDEX) === 'all' ? 'clear' : op
        push({
          type: 'list', run, frame, target: labelOf(util.target), name: live.name, op: kind,
          item: args.ITEM, index: args.INDEX, value: [...live.value],
        })
      })
    }
    wrap('data_deletealloflist', (args, util) => {
      const live = listOf(args, util)
      if (!live) return
      push({ type: 'list', run, frame, target: labelOf(util.target), name: live.name, op: 'clear', value: [...live.value] })
    })
    wrap('procedures_call', (args, util) => {
      const thread = util?.thread
      const blockId = typeof thread?.peek === 'function' ? thread.peek() : null
      let proccode = String(util?.target?.blocks?.getBlock?.(blockId)?.mutation?.proccode ?? '')
      if (!proccode) {
        for (const id of thread?.stack ?? []) {
          const block = util?.target?.blocks?.getBlock?.(id)
          if (block?.opcode === 'procedures_call') { proccode = String(block.mutation?.proccode ?? ''); break }
        }
      }
      if (!proccode) return
      push({ type: 'procedure', run, frame, target: labelOf(util.target), proccode, vars: globals().vars })
    })
    wrap('event_broadcast', (args, util) => {
      const name = typeof args.BROADCAST_OPTION === 'string' ? args.BROADCAST_OPTION : args.BROADCAST_OPTION?.name
      if (name) push({ type: 'broadcast', run, frame, target: labelOf(util.target), name: String(name) })
    })
    wrap('event_broadcastandwait', (args, util) => {
      const name = typeof args.BROADCAST_OPTION === 'string' ? args.BROADCAST_OPTION : args.BROADCAST_OPTION?.name
      if (name) push({ type: 'broadcast', run, frame, target: labelOf(util.target), name: String(name) })
    })
    wrap('looks_say', (args, util) => {
      push({ type: 'say', run, frame, target: labelOf(util.target), text: String(args.MESSAGE ?? '') })
    })
    // 用虚拟时钟重写“说 N 秒”，避免真实 setTimeout 让判定空等。
    const sayFor = primitives.looks_sayforsecs
    if (typeof sayFor === 'function') {
      primitives.looks_sayforsecs = function (this: unknown, args: any, util: any) {
        push({ type: 'say', run, frame, target: labelOf(util.target), text: String(args.MESSAGE ?? '') })
        const duration = Math.max(0, 1000 * Number(args.SECS || 0))
        if (util.stackTimerNeedsInit()) {
          util.startStackTimer(duration)
          util.yield()
        } else if (!util.stackTimerFinished()) {
          util.yield()
        }
      }
    }
    wrap('looks_switchcostumeto', () => undefined)
    wrap('looks_nextcostume', () => undefined)
    wrap('looks_switchbackdropto', (args) => {
      const name = typeof args.BACKDROP === 'string' ? args.BACKDROP : args.BACKDROP?.name
      if (name) push({ type: 'backdrop', run, frame, name: String(name) })
    })
    for (const opcode of ['motion_gotoxy', 'motion_setx', 'motion_sety', 'motion_changexby', 'motion_changeyby', 'motion_movesteps']) {
      wrap(opcode, (args, util, before) => {
        const target = util.target
        push({
          type: 'motion', run, frame, target: labelOf(target), op: opcode.replace('motion_', ''),
          from: [Number(before?.x) || 0, Number(before?.y) || 0],
          to: [Number(target.x) || 0, Number(target.y) || 0],
          steps: opcode === 'motion_movesteps' ? Number(args.STEPS) : null,
          direction: Number(target.direction) || 90,
          penDown: penDown.has(String(target.id)),
        })
      })
    }
    wrap('pen_clear', (_args, util) => {
      push({ type: 'pen', run, frame, target: labelOf(util.target), op: 'clear', value: null, down: penDown.has(String(util.target.id)) })
    })
    wrap('pen_penDown', (_args, util) => {
      penDown.add(String(util.target.id))
      push({ type: 'pen', run, frame, target: labelOf(util.target), op: 'down', value: null, down: true })
    })
    wrap('pen_penUp', (_args, util) => {
      penDown.delete(String(util.target.id))
      push({ type: 'pen', run, frame, target: labelOf(util.target), op: 'up', value: null, down: false })
    })
    wrap('pen_setPenColorToColor', (args, util) => {
      push({ type: 'pen', run, frame, target: labelOf(util.target), op: 'color', value: args.COLOR, down: penDown.has(String(util.target.id)) })
    })
    wrap('pen_setPenHueToNumber', (args, util) => {
      push({ type: 'pen', run, frame, target: labelOf(util.target), op: 'colorParam', value: { param: 'color', value: args.HUE }, down: penDown.has(String(util.target.id)) })
    })
    wrap('pen_changePenHueBy', (args, util) => {
      push({ type: 'pen', run, frame, target: labelOf(util.target), op: 'colorParam', value: { param: 'color', value: args.HUE }, down: penDown.has(String(util.target.id)) })
    })
    wrap('pen_setPenColorParamTo', (args, util) => {
      push({ type: 'pen', run, frame, target: labelOf(util.target), op: 'colorParam', value: { param: args.COLOR_PARAM, value: args.VALUE }, down: penDown.has(String(util.target.id)) })
    })
    wrap('pen_changePenColorParamBy', (args, util) => {
      push({ type: 'pen', run, frame, target: labelOf(util.target), op: 'colorParam', value: { param: args.COLOR_PARAM, value: args.VALUE }, down: penDown.has(String(util.target.id)) })
    })
    wrap('pen_setPenSizeTo', (args, util) => {
      push({ type: 'pen', run, frame, target: labelOf(util.target), op: 'size', value: args.SIZE, down: penDown.has(String(util.target.id)) })
    })
    wrap('pen_stamp', (_args, util) => {
      push({ type: 'pen', run, frame, target: labelOf(util.target), op: 'stamp', value: null, down: penDown.has(String(util.target.id)) })
    })
    wrap('control_create_clone_of', (_args, util) => {
      observeNewClones()
      void util
    })
    const removeClone = primitives.control_delete_this_clone
    if (typeof removeClone === 'function') {
      primitives.control_delete_this_clone = function (this: unknown, args: any, util: any) {
        const target = util.target
        const info = { id: String(target.id), name: nameOf(target), x: Number(target.x) || 0, y: Number(target.y) || 0 }
        const out = removeClone.call(this, args, util)
        if (!runtime.targets.includes(target)) {
          push({ type: 'clone', run, frame, actor: labelOf(target), action: 'delete', clone: labelOf(target), name: info.name, x: info.x, y: info.y })
          clones.delete(info.id)
        }
        return out
      }
    }
    wrap('control_stop', (args, util) => {
      const option = typeof args.STOP_OPTION === 'string' ? args.STOP_OPTION : args.STOP_OPTION?.name
      push({ type: 'stop', run, frame, target: labelOf(util.target), option: String(option ?? '') })
    })
    const touch = primitives.sensing_touchingobject
    if (typeof touch === 'function') {
      primitives.sensing_touchingobject = function (this: unknown, args: any, util: any) {
        const who = typeof args.TOUCHINGOBJECTMENU === 'string' ? args.TOUCHINGOBJECTMENU : String(args.TOUCHINGOBJECTMENU?.name ?? '')
        const result = touchingTarget(runtime, util.target, who)
        if (result) push({ type: 'touch', run, frame, target: labelOf(util.target), who, result })
        return result
      }
    }
  }

  try {
    vm.attachStorage(new ScratchStorage())
    // OPS-061：先做悬空引用前置校验，再让 VM 读工程。悬空的作品 VM 读到
    // 会以英文报错崩溃（_isHat），这里直接给中文错，不进 VM。
    validateProjectBlocks(await readProjectJson(bytes))
    await vm.loadProject(bytes.slice(0))
    runtime = vm.runtime
    runtime.currentStepTime = FRAME_MS
    runtime.updateCurrentMSecs = () => {
      runtime.currentMSecs = frame * FRAME_MS
    }
    runtime.updateCurrentMSecs()
    console.error = (...items: unknown[]) => {
      errors.push(items.map((item) => String(item)).join(' '))
    }
    wrapPrimitives()
    observeNewClones()

    const totalRuns = Math.max(1, options.runs ?? 1)
    const maxFrames = options.frames ?? DEFAULT_FRAMES
    for (run = 0; run < totalRuns; run += 1) {
      if (run > 0) {
        vm.stopAll()
        for (const id of clones.keys()) clones.delete(id)
      }
      trace.runs = run + 1
      Math.random = mulberry32((options.seed ?? 20261130) + run * 7919)
      vm.greenFlag()
      push({ type: 'flag', run, frame })
      sample()
      const start = frame
      const stopAt = start + maxFrames
      let done = false
      for (; frame < stopAt; frame += 1) {
        runtime.updateCurrentMSecs()
        if (options.drive) {
          const desired = options.drive({
            frame,
            run,
            targets: basics,
            vars: () => globals().vars,
            lists: () => globals().lists,
            pressed: (key: string) => pressed.has(key),
          }) ?? {}
          if (desired.done) done = true
          const wanted = desired.keys ?? {}
          for (const key of [...pressed]) {
            if (!wanted[key]) {
              pressed.delete(key)
              vm.postIOData('keyboard', { key: toIoKey(key), isDown: false })
              push({ type: 'key', run, frame, key, down: false })
            }
          }
          for (const key of Object.keys(wanted)) {
            if (wanted[key] && !pressed.has(key)) {
              pressed.add(key)
              vm.postIOData('keyboard', { key: toIoKey(key), isDown: true })
              push({ type: 'key', run, frame, key, down: true })
            }
          }
        }
        runtime._step()
        observeNewClones()
        observeCostumes()
        observeProcedures()
        sample()
        const live = globals()
        trace.finalVars = live.vars
        trace.finalLists = live.lists
        trace.frames = frame + 1
        if (done) {
          trace.endReason = 'driver'
          break
        }
        if (options.stopWhen?.(trace)) {
          trace.endReason = 'driver'
          break
        }
        if (runtime.threads.length === 0 && !options.drive) {
          trace.endReason = 'finished'
          break
        }
        if (options.yieldEvery && frame % options.yieldEvery === 0) {
          await new Promise((resolve) => setTimeout(resolve, 0))
        }
      }
      if (frame >= stopAt) trace.endReason = 'frames'
      if (done || (options.stopWhen?.(trace) ?? false)) trace.endReason = 'driver'
    }
    trace.finished = trace.endReason === 'finished'
    for (const key of [...pressed]) vm.postIOData('keyboard', { key: toIoKey(key), isDown: false })
    pressed.clear()
    trace.finalTargets = basics()
    const snapshot = globals()
    trace.finalVars = snapshot.vars
    trace.finalLists = snapshot.lists
  } catch (cause) {
    trace.endReason = 'error'
    trace.error = cause instanceof Error ? cause.message : String(cause)
  } finally {
    Math.random = realRandom
    console.error = realError
    try {
      vm.stopAll()
      vm.quit?.()
    } catch {
      /* 清理失败不影响已采集的轨迹 */
    }
  }
  if (errors.length > 0 && trace.error === null) trace.error = errors.slice(0, 3).join(' / ')
  return trace
}

// ---- 判定小工具 ----

export type G3Check = {
  id: string
  layer: G3CheckLayer
  label: string
  pass: boolean
  detail: string
}

export const check = (id: string, layer: G3CheckLayer, label: string, pass: boolean, detail: string): G3Check => ({
  id, layer, label, pass, detail,
})

export function toCourseJudgment(checks: G3Check[], observation: string, passLine: string, failLine: string) {
  const passed = checks.length > 0 && checks.every((item) => item.pass)
  const stage = checks.filter((item) => item.layer === 'stage')
  const task = checks.filter((item) => item.layer === 'task')
  const knowledge = checks.filter((item) => item.layer === 'knowledge')
  const mark = (item: G3Check) => `${item.pass ? '✓' : '✗'} ${item.layer === 'stage' ? '舞台' : item.layer === 'task' ? '任务' : '知识'}·${item.label}：${item.detail}`
  return {
    passed,
    observed: passed,
    detail: `${passed ? passLine : failLine}\n${[...stage, ...task, ...knowledge].map(mark).join('\n')}\n观察：${observation}`,
    checks,
  }
}

export function fmt(value: unknown): string {
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : value.toFixed(1)
  if (value === undefined) return '（未设置）'
  return String(value)
}

export function varsOf(trace: G3Trace, name: string, run?: number) {
  return trace.events.filter((event): event is Extract<G3Event, { type: 'var' }> =>
    event.type === 'var' && event.name === name && (run === undefined || event.run === run))
}

export function listsOf(trace: G3Trace, name: string, run?: number) {
  return trace.events.filter((event): event is Extract<G3Event, { type: 'list' }> =>
    event.type === 'list' && event.name === name && (run === undefined || event.run === run))
}

export function saysOf(trace: G3Trace, target?: string) {
  return trace.events.filter((event): event is Extract<G3Event, { type: 'say' }> =>
    event.type === 'say' && (target === undefined || event.target === target))
}

export function broadcastsOf(trace: G3Trace, name?: string) {
  return trace.events.filter((event): event is Extract<G3Event, { type: 'broadcast' }> =>
    event.type === 'broadcast' && (name === undefined || event.name === name))
}

export function clonesOf(trace: G3Trace, action?: 'create' | 'delete', run?: number) {
  return trace.events.filter((event): event is Extract<G3Event, { type: 'clone' }> =>
    event.type === 'clone' && (action === undefined || event.action === action) && (run === undefined || event.run === run))
}

export function proceduresOf(trace: G3Trace, proccode?: string) {
  return trace.events.filter((event): event is Extract<G3Event, { type: 'procedure' }> =>
    event.type === 'procedure' && (proccode === undefined || event.proccode === proccode))
}

export function costumesOf(trace: G3Trace, target?: string, run?: number) {
  return trace.events.filter((event): event is Extract<G3Event, { type: 'costume' }> =>
    event.type === 'costume' && (target === undefined || event.target === target) && (run === undefined || event.run === run))
}

export function motionOf(trace: G3Trace, target?: string, run?: number) {
  return trace.events.filter((event): event is Extract<G3Event, { type: 'motion' }> =>
    event.type === 'motion' && (target === undefined || event.target === target) && (run === undefined || event.run === run))
}

export function penOf(trace: G3Trace, op?: string) {
  return trace.events.filter((event): event is Extract<G3Event, { type: 'pen' }> =>
    event.type === 'pen' && (op === undefined || event.op === op))
}

export function targetAt(trace: G3Trace, name: string, frame: number) {
  const sampleItem = [...trace.samples].reverse().find((item) => item.frame <= frame && item.targets[name])
  return sampleItem?.targets[name]
}

export function runFrames(trace: G3Trace, run: number) {
  const samples = trace.samples.filter((item) => item.run === run)
  return samples.length > 0 ? samples[samples.length - 1].frame - samples[0].frame + 1 : 0
}

/**
 * 判定专用：复制工程并修改舞台全局变量的初值，用来验证学生脚本在
 * 边界输入（例如关卡=1）下是否仍然按公式生成，而不是写死数量。
 * 返回的是学生工程本身，只改输入变量，不注入任何行为。
 */
export async function patchProjectVariables(
  bytes: ArrayBuffer,
  patch: Record<string, string | number>,
): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(bytes)
  const file = zip.file('project.json')
  if (!file) throw new Error('工程缺少 project.json')
  const project = JSON.parse(await file.async('string')) as {
    targets?: { isStage?: boolean; variables?: Record<string, [string, unknown]> }[]
  }
  let hits = 0
  for (const target of project.targets ?? []) {
    if (!target.isStage) continue
    for (const entry of Object.values(target.variables ?? {})) {
      if (Array.isArray(entry) && Object.prototype.hasOwnProperty.call(patch, entry[0])) {
        entry[1] = patch[entry[0]]
        hits += 1
      }
    }
  }
  if (hits === 0) throw new Error(`工程里找不到可修改的舞台变量：${Object.keys(patch).join('、')}`)
  zip.file('project.json', JSON.stringify(project))
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })
}
