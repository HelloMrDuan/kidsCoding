/**
 * OPS-075：在真实 Scratch VM 里运行孩子的 .sb3 并采集 RunTrace，
 * 供本课既有的 judge.ts 三层判定使用（judgeRun 不改一行）。
 *
 * 轨迹采集与本课 testing/node-vm-runner.ts 的实证做法逐行一致，
 * 不是静态数积木：
 * - 用真实 scratch-vm 加载工程并逐帧运行（30fps 虚拟步进）；
 * - 包裹 VM 的 operator_random / motion_setx / sensing_touchingobject /
 *   data_changevariableby / looks_hide 原语，只记录水果角色的真实
 *   调用（出生、检查、得分、隐藏），并与帧号一一配对；
 * - 每帧读舞台变量“得分 / 时间”，接满 5 颗（win）或倒计时归零
 *   （timeup）即按结束条件收尾，再跑 settleFrames 帧让状态稳定；
 * - 虚拟时钟与带种子的随机与沙箱、node-vm-runner 一致（Date.now
 *   虚拟化、Math.random 换成种子 PRNG），同一程序每次运行得到
 *   同一串随机数（可复现、可判定），但一局之内每颗水果的位置都
 *   不同；函数返回前恢复 Date.now / Math.random。
 *
 * 边界与 node-vm-runner 相同：Node 侧没有渲染器，
 * sensing_touchingobject 恒为 false，所以 Node 单测只验证随机出生、
 * 篮子跟随、倒计时与结束条件；碰撞记分的真实行为由浏览器 E2E
 * （真实 Chrome + 真实渲染器）验证，两者不能互相代替。
 *
 * VM 引擎的加载方式与 L02（OPS-042）一致，不经 webpack 打包：
 * - 浏览器：按需注入 /scratch-vm/scratch-vm.js 与
 *   scratch-storage.min.js（仓库 predev/prebuild 自托管的官方
 *   网页版构建，与 L02 沙箱同款），用全局 VirtualMachine /
 *   ScratchStorage；
 * - Node（单元测试）：直接动态导入 npm 包。
 */

import JSZip from 'jszip'

import {
  BASKET_NAME,
  FRUIT_NAME,
  SCORE_VARIABLE_ID,
  TIME_VARIABLE_ID,
} from '../compile'
import type { RunTrace } from '../judge'
import { L06_LEVELS, L06_PARAMS } from '../params'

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

const STEP_MS = 1000 / 30

function mulberry32(a: number) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const toNumber = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

export type RunTraceInput = {
  levelId: string
  runId: number
  /** 运行时的程序指纹（由调用方按工程内容计算，与 judge 的失效规则配套）。 */
  fingerprint: string
}

