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
 * 与 L02（OPS-042）的 run-trace 有一处本质不同，不可照抄：
 * L02 的判定只看篮子移动与水果位置，不需要碰撞；L06 的判定
 * 全靠 sensing_touchingobject 的真值，而没有渲染器时它恒为
 * false（沙箱注释与 node-vm-runner 的边界同款实证）。所以浏览器
 * 分支必须像沙箱一样挂真实 scratch-render：加载自托管的
 * /scratch-vm/scratch-render.js（与 scratch-vm@5.0.300 同款
 * prebuild，scratch-render@2.2.84，与 L04（OPS-073）同一版本，
 * 不升级）、建 480×360 画布、attachRenderer、点绿旗前等所有造型
 * 就绪（造型尺寸等于预期 **且** 每幅 SVG 图片真正载入——只看包围
 * 盒会在剪影为空时误放行，见守卫处的注释；超时按
 * L06_PARAMS.skinWaitMs 明确报错，绝不在造型没就绪时开始运行）。
 *
 * Node（单元测试）分支的边界与 L04 相同：Node 没有 WebGL 渲染器，
 * sensing_touchingobject 恒为 false，所以 Node 里只测不依赖碰撞的
 * 真实行为（随机出生、篮子跟随、倒计时与结束条件）；碰撞记分的
 * 真实证据在浏览器 E2E（tests/e2e/g2-u3-l06-studio.spec.ts，
 * 真实 Chrome + 真实渲染器）。本模块在 Node 里不加载
 * scratch-render、不模拟碰撞。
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
type RenderCtor = any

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

/** 造型真实尺寸（与沙箱同款判据：造型本身的尺寸等于预期才算就绪）。 */
const SKIN_SIZES: Record<string, [number, number]> = {
  [BASKET_NAME]: [80, 40],
  [FRUIT_NAME]: [40, 40],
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

  // ---- 浏览器：挂真实渲染器（没有它，touching 恒为 false）----
  const isVitest =
    typeof process !== 'undefined' && !!process.env?.VITEST
  const useRenderer =
    !isVitest &&
    typeof window !== 'undefined' &&
    typeof document !== 'undefined'
  let renderer: any = null
  let canvasEl: HTMLCanvasElement | null = null
  // 原语包裹记录：只在已经包过原语时才恢复。try 从 VM 建好后就开始，
  // 渲染器创建、工程加载、找角色、等造型这几步抛错时，wrapped 还是
  // 空——finally 只释放已占资源，不碰没包过的原语。
  // （OPS-075 HOLD：异常路径也不能泄漏 VM、渲染器与画布。）
  let prims: Record<string, any> | null = null
  const wrapped: Array<[string, any]> = []
  let origStepThread: ((thread: unknown) => unknown) | null = null
  // 虚拟时钟与带种子的随机：返回前恢复全局（finally 里恢复，即使
  // 等造型或步进抛错也不泄漏到调用方）。
  const realNow = Date.now
  const realRandom = Math.random
  try {
    if (useRenderer) {
      const w = window as unknown as Record<string, unknown>
      if (!w.ScratchRender) {
        await loadScript('/scratch-vm/scratch-render.js')
      }
      const Render = w.ScratchRender as RenderCtor
      if (typeof Render !== 'function') {
        throw new Error('渲染器脚本没有加载，无法判定碰撞')
      }
      canvasEl = document.createElement('canvas')
      canvasEl.width = 480
      canvasEl.height = 360
      canvasEl.style.display = 'none'
      document.body.appendChild(canvasEl)
      renderer = new Render(canvasEl)
      renderer.setLayerGroupOrdering(['group1'])
      vm.attachRenderer(renderer)
    }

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

    // 浏览器：等所有造型就绪再点绿旗。守卫与 L04（OPS-073）同款，
    // 不能只看包围盒——实测：图片载入后，包围盒是按剪影算的紧框，
    // 篮子 79×35、水果 39×39，永远不等于造型尺寸 80×40 / 40×40；
    // 包围盒恰好等于造型尺寸只发生在剪影还为空时（getBounds 会退回
    // 整幅 AABB），而那正是 sensing_touchingobject 永远返回 false
    // 的状态（标准程序的检查全为 false，得分 0，三层判定全不过）。
    // 所以“包围盒等于尺寸”和“图片已载入”在时间上互斥，只看包围盒
    // 的守卫只在剪影为空的窗口里放行，放行的正是错误的状态。
    //
    // 新守卫看两个直接条件：① 造型本身的尺寸等于预期（能发现尺寸
    // 被改大的作品，如 100×50 的篮子，仍按 2000ms 超时报错）；
    // ② 每幅 SVG 图片真正载入（SVGSkin._svgImageLoaded），剪影才能
    // 在首次使用时生成。非 SVG 造型没有这个字段，视为已就绪。
    if (useRenderer) {
      const t0 = performance.now()
      for (;;) {
        const ready = [fruit, basket].every((t) => {
          const want = SKIN_SIZES[t.sprite.name]
          if (!want) return false
          const skin = renderer._allDrawables?.[t.drawableID]?.skin
          if (!skin) return false
          const size = skin.size
          if (
            !size ||
            Math.round(size[0]) !== want[0] ||
            Math.round(size[1]) !== want[1]
          ) {
            return false
          }
          return skin._svgImageLoaded !== false
        })
        if (ready) break
        if (performance.now() - t0 > L06_PARAMS.skinWaitMs) {
          throw new Error(
            `造型在 ${L06_PARAMS.skinWaitMs}ms 内没有就绪，无法判定碰撞`,
          )
        }
        await new Promise((r) => setTimeout(r, 10))
      }
    }

    // 虚拟时钟与带种子的随机（与 node-vm-runner / 沙箱一致）：
    // 同一程序每次运行得到同一串随机数；返回前恢复全局。
    // 注意：loadProject 在虚拟时钟安装之前跑（与旧版、node-vm-runner
    // 一致），工程加载不用虚拟时间。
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
    prims = vm.runtime._primitives
    if (!prims) {
      throw new Error('VM 原语表不可用，无法判定碰撞')
    }
    const prim = prims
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
    const origStep = seq.stepThread.bind(seq)
    origStepThread = origStep
    seq.stepThread = (thread: unknown) => {
      const out = origStep(thread)
      vm.runtime.requestRedraw()
      return out
    }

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
    if (prims) {
      for (const [name, orig] of wrapped) prims[name] = orig
    }
    if (origStepThread) {
      vm.runtime.sequencer.stepThread = origStepThread
    }
    Date.now = realNow
    Math.random = realRandom
    if (renderer || vm) {
      try {
        vm.stopAll()
      } catch {
        /* 释放时不掩盖主流程的错误 */
      }
      try {
        vm.quit()
      } catch {
        /* 同上 */
      }
    }
    if (renderer) {
      try {
        const gl = renderer.gl
        const ext = gl?.getExtension?.('WEBGL_lose_context')
        if (ext) ext.loseContext()
      } catch {
        /* 同上 */
      }
    }
    if (canvasEl?.parentNode) canvasEl.parentNode.removeChild(canvasEl)
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */
