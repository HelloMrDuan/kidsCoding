/**
 * OPS-074：在真实 Scratch VM 里运行孩子的 .sb3 并采集 RunTrace，
 * 供本课既有的 judge.ts 三层判定使用（judgeRun 不改一行）。
 *
 * 方法与本课既有的两个真实运行实现逐行一致，不是静态数积木：
 * - 沙箱宿主（public/scratch-g2-u3-l05-sandbox.html）与测试运行器
 *   （testing/node-vm-runner.ts）：虚拟时钟 + 逐帧步进 + 每帧读
 *   舞台变量 + startHats 记广播 + operator_lt 记“timeLeft < 1”
 *   的真实求值 + 学生脚本结束后再看 settleFrames 帧；
 * - 只把“沙箱 iframe 内 / 测试内”的同一做法搬到 Studio 页内：
 *   桥接直读的 .sb3 在本页直接进 VM 跑，不再经过沙箱 iframe。
 *
 * 虚拟时钟（与沙箱、测试运行器同一结论）：scratch-vm@5.0.300 的
 * 计时器走 Date.now（该构建 USE_PERFORMANCE 为 false），所以运行
 * 期间把 Date.now 换成虚拟时钟，每帧开始时前进 1000/30 毫秒，
 * 帧内不动；跑完一定恢复（finally）。performance.now 也尽力换
 * 成同一个虚拟时钟，换不上不影响（VM 读的是 Date.now）。
 * 调度器在一帧里会反复轮询正在“等待”的线程，必须靠重绘请求
 * 退出：每跑一遍线程就 requestRedraw()，一帧恰好一遍。
 *
 * VM 引擎的加载方式与 L02（OPS-042）一致，不经 webpack 打包
 * （scratch-vm 源码入口含二进制资源导入，webpack 无法处理）：
 * - 浏览器：按需注入 /scratch-vm/scratch-vm.js 与
 *   scratch-storage.min.js（仓库 predev/prebuild 自托管的官方
 *   网页版构建，与 L02 沙箱同款），用全局 VirtualMachine /
 *   ScratchStorage；
 * - Node（单元测试）：直接动态导入 npm 包。
 */

import JSZip from 'jszip'

import { SCORE_VAR, STUDENT_NAME, TIME_VAR } from '../compile'
import type { Check, Frame, RunTrace } from '../judge'
import { L05_PARAMS } from '../params'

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

const toNumber = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

/** 每次运行从同一个虚拟时刻开始：同一程序的轨迹逐帧可复现。 */
const VIRTUAL_START = 1_000_000

export type RunTraceInput = {
  levelId: string
  runId: number
  /** 运行时的程序指纹（由调用方按工程内容计算，与 judge 的失效规则配套）。 */
  fingerprint: string
}

/**
 * 运行一份 .sb3 并采集轨迹。舞台上找不到 timeLeft / score 变量
 * 时抛错，调用方应把这次判定记为未判定并把原因告诉孩子。
 * 运行中途出错时不抛错，返回 endedBy 'error' 的轨迹，由 judge
 * 转成“不判定 + 原因”（与沙箱 finish('error') 同口径）。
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

  const stage = vm.runtime.getTargetForStage()
  const variable = (name: string) =>
    Object.values(
      stage.variables as Record<string, { name: string; value: unknown }>,
    ).find((v) => v.name === name)
  const timeVar = variable(TIME_VAR.name)
  const scoreVar = variable(SCORE_VAR.name)
  if (!timeVar || !scoreVar) {
    throw new Error('工程里缺少 timeLeft 或 score 变量')
  }

  const frames: Frame[] = []
  const broadcasts: number[] = []
  const checks: Check[] = []
  let frame = 0

  // 记录广播：事件“收到广播”的帽子积木每被触发一次就是一次广播
  // （水果得分脚本里没有广播接收者，只有学生的广播会走到这里）。
  const origStartHats = vm.runtime.startHats.bind(vm.runtime)
  vm.runtime.startHats = (opcode: string, ...rest: unknown[]) => {
    if (opcode === 'event_whenbroadcastreceived') broadcasts.push(frame)
    return origStartHats(opcode, ...rest)
  }
  // 记录学生“timeLeft < 1”的真实求值（课程自带的水果脚本里没有
  // operator_lt，只有 operator_gt，所以只记学生角色的求值）。
  const prims: Record<string, any> = vm.runtime._primitives
  const origLt = prims.operator_lt
  prims.operator_lt = (args: any, util: any) => {
    const result = origLt.call(null, args, util) as boolean
    if (
      util &&
      util.target &&
      !util.target.isStage &&
      util.target.sprite &&
      util.target.sprite.name === STUDENT_NAME
    ) {
      checks.push({
        frame,
        value: toNumber(timeVar.value),
        result: result === true,
      })
    }
    return result
  }
  const seq = vm.runtime.sequencer
  const origStepThread = seq.stepThread.bind(seq)
  seq.stepThread = (thread: unknown) => {
    origStepThread(thread)
    vm.runtime.requestRedraw()
  }

  const trace: RunTrace = {
    levelId: input.levelId,
    runId: input.runId,
    fingerprint: input.fingerprint,
    endedBy: 'finished',
    frames,
    broadcasts,
    checks,
  }

  const realNow = Date.now
  let virtualNow = VIRTUAL_START
  let perfPatched = false
  let perfBase = 0
  const origPerfNow =
    typeof performance !== 'undefined'
      ? performance.now.bind(performance)
      : null
  try {
    Date.now = () => virtualNow
    try {
      perfBase = performance.now()
      Object.defineProperty(performance, 'now', {
        value: () => perfBase + (virtualNow - VIRTUAL_START),
        configurable: true,
      })
      perfPatched = true
    } catch {
      // performance.now 换不上没关系：本课 VM 读的是 Date.now。
    }
    vm.runtime.currentStepTime = L05_PARAMS.stepMs
    vm.greenFlag()
    // 课程自带的“水果”脚本永远不结束，所以“学生脚本结束”要自己
    // 判断：学生角色上没有活动线程。
    const studentActive = () =>
      (vm.runtime.threads as Array<{
        target?: { sprite?: { name: string } }
        status: number
      }>).some(
        (t) => t.target?.sprite?.name === STUDENT_NAME && t.status !== 4,
      )
    let settledSince = -1
    for (frame = 1; frame <= L05_PARAMS.frameCap; frame++) {
      virtualNow += L05_PARAMS.stepMs
      vm.runtime.updateCurrentMSecs()
      vm.runtime._step()
      frames.push({
        frame,
        timeLeft: toNumber(timeVar.value),
        score: toNumber(scoreVar.value),
      })
      if (settledSince < 0 && !studentActive()) settledSince = frame
      if (settledSince >= 0 && frame - settledSince >= L05_PARAMS.settleFrames) {
        break
      }
      if (frame === L05_PARAMS.frameCap) trace.endedBy = 'frameCap'
    }
  } catch (error) {
    trace.endedBy = 'error'
    trace.error = error instanceof Error ? error.message : String(error)
  } finally {
    vm.runtime.startHats = origStartHats
    prims.operator_lt = origLt
    seq.stepThread = origStepThread
    Date.now = realNow
    if (perfPatched && origPerfNow) {
      try {
        Object.defineProperty(performance, 'now', {
          value: origPerfNow,
          configurable: true,
        })
      } catch {
        // 恢复不上也不影响后续：虚拟时钟只在本次运行内有效。
      }
    }
    try {
      vm.stopAll()
    } catch {
      // 停止失败不影响已采集的轨迹。
    }
  }
  return trace
}
/* eslint-enable @typescript-eslint/no-explicit-any */
