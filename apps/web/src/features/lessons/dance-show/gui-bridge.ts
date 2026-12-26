import type {
  RunObservations,
  ScratchProject,
} from './evaluate-project'

/**
 * OPS-038《我的舞蹈秀》GUI ↔ 课程层安全接口。
 *
 * 背景：官方 Scratch GUI（standalone 独立部署）是唯一真实项目编辑环境，
 * KidsCoding 的学习层只做引导与评价。作品状态要从 GUI 传给课程层，
 * 必须走受控接口，绝对不允许用不受约束的 postMessage('*') 接收或处理
 * 非可信消息。
 *
 * 本文件规定两条真实存在的数据通道（按优先级）：
 *
 * 通道一（当前样板实际使用）：用户主动导出文件。
 *   孩子在 GUI 里用自带的“文件 → 保存到你的电脑”导出 .sb3，再在学习层
 *   用文件选择器选中该文件；学习层在浏览器本地解析 project.json 并评价。
 *   安全属性：完全由用户主动发起；不经过任何跨源消息；解析只在本地进行，
 *   不上传、不落库；.sb3 内容只被当作数据解析，不当作代码执行。
 *
 * 通道二（正式产品接入的受控消息接口，本样板已实现接收端并实测）：
 *   未来正式的 GUI 宿主页面（用官方 createStandaloneRoot + EditorState
 *   搭建，不改 GUI 源码）会向课程层发送作品状态消息。接收端必须：
 *   1) 只接受白名单里的来源 origin（严格相等比较，不用子串、不含通配符）；
 *   2) 只接受符合约定 schema 的消息（type + version + project）；
 *   3) 发送端必须用明确的 targetOrigin，禁止 '*';
 *   4) 不符合以上任一条的消息直接丢弃，不处理、不回传、不记录敏感内容。
 *   官方 standalone 构建本身不提供 postMessage 接口（实测：源码中无
 *   postMessage、无 window.vm），所以本样板不伪造“GUI 已在发消息”的假象：
 *   接收端已实现并经测试验证，但当前 GUI 不主动发消息，实际数据走通道一。
 *
 * 禁止：postMessage('*') 发送或接收；event.origin 不校验就处理消息；
 * 把收到的消息内容当作代码执行（eval / new Function / innerHTML 注入）。
 */

/** GUI 消息的约定格式（正式桥接时发送端与接收端共同遵守）。 */
export interface GuiProjectMessage {
  type: 'kidscoding.gui.project-state'
  version: 1
  /** 作品的 project.json 对象（角色、造型、背景、声音、脚本）。 */
  project: unknown
  /** 发送端声称的来源（接收端仍以 event.origin 为准，不信任本字段）。 */
  source?: 'scratch-gui'
}

/**
 * 默认允许的 GUI 来源。只读环境变量，未配置时返回空白名单（fail-closed）：
 * 没有配置的 GUI 地址，就不接受任何来源的消息，也不渲染指向 localhost
 * 的 iframe。生产部署必须用环境变量配好真实地址。
 * 支持 NEXT_PUBLIC_SCRATCH_GUI_ORIGINS（逗号分隔多来源）或单个
 * NEXT_PUBLIC_SCRATCH_GUI_URL。
 */
export function defaultGuiOriginAllowlist(): string[] {
  const fromEnv =
    process.env.NEXT_PUBLIC_SCRATCH_GUI_ORIGINS ??
    process.env.NEXT_PUBLIC_SCRATCH_GUI_URL ??
    ''
  return fromEnv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      try {
        return new URL(s).origin
      } catch {
        return s
      }
    })
}

/**
 * 严格的来源校验：只有与白名单某一项严格相等才算通过。
 * 不用 includes/startsWith/通配符，避免把攻击者子域或相似域名放进来。
 */
export function isAllowedGuiOrigin(
  origin: string,
  allowlist: string[],
): boolean {
  if (!origin || typeof origin !== 'string') return false
  return allowlist.some((allowed) => allowed !== '' && origin === allowed)
}

/** 严格的消息结构校验：type 与 version 必须完全匹配，project 必须是对象。 */
export function isValidGuiMessage(data: unknown): data is GuiProjectMessage {
  if (!data || typeof data !== 'object') return false
  const msg = data as Record<string, unknown>
  if (msg.type !== 'kidscoding.gui.project-state') return false
  if (msg.version !== 1) return false
  if (!msg.project || typeof msg.project !== 'object') return false
  return true
}

export interface GuiMessageListenerOptions {
  allowlist: string[]
  onValidMessage: (msg: GuiProjectMessage, origin: string) => void
  /** 收到不合规消息时的回调（默认静默丢弃；测试时可用来计数）。 */
  onRejectedMessage?: (reason: string, origin: string) => void
}

/**
 * 创建 GUI 消息接收端。返回清理函数（移除监听器）。
 * 安全要点：
 * - 只处理 event.origin 在白名单里的消息；
 * - 只处理符合 schema 的消息；
 * - 其余一律丢弃，不处理、不回传。
 * 发送端必须用明确的 targetOrigin 调用 postMessage，禁止 '*'。
 */
