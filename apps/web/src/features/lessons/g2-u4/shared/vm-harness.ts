/**
 * 单元测试专用：在 Node 里用 npm 版真实 scratch-vm 运行 .sb3，
 * 采集与 public/scratch-g2-u4-runner.html 同构的轨迹。
 *
 * 不用于浏览器：浏览器判定一律走带 scratch-render 的 iframe 运行器
 * （“碰到”需要真实包围盒）。这里只验证不依赖渲染器的课程运行。
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
import JSZip from 'jszip'

import type { U4RunEvent, U4Trace } from './runner'

type Vm = any
type Storage = any

const STEP_MS = 1000 / 30

async function loadEngine(): Promise<{ VirtualMachine: any; ScratchStorage: any }> {
  const vm = await import(/* webpackIgnore: true */ 'scratch-vm')
  const storage = await import(/* webpackIgnore: true */ 'scratch-storage')
  return { VirtualMachine: vm.default, ScratchStorage: (storage as any).ScratchStorage }
}

export type NodeRunOptions = {
  levelId: string
  events?: U4RunEvent[]
  maxFrames?: number
  seed?: number
}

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

function targetName(util: any): string {
  try {
    return util?.target?.sprite ? String(util.target.sprite.name) : ''
  } catch {
    return ''
  }
}