/**
 * 运行一份 .sb3 并采集轨迹。找不到“篮子/水果”角色或缺少得分/
 * 时间变量时抛错，调用方应把这次判定记为未判定并把原因告诉孩子。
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
  const fruit = targets.find((t) => t.sprite.name === FRUIT_NAME)
  const basket = targets.find((t) => t.sprite.name === BASKET_NAME)
  if (!fruit || !basket) {
    throw new Error(
      `作品里找不到“${BASKET_NAME}”或“${FRUIT_NAME}”角色（是不是改了名字或删掉了？）`,
    )
  }
  const stage = vm.runtime.getTargetForStage()
  const scoreVar = stage.variables[SCORE_VARIABLE_ID]
  const timeVar = stage.variables[TIME_VARIABLE_ID]
  if (!scoreVar || !timeVar) {
    throw new Error('工程里缺少得分或时间变量')
  }

  // 虚拟时钟与带种子的随机（与 node-vm-runner / 沙箱一致）：
  // 同一程序每次运行得到同一串随机数；返回前恢复全局。
  const realNow = Date.now
  const realRandom = Math.random
  let virtualNow = 1_000_000
  Date.now = () => virtualNow
  Math.random = mulberry32(L06_PARAMS.randomSeed)

  const trace: RunTrace = {
    levelId: input.levelId,
    runId: input.runId,
    fingerprint: input.fingerprint,
    endedBy: 'finished',
    framesRun: 0,
    endReason: null,
    winFrame: null,
    timeupFrame: null,
    randoms: [],
    spawns: [],
    checks: [],
    scores: [],
    hides: [],
    finalScore: 0,
    finalTimeLeft: 0,
    fruitVisible: true,
    basketX: 0,
  }

  let frame = 0
  const isFruit = (util: { target?: any }) =>
    util?.target?.sprite?.name === FRUIT_NAME
  const prim: Record<string, any> = vm.runtime._primitives
  const wrapped: Array<[string, any]> = []
  const wrap = (
    name: string,
    record: (
      args: Record<string, unknown>,
      util: { target?: any },
      out: unknown,
    ) => void,
  ) => {
    const orig = prim[name]
    wrapped.push([name, orig])
    prim[name] = (args: any, util: any) => {
      const out = orig.call(null, args, util)
      record(args, util, out)
      return out
    }
  }
  wrap('operator_random', (_a, util, out) => {
    if (isFruit(util)) trace.randoms.push({ frame, value: toNumber(out) })
  })
  wrap('motion_setx', (args, util) => {
    if (isFruit(util)) trace.spawns.push({ frame, x: toNumber(args.X) })
  })
  wrap('sensing_touchingobject', (_a, util, out) => {
    if (isFruit(util)) trace.checks.push({ frame, result: out === true })
  })
  wrap('data_changevariableby', (args, util) => {
    if (isFruit(util)) trace.scores.push({ frame, by: toNumber(args.VALUE) })
  })
  wrap('looks_hide', (_a, util) => {
    if (isFruit(util)) trace.hides.push({ frame })
  })

  const seq = vm.runtime.sequencer
  const origStepThread = seq.stepThread.bind(seq)
  seq.stepThread = (thread: unknown) => {
    const out = origStepThread(thread)
    vm.runtime.requestRedraw()
    return out
  }

  try {
    vm.runtime.currentStepTime = STEP_MS
    // 获胜目标按关卡取（契约固定为 5，各关一致；未知关卡 id 时
    // 回退到 L06_PARAMS.winTarget，不在这里硬编码数字）。
    const winTarget =
      (L06_LEVELS as Record<string, { winTarget: number } | undefined>)[
        input.levelId
      ]?.winTarget ?? L06_PARAMS.winTarget
    let settleLeft = L06_PARAMS.settleFrames
    vm.greenFlag()
    for (frame = 1; frame <= L06_PARAMS.frameCap; frame++) {
      virtualNow += STEP_MS
      vm.runtime.updateCurrentMSecs()
      vm.runtime._step()
      trace.framesRun = frame
      const score = toNumber(scoreVar.value)
      const timeLeft = toNumber(timeVar.value)
      if (trace.winFrame === null && score >= winTarget) {
        trace.winFrame = frame
        trace.endReason = 'win'
      }
      if (trace.timeupFrame === null && timeLeft < 1) {
        trace.timeupFrame = frame
        if (trace.endReason === null) trace.endReason = 'timeup'
      }
      if (trace.endReason !== null) {
        settleLeft -= 1
        if (settleLeft <= 0) break
      }
      if (vm.runtime.threads.length === 0) break
      if (frame === L06_PARAMS.frameCap) trace.endedBy = 'frameCap'
    }
    trace.finalScore = toNumber(scoreVar.value)
    trace.finalTimeLeft = toNumber(timeVar.value)
    trace.fruitVisible = fruit ? !!fruit.visible : false
    trace.basketX = basket ? basket.x : 0
    return trace
  } finally {
    for (const [name, orig] of wrapped) prim[name] = orig
    seq.stepThread = origStepThread
    Date.now = realNow
    Math.random = realRandom
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */
