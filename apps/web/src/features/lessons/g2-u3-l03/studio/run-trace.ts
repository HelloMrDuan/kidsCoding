/**
 * OPS-072：在真实 Scratch VM 里运行孩子的 .sb3 并采集 RunTrace，
 * 供本课既有的 judge.ts 三层判定使用（judgeRun 不改一行）。
 *
 * 方法与本课沙箱（public/scratch-g2-u3-l03-sandbox.html）的观察
 * 逻辑逐行一致，不是静态数积木：
 * - 用真实 scratch-vm 加载工程并逐帧运行（30fps 虚拟步进）；
 * - 包裹 VM 的 operator_random 原语，记录每一次真实的“取随机
 *   数”（帧号、收到的上下界、取到的值、是否在循环内——inLoop
 *   由执行时外层“将 x 设为”积木的父链得出，与沙箱的
 *   ancestorIsLoop 同规则）；
 * - 包裹 VM 的 motion_setx 原语，记录礼物每一次真实被放到的 x；
 * - 演示关（seeded）只在真实 operator_random 执行的这一瞬间把
 *   Math.random 换成与沙箱同一算法的 mulberry32（seeded-random.ts），
 *   调用完立即恢复——随机块本身仍然是真实 VM 的块；
 * - 静态结构只用来给真实执行打 inLoop 标签，绝不用“积木存在”
 *   冒充“积木运行过”（空循环、未连接积木都会被真实执行记录识破）。
 *
 * VM 引擎的加载方式与 L02（OPS-042）一致，不经 webpack 打包
 * （scratch-vm 源码入口含二进制资源导入，webpack 无法处理，
 * 这也是仓库用 public/scratch-vm 自托管网页版构建的原因）：
 * - 浏览器：按需注入 /scratch-vm/scratch-vm.js 与
 *   scratch-storage.min.js（仓库 predev/prebuild 自托管的官方
 *   网页版构建，与 L02 沙箱同款），用全局 VirtualMachine /
 *   ScratchStorage；
 * - Node（单元测试）：直接动态导入 npm 包。
 */

import JSZip from 'jszip'

import { GIFT_NAME } from '../compile'
import type { Draw, Placement, RunTrace } from '../judge'
import { L03_LEVELS, L03_PARAMS, type LevelId } from '../params'
import { mulberry32 } from '../seeded-random'

/* eslint-disable @typescript-eslint/no-explicit-any */
type VmCtor = any
type StorageCtor = any

