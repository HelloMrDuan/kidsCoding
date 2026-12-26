/**
 * OPS-038 安全接口单元测试：来源校验与消息结构校验。
 * 核心纪律：postMessage('*') 禁止；event.origin 必须严格在白名单内；
 * 消息必须符合约定 schema，否则丢弃。
 */
import { describe, expect, it, vi } from 'vitest'
import {
  BRIDGE_MAX_PAYLOAD_BYTES,
  ScratchBridgeClient,
  arrayBufferToBase64,
  base64ToArrayBuffer,
  bridgePayloadSize,
  buildBridgeKeyMessage,
  createGuiKeyboardForwarder,
  createGuiMessageListener,
  isAllowedGuiOrigin,
  isBridgeMessageOversized,
  isForwardableKey,
  isValidBridgeEnvelope,
  isValidBridgeKeyPayload,
  isValidGuiMessage,
  isValidGuiStopPressedPayload,
  postToGui,
} from './gui-bridge'

const ALLOW = ['http://localhost:8601', 'https://gui.example.com']

describe('isAllowedGuiOrigin（严格相等，不用子串或通配符）', () => {
  it('白名单内的来源通过', () => {
    expect(isAllowedGuiOrigin('http://localhost:8601', ALLOW)).toBe(true)
    expect(isAllowedGuiOrigin('https://gui.example.com', ALLOW)).toBe(true)
  })

  it('不在白名单的来源拒绝', () => {
    expect(isAllowedGuiOrigin('http://localhost:8602', ALLOW)).toBe(false)
    expect(isAllowedGuiOrigin('https://evil.example.com', ALLOW)).toBe(false)
    // 子域与相似域名也不行（严格相等）
    expect(isAllowedGuiOrigin('https://gui.example.com.evil.com', ALLOW)).toBe(false)
    expect(isAllowedGuiOrigin('https://sub.gui.example.com', ALLOW)).toBe(false)
    expect(isAllowedGuiOrigin('', ALLOW)).toBe(false)
    expect(isAllowedGuiOrigin('*', ALLOW)).toBe(false)
  })
})

describe('isValidGuiMessage（结构校验）', () => {
  it('符合约定的消息通过', () => {
    expect(
      isValidGuiMessage({
        type: 'kidscoding.gui.project-state',
        version: 1,
        project: { targets: [] },
      }),
    ).toBe(true)
  })

  it('不符合约定的消息拒绝', () => {
    expect(isValidGuiMessage(null)).toBe(false)
    expect(isValidGuiMessage('hello')).toBe(false)
    expect(isValidGuiMessage({ type: 'other', version: 1, project: {} })).toBe(false)
    expect(
      isValidGuiMessage({ type: 'kidscoding.gui.project-state', version: 2, project: {} }),
    ).toBe(false)
    expect(
      isValidGuiMessage({ type: 'kidscoding.gui.project-state', version: 1 }),
    ).toBe(false)
    expect(
      isValidGuiMessage({ type: 'kidscoding.gui.project-state', version: 1, project: 'x' }),
    ).toBe(false)
  })
})

describe('createGuiMessageListener（接收端）', () => {
  it('白名单来源 + 合规消息才处理，其余丢弃并计数', () => {
    const onValid = vi.fn()
    const onRejected = vi.fn()
    const cleanup = createGuiMessageListener({
      allowlist: ALLOW,
      onValidMessage: onValid,
      onRejectedMessage: onRejected,
    })
    // 合规消息（白名单来源）
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'http://localhost:8601',
        data: {
          type: 'kidscoding.gui.project-state',
          version: 1,
          project: { targets: [] },
        },
      }),
    )
    // 非白名单来源
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://evil.example.com',
        data: {
          type: 'kidscoding.gui.project-state',
          version: 1,
          project: { targets: [] },
        },
      }),
    )
    // 白名单来源但结构不合规
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'http://localhost:8601',
        data: { type: 'something-else' },
      }),
    )
    expect(onValid).toHaveBeenCalledTimes(1)
    expect(onRejected).toHaveBeenCalledTimes(2)
    cleanup()
    // 清理后不再接收
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'http://localhost:8601',
        data: {
          type: 'kidscoding.gui.project-state',
          version: 1,
          project: { targets: [] },
        },
      }),
    )
    expect(onValid).toHaveBeenCalledTimes(1)
  })
})

describe('postToGui（发送端禁止 *）', () => {
  it('targetOrigin 为 * 或不在白名单时拒绝发送', () => {
    const iframe = document.createElement('iframe')
    // 不挂载到 DOM：contentWindow 为 null，同样返回 false，不抛错。
    expect(postToGui(iframe, { a: 1 }, '*', ALLOW)).toBe(false)
    expect(postToGui(iframe, { a: 1 }, 'https://evil.example.com', ALLOW)).toBe(false)
    expect(postToGui(null, { a: 1 }, 'http://localhost:8601', ALLOW)).toBe(false)
  })
})