export function createGuiMessageListener(
  options: GuiMessageListenerOptions,
): () => void {
  const { allowlist, onValidMessage, onRejectedMessage } = options
  const handler = (event: MessageEvent) => {
    if (!isAllowedGuiOrigin(event.origin, allowlist)) {
      onRejectedMessage?.('origin-not-allowed', event.origin)
      return
    }
    if (!isValidGuiMessage(event.data)) {
      onRejectedMessage?.('invalid-schema', event.origin)
      return
    }
    onValidMessage(event.data, event.origin)
  }
  window.addEventListener('message', handler)
  return () => window.removeEventListener('message', handler)
}

/**
 * 向 GUI iframe 发送消息。targetOrigin 必须是白名单里的明确来源，禁止 '*'。
 * 若目标来源不在白名单里，直接拒绝发送并返回 false。
 */
export function postToGui(
  iframe: HTMLIFrameElement | null,
  message: unknown,
  targetOrigin: string,
  allowlist: string[],
): boolean {
  if (!iframe?.contentWindow) return false
  if (targetOrigin === '*') return false
  if (!isAllowedGuiOrigin(targetOrigin, allowlist)) return false
  iframe.contentWindow.postMessage(message, targetOrigin)
  return true
}

/* =====================================================================
 * OPS-060（RELEASE-105 产品问题 1）：宿主 → GUI 键盘转发。
 *
 * 事故：GUI 是跨域 iframe，宿主页没有任何键盘转发／焦点管理；焦点落在
 * 宿主文档时（例如刚点过“检查我的作品”或任务面板），空格、数字键、方向键
 * 到不了 GUI 里的舞台，学生程序的按键脚本不触发——检查器自身的模拟按键
 * 是直接调 VM 的，不走这条路，所以检查器复现时正常。
 *
 * 修复（不改 GUI 本身、不建新架构）：
 * - 宿主在 window 上监听 keydown/keyup，把可玩按键（空格、方向键、回车、
 *   单字符键）经已有桥接信封以 fire-and-forget 的 'key' 消息发给 GUI
 *   宿主页面（apps/scratch-host/host.js），对端在自己的 window 上补发一个
 *   同样的 KeyboardEvent，GUI 自带的键盘监听随即把它交给 VM。
 * - 焦点在 iframe 里时按键本来就直达 GUI，宿主根本收不到这次按键，不会
 *   重复转发；焦点在宿主文档的可编辑元素（输入框/文本域/下拉框）里时不
 *   转发，保证打字不受影响；带 Ctrl/Meta/Alt 的组合键不转发（那是浏览器
 *   或页面快捷键）；按住不放的重复 keydown 只发一次。
 * - 转发空格/方向键/回车时 preventDefault，避免页面滚动或误触获得焦点的
 *   宿主按钮（空格点按钮、回车点按钮），让这次按键只驱动舞台。
 * ===================================================================== */

/** 宿主 → GUI 的按键转发消息（fire-and-forget，不等回复）。 */
export type BridgeKeyKind = 'keydown' | 'keyup'
export interface BridgeKeyPayload {
  kind: BridgeKeyKind
  /** 按键的 event.key（空格是 ' '，方向键是 'ArrowLeft' 等）。 */
  key: string
  /** 按键的 event.code（物理键位，如 'Space'），可为空。 */
  code: string
}

/** 严格的按键载荷校验：kind 必须是 keydown/keyup，key 必须是非空短字符串。 */
export function isValidBridgeKeyPayload(payload: unknown): payload is BridgeKeyPayload {
  if (!payload || typeof payload !== 'object') return false
  const p = payload as Record<string, unknown>
  if (p.kind !== 'keydown' && p.kind !== 'keyup') return false
  if (typeof p.key !== 'string' || p.key.length === 0 || p.key.length > 32) return false
  if (typeof p.code !== 'string' || p.code.length > 32) return false
  return true
}

/** 构造一条按键转发信封（与桥接协议同一信封格式，type 为 'key'）。 */
export function buildBridgeKeyMessage(
  kind: BridgeKeyKind,
  key: string,
  code: string,
  requestId: string,
): BridgeEnvelope {
  return {
    protocol: BRIDGE_PROTOCOL,
    version: BRIDGE_VERSION,
    type: 'key',
    requestId,
    payload: { kind, key, code },
  }
}

export interface GuiKeyboardForwardOptions {
  iframe: HTMLIFrameElement
  targetOrigin: string
  allowlist: string[]
  /**
   * OPS-090 提交保护门控：返回 false 时不转发 keydown（检查结果提交窗口内
   * 键盘不得驱动舞台重启/编辑）。keyup 始终转发——松开按键是安全动作，
   * 拦住它会让 VM 以为键还按着。缺省恒启用，既有调用方行为不变。
   */
  isEnabled?: () => boolean
}

/** 按键是否落在可编辑元素上（输入框/文本域/下拉框/可编辑区）：是则不转发。 */
function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false
  const el = target as HTMLElement
  if (el.isContentEditable) return true
  const tag = (el.tagName ?? '').toUpperCase()
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/**
 * 是否是学生程序能用的按键：空格、方向键、回车，或单个字符
 * （数字、字母与符号，VM 按首字符大写匹配）。组合键与功能键不转发。
 */