let enginePromise: Promise<{
  VirtualMachine: VmCtor
  ScratchStorage: StorageCtor
}> | null = null

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`)
    if (existing) {
      resolve()
      return
    }
    const el = document.createElement('script')
    el.src = src
    el.onload = () => resolve()
    el.onerror = () => reject(new Error(`加载 Scratch 引擎失败：${src}`))
    document.head.appendChild(el)
  })
}

/** 加载真实 VM 引擎（浏览器走自托管网页版构建，Node 走 npm 包）。 */
export function loadVmEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      // vitest 虽然提供 DOM（window 存在），但不会加载外部脚本，
      // 必须走 npm 包路径；真实浏览器走自托管脚本路径。
      const isVitest =
        typeof process !== 'undefined' && !!process.env?.VITEST
      if (
        !isVitest &&
        typeof window !== 'undefined' &&
        typeof document !== 'undefined'
      ) {
        const w = window as unknown as Record<string, unknown>
        if (!w.VirtualMachine) {
          await loadScript('/scratch-vm/scratch-vm.js')
        }
        if (!w.ScratchStorage) {
          await loadScript('/scratch-vm/scratch-storage.min.js')
        }
        const VirtualMachine = w.VirtualMachine as VmCtor
        // scratch-storage 网页版构建导出的是命名空间对象，类在其
        // ScratchStorage 属性上（与 L02 沙箱宿主同一种处理）。
        const storageGlobal = w.ScratchStorage as
          | StorageCtor
          | { ScratchStorage: StorageCtor }
        const ScratchStorage =
          typeof storageGlobal === 'function'
            ? storageGlobal
            : storageGlobal?.ScratchStorage
        if (!VirtualMachine || !ScratchStorage) {
          throw new Error('Scratch 引擎加载后不可用')
        }
        return { VirtualMachine, ScratchStorage }
      }
      // webpackIgnore：浏览器分支永远走上面的自托管脚本路径，不会
      // 执行到这里；这两个导入只给 Node（单元测试）用，不能让
      // webpack 去打包 scratch-vm 的源码入口。
      const vmModule = await import(/* webpackIgnore: true */ 'scratch-vm')
      const storageModule = await import(
        /* webpackIgnore: true */ 'scratch-storage'
      )
      return {
        VirtualMachine: vmModule.default,
        ScratchStorage: storageModule.ScratchStorage,
      }
    })()
  }
  return enginePromise
}

/**
 * 积木是否位于“重复执行”的循环体里面（与本课沙箱同规则）：
 * Scratch 里排在某块后面的积木，其 parent 也指向前一块，所以
 * 必须区分：parent.next === 当前块 → 只是排在后面（同一层，
 * 继续向上找）；否则当前块挂在 parent 的输入（SUBSTACK）里，
 * 此时 parent 若是循环才算“在循环里”。
 */
function ancestorIsLoop(
  target: {
    blocks: {
      getBlock: (id: string) => {
        id: string
        parent: string | null
        opcode: string
        next: string | null
      } | null
    }
  },
  blockId: string,
): boolean {
  let cur = target.blocks.getBlock(blockId)
  for (let guard = 0; cur && cur.parent && guard < 100; guard++) {
    const parent = target.blocks.getBlock(cur.parent)
    if (!parent) return false
    if (
      parent.next !== cur.id &&
      (parent.opcode === 'control_repeat' ||
        parent.opcode === 'control_forever')
    ) {
      return true
    }
    cur = parent
  }
  return false
}

export type RunTraceInput = {
  levelId: string
  runId: number
  /** 运行时的程序指纹（由调用方按工程内容计算，与 judge 的失效规则配套）。 */
  fingerprint: string
}

/**
 * 运行一份 .sb3 并采集轨迹。找不到“礼物”角色时抛错，
 * 调用方应把这次判定记为未判定并把原因告诉孩子。
 */
export async function runProjectTrace(
  sb3: ArrayBuffer,
  input: RunTraceInput,
): Promise<RunTrace> {
  const { VirtualMachine, ScratchStorage } = await loadVmEngine()

  const zip = await JSZip.loadAsync(sb3)
  const projectFile = zip.file('project.json')
  if (!projectFile) throw new Error('作品文件里没有 project.json')
  const project = JSON.parse(await projectFile.async('string'))

  const storage = new ScratchStorage()
  for (const name of Object.keys(zip.files)) {
    if (name.endsWith('.svg')) {
      const data = await zip.file(name)!.async('uint8array')
      storage.cache(
        storage.AssetType.ImageVector,
        storage.DataFormat.SVG,
        data,
        name.replace('.svg', ''),
      )
    }
  }

  const vm: any = new VirtualMachine()
  vm.attachStorage(storage)
  await vm.loadProject(project)

  const targets: any[] = vm.runtime.targets
  const gift = targets.find((t) => t.sprite.name === GIFT_NAME)
  if (!gift) {
    throw new Error(
      `作品里找不到“${GIFT_NAME}”角色（是不是改了名字或删掉了？）`,
    )
  }

  const level = L03_LEVELS[input.levelId as LevelId]
  const seeded = level?.seeded ?? false
  const seededRandom = seeded ? mulberry32(L03_PARAMS.demoSeed) : null

  const draws: Draw[] = []
  const placements: Placement[] = []
  let frame = 0
  const prims: Record<string, any> = vm.runtime._primitives
  const origRandom = prims.operator_random
  prims.operator_random = function (args: any, util: any) {
    let value: unknown
    const realRandom = Math.random
    // 演示关：只在真实 operator_random 执行的这一瞬间换上带种子
    // 的发生器，立刻恢复（与沙箱同规则）。
    if (seededRandom) Math.random = seededRandom
    try {
      value = origRandom.call(this, args, util)
    } finally {
      Math.random = realRandom
    }
    if (
      !util.target.isStage &&
      util.target.sprite.name === GIFT_NAME
    ) {
      const from = Number(args.FROM)
      const to = Number(args.TO)
      // 真实 VM 的 execute() 把线程栈顶当作“正在执行的语句积木”，
      // 嵌在里面的报告块（取随机数）在它执行的过程中被求值，
      // 所以栈顶就是外层的“将 x 设为”（motion_setx），不是取随机数本身。
      const owner = util.thread.peekStack()
      draws.push({
        frame,
        from: Number.isFinite(from) ? from : 0,
        to: Number.isFinite(to) ? to : 0,
        value: Number(value),
        inLoop: ancestorIsLoop(util.target, owner),
      })
    }
    return value
  }
  const origSetX = prims.motion_setx
  prims.motion_setx = function (args: any, util: any) {
    const out = origSetX.call(this, args, util)
    if (
      !util.target.isStage &&
      util.target.sprite.name === GIFT_NAME
    ) {
      placements.push({ frame, x: Number(util.target.x) })
    }
    return out
  }
  const origRepeat = prims.control_repeat
  prims.control_repeat = function (args: any, util: any) {
    const out = origRepeat.call(this, args, util)
    vm.runtime.requestRedraw()
    return out
  }

  const trace: RunTrace = {
    levelId: input.levelId,
    runId: input.runId,
    fingerprint: input.fingerprint,
    endedBy: 'frameCap',
    framesRun: 0,
    seeded,
    draws,
    placements,
  }

  try {
    vm.runtime.currentStepTime = 1000 / 30
    vm.greenFlag()
    while (frame < L03_PARAMS.frameCap) {
      frame += 1
      vm.runtime._step()
      trace.framesRun = frame
      if (vm.runtime.threads.length === 0) {
        trace.endedBy = 'finished'
        break
      }
    }
  } finally {
    prims.operator_random = origRandom
    prims.motion_setx = origSetX
    prims.control_repeat = origRepeat
  }
  return trace
}
/* eslint-enable @typescript-eslint/no-explicit-any */
