/**
 * G2-U4 通用真实运行器客户端。
 *
 * 在隐藏 iframe（public/scratch-g2-u4-runner.html）里用真实 Scratch VM +
 * 渲染器运行任意 .sb3，并按帧注入鼠标/绿旗事件。父页面只拿轨迹做判定，
 * 不接触 VM 内部。与 G2-U3-L02 的 run-trace 同一思路，区别是：
 * - 输入是任意 .sb3（六节课共用），不是本课编译器产出；
 * - 带真实渲染器，`碰到...` 积木按真实包围盒计算；
 * - 输入事件可编排（点击、第二次点绿旗），用于验证复位与重复运行。
 */

export type U4VarSet = { frame: number; target: string; varId: string; varName: string; value: number | string }
export type U4VarChange = {
  frame: number
  target: string
  varId: string
  varName: string
  by: number
  after: number | string
}
export type U4Say = { frame: number; target: string; text: string }
export type U4Broadcast = { frame: number; target: string; name: string }
export type U4Touch = { frame: number; target: string; who: string; result: boolean }
export type U4Motion = { frame: number; target: string; op: string; x: number; y: number; arg: number }

export type U4Trace = {
  levelId: string
  runId: number
  seed: number
  framesRun: number
  endReason: 'finished' | 'frameCap' | 'stopped' | 'error'
  error: string | null
  flags: { frame: number }[]
  mouseEvents: { frame: number; x: number; y: number; down: boolean }[]
  varSets: U4VarSet[]
  varChanges: U4VarChange[]
  says: U4Say[]
  broadcasts: U4Broadcast[]
  touches: U4Touch[]
  motions: U4Motion[]
  clones: { frame: number; target: string; of: string }[]
  sizes: Record<string, [number, number]>
  finalVars: Record<string, number | string>
  finalTargets: { name: string; x: number; y: number; visible: boolean; size: number; isClone: boolean }[]
}

export type U4RunEvent =
  | { frame: number; type: 'mouse'; x?: number; y?: number; down?: boolean }
  | { frame: number; type: 'flag' }

export type U4RunInput = {
  sb3: ArrayBuffer
  levelId: string
  events?: U4RunEvent[]
  maxFrames?: number
  seed?: number
}

const RUNNER_SRC = '/scratch-g2-u4-runner.html'
const READY_TIMEOUT_MS = 15000
const RUN_TIMEOUT_MS = 40000

let runCounter = 0

function createIframe(): HTMLIFrameElement {
  const iframe = document.createElement('iframe')
  iframe.src = RUNNER_SRC
  iframe.title = 'Scratch 运行判定器'
  iframe.setAttribute('aria-hidden', 'true')
  iframe.tabIndex = -1
  iframe.setAttribute('sandbox', 'allow-scripts')
  iframe.style.cssText =
    'position:fixed;left:-10000px;top:0;width:480px;height:360px;border:0;visibility:hidden;pointer-events:none'
  document.body.appendChild(iframe)
  return iframe
}

export class U4Runner {
  private constructor(private readonly iframe: HTMLIFrameElement) {}

  static async create(): Promise<U4Runner> {
    const iframe = createIframe()
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup()
        reject(new Error('Scratch 运行器没有在限定时间内就绪'))
      }, READY_TIMEOUT_MS)
      const onMessage = (event: MessageEvent) => {
        if (event.source !== iframe.contentWindow) return
        const data = event.data as { kind?: string; available?: boolean } | null
        if (!data || data.kind !== 'READY') return
        cleanup()
        if (!data.available) reject(new Error('Scratch 运行器缺少 VM、存储或渲染器脚本'))
        else resolve()
      }
      const cleanup = () => {
        clearTimeout(timer)
        window.removeEventListener('message', onMessage)
      }
      window.addEventListener('message', onMessage)
      iframe.addEventListener('load', () => {
        iframe.contentWindow?.postMessage({ kind: 'PING' }, '*')
      })
    })
    return new U4Runner(iframe)
  }

  run(input: U4RunInput): Promise<U4Trace> {
    const id = ++runCounter
    return new Promise<U4Trace>((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup()
        reject(new Error('Scratch 运行超时，请稍后再试'))
      }, RUN_TIMEOUT_MS)
      const onMessage = (event: MessageEvent) => {
        if (event.source !== this.iframe.contentWindow) return
        const data = event.data as
          | { kind?: string; id?: number; trace?: U4Trace; error?: string }
          | null
        if (!data || data.id !== id) return
        if (data.kind === 'DONE' && data.trace) {
          cleanup()
          resolve(data.trace)
        } else if (data.kind === 'ERROR') {
          cleanup()
          reject(new Error(data.error || 'Scratch 运行失败'))
        }
      }
      const cleanup = () => {
        clearTimeout(timer)
        window.removeEventListener('message', onMessage)
      }
      window.addEventListener('message', onMessage)
      this.iframe.contentWindow?.postMessage(
        {
          kind: 'RUN',
          id,
          sb3: input.sb3,
          levelId: input.levelId,
          events: input.events ?? [],
          maxFrames: input.maxFrames ?? 900,
          seed: input.seed ?? 20261130,
        },
        '*',
        [input.sb3],
      )
    })
  }

  dispose(): void {
    try { this.iframe.contentWindow?.postMessage({ kind: 'DISPOSE', id: 0 }, '*') } catch { /* ignore */ }
    const iframe = this.iframe
    setTimeout(() => iframe.remove(), 50)
  }
}

/** 运行一次即释放：判定流程只用一个隐藏运行器，结束后不留 GL 上下文。 */
export async function runProjectInRealVm(input: U4RunInput): Promise<U4Trace> {
  const runner = await U4Runner.create()
  try {
    return await runner.run(input)
  } finally {
    runner.dispose()
  }
}