describe('isValidBridgeEnvelope（桥接信封校验）', () => {
  const good = {
    protocol: 'kidscoding-scratch-bridge',
    version: 1,
    type: 'get-project',
    requestId: 'req-1',
  }

  it('合规的请求与回复信封通过', () => {
    expect(isValidBridgeEnvelope(good)).toBe(true)
    expect(
      isValidBridgeEnvelope({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId: 'req-2',
        payload: {},
      }),
    ).toBe(true)
    for (const type of ['load-project', 'ready', 'loaded', 'error', 'gui-stop-pressed', 'run-started']) {
      expect(
        isValidBridgeEnvelope({ ...good, type, requestId: 'r' }),
      ).toBe(true)
    }
  })

  it('畸形信封拒绝', () => {
    expect(isValidBridgeEnvelope(null)).toBe(false)
    expect(isValidBridgeEnvelope('hello')).toBe(false)
    // 协议不对
    expect(isValidBridgeEnvelope({ ...good, protocol: 'other' })).toBe(false)
    // 版本不对
    expect(isValidBridgeEnvelope({ ...good, version: 2 })).toBe(false)
    // 未知 type 拒绝
    expect(isValidBridgeEnvelope({ ...good, type: 'explode' })).toBe(false)
    expect(
      isValidBridgeEnvelope({ ...good, type: 'kidscoding.gui.project-state' }),
    ).toBe(false)
    // requestId 缺失、为空、超长都拒绝
    expect(isValidBridgeEnvelope({ ...good, requestId: '' })).toBe(false)
    expect(
      isValidBridgeEnvelope({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'get-project',
      }),
    ).toBe(false)
    expect(
      isValidBridgeEnvelope({ ...good, requestId: 'x'.repeat(129) }),
    ).toBe(false)
    expect(
      isValidBridgeEnvelope({ ...good, requestId: 'x'.repeat(128) }),
    ).toBe(true)
  })
})

describe('isValidGuiStopPressedPayload（G2-U2-L02 v2.1 按停止载荷校验）', () => {
  const good = {
    runId: 1,
    editSeq: 2,
    sessionId: 'session-a',
    switches: [1000, 4000],
    pressedAt: 4500,
  }

  it('合规载荷通过', () => {
    expect(isValidGuiStopPressedPayload(good)).toBe(true)
    expect(isValidGuiStopPressedPayload({ ...good, switches: [] })).toBe(true)
  })

  it('OPS-090 HOLD 整改 1：invalidated 字段可选——旧宿主不发时通过，新宿主发 true/false 时通过', () => {
    // 旧宿主的载荷没有 invalidated 字段（wire 兼容，按未失效处理）。
    expect(isValidGuiStopPressedPayload(good)).toBe(true)
    expect(isValidGuiStopPressedPayload({ ...good, invalidated: false })).toBe(true)
    expect(isValidGuiStopPressedPayload({ ...good, invalidated: true })).toBe(true)
  })

  it('畸形载荷拒绝', () => {
    expect(isValidGuiStopPressedPayload(null)).toBe(false)
    expect(isValidGuiStopPressedPayload({ ...good, runId: '1' })).toBe(false)
    expect(isValidGuiStopPressedPayload({ ...good, runId: -1 })).toBe(false)
    expect(isValidGuiStopPressedPayload({ ...good, editSeq: 1.5 })).toBe(false)
    expect(isValidGuiStopPressedPayload({ ...good, sessionId: '' })).toBe(false)
    expect(isValidGuiStopPressedPayload({ ...good, switches: 'x' })).toBe(false)
    expect(isValidGuiStopPressedPayload({ ...good, switches: [1000, 'x'] })).toBe(false)
    expect(isValidGuiStopPressedPayload({ ...good, pressedAt: Number.NaN })).toBe(false)
    // OPS-090 HOLD 整改 1：invalidated present 时必须是布尔值。
    expect(isValidGuiStopPressedPayload({ ...good, invalidated: 'yes' })).toBe(false)
    expect(isValidGuiStopPressedPayload({ ...good, invalidated: 1 })).toBe(false)
    const missing = { ...good }
    delete (missing as Partial<typeof good>).sessionId
    expect(isValidGuiStopPressedPayload(missing)).toBe(false)
  })
})

describe('bridgePayloadSize / isBridgeMessageOversized（5MB 单条上限）', () => {
  it('小载荷不超限', () => {
    expect(
      bridgePayloadSize({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'load-project',
        requestId: 'r',
        payload: { format: 'sb3', data: 'a'.repeat(100) },
      }),
    ).toBe(100)
    expect(
      isBridgeMessageOversized({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'load-project',
        requestId: 'r',
        payload: { format: 'sb3', data: 'a'.repeat(100) },
      }),
    ).toBe(false)
  })

  it('超过 5MB 的载荷拒绝，恰好 5MB 不拒绝', () => {
    const over = {
      protocol: 'kidscoding-scratch-bridge',
      version: 1,
      type: 'load-project',
      requestId: 'r',
      payload: { format: 'sb3', data: 'a'.repeat(BRIDGE_MAX_PAYLOAD_BYTES + 1) },
    }
    expect(isBridgeMessageOversized(over)).toBe(true)
    const exact = {
      ...over,
      payload: { format: 'sb3', data: 'a'.repeat(BRIDGE_MAX_PAYLOAD_BYTES) },
    }
    expect(isBridgeMessageOversized(exact)).toBe(false)
    // project 回复按 byteLength 计
    expect(
      isBridgeMessageOversized({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId: 'r',
        payload: { byteLength: BRIDGE_MAX_PAYLOAD_BYTES + 1 },
      }),
    ).toBe(true)
  })
})