export function isForwardableKey(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false
  const key = event.key
  if (
    key === ' ' ||
    key === 'Enter' ||
    key === 'ArrowLeft' ||
    key === 'ArrowRight' ||
    key === 'ArrowUp' ||
    key === 'ArrowDown'
  ) {
    return true
  }
  return key.length === 1
}

/**
 * 在宿主 window 上监听按键并转发给 GUI iframe。返回清理函数（移除监听器）。
 * 焦点在 iframe 里时宿主收不到按键，不会重复；焦点在可编辑元素里时不转发。
 */
export function createGuiKeyboardForwarder(
  options: GuiKeyboardForwardOptions,
): () => void {
  const { iframe, targetOrigin, allowlist } = options
  let counter = 0
  const onKey = (kind: BridgeKeyKind) => (event: KeyboardEvent) => {
    // OPS-090 提交保护：保护接通期间 keydown 不转发（keyup 放行，见选项注释）。
    if (kind === 'keydown' && options.isEnabled && !options.isEnabled()) return
    // 按住不放的重复 keydown 只发一次（键已处于按下状态）。
    if (kind === 'keydown' && event.repeat) return
    if (isEditableTarget(event.target)) return
    if (!isForwardableKey(event)) return
    const sent = postToGui(
      iframe,
      buildBridgeKeyMessage(kind, event.key, event.code ?? '', `key-${(counter += 1)}`),
      targetOrigin,
      allowlist,
    )
    // 转发的按键不再触发宿主默认行为：空格/方向键会滚动页面、空格与回车
    // 会激活获得焦点的按钮——这次按键只应驱动舞台。
    if (
      sent &&
      kind === 'keydown' &&
      (event.key === ' ' ||
        event.key === 'Enter' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight' ||
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown')
    ) {
      event.preventDefault()
    }
  }
  const onKeyDown = onKey('keydown')
  const onKeyUp = onKey('keyup')
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  return () => {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
  }
}

/**
 * 同源时读取 GUI iframe 的 DOM 文本（用于实时提示，非权威评价）。
 * 跨源时浏览器会抛错，返回 null（调用方改走通道一的文件评价）。
 * 本函数只读不写，不向 iframe 注入脚本。
 */
export function readGuiDomText(iframe: HTMLIFrameElement | null): string | null {
  if (!iframe) return null
  try {
    const doc = iframe.contentDocument
    if (!doc) return null
    return doc.body?.textContent ?? null
  } catch {
    // 跨源 iframe：按同源策略无法读取，属预期行为，不是错误。
    return null
  }
}

/* =====================================================================
 * OPS-038 Round 2（P1）：桥接发送端。
 *
 * 与 P1 桥接原型（back-instabox /data/home/ops-038-bridge-test/，
 * 端到端 8/8 PASS）同一协议。GUI 宿主页面（bridge-host.html +
 * bridge.js，用官方 dist 库构建，不改 GUI 源码）是发送端的对端：
 * 它从 EditorState.store.getState().scratchGui.vm 取作品，
 * 课程层（本文件）是请求方。
 *
 * 信封：{protocol: 'kidscoding-scratch-bridge', version: 1,
 *   type, requestId, payload?}
 * 父 → 桥：get-project（取当前作品）、load-project（载入作品）。
 * 桥 → 父：ready（加载后宣告）、project（.sb3 ArrayBuffer +
 *   projectJson 字符串，用 transfer 传递）、loaded、error。
 * 安全（与接收端同一标准）：
 * - 回复只接受 origin 与 targetOrigin 严格相等、且 event.source
 *   是该 iframe 的 contentWindow 的消息；
 * - 信封结构校验（protocol/version/type/requestId，requestId ≤128 字符）；
 * - 单条载荷上限 5MB（5242880 字节），超限拒绝；
 * - 发送一律 postMessage(msg, targetOrigin)，永不 '*'；
 *   targetOrigin 不在白名单里时拒绝发送。
 * 已知局限（原型报告 §5，如实记录，不冒充已解决）：
 * - 原型 bridge.js 在 window load 时宣告 ready，早于默认作品加载
 *   完成约 1–3 秒（此时 get-project 返回空作品 0 targets）。
 *   本客户端收到 ready 后会轮询 get-project 直到 targets 非空
 *   才启用“检查我的作品”（waitUntilProjectNonEmpty）；且轮询不等 ready
 *   ——ready 只发一次，若在监听挂载前就已发出，单靠它会永远等不到。
 * - get-project 同一时间只允许一个在途（对端 busy 时回 error）；
 *   load-project 并发未加锁，调用方不要并发调用。
 * ===================================================================== */

export const BRIDGE_PROTOCOL = 'kidscoding-scratch-bridge'
export const BRIDGE_VERSION = 1
/** 单条消息载荷上限（与原型 bridge.js 的 MAX_PAYLOAD_BYTES 一致）。 */
export const BRIDGE_MAX_PAYLOAD_BYTES = 5 * 1024 * 1024
export const BRIDGE_MAX_REQUEST_ID_LEN = 128
/** OPS-062：load-project 有界重试的两次尝试间隔（毫秒）。 */
export const LOAD_PROJECT_RETRY_DELAY_MS = 300
/** OPS-062：load-project 最多再试次数（共 1 + 2 次发送）。 */
export const LOAD_PROJECT_MAX_RETRIES = 2

export type BridgeRequestType = 'get-project' | 'load-project' | 'get-readiness'
export type BridgeResponseType = 'ready' | 'project' | 'loaded' | 'readiness' | 'error'
export type ScratchReadiness = 'mounting' | 'gui-ready' | 'vm-ready'
/**
 * G2-U2-L02 v2.1：宿主 → 父页面的按停止观测（fire-and-forget，不等回复）。
 * 与 'key' 一样，客户端不接收、不等待——编辑器用自己的 window 监听器
 * 处理（本客户端会把无在途请求的这类消息丢弃，见 onMessage）。
 */
export type BridgePushType = 'gui-stop-pressed' | 'run-started'
/** 'key' 是宿主 → GUI 的按键转发（OPS-060），fire-and-forget，不等回复。 */
export type BridgeMessageType = BridgeRequestType | BridgeResponseType | BridgePushType | 'key'

export interface BridgeEnvelope {
  protocol: string
  version: number
  type: BridgeMessageType
  requestId: string
  payload?: Record<string, unknown>
}

/** 桥回传的当前作品（project 消息的 payload）。 */
export interface BridgeProjectPayload {
  format: 'sb3'
  byteLength: number
  /** project.json 字符串（不是对象；调用方自行 JSON.parse 并校验）。 */
  projectJson: string
  /** 完整 .sb3 二进制（transfer 传递，接收后即归属本页）。 */
  data: ArrayBuffer
  /**
   * 可选的真实运行观测值（原型 bridge.js 不发本字段，见局限说明）。
   * 只有对端明确发来时才有；没有时评价按“未观测到实际运行过程”标注，
   * 不伪造。
   */
  observations?: RunObservations
  /**
   * G2-U2-L02 v2.1：宿主的作品版本 / 运行 / 会话计数器（新宿主才发）。
   * 旧宿主不发这三个字段。
   */
  editSeq?: number
  runId?: number
  sessionId?: string
}

export interface BridgeLoadedPayload {
  targets: string[]
  /**
   * G2-U2-L02 v2.1：宿主页面加载时生成的随机标识（重挂载即换新）。
   * 旧宿主不发本字段。
   */
  sessionId?: string
  /**
   * G2-U2-L02 v2.1：宿主能力（目前是 ['gui-stop-pressed', 'run-started']）。
   * 旧宿主不发本字段；父页面据此判断是否显“旧宿主”提示。
   */
  capabilities?: string[]
}

/**
 * G2-U2-L02 v2.1：按红色停止按钮的瞬间，宿主从现场运行里同步快照的证据。
 * switches 是本次运行里舞台换背景的时间戳（单调时钟毫秒），按压瞬间记录；
 * runId/editSeq/sessionId 把证据绑到“这次运行、当前作品、这个宿主会话”。
 */
export interface GuiStopPressedPayload {
  runId: number
  editSeq: number
  sessionId: string
  switches: number[]
  pressedAt: number
  /**
   * OPS-090 HOLD 整改 1：本轮运行是否已失效（运行期间编辑/载入/导入）。
   * 可选——旧宿主不发本字段时按 false 处理（未失效）；失效的判定另有
   * 固定作品版本（editSeq）与新鲜计数器的 stale-work 检查做后备。
   */
  invalidated?: boolean
}

/** G2-U2-L02 v2.1：绿旗重启的宣告（新运行开始，旧按停止证据作废）。 */
export interface RunStartedPayload {
  runId: number
  sessionId: string
}

/** 严格的按停止载荷校验：字段类型与数值范围必须全部合规，否则丢弃。 */
export function isValidGuiStopPressedPayload(payload: unknown): payload is GuiStopPressedPayload {
  if (!payload || typeof payload !== 'object') return false
  const p = payload as Record<string, unknown>
  if (typeof p.runId !== 'number' || !Number.isInteger(p.runId) || p.runId < 0) return false
  if (typeof p.editSeq !== 'number' || !Number.isInteger(p.editSeq) || p.editSeq < 0) return false
  if (typeof p.sessionId !== 'string' || p.sessionId.length === 0) return false
  if (!Array.isArray(p.switches) || !p.switches.every((t) => typeof t === 'number' && Number.isFinite(t))) return false
  if (typeof p.pressedAt !== 'number' || !Number.isFinite(p.pressedAt)) return false
  // OPS-090 HOLD 整改 1：invalidated 缺失时按 false（旧宿主不发本字段）；
  //  present 时必须是布尔值，否则丢弃。
  if (p.invalidated !== undefined && typeof p.invalidated !== 'boolean') return false
  return true
}

export interface BridgeErrorPayload {
  code: string
  detail: string
}

const BRIDGE_TYPES: readonly string[] = [
  'get-project',
  'load-project',
  'get-readiness',
  'ready',
  'readiness',
  'project',
  'loaded',
  'error',
  // OPS-060：宿主 → GUI 的按键转发（fire-and-forget，客户端不接收、不等待）。
  'key',
  // G2-U2-L02 v2.1：宿主 → 父页面的按停止观测（fire-and-forget，客户端不接收）。
  'gui-stop-pressed',
  'run-started',
]

/** 严格的桥接信封校验：protocol/version/type/requestId 必须全部合规。 */
export function isValidBridgeEnvelope(data: unknown): data is BridgeEnvelope {
  if (!data || typeof data !== 'object') return false
  const msg = data as Record<string, unknown>
  if (msg.protocol !== BRIDGE_PROTOCOL) return false
  if (msg.version !== BRIDGE_VERSION) return false
  if (typeof msg.type !== 'string' || !BRIDGE_TYPES.includes(msg.type)) {
    return false
  }
  if (
    typeof msg.requestId !== 'string' ||
    msg.requestId.length === 0 ||
    msg.requestId.length > BRIDGE_MAX_REQUEST_ID_LEN
  ) {
    return false
  }
  return true
}

/**
 * 估算一条桥接消息的载荷字节数（保守上界）：
 * - load-project：payload.data 是 base64 字符串，用其长度作上界；
 * - project 回复：payload.byteLength 是 .sb3 真实字节数。
 * 其余消息载荷记为 0。
 */
export function bridgePayloadSize(data: unknown): number {
  if (!data || typeof data !== 'object') return 0
  const msg = data as Record<string, unknown>
  const payload = msg.payload as Record<string, unknown> | undefined
  if (!payload || typeof payload !== 'object') return 0
  if (msg.type === 'load-project' && typeof payload.data === 'string') {
    return payload.data.length
  }
  if (msg.type === 'project' && typeof payload.byteLength === 'number') {
    return payload.byteLength
  }
  if (typeof payload.projectJson === 'string') {
    return payload.projectJson.length
  }
  return 0
}

/** 载荷是否超过单条 5MB 上限（超过即拒绝，不处理）。 */
export function isBridgeMessageOversized(data: unknown): boolean {
  return bridgePayloadSize(data) > BRIDGE_MAX_PAYLOAD_BYTES
}

/** ArrayBuffer → base64 字符串（分块转换，避免大字符串栈溢出）。 */
export function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  const CHUNK = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + CHUNK)),
    )
  }
  return btoa(binary)
}

