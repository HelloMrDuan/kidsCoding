/**
 * OPS-073：在真实 Scratch VM 里运行孩子的 .sb3 并采集 RunTrace，
 * 供本课既有的 judge.ts 三层判定使用（judgeRun 不改一行）。
 *
 * 方法与本课沙箱（public/scratch-g2-u3-l04-sandbox.html）一致，
 * 不是静态数积木：
 * - 用真实 scratch-vm 加载工程并逐帧运行（30fps 虚拟步进）；
 * - 包裹 VM 的 sensing_touchingobject / data_changevariableby /
 *   looks_hide 原语，记录每一次真实的检查、得分、隐藏（按球
 *   分开记，帧号按“第一次 _step() 是第 1 帧”的沙箱约定）；
 * - 结束时读舞台上“得分”变量的真实值与两球是否可见；
 * - 静态结构不用来冒充执行：没运行过的积木不会留下任何记录。
 *
 * 与 L02（OPS-042）的 run-trace 有一处本质不同，不可照抄：
 * L02 的判定只看篮子移动与水果位置，不需要碰撞；L04 的判定
 * 全靠 sensing_touchingobject 的真值，而没有渲染器时它恒为
 * false（沙箱注释与 L06 的 Node 边界同款实证）。所以浏览器
 * 分支必须像沙箱一样挂真实 scratch-render：加载自托管的
 * /scratch-vm/scratch-render.js（与 scratch-vm@5.0.300 同款
 * prebuild，scratch-render@2.2.84，与旧沙箱同一版本，不升级）、
 * 建 480×360 画布、attachRenderer、点绿旗前等所有造型就绪
 * （造型尺寸等于预期 **且** 每幅 SVG 图片真正载入——只看包围盒
 * 会在剪影为空时误放行，见守卫处的注释；超时按
 * L04_PARAMS.skinWaitMs 明确报错，绝不在造型没就绪时开始运行）。
 *
 * Node（单元测试）分支的边界与 L06 的 judge.vm.test.ts 相同：
 * Node 没有 WebGL 渲染器，sensing_touchingobject 恒为 false，
 * 所以 Node 里只测不依赖碰撞的真实行为（无条件加分、空程序、
 * 散积木、轨迹结构）；碰撞记分的真实证据在浏览器 E2E
 * （tests/e2e/g2-u3-l04-vm.spec.ts，真实 Chrome + 真实渲染器）。
 * 本模块在 Node 里不加载 scratch-render、不模拟碰撞。
 *
 * VM 引擎的加载方式与本仓库既有沙箱一致，不经 webpack 打包
 * （scratch-vm 源码入口含二进制资源导入，webpack 无法处理，
 * 这也是仓库用 public/scratch-vm 自托管网页版构建的原因）：
 * - 浏览器：按需注入 /scratch-vm/scratch-vm.js、
 *   scratch-storage.min.js 与 scratch-render.js（仓库 predev/
 *   prebuild 自托管的官方网页版构建），用全局 VirtualMachine /
 *   ScratchStorage / ScratchRender；
 * - Node（单元测试）：直接动态导入 npm 包（与 L02 同路径）。
 */

import JSZip from 'jszip'

import {
  BASKET_NAME,
  GROUND_BALL_NAME,
  HIT_BALL_NAME,
  SCORE_VARIABLE_NAME,
} from '../compile'
import type { BallName, Check, HideEvent, RunTrace, ScoreEvent } from '../judge'
import { L04_PARAMS } from '../params'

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

/** 造型真实尺寸（与沙箱同款判据：包围盒宽高等于造型尺寸才算就绪）。 */
const SKIN_SIZES: Record<string, [number, number]> = {
  [BASKET_NAME]: [80, 40],
  [HIT_BALL_NAME]: [40, 40],
  [GROUND_BALL_NAME]: [40, 40],
}

function ballNameOf(util: any): BallName | null {
  const n = util.target?.sprite?.name
  return n === HIT_BALL_NAME || n === GROUND_BALL_NAME ? n : null
}