describe('arrayBufferToBase64 / base64ToArrayBuffer（往返）', () => {
  it('二进制往返不变', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255, 80, 75, 3, 4])
    const b64 = arrayBufferToBase64(bytes.buffer as ArrayBuffer)
    const back = new Uint8Array(base64ToArrayBuffer(b64))
    expect(Array.from(back)).toEqual(Array.from(bytes))
    expect(b64).toBe(Buffer.from(bytes).toString('base64'))
  })
})

describe('ScratchBridgeClient（桥接发送端）', () => {
  const ORIGIN = 'http://localhost:8903'
  const ALLOWLIST = [ORIGIN]

  /** 挂载一个真 iframe（contentWindow 非空），并截获它发出的 postMessage。 */
  function setupClient() {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const posted: Array<{ msg: unknown; target: string }> = []
    const win = iframe.contentWindow
    if (!win) throw new Error('测试环境没有 iframe contentWindow')
    win.postMessage = ((msg: unknown, target: string) => {
      posted.push({ msg, target })
    }) as typeof win.postMessage
    const client = new ScratchBridgeClient({
      iframe,
      targetOrigin: ORIGIN,
      allowlist: ALLOWLIST,
      requestTimeoutMs: 5000,
    })
    client.start()
    // 用 jsdom 的 MessageEvent 把“对端回复”发给客户端；source 必须是该 iframe。
    const reply = (data: unknown, origin = ORIGIN) => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin,
          source: win,
          data,
        }),
      )
    }
    const cleanup = () => {
      client.dispose()
      iframe.remove()
    }
    return { iframe, posted, client, reply, cleanup }
  }

  it('构造时 targetOrigin 为 * 或不在白名单时直接抛错（fail-closed）', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    expect(
      () =>
        new ScratchBridgeClient({
          iframe,
          targetOrigin: '*',
          allowlist: ALLOWLIST,
        }),
    ).toThrow(/\*/)
    expect(
      () =>
        new ScratchBridgeClient({
          iframe,
          targetOrigin: 'https://evil.example.com',
          allowlist: ALLOWLIST,
        }),
    ).toThrow(/白名单/)
    iframe.remove()
  })

  it('ready 宣告后兑现；get-project 收到 project 回复后解析作品', async () => {
    const { posted, client, reply, cleanup } = setupClient()
    try {
      const readyP = client.ready
      let readyDone = false
      void readyP.then(() => {
        readyDone = true
      })
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'ready',
        requestId: 'bridge-ready',
        payload: { vmFound: true },
      })
      await readyP
      expect(readyDone).toBe(true)
      expect(client.isReady).toBe(true)

      const projectJson = JSON.stringify({
        targets: [{ isStage: true, name: 'Stage', costumes: [], sounds: [], blocks: {} }],
      })
      const sb3 = new Uint8Array([80, 75, 3, 4, 1, 2, 3]).buffer as ArrayBuffer
      const p = client.getProject()
      // 发送端用明确的 targetOrigin，永不 '*'
      expect(posted).toHaveLength(1)
      expect(posted[0].target).toBe(ORIGIN)
      const sent = posted[0].msg as Record<string, unknown>
      expect(sent.protocol).toBe('kidscoding-scratch-bridge')
      expect(sent.version).toBe(1)
      expect(sent.type).toBe('get-project')
      const requestId = sent.requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId,
        payload: {
          format: 'sb3',
          byteLength: sb3.byteLength,
          projectJson,
          data: sb3,
        },
      })
      const res = await p
      expect(res.project.targets).toHaveLength(1)
      expect(res.byteLength).toBe(sb3.byteLength)
      expect(new Uint8Array(res.sb3)).toEqual(new Uint8Array(sb3))
    } finally {
      cleanup()
    }
  })

  it('非白名单来源与错误来源的消息被丢弃，不影响在途请求', async () => {
    const { posted, client, reply, cleanup } = setupClient()
    try {
      const p = client.getProject()
      const requestId = (posted[0].msg as Record<string, unknown>)
        .requestId as string
      // 攻击者来源的回复：丢弃
      reply(
        {
          protocol: 'kidscoding-scratch-bridge',
          version: 1,
          type: 'project',
          requestId,
          payload: { format: 'sb3', byteLength: 1, projectJson: '{}', data: new ArrayBuffer(1) },
        },
        'https://evil.example.com',
      )
      // 畸形消息：丢弃
      reply({ type: 'project', requestId })
      // 未知 type：丢弃（不兑现、不拒绝）
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'explode',
        requestId,
        payload: {},
      })
      // 正确的回复随后到达，请求正常兑现
      const sb3 = new ArrayBuffer(3)
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId,
        payload: {
          format: 'sb3',
          byteLength: 3,
          projectJson: JSON.stringify({ targets: [] }),
          data: sb3,
        },
      })
      const res = await p
      expect(res.byteLength).toBe(3)
    } finally {
      cleanup()
    }
  })

  it('error 回复转为拒绝；超大作品回复在接收路径丢弃，不影响在途请求', async () => {
    const { posted, client, reply, cleanup } = setupClient()
    try {
      const p1 = client.getProject()
      const id1 = (posted[0].msg as Record<string, unknown>).requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'error',
        requestId: id1,
        payload: { code: 'busy', detail: 'another get-project is in flight' },
      })
      await expect(p1).rejects.toThrow(/busy/)

      // 超过 5MB 的回复在 onMessage 接收路径即被丢弃（纵深防御），
      // 不兑现也不拒绝在途请求；随后正确的回复仍可兑现。
      const p2 = client.getProject()
      const id2 = (posted[1].msg as Record<string, unknown>).requestId as string
      let p2Settled = false
      void p2.then(
        () => {
          p2Settled = true
        },
        () => {
          p2Settled = true
        },
      )
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId: id2,
        payload: {
          format: 'sb3',
          byteLength: BRIDGE_MAX_PAYLOAD_BYTES + 1,
          projectJson: JSON.stringify({ targets: [] }),
          data: new ArrayBuffer(1),
        },
      })
      // MessageEvent 分发是同步的：丢弃后请求仍在途，未兑现。
      await new Promise((r) => setTimeout(r, 0))
      expect(p2Settled).toBe(false)
      const sb3 = new ArrayBuffer(3)
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId: id2,
        payload: {
          format: 'sb3',
          byteLength: 3,
          projectJson: JSON.stringify({ targets: [] }),
          data: sb3,
        },
      })
      const res = await p2
      expect(res.byteLength).toBe(3)
    } finally {
      cleanup()
    }
  })

  it('get-project 回复 projectJson 超过 5MB 时拒绝（byteLength 伪装很小也不行）', async () => {
    const { posted, client, reply, cleanup } = setupClient()
    try {
      const p = client.getProject()
      const requestId = (posted[0].msg as Record<string, unknown>)
        .requestId as string
      // byteLength 声明很小（能通过接收路径的载荷检查），
      // 但 projectJson 字符串实际超大：getProject 须在解析前拒绝。
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId,
        payload: {
          format: 'sb3',
          byteLength: 3,
          projectJson: 'x'.repeat(BRIDGE_MAX_PAYLOAD_BYTES + 1),
          data: new ArrayBuffer(3),
        },
      })
      await expect(p).rejects.toThrow(/5MB/)
    } finally {
      cleanup()
    }
  })

  it('load-project 发 base64 载荷，收到 loaded 后返回 targets', async () => {
    const { posted, client, reply, cleanup } = setupClient()
    try {
      const bytes = new Uint8Array([80, 75, 3, 4, 9, 9, 9])
      const p = client.loadProject({ format: 'sb3', data: bytes.buffer as ArrayBuffer })
      expect(posted).toHaveLength(1)
      const sent = posted[0].msg as Record<string, unknown>
      expect(sent.type).toBe('load-project')
      const payload = sent.payload as Record<string, unknown>
      expect(payload.format).toBe('sb3')
      expect(new Uint8Array(base64ToArrayBuffer(payload.data as string))).toEqual(bytes)
      const requestId = sent.requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'loaded',
        requestId,
        payload: { targets: ['Stage', 'Abby'] },
      })
      await expect(p).resolves.toEqual(['Stage', 'Abby'])
    } finally {
      cleanup()
    }
  })

  it('load-project 超过 5MB 时发出前拒绝，不发消息', async () => {
    const { posted, client, cleanup } = setupClient()
    try {
      const big = new Uint8Array(BRIDGE_MAX_PAYLOAD_BYTES + 1)
      await expect(
        client.loadProject({ format: 'sb3', data: big.buffer as ArrayBuffer }),
      ).rejects.toThrow(/5MB/)
      expect(posted).toHaveLength(0)
    } finally {
      cleanup()
    }
  })

  it('G2-U2-L02 v2.1：get-project 解析计数器；load-project 记录 loadedInfo', async () => {
    const { posted, client, reply, cleanup } = setupClient()
    try {
      expect(client.loadedInfo).toEqual({})
      // load-project：新宿主回 sessionId 与 capabilities，客户端记下来。
      const bytes = new Uint8Array([80, 75, 3, 4, 9, 9, 9])
      const lp = client.loadProject({ format: 'sb3', data: bytes.buffer as ArrayBuffer })
      const loadRequestId = (posted[0].msg as Record<string, unknown>).requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'loaded',
        requestId: loadRequestId,
        payload: {
          targets: ['Stage', 'Abby'],
          sessionId: 'session-a',
          capabilities: ['gui-stop-pressed', 'run-started'],
        },
      })
      await expect(lp).resolves.toEqual(['Stage', 'Abby'])
      expect(client.loadedInfo).toEqual({
        sessionId: 'session-a',
        capabilities: ['gui-stop-pressed', 'run-started'],
      })

      // get-project：新宿主回计数器，客户端解析出来；旧宿主不发时为 undefined。
      const projectJson = JSON.stringify({
        targets: [{ isStage: true, name: 'Stage', costumes: [], sounds: [], blocks: {} }],
      })
      const sb3 = new Uint8Array([80, 75, 3, 4]).buffer as ArrayBuffer
      const gp = client.getProject()
      const getRequestId = (posted[1].msg as Record<string, unknown>).requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId: getRequestId,
        payload: {
          format: 'sb3',
          byteLength: sb3.byteLength,
          projectJson,
          data: sb3,
          editSeq: 2,
          runId: 1,
          sessionId: 'session-a',
        },
      })
      const res = await gp
      expect(res.editSeq).toBe(2)
      expect(res.runId).toBe(1)
      expect(res.sessionId).toBe('session-a')

      const gpOld = client.getProject()
      const oldRequestId = (posted[2].msg as Record<string, unknown>).requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId: oldRequestId,
        payload: { format: 'sb3', byteLength: sb3.byteLength, projectJson, data: sb3 },
      })
      const old = await gpOld
      expect(old.editSeq).toBeUndefined()
      expect(old.runId).toBeUndefined()
      expect(old.sessionId).toBeUndefined()

      // 非合规类型不信任：字符串计数器当作旧宿主处理。
      const gpBad = client.getProject()
      const badRequestId = (posted[3].msg as Record<string, unknown>).requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId: badRequestId,
        payload: {
          format: 'sb3',
          byteLength: sb3.byteLength,
          projectJson,
          data: sb3,
          editSeq: '2',
          runId: 1,
          sessionId: 'session-a',
        },
      })
      expect((await gpBad).editSeq).toBeUndefined()
    } finally {
      cleanup()
    }
  })

  it('waitUntilProjectNonEmpty 不等 ready：空作品后轮询到非空即返回', async () => {
    const { posted, client, reply, cleanup } = setupClient()
    try {
      // 全程不发 ready：先回空作品（0 targets），再回非空作品。
      const p = client.waitUntilProjectNonEmpty(5000, 10)
      // 第一次 get-project → 空作品
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(1))
      const id1 = (posted[0].msg as Record<string, unknown>).requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId: id1,
        payload: {
          format: 'sb3',
          byteLength: 3,
          projectJson: JSON.stringify({ targets: [] }),
          data: new ArrayBuffer(3),
        },
      })
      // 第二次 get-project → 非空作品
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(2))
      const id2 = (posted[1].msg as Record<string, unknown>).requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId: id2,
        payload: {
          format: 'sb3',
          byteLength: 3,
          projectJson: JSON.stringify({ targets: [{ name: 'Stage' }] }),
          data: new ArrayBuffer(3),
        },
      })
      const res = await p
      expect(res.project.targets).toHaveLength(1)
      // 一次成功的 project 回复也是存活证明，ready 同样兑现。
      await expect(client.ready).resolves.toBeUndefined()
      expect(client.isReady).toBe(true)
    } finally {
      cleanup()
    }
  })

  it('waitUntilProjectNonEmpty 单次超时后重试，不直接失败', async () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const posted: Array<{ msg: unknown; target: string }> = []
    const win = iframe.contentWindow
    if (!win) throw new Error('测试环境没有 iframe contentWindow')
    win.postMessage = ((msg: unknown, target: string) => {
      posted.push({ msg, target })
    }) as typeof win.postMessage
    const client = new ScratchBridgeClient({
      iframe,
      targetOrigin: ORIGIN,
      allowlist: ALLOWLIST,
      requestTimeoutMs: 50,
    })
    client.start()
    const reply = (data: unknown) => {
      window.dispatchEvent(
        new MessageEvent('message', { origin: ORIGIN, source: win, data }),
      )
    }
    try {
      // 第一次请求故意不回（50ms 后超时），第二次回非空作品。
      const p = client.waitUntilProjectNonEmpty(5000, 10, 50)
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(2))
      const id2 = (posted[1].msg as Record<string, unknown>).requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'project',
        requestId: id2,
        payload: {
          format: 'sb3',
          byteLength: 3,
          projectJson: JSON.stringify({ targets: [{ name: 'Stage' }] }),
          data: new ArrayBuffer(3),
        },
      })
      const res = await p
      expect(res.project.targets).toHaveLength(1)
    } finally {
      client.dispose()
      iframe.remove()
    }
  })

  it('waitUntilProjectValid 轮询跳过瞬时无效工程，结构有效才返回', async () => {
    const { posted, client, reply, cleanup } = setupClient()
    try {
      // 冷启动复现：0 targets → 2 个舞台 → 含外部扩展 → 有效工程。
      const p = client.waitUntilProjectValid(5000, 10)
      const projectReply = (projectJson: string) => {
        const id = (posted[posted.length - 1].msg as Record<string, unknown>)
          .requestId as string
        reply({
          protocol: 'kidscoding-scratch-bridge',
          version: 1,
          type: 'project',
          requestId: id,
          payload: {
            format: 'sb3',
            byteLength: 3,
            projectJson,
            data: new ArrayBuffer(3),
          },
        })
      }
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(1))
      projectReply(JSON.stringify({ targets: [] }))
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(2))
      projectReply(
        JSON.stringify({
          targets: [
            { isStage: true, name: 'Stage' },
            { isStage: true, name: 'Stage2' },
          ],
        }),
      )
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(3))
      projectReply(
        JSON.stringify({
          targets: [{ isStage: true, name: 'Stage' }],
          extensionURLs: { 'ext-1': 'https://example.com/ext.js' },
        }),
      )
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(4))
      projectReply(
        JSON.stringify({
          targets: [
            { isStage: true, name: 'Stage' },
            { isStage: false, name: 'Sprite1' },
          ],
        }),
      )
      const res = await p
      expect(res.project.targets).toHaveLength(2)
      expect(res.project.targets.filter((t) => t.isStage).length).toBe(1)
      expect(posted).toHaveLength(4)
    } finally {
      cleanup()
    }
  })

  it('waitUntilProjectValid 一直无效时有界超时并抛错', async () => {
    const { posted, client, reply, cleanup } = setupClient()
    let timer: ReturnType<typeof setInterval> | undefined
    try {
      const p = client.waitUntilProjectValid(200, 10)
      // 每个轮询都回 0 targets：不直接失败，轮询到总超时才抛错。
      timer = setInterval(() => {
        const last = posted[posted.length - 1]
        if (!last) return
        const id = (last.msg as Record<string, unknown>).requestId as string
        reply({
          protocol: 'kidscoding-scratch-bridge',
          version: 1,
          type: 'project',
          requestId: id,
          payload: {
            format: 'sb3',
            byteLength: 3,
            projectJson: JSON.stringify({ targets: [] }),
            data: new ArrayBuffer(3),
          },
        })
      }, 5)
      await expect(p).rejects.toThrow(/未就绪/)
      expect(posted.length).toBeGreaterThanOrEqual(2)
    } finally {
      if (timer) clearInterval(timer)
      cleanup()
    }
  })
})