/** base64 字符串 → ArrayBuffer（load-project 发出前的自检用，测试亦用）。 */
export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes.buffer
}

export interface BridgeProjectResult {
  project: ScratchProject
  projectJson: string
  sb3: ArrayBuffer
  byteLength: number
  observations?: RunObservations
  /**
   * G2-U2-L02 v2.1：宿主的作品版本 / 运行 / 会话计数器（新宿主才发）。
   * 检查时用它们与按停止证据比对，判断证据是否属于“现在这个宿主会话、
   * 这次运行、当前作品”；缺失即旧宿主，证据按 old-host 不通过。
   */
  editSeq?: number
  runId?: number
  sessionId?: string
}

export interface ScratchBridgeClientOptions {
  iframe: HTMLIFrameElement
  /** 桥接宿主页面（GUI）的准确 origin，例如 GUI iframe 地址的 origin。 */
  targetOrigin: string
  allowlist: string[]
  /** 单次请求超时（毫秒），默认 30000。 */
  requestTimeoutMs?: number
}

interface PendingRequest {
  resolve: (msg: BridgeEnvelope) => void
  reject: (err: Error) => void
  timer: ReturnType<typeof setTimeout>
}

/**
 * 桥接客户端（课程层 → GUI 宿主页面）。
 * 构造时即做 fail-closed 校验：targetOrigin 为 '*'、或不在白名单里，
 * 直接抛错，不创建半个能用的客户端。
 */