function toNumber(v: unknown): number {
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
 * 运行一份 .sb3 并采集轨迹。找不到“篮子/红球/蓝球”角色时抛错，
 * 调用方应把这次判定记为未判定并把原因告诉孩子。
 * 步进或加载中出错直接抛错（不伪造 endedBy='error' 的轨迹）；
 * endedBy='error' 只属于沙箱回报的轨迹。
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
  // 渲染器创建、工程加载、找角色、等造型这几步抛错时，prims 还是
  // null——finally 只释放已占资源，不碰没包过的原语。
  // （OPS-073 收口 2：异常路径也不能泄漏 VM、渲染器与画布。）
  let prims: Record<string, any> | null = null
  let origTouching: any = null
  let origChange: any = null
  let origHide: any = null
  let origRepeat: any = null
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
    const basket = targets.find((t) => t.sprite.name === BASKET_NAME)
    const hitBall = targets.find((t) => t.sprite.name === HIT_BALL_NAME)
    const groundBall = targets.find((t) => t.sprite.name === GROUND_BALL_NAME)
    if (!basket || !hitBall || !groundBall) {
      throw new Error(
        `作品里找不到“${BASKET_NAME}”、“${HIT_BALL_NAME}”或“${GROUND_BALL_NAME}”角色（是不是改了名字或删掉了？）`,
      )
    }

    // 浏览器：等所有造型就绪再点绿旗。守卫比沙箱更严：沙箱是 33ms
    // 异步步进，图片能在步进间隙载入；这里是同步紧凑循环，整轮运行
    // 不给事件循环留时间，所以必须在点绿旗前就等图片真正载入。
    //
    // 不能只看包围盒——实测：图片载入后，包围盒是按剪影算的紧框，
    // 篮子 79×35、球 39×39，永远不等于造型尺寸 80×40 / 40×40；
    // 包围盒恰好等于造型尺寸只发生在剪影还为空时（getBounds 会退回
    // 整幅 AABB），而那正是 sensing_touchingobject 永远返回 false
    // 的状态（标准程序 80 次检查全为 false，得分 0，三层判定全不过）。
    // 所以“包围盒等于尺寸”和“图片已载入”在时间上互斥，旧守卫只在
    // 剪影为空的窗口里放行，放行的正是错误的状态。
    //
    // 新守卫看两个直接条件：① 造型本身的尺寸等于预期（能发现尺寸
    // 被改大的作品，如 100×50 的篮子，仍按 2000ms 超时报错）；
    // ② 每幅 SVG 图片真正载入（SVGSkin._svgImageLoaded），剪影才能
    // 在首次使用时生成。非 SVG 造型没有这个字段，视为已就绪。
    if (useRenderer) {
      const t0 = performance.now()
      for (;;) {
        const ready = [basket, hitBall, groundBall].every((t) => {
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
        if (performance.now() - t0 > L04_PARAMS.skinWaitMs) {
          throw new Error(
            `造型在 ${L04_PARAMS.skinWaitMs}ms 内没有就绪，无法判定碰撞`,
          )
        }
        await new Promise((r) => setTimeout(r, 10))
      }
    }

    const checks: Check[] = []
    const scores: ScoreEvent[] = []
    const hides: HideEvent[] = []
    let frame = 0
    prims = vm.runtime._primitives
    if (!prims) {
      throw new Error('VM 原语表不可用，无法判定碰撞')
    }
    origTouching = prims.sensing_touchingobject
    origChange = prims.data_changevariableby
    origHide = prims.looks_hide
    origRepeat = prims.control_repeat
    prims.sensing_touchingobject = function (args: any, util: any) {
      const out = origTouching.call(this, args, util)
      const ball = ballNameOf(util)
      if (ball) checks.push({ frame, ball, result: out === true })
      return out
    }
    prims.data_changevariableby = function (args: any, util: any) {
      const out = origChange.call(this, args, util)
      const ball = ballNameOf(util)
      if (ball) {
        scores.push({ frame, ball, by: toNumber(args.VALUE) })
      }
      return out
    }
    prims.looks_hide = function (args: any, util: any) {
      const out = origHide.call(this, args, util)
      const ball = ballNameOf(util)
      if (ball) hides.push({ frame, ball })
      return out
    }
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
      checks,
      scores,
      hides,
      finalScore: 0,
      visible: { 红球: true, 蓝球: true },
    }

    const readFinalScore = (): number => {
      const stage = vm.runtime.getTargetForStage()
      const variable = Object.values(
        stage.variables as Record<string, { name: string; value: unknown }>,
      ).find((v) => v.name === SCORE_VARIABLE_NAME)
      return variable ? toNumber(variable.value) : 0
    }

    vm.runtime.currentStepTime = 1000 / 30
    vm.greenFlag()
    while (frame < L04_PARAMS.frameCap) {
      frame += 1
      vm.runtime._step()
      trace.framesRun = frame
      if (vm.runtime.threads.length === 0) {
        trace.endedBy = 'finished'
        break
      }
    }
    trace.finalScore = readFinalScore()
    trace.visible = {
      红球: !!hitBall.visible,
      蓝球: !!groundBall.visible,
    }
    return trace
  } finally {
    if (prims) {
      prims.sensing_touchingobject = origTouching
      prims.data_changevariableby = origChange
      prims.looks_hide = origHide
      prims.control_repeat = origRepeat
    }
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