export async function runProjectInNode(sb3: ArrayBuffer, options: NodeRunOptions): Promise<U4Trace> {
  const { VirtualMachine, ScratchStorage } = await loadEngine()
  const zip = await JSZip.loadAsync(sb3)
  const projectFile = zip.file('project.json')
  if (!projectFile) throw new Error('作品里没有 project.json')

  const storage: Storage = new ScratchStorage()
  for (const name of Object.keys(zip.files)) {
    if (!name.endsWith('.svg')) continue
    const data = await zip.file(name)!.async('uint8array')
    storage.cache(storage.AssetType.ImageVector, storage.DataFormat.SVG, data, name.replace('.svg', ''))
  }

  const trace: U4Trace = {
    levelId: options.levelId,
    runId: 1,
    seed: options.seed ?? 20261130,
    framesRun: 0,
    endReason: 'error',
    error: null,
    flags: [],
    mouseEvents: [],
    varSets: [],
    varChanges: [],
    says: [],
    broadcasts: [],
    touches: [],
    motions: [],
    clones: [],
    sizes: {},
    finalVars: {},
    finalTargets: [],
  }

  // 虚拟时钟：与浏览器运行器一致，等待积木按固定 30fps 推进。
  const realDateNow = Date.now
  let virtualNow = 1_000_000
  Date.now = () => virtualNow
  const realRandom = Math.random
  Math.random = mulberry32(trace.seed)

  let vm: Vm | null = null
  const wrapPrimitives = (machine: Vm) => {
    const primitives = machine.runtime._primitives
    const wrap = (name: string, record: (args: any, util: any, out: any) => void) => {
      const original = primitives[name]
      if (typeof original !== 'function') return
      primitives[name] = function (this: unknown, args: any, util: any) {
        const out = original.call(this, args, util)
        try {
          record(args, util, out)
        } catch {
          /* 观测失败不影响运行 */
        }
        return out
      }
    }
    const variable = (args: any, util: any) => {
      const value = args?.VARIABLE
      if (!value || typeof value !== 'object') return null
      const varId = String(value.id ?? '')
      // 真实值要从目标作用域按 id 查；args.VARIABLE 只是引用快照。
      const live = util?.target?.lookupVariableById ? util.target.lookupVariableById(varId) : null
      return { varId, varName: String(value.name ?? ''), value: live ? live.value : undefined }
    }
    wrap('data_setvariableto', (args, util) => {
      const info = variable(args, util)
      if (!info) return
      const value = info.value
      trace.varSets.push({
        frame: trace.framesRun,
        target: targetName(util),
        varId: info.varId,
        varName: info.varName,
        value: typeof value === 'number' ? value : Number.isFinite(Number(value)) ? Number(value) : String(value),
      })
    })
    wrap('data_changevariableby', (args, util) => {
      const info = variable(args, util)
      if (!info) return
      const after = info.value
      trace.varChanges.push({
        frame: trace.framesRun,
        target: targetName(util),
        varId: info.varId,
        varName: info.varName,
        by: Number(args.VALUE) || 0,
        after: Number.isFinite(Number(after)) ? Number(after) : String(after),
      })
    })
    for (const opcode of ['looks_say', 'looks_sayforsecs']) {
      wrap(opcode, (args, util) => {
        trace.says.push({ frame: trace.framesRun, target: targetName(util), text: String(args.MESSAGE) })
      })
    }
    for (const opcode of ['event_broadcast', 'event_broadcastandwait']) {
      wrap(opcode, (args, util) => {
        // 编译后的广播参数叫 BROADCAST_OPTION；旧构建里是 BROADCAST_INPUT。
        const message = args.BROADCAST_OPTION !== undefined ? args.BROADCAST_OPTION : args.BROADCAST_INPUT
        trace.broadcasts.push({
          frame: trace.framesRun,
          target: targetName(util),
          name: message && typeof message === 'object' ? String(message.name ?? '') : String(message ?? ''),
        })
      })
    }
    wrap('sensing_touchingobject', (args, util, out) => {
      trace.touches.push({
        frame: trace.framesRun,
        target: targetName(util),
        who: String(args.TOUCHINGOBJECTMENU ?? ''),
        result: out === true,
      })
    })
    const motion = (op: string) => (args: any, util: any) => {
      const target = util?.target
      const arg =
        args.DX !== undefined
          ? args.DX
          : args.DY !== undefined
            ? args.DY
            : args.STEPS !== undefined
              ? args.STEPS
              : args.X !== undefined
                ? args.X
                : args.Y
      trace.motions.push({
        frame: trace.framesRun,
        target: targetName(util),
        op,
        x: target ? Number(target.x) : 0,
        y: target ? Number(target.y) : 0,
        arg: Number(arg) || 0,
      })
    }
    wrap('motion_changeyby', motion('changeyby'))
    wrap('motion_changexby', motion('changexby'))
    wrap('motion_setx', motion('setx'))
    wrap('motion_sety', motion('sety'))
    wrap('motion_gotoxy', motion('gotoxy'))
    wrap('motion_movesteps', motion('movesteps'))
    wrap('control_create_clone_of', (args, util) => {
      trace.clones.push({
        frame: trace.framesRun,
        target: targetName(util),
        of: String(args.CLONE_OPTION ?? ''),
      })
    })
    // 虚拟时钟下 sequencer 的 WORK_TIME 不会自然耗尽；每执行一遍线程就
    // 请求重绘，让一帧只跑一整轮线程（与 public/scratch-g2-u4-runner.html 同款）。
    const sequencer = machine.runtime.sequencer
    const stepThread = sequencer.stepThread
    sequencer.stepThread = function (this: unknown, ...args: any[]) {
      const out = stepThread.apply(this, args)
      try {
        machine.runtime.requestRedraw()
      } catch {
        /* ignore */
      }
      return out
    }
  }

  const snapshot = (machine: Vm) => {
    const stage = machine.runtime.getTargetForStage()
    const vars: Record<string, number | string> = {}
    for (const value of Object.values<any>(stage?.variables ?? {})) {
      if (value && typeof value === 'object') vars[String(value.name)] = value.value
    }
    trace.finalVars = vars
    trace.finalTargets = machine.runtime.targets
      .filter((target: any) => target && !target.isStage)
      .map((target: any) => ({
        name: target.sprite ? String(target.sprite.name) : '',
        x: Number(target.x),
        y: Number(target.y),
        visible: !!target.visible,
        size: Number(target.size),
        isClone: !target.isOriginal,
      }))
  }

  try {
    vm = new VirtualMachine()
    vm.attachStorage(storage)
    await vm.loadProject(sb3)
    wrapPrimitives(vm)

    const eventsByFrame = new Map<number, U4RunEvent[]>()
    for (const event of options.events ?? []) {
      const frame = Math.max(1, Math.floor(Number(event.frame) || 1))
      const list = eventsByFrame.get(frame) ?? []
      list.push(event)
      eventsByFrame.set(frame, list)
    }
    const mouse = { x: 240, y: 180, down: false }
    const maxFrames = Math.max(1, Math.min(2400, Math.floor(options.maxFrames ?? 900)))

    trace.flags.push({ frame: 0 })
    vm.greenFlag()

    while (trace.framesRun < maxFrames) {
      trace.framesRun += 1
      virtualNow += STEP_MS
      for (const event of eventsByFrame.get(trace.framesRun) ?? []) {
        if (event.type === 'mouse') {
          if (Number.isFinite(event.x)) mouse.x = Number(event.x)
          if (Number.isFinite(event.y)) mouse.y = Number(event.y)
          if (typeof event.down === 'boolean') mouse.down = event.down
          trace.mouseEvents.push({ frame: trace.framesRun, x: mouse.x, y: mouse.y, down: mouse.down })
        } else if (event.type === 'flag') {
          trace.flags.push({ frame: trace.framesRun })
          vm.greenFlag()
        }
      }
      vm.postIOData('mouse', { x: mouse.x, y: mouse.y, isDown: mouse.down, canvasWidth: 480, canvasHeight: 360 })
      vm.runtime.currentStepTime = STEP_MS
      vm.runtime._step()
      const hasPendingEvents = [...eventsByFrame.keys()].some((frame) => frame > trace.framesRun)
      if (vm.runtime.threads.length === 0 && !hasPendingEvents) {
        trace.endReason = 'finished'
        break
      }
    }
    if (trace.endReason !== 'finished') trace.endReason = 'frameCap'
    snapshot(vm)
    return trace
  } catch (error) {
    trace.endReason = 'error'
    trace.error = String((error as Error)?.message ?? error).slice(0, 300)
    if (vm) snapshot(vm)
    return trace
  } finally {
    Date.now = realDateNow
    Math.random = realRandom
    try {
      vm?.stopAll()
      vm?.quit()
    } catch {
      /* ignore */
    }
  }
}