describe('OPS-060 键盘转发（宿主 → GUI）', () => {
  const ORIGIN = 'http://localhost:8903'

  /** 挂载一个真 iframe，截获它发出的 postMessage，返回转发器与清理函数。 */
  function setupForwarder(allowlist: string[] = [ORIGIN], isEnabled?: () => boolean) {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const posted: Array<{ msg: Record<string, unknown>; target: string }> = []
    const win = iframe.contentWindow
    if (!win) throw new Error('测试环境没有 iframe contentWindow')
    win.postMessage = ((msg: Record<string, unknown>, target: string) => {
      posted.push({ msg, target })
    }) as typeof win.postMessage
    const stop = createGuiKeyboardForwarder({ iframe, targetOrigin: ORIGIN, allowlist, isEnabled })
    return {
      posted,
      cleanup: () => {
        stop()
        iframe.remove()
      },
    }
  }

  function key(type: 'keydown' | 'keyup', init: KeyboardEventInit): KeyboardEvent {
    return new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init })
  }

  it('isValidBridgeKeyPayload：合规载荷通过，其余拒绝', () => {
    expect(isValidBridgeKeyPayload({ kind: 'keydown', key: ' ', code: 'Space' })).toBe(true)
    expect(isValidBridgeKeyPayload({ kind: 'keyup', key: '1', code: 'Digit1' })).toBe(true)
    expect(isValidBridgeKeyPayload({ kind: 'keypress', key: ' ', code: 'Space' })).toBe(false)
    expect(isValidBridgeKeyPayload({ kind: 'keydown', key: '', code: 'Space' })).toBe(false)
    expect(isValidBridgeKeyPayload({ kind: 'keydown', key: 'x'.repeat(33), code: '' })).toBe(false)
    expect(isValidBridgeKeyPayload({ kind: 'keydown', key: 'a', code: 1 })).toBe(false)
    expect(isValidBridgeKeyPayload(null)).toBe(false)
  })

  it('buildBridgeKeyMessage：信封格式与桥接协议一致，type 为 key', () => {
    const msg = buildBridgeKeyMessage('keydown', ' ', 'Space', 'key-1')
    expect(msg.protocol).toBe('kidscoding-scratch-bridge')
    expect(msg.version).toBe(1)
    expect(msg.type).toBe('key')
    expect(msg.requestId).toBe('key-1')
    expect(msg.payload).toEqual({ kind: 'keydown', key: ' ', code: 'Space' })
    expect(isValidBridgeEnvelope(msg)).toBe(true)
  })

  it('isForwardableKey：空格/数字/字母/方向键/回车转发，功能键与组合键不转发', () => {
    const forwardable = (init: KeyboardEventInit) =>
      isForwardableKey(new KeyboardEvent('keydown', init))
    expect(forwardable({ key: ' ' })).toBe(true)
    expect(forwardable({ key: '1' })).toBe(true)
    expect(forwardable({ key: 'a' })).toBe(true)
    expect(forwardable({ key: 'ArrowLeft' })).toBe(true)
    expect(forwardable({ key: 'ArrowUp' })).toBe(true)
    expect(forwardable({ key: 'Enter' })).toBe(true)
    expect(forwardable({ key: 'Control' })).toBe(false)
    expect(forwardable({ key: 'Shift' })).toBe(false)
    expect(forwardable({ key: 'F1' })).toBe(false)
    expect(forwardable({ key: 'Escape' })).toBe(false)
    expect(forwardable({ key: 'a', ctrlKey: true })).toBe(false)
    expect(forwardable({ key: 'a', metaKey: true })).toBe(false)
    expect(forwardable({ key: 'a', altKey: true })).toBe(false)
  })

  it('空格、数字键、方向键的 keydown/keyup 都转发，且空格 keydown 阻止默认行为', () => {
    const { posted, cleanup } = setupForwarder()
    try {
      const spaceDown = key('keydown', { key: ' ', code: 'Space' })
      window.dispatchEvent(spaceDown)
      const oneDown = key('keydown', { key: '1', code: 'Digit1' })
      window.dispatchEvent(oneDown)
      const arrowDown = key('keydown', { key: 'ArrowLeft', code: 'ArrowLeft' })
      window.dispatchEvent(arrowDown)
      const spaceUp = key('keyup', { key: ' ', code: 'Space' })
      window.dispatchEvent(spaceUp)
      expect(posted).toHaveLength(4)
      expect(posted[0].target).toBe(ORIGIN)
      const kinds = posted.map((p) => (p.msg.payload as Record<string, unknown>).kind)
      expect(kinds).toEqual(['keydown', 'keydown', 'keydown', 'keyup'])
      const keys = posted.map((p) => (p.msg.payload as Record<string, unknown>).key)
      expect(keys).toEqual([' ', '1', 'ArrowLeft', ' '])
      expect(posted.every((p) => p.msg.type === 'key')).toBe(true)
      expect(spaceDown.defaultPrevented).toBe(true)
      expect(arrowDown.defaultPrevented).toBe(true)
      expect(oneDown.defaultPrevented).toBe(false)
      expect(spaceUp.defaultPrevented).toBe(false)
    } finally {
      cleanup()
    }
  })

  it('可编辑元素里打字不转发；组合键、功能键、重复 keydown 不转发', () => {
    const { posted, cleanup } = setupForwarder()
    try {
      const input = document.createElement('input')
      document.body.appendChild(input)
      input.dispatchEvent(key('keydown', { key: '1', code: 'Digit1' }))
      const textarea = document.createElement('textarea')
      document.body.appendChild(textarea)
      textarea.dispatchEvent(key('keydown', { key: ' ', code: 'Space' }))
      window.dispatchEvent(key('keydown', { key: 'a', code: 'KeyA', ctrlKey: true }))
      window.dispatchEvent(key('keydown', { key: 'Control', code: 'ControlLeft' }))
      window.dispatchEvent(key('keydown', { key: 'F5', code: 'F5' }))
      window.dispatchEvent(key('keydown', { key: 'b', code: 'KeyB' }))
      window.dispatchEvent(key('keydown', { key: 'b', code: 'KeyB', repeat: true }))
      expect(posted).toHaveLength(1)
      expect((posted[0].msg.payload as Record<string, unknown>).key).toBe('b')
      input.remove()
      textarea.remove()
    } finally {
      cleanup()
    }
  })

  it('OPS-090 提交保护门控：isEnabled 为 false 时 keydown 不转发、keyup 放行，恢复后照常转发', () => {
    let enabled = false
    const { posted, cleanup } = setupForwarder([ORIGIN], () => enabled)
    try {
      window.dispatchEvent(key('keydown', { key: ' ', code: 'Space' }))
      window.dispatchEvent(key('keydown', { key: '1', code: 'Digit1' }))
      expect(posted).toHaveLength(0)
      // keyup 放行：保护接通前按下的键必须能松开，不让 VM 以为键还按着。
      window.dispatchEvent(key('keyup', { key: ' ', code: 'Space' }))
      expect(posted).toHaveLength(1)
      expect((posted[0].msg.payload as Record<string, unknown>).kind).toBe('keyup')
      enabled = true
      window.dispatchEvent(key('keydown', { key: '1', code: 'Digit1' }))
      expect(posted).toHaveLength(2)
      expect((posted[1].msg.payload as Record<string, unknown>).key).toBe('1')
    } finally {
      cleanup()
    }
  })

  it('targetOrigin 不在白名单时不转发；清理后不再转发', () => {
    const { posted, cleanup } = setupForwarder(['https://other.example.com'])
    try {
      window.dispatchEvent(key('keydown', { key: ' ', code: 'Space' }))
      expect(posted).toHaveLength(0)
    } finally {
      cleanup()
    }
    // 清理后：同一按键不再产生任何消息。
    const { posted: posted2, cleanup: cleanup2 } = setupForwarder()
    try {
      cleanup2()
      window.dispatchEvent(key('keydown', { key: ' ', code: 'Space' }))
      expect(posted2).toHaveLength(0)
    } finally {
      // 已清理，幂等再调一次也不抛错。
      cleanup2()
    }
  })
})