export class ScratchBridgeClient {
  private readonly iframe: HTMLIFrameElement
  private readonly targetOrigin: string
  private readonly requestTimeoutMs: number
  private readonly pending = new Map<string, PendingRequest>()
  private readonly readyWaiters: Array<() => void> = []
  private readyReceived = false
  private listening = false
  private requestCounter = 0
  /**
   * G2-U2-L02 v2.1：最近一次 load-project 成功回复里的 sessionId 与
   * capabilities。旧宿主不发这两个字段时为空对象，调用方可据此判断
   * 宿主版本（是否支持按停止观测）。
   */
  private lastLoadedInfo: { sessionId?: string; capabilities?: string[] } = {}
  private readonly handler: (event: MessageEvent) => void

  constructor(options: ScratchBridgeClientOptions) {
    const { iframe, targetOrigin, allowlist } = options
    if (!iframe?.contentWindow) {
      throw new Error('桥接客户端需要一个已挂载的 GUI iframe')
    }
    if (targetOrigin === '*') {
      throw new Error('桥接 targetOrigin 禁止使用 *')
    }
    if (!isAllowedGuiOrigin(targetOrigin, allowlist)) {
      throw new Error(`桥接 targetOrigin 不在白名单里：${targetOrigin}`)
    }
    this.iframe = iframe
    this.targetOrigin = targetOrigin
    this.requestTimeoutMs = options.requestTimeoutMs ?? 30000
    this.handler = (event: MessageEvent) => this.onMessage(event)
  }