describe('OPS-062 load-project 有界重试（只重试加载操作）', () => {
  const ORIGIN = 'http://localhost:8903'
  const ALLOWLIST = [ORIGIN]

  /** 与 ScratchBridgeClient 套件同款的假 iframe 客户端，超时可配（重试测试用 50ms）。 */
  function setupRetryClient(requestTimeoutMs = 50) {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const posted: Array<{ msg: Record<string, unknown>; target: string }> = []
    const win = iframe.contentWindow
    if (!win) throw new Error('测试环境没有 iframe contentWindow')
    win.postMessage = ((msg: Record<string, unknown>, target: string) => {
      posted.push({ msg, target })
    }) as typeof win.postMessage
    const client = new ScratchBridgeClient({
      iframe,
      targetOrigin: ORIGIN,
      allowlist: ALLOWLIST,
      requestTimeoutMs,
    })
    client.start()
    const reply = (data: unknown) => {
      window.dispatchEvent(
        new MessageEvent('message', { origin: ORIGIN, source: win, data }),
      )
    }
    const cleanup = () => {
      client.dispose()
      iframe.remove()
    }
    return { posted, client, reply, cleanup }
  }

  const bytes = new Uint8Array([80, 75, 3, 4, 9, 9, 9])
  const load = (client: ScratchBridgeClient, options?: { retries?: number }) =>
    client.loadProject({ format: 'sb3', data: bytes.buffer as ArrayBuffer }, options)

  it('第一次超时、第二次成功：共发 2 次，返回 targets', async () => {
    const { posted, client, reply, cleanup } = setupRetryClient()
    try {
      const p = load(client)
      // 第一次 50ms 超时 + 300ms 间隔后发出第二次。
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(2))
      const id2 = posted[1].msg.requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'loaded',
        requestId: id2,
        payload: { targets: ['Stage', 'Abby'] },
      })
      await expect(p).resolves.toEqual(['Stage', 'Abby'])
      expect(posted).toHaveLength(2)
      expect(posted[0].msg.type).toBe('load-project')
      expect(posted[1].msg.type).toBe('load-project')
    } finally {
      cleanup()
    }
  })

  it('第一次桥接报错（busy）、第二次成功：同样重试并返回', async () => {
    const { posted, client, reply, cleanup } = setupRetryClient()
    try {
      const p = load(client)
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(1))
      const id1 = posted[0].msg.requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'error',
        requestId: id1,
        payload: { code: 'busy', detail: 'Scratch 正在载入，请稍候。' },
      })
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(2))
      const id2 = posted[1].msg.requestId as string
      reply({
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'loaded',
        requestId: id2,
        payload: { targets: ['Stage'] },
      })
      await expect(p).resolves.toEqual(['Stage'])
    } finally {
      cleanup()
    }
  })

  it('三次都超时：共发 3 次（初次 + 2 次重试）后拒绝', async () => {
    const { posted, client, cleanup } = setupRetryClient()
    try {
      await expect(load(client)).rejects.toThrow(/超时/)
      expect(posted).toHaveLength(3)
    } finally {
      cleanup()
    }
  })

  it('retries: 0 时只发 1 次；retries 传入 5 也最多只补 2 次', async () => {
    const { posted, client, cleanup } = setupRetryClient()
    try {
      await expect(load(client, { retries: 0 })).rejects.toThrow(/超时/)
      expect(posted).toHaveLength(1)
    } finally {
      cleanup()
    }
    const second = setupRetryClient()
    try {
      await expect(load(second.client, { retries: 5 })).rejects.toThrow(/超时/)
      expect(second.posted).toHaveLength(3)
    } finally {
      second.cleanup()
    }
  })
})