  /** 开始监听桥接回复。重复调用无副作用。 */
  start(): void {
    if (this.listening) return
    window.addEventListener('message', this.handler)
    this.listening = true
  }

  /** 停止监听，并以“已关闭”拒绝全部在途请求。 */
  dispose(): void {
    if (this.listening) {
      window.removeEventListener('message', this.handler)
      this.listening = false
    }
    for (const [id, p] of this.pending) {
      clearTimeout(p.timer)
      p.reject(new Error('桥接客户端已关闭'))
      this.pending.delete(id)
    }
  }

  /** 对端宣告 ready 后兑现；若已收到过 ready，立即兑现。 */
  get ready(): Promise<void> {
    if (this.readyReceived) return Promise.resolve()
    return new Promise<void>((resolve) => {
      this.readyWaiters.push(resolve)
    })
  }

  get isReady(): boolean {
    return this.readyReceived
  }

  /** 最近一次 load-project 成功回复里的 sessionId 与 capabilities（旧宿主为空）。 */
  get loadedInfo(): { sessionId?: string; capabilities?: string[] } {
    return this.lastLoadedInfo
  }

  private newRequestId(): string {
    if (
      typeof crypto !== 'undefined' &&
      typeof crypto.randomUUID === 'function'
    ) {
      return crypto.randomUUID()
    }
    this.requestCounter += 1
    return `req-${Date.now()}-${this.requestCounter}`
  }

  private onMessage(event: MessageEvent): void {
    // 1. 来源必须精确等于 targetOrigin，且必须是该 iframe 发来的。
    if (event.origin !== this.targetOrigin) return
    if (event.source !== this.iframe.contentWindow) return
    // 2. 信封结构校验；畸形消息静默丢弃（与对端同一标准）。
    if (!isValidBridgeEnvelope(event.data)) return
    // 3. 载荷大小边界：超过 5MB 单条上限的回复直接丢弃（纵深防御，与发送端同一上限）。
    if (isBridgeMessageOversized(event.data)) return
    const msg = event.data as BridgeEnvelope
    if (msg.type === 'ready') {
      this.readyReceived = true
      const waiters = this.readyWaiters.splice(0)
      for (const w of waiters) w()
      return
    }
    const pending = this.pending.get(msg.requestId)
    if (!pending) return
    this.pending.delete(msg.requestId)
    clearTimeout(pending.timer)
    if (msg.type === 'error') {
      const err = msg.payload as unknown as BridgeErrorPayload | undefined
      pending.reject(
        new Error(
          `GUI 桥接返回错误：${err?.code ?? 'unknown'}${
            err?.detail ? `（${err.detail}）` : ''
          }`,
        ),
      )
      return
    }
    // 任何一次成功的请求/回复也是对端存活的证明：ready 宣告只有一次，
    // 若在监听挂载前就已发出，单靠它会永远等不到；这里一并兑现 ready。
    if (msg.type === 'project' || msg.type === 'loaded') {
      this.readyReceived = true
      const waiters = this.readyWaiters.splice(0)
      for (const w of waiters) w()
    }
    pending.resolve(msg)
  }

  private request(
    type: BridgeRequestType,
    payload?: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<BridgeEnvelope> {
    if (!this.listening) {
      return Promise.reject(new Error('桥接客户端未启动（未调用 start）'))
    }
    const requestId = this.newRequestId()
    const envelope: BridgeEnvelope = {
      protocol: BRIDGE_PROTOCOL,
      version: BRIDGE_VERSION,
      type,
      requestId,
      payload,
    }
    return new Promise<BridgeEnvelope>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId)
        reject(new Error(`桥接请求超时：${type}`))
      }, timeoutMs ?? this.requestTimeoutMs)
      this.pending.set(requestId, { resolve, reject, timer })
      try {
        this.iframe.contentWindow?.postMessage(envelope, this.targetOrigin)
      } catch (e) {
        clearTimeout(timer)
        this.pending.delete(requestId)
        reject(e instanceof Error ? e : new Error(String(e)))
      }
    })
  }

  /** Optional startup observation. Legacy hosts still support the project probe. */
  async getReadiness(): Promise<ScratchReadiness | null> {
    try {
      const reply = await this.request('get-readiness', undefined, 500)
      if (reply.type !== 'readiness') return null
      const phase = reply.payload?.phase
      return phase === 'mounting' || phase === 'gui-ready' || phase === 'vm-ready' ? phase : null
    } catch {
      return null
    }
  }

  /**
   * OPS-110：发 load-project 前先等宿主桥接响应（get-readiness 轮询）。
   * 冷加载 standalone gzip 约 5.7MB、3Mbps 出口约 15 秒起，手机慢网更久；
   * iframe onLoad 只证明文档到齐，不证明桥接监听已挂。无响应时消息会被
   * 静默丢弃、只能靠 15 秒×3 超时重试，错误还误导为 load-project 超时。
   * 这里轮询到任一 readiness 回复（证明监听+origin 校验通过）即返回阶段；
   * 总超时仍无回复抛明确错误。旧宿主不支持 get-readiness 时同样无回复——
   * 调用方须只在新宿主路径启用（自由创作宿主为 SYS-125 新宿主）。
   */
  async waitForHost(timeoutMs = 90000, intervalMs = 1000): Promise<ScratchReadiness> {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      const phase = await this.getReadiness()
      if (phase) return phase
      if (Date.now() >= deadline) {
        throw new Error('Scratch 编辑器长时间没有响应，可能是网络太慢或入口地址不对，请换网络或用正式域名重试。')
      }
      await new Promise((resolve) => setTimeout(resolve, intervalMs))
    }
  }

  /**
   * 向 GUI 请求当前作品（get-project）。
   * 返回解析后的 project.json + 完整 .sb3 二进制（调用方可直接存 IndexedDB）。
   * 校验：回复必须是 project 类型；projectJson 必须能解析且含 targets 数组；
   * data 必须是 ArrayBuffer；byteLength 不得超过 5MB 上限。
   */
  async getProject(timeoutMs?: number): Promise<BridgeProjectResult> {
    const msg = await this.request('get-project', undefined, timeoutMs)
    if (msg.type !== 'project') {
      throw new Error(`桥接回复类型异常：${msg.type}`)
    }
    const payload = msg.payload as unknown as
      | Partial<BridgeProjectPayload>
      | undefined
    if (!payload || payload.format !== 'sb3') {
      throw new Error('桥接回复的作品格式异常（不是 sb3）')
    }
    if (typeof payload.byteLength !== 'number') {
      throw new Error('桥接回复缺少 byteLength')
    }
    if (payload.byteLength > BRIDGE_MAX_PAYLOAD_BYTES) {
      throw new Error(
        `桥接回复的作品超过 5MB 上限（${payload.byteLength} 字节），已拒绝`,
      )
    }
    if (!(payload.data instanceof ArrayBuffer)) {
      throw new Error('桥接回复的作品数据不是 ArrayBuffer')
    }
    if (payload.data.byteLength !== payload.byteLength) {
      throw new Error(
        `桥接回复的作品长度不一致（声明 ${payload.byteLength}，实际 ${payload.data.byteLength}）`,
      )
    }
    if (typeof payload.projectJson !== 'string') {
      throw new Error('桥接回复缺少 projectJson')
    }
    // 纵深防御：byteLength 是对端声明值，可能被伪装得很小；projectJson
    // 字符串本身也须在 5MB 上限内，超限拒绝（解析前校验，避免解析超大串）。
    if (payload.projectJson.length > BRIDGE_MAX_PAYLOAD_BYTES) {
      throw new Error(
        `桥接回复的 projectJson 超过 5MB 上限（${payload.projectJson.length} 字符），已拒绝`,
      )
    }
    let project: ScratchProject
    try {
      project = JSON.parse(payload.projectJson) as ScratchProject
    } catch {
      throw new Error('桥接回复的 projectJson 解析失败')
    }
    if (!project || !Array.isArray(project.targets)) {
      throw new Error('桥接回复的作品没有 targets 数组')
    }
    let observations: RunObservations | undefined
    if (
      payload.observations &&
      typeof payload.observations === 'object'
    ) {
      observations = payload.observations as RunObservations
    }
    // G2-U2-L02 v2.1：计数器只认合规的数值 / 字符串类型，否则当作旧宿主
    // （缺失），不信任对端声明的任意值。
    const editSeq = typeof payload.editSeq === 'number' && Number.isInteger(payload.editSeq) && payload.editSeq >= 0
      ? payload.editSeq
      : undefined
    const runId = typeof payload.runId === 'number' && Number.isInteger(payload.runId) && payload.runId >= 0
      ? payload.runId
      : undefined
    const sessionId = typeof payload.sessionId === 'string' && payload.sessionId.length > 0
      ? payload.sessionId
      : undefined
    return {
      project,
      projectJson: payload.projectJson,
      sb3: payload.data,
      byteLength: payload.byteLength,
      observations,
      editSeq,
      runId,
      sessionId,
    }
  }

  /**
   * 把作品载入 GUI（load-project）。
   * .sb3 以 base64 字符串传（对端协议要求）；发出前先做 5MB 载荷自检。
   * project.json 字符串直传亦可（format 'project.json'）。
   *
   * OPS-062：偶发 GUI 加载失败——request 目前单次尝试，超时或桥接报错
   * 就直接失败。load-project 是幂等的（同一份作品反复载入结果相同，
   * 对端先 stopAll 再 loadProject），只对它做有界重试：默认最多再试
   * 2 次（共 3 次），每次间隔 300ms；发出前的 5MB 自检失败不重试
   * （重试同一份超大载荷没有意义），回复类型异常也不重试（那是协议
   * 错配，不是偶发失败）。get-project 不重试（调用方已有轮询），
   * 变更类操作本文件里没有，不存在误重试变更的风险。
   * 调用方已有外层重试时可传 { retries: 0 }（如 G2-U4 的 loadWithBridge
   * 自己循环 30 次），避免内外两层相乘拖长失败耗时。
   */
  async loadProject(
    input:
      | { format: 'sb3'; data: ArrayBuffer }
      | { format: 'project.json'; data: string },
    options?: { retries?: number },
  ): Promise<string[]> {
    const data =
      input.format === 'sb3'
        ? arrayBufferToBase64(input.data)
        : input.data
    if (data.length > BRIDGE_MAX_PAYLOAD_BYTES) {
      throw new Error(
        `要载入的作品超过 5MB 单条载荷上限（${data.length} 字符），已拒绝发送`,
      )
    }
    const maxRetries = Math.max(0, Math.min(LOAD_PROJECT_MAX_RETRIES, Math.floor(options?.retries ?? LOAD_PROJECT_MAX_RETRIES)))
    let lastError: unknown = null
    let msg: BridgeEnvelope | null = null
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        msg = await this.request('load-project', {
          format: input.format,
          data,
        })
        break
      } catch (error) {
        lastError = error
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, LOAD_PROJECT_RETRY_DELAY_MS))
        }
      }
    }
    if (!msg) {
      throw lastError instanceof Error ? lastError : new Error(String(lastError))
    }
    if (msg.type !== 'loaded') {
      throw new Error(`桥接载入回复类型异常：${msg.type}`)
    }
    const payload = msg.payload as unknown as
      | Partial<BridgeLoadedPayload>
      | undefined
    // G2-U2-L02 v2.1：记录这次载入的宿主会话与能力（旧宿主不发，记为空）。
    this.lastLoadedInfo = {
      sessionId:
        typeof payload?.sessionId === 'string' && payload.sessionId.length > 0
          ? payload.sessionId
          : undefined,
      capabilities: Array.isArray(payload?.capabilities)
        ? payload.capabilities.filter((c): c is string => typeof c === 'string')
        : undefined,
    }
    return Array.isArray(payload?.targets) ? payload.targets : []
  }

  /**
   * 等作品非空：轮询 get-project，直到 targets 非空。
   * 不等 ready 宣告：ready 只发一次，若在监听挂载前就已发出
   * （iframe 先加载完成，或 StrictMode 二次挂载），单靠它会永远等不到；
   * 而 get-project 在桥接就绪后随发随回（实测验证），轮询本身就是就绪探测。
   * 原因另见本文件顶部局限说明：原型 bridge.js 在 window load 时宣告
   * ready，早于默认作品加载完成约 1–3 秒，此时 get-project 返回
   * 空作品（0 targets）。单次请求超时/报错不直接失败，继续轮询到总超时；
   * 超时未出现非空作品时抛错，不启用检查按钮。
   */
  async waitUntilProjectNonEmpty(
    timeoutMs = 30000,
    intervalMs = 500,
    attemptTimeoutMs = 5000,
  ): Promise<BridgeProjectResult> {
    const started = Date.now()
    let lastError: Error | null = null
    for (;;) {
      try {
        const res = await this.getProject(attemptTimeoutMs)
        if (res.project.targets.length > 0) return res
      } catch (e) {
        lastError = e instanceof Error ? e : new Error(String(e))
      }
      if (Date.now() - started > timeoutMs) {
        throw new Error(
          `GUI 作品一直为空或无响应（${lastError?.message ?? '默认作品未加载完成'}），请刷新页面重试`,
        )
      }
      await new Promise((r) => setTimeout(r, intervalMs))
    }
  }

  /**
   * 等作品结构有效：轮询 get-project，直到返回的 project 含恰好 1 个舞台
   * 且无外部扩展（与 readScratchImport 的结构校验同一标准）。
   * 冷启动时 load-project 回 'loaded' 后，首个 get-project 仍可能读到
   * 载入中的瞬时工程（0 targets / 舞台未就位）：G3-U2-L01 首测即因此
   * 被 readScratchImport 以“此文件缺少有效舞台或包含不支持的外部扩展”
   * 拒收，检查无判定可出（U1/U2/U3 首测失败快照同款告警）。单次超时 /
   * 报错 / 结构无效不直接失败，继续轮询到总超时；超时才抛错，不启用
   * 检查按钮（与 waitUntilProjectNonEmpty 同款有界轮询）。
   */
  async waitUntilProjectValid(
    timeoutMs = 30000,
    intervalMs = 500,
    attemptTimeoutMs = 5000,
  ): Promise<BridgeProjectResult> {
    const started = Date.now()
    let lastError: Error | null = null
    for (;;) {
      try {
        const res = await this.getProject(attemptTimeoutMs)
        const stages = res.project.targets.filter((target) => target.isStage === true).length
        const extensionURLs = (res.project as unknown as { extensionURLs?: Record<string, unknown> }).extensionURLs
        if (
          res.project.targets.length > 0 &&
          stages === 1 &&
          (!extensionURLs || Object.keys(extensionURLs).length === 0)
        ) {
          return res
        }
        lastError = new Error('作品结构暂无效：舞台数量不是 1 个，或含外部扩展。')
      } catch (e) {
        lastError = e instanceof Error ? e : new Error(String(e))
      }
      if (Date.now() - started > timeoutMs) {
        throw new Error(
          `GUI 作品结构一直未就绪（${lastError?.message ?? '舞台数量或扩展异常'}），请刷新页面重试`,
        )
      }
      await new Promise((r) => setTimeout(r, intervalMs))
    }
  }
}