describe('OPS-110 waitForHost 就绪预检', () => {
  const ORIGIN = 'http://localhost:8904'
  function setup() {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const posted: Array<Record<string, unknown>> = []
    const win = iframe.contentWindow!
    win.postMessage = ((msg: Record<string, unknown>) => { posted.push(msg) }) as typeof win.postMessage
    const client = new ScratchBridgeClient({ iframe, targetOrigin: ORIGIN, allowlist: [ORIGIN], requestTimeoutMs: 50 })
    client.start()
    const reply = (data: unknown) => window.dispatchEvent(new MessageEvent('message', { origin: ORIGIN, source: win, data }))
    return { posted, client, reply, cleanup: () => { client.dispose(); iframe.remove() } }
  }
  it('宿主迟迟才回 readiness：轮询到回复才返回阶段', async () => {
    const { posted, client, reply, cleanup } = setup()
    try {
      const p = client.waitForHost(5000, 10)
      await vi.waitFor(() => expect(posted.length).toBeGreaterThanOrEqual(2))
      const last = posted[posted.length - 1]
      reply({ protocol: 'kidscoding-scratch-bridge', version: 1, type: 'readiness', requestId: last.requestId, payload: { phase: 'vm-ready' } })
      await expect(p).resolves.toBe('vm-ready')
      expect(posted.every((m) => m.type === 'get-readiness')).toBe(true)
    } finally { cleanup() }
  })
  it('总超时无回复：抛明确错误而非 load-project 超时', async () => {
    const { client, cleanup } = setup()
    try {
      await expect(client.waitForHost(600, 10)).rejects.toThrow(/长时间没有响应/)
    } finally { cleanup() }
  })
})
