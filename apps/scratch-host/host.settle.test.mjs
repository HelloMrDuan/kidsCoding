// host.settle.test.mjs
// 宿主首次 load-project 与 GUI 默认载入的串行化回归测试（RELEASE-105）。
// main 6bf200fa：GUI 启动 dispatch setProjectId(defaultProjectId) 异步载入
// 默认作品，与课程层随即发来的 load-project 在同一 VM 上并发调
// vm.loadProject，两次载入交错把两个工程合并（2 个舞台＋课节角色与默认
// 作品的 Sprite1 共存），waitUntilProjectValid 30 秒始终见“舞台数量不是
// 1 个”而报错，检查按钮永远不启用（g3-u1/u2/u4 首测同款失败，仅首测挂、
// 其余全过——后续载入时默认载入早已完成，无竞态）。
// 本测试用假 GUI/VM 在 Node 里跑真实 host.js，断言：load-project 到达时
// 若默认载入仍在进行，宿主须等工程静止后才执行课节载入；工程已静止时，
// 载入须 promptly 进行（不等满超时）。跑法：node --test host.settle.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const hostJs = readFileSync(new URL('./host.js', import.meta.url), 'utf-8')

function createHarness() {
  const messages = [] // parent 收到的桥接回复
  const loadProjectCalls = [] // vm.loadProject 被调用的时间（相对 start，毫秒）
  const parentOrigin = 'http://127.0.0.1:3120'
  const hostOrigin = 'http://127.0.0.1:8610'
  const start = Date.now()
  const now = () => Date.now() - start
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  // 假 VM：targets 是唯一状态；toJSON 是 projectJson 的序列化。
  // target 须有 getName()：host.js 回 'loaded' 时调 target.getName()。
  // G2-U2-L02 v2.1：假 VM 须支持 host.js 新观测——事件订阅（on/emit）、
  // 活动线程（runtime.threads，含 updateMonitor）、runtime.stopAll
  // （绿旗与停止积木走这条路，不进 vm.stopAll 包装）、背景原语
  // （runtime._primitives.looks_nextbackdrop，供 host 包装后记录切换）。
  const mkTarget = (name, isStage) => ({ name, isStage, getName: () => name })
  const handlers = {}
  // 可控的单调时钟：host.js 的 nowMs 优先用 performance.now()。
  const perfState = { now: 0 }
  const vmFake = {
    runtime: {
      targets: [],
      threads: [],
      _primitives: {
        looks_nextbackdrop: () => 'switched',
      },
      getTargetForStage() {
        return this.targets.find((t) => t.isStage) ?? null
      },
      stopAll() {
        this.threads = []
      },
    },
    toJSON() {
      return JSON.stringify(
        this.runtime.targets.map((t) => ({ name: t.name, isStage: t.isStage })),
      )
    },
    async saveProjectSb3() {
      return { size: 0, arrayBuffer: async () => new ArrayBuffer(0) }
    },
    on(event, listener) {
      ;(handlers[event] ??= []).push(listener)
    },
    stopAll() {
      this.runtime.threads = []
    },
    greenFlag() {
      // 真实 VM：greenFlag 先 runtime.stopAll（线程清零），再起绿旗帽线程。
      // host.js 包的就是这个方法（OPS-090：运行中重启时 PROJECT_RUN_START
      // 根本不发，不能靠事件；见 host.js 注释与 l02-vm-probe 实测）。
      this.runtime.stopAll()
      this.runtime.threads = [{ updateMonitor: false }]
    },
    async loadProject() {
      loadProjectCalls.push(now())
      await sleep(50)
      // 正常语义：清空后只剩课节工程。
      this.runtime.targets = [
        mkTarget('Stage', true),
        mkTarget('路牌', false),
        mkTarget('勇者', false),
      ]
    },
  }

  // 假默认载入：分两步加目标（模拟 GUI 默认工程的异步反序列化）。
  let defaultLoadDoneAt = null
  async function runDefaultLoad() {
    await sleep(150)
    vmFake.runtime.targets = [mkTarget('Stage', true)]
    await sleep(150)
    vmFake.runtime.targets = [mkTarget('Stage', true), mkTarget('Sprite1', false)]
    defaultLoadDoneAt = now()
  }

  let messageHandler = null
  const parentFake = {
    postMessage(msg) {
      messages.push({ at: now(), msg })
    },
  }
  const windowFake = {
    get parent() {
      return parentFake
    },
    postMessage() {},
    addEventListener(type, handler) {
      if (type === 'message') messageHandler = handler
    },
  }
  const documentFake = {
    getElementById() {
      return { textContent: '' }
    },
  }
  class EditorState {
    constructor() {
      this.store = { getState: () => ({ scratchGui: { vm: vmFake } }) }
    }
    dispatch(action) {
      if (action && action.type === 'SET_PROJECT_ID') {
        // GUI 收到 setProjectId 后异步载入默认作品（不 await，与宿主并发）。
        void runDefaultLoad()
      }
      return action
    }
  }
  const GUIFake = {
    EditorState,
    defaultProjectId: '0',
    setAppElement() {},
    createStandaloneRoot() {
      return { render() {} }
    },
    setProjectId(id) {
      return { type: 'SET_PROJECT_ID', projectId: id }
    },
    setStageSize() {
      return { type: 'SET_STAGE_SIZE' }
    },
  }

  const sandbox = {
    window: windowFake,
    document: documentFake,
    GUI: GUIFake,
    KC_SCRATCH_PARENT: parentOrigin,
    location: { origin: hostOrigin, search: '' },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    setTimeout,
    clearTimeout,
    URLSearchParams,
    URL,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    console,
    // host.js 的 nowMs 优先用 performance.now()（单调时钟）；这里可控，
    // 让切换时间戳的断言精确。
    performance: { now: () => perfState.now },
  }
  vm.createContext(sandbox)
  vm.runInContext(hostJs, sandbox, { filename: 'host.js' })

  function sendLoadProject(requestId = 'test-1') {
    const sentAt = now()
    const data = Buffer.from('x').toString('base64')
    messageHandler({
      source: parentFake,
      origin: parentOrigin,
      data: {
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'load-project',
        requestId,
        payload: { format: 'sb3', data },
      },
    })
    return sentAt
  }

  async function waitForLoaded(timeoutMs = 15000) {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      const found = messages.find((m) => m.msg.type === 'loaded')
      if (found) return found
      await sleep(50)
    }
    return null
  }

  function sendGetProject(requestId = 'test-get') {
    messageHandler({
      source: parentFake,
      origin: parentOrigin,
      data: {
        protocol: 'kidscoding-scratch-bridge',
        version: 1,
        type: 'get-project',
        requestId,
        payload: {},
      },
    })
  }

  async function waitForMessage(type, timeoutMs = 5000, predicate) {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      const found = messages.find((m) => m.msg.type === type && (!predicate || predicate(m.msg)))
      if (found) return found
      await sleep(20)
    }
    return null
  }

  /** 触发 host.js 订阅的 VM 事件（PROJECT_CHANGED；PROJECT_RUN_START 不再被 host.js 订阅，见上）。 */
  function emit(event) {
    for (const listener of handlers[event] ?? []) listener()
  }

  /** 推进可控的单调时钟（毫秒），供切换时间戳断言。 */
  function advancePerf(ms) {
    perfState.now += ms
  }

  /** 模拟一次舞台换背景（经 host 包装后的原语；isStage 决定是否记录）。 */
  function switchBackdrop(isStage = true) {
    vmFake.runtime._primitives.looks_nextbackdrop({}, { target: mkTarget('Stage', isStage) })
  }

  /** 模拟一次真实运行：把一条非监控线程放进 runtime。 */
  function startRun() {
    vmFake.runtime.threads = [{ updateMonitor: false }]
  }

  return {
    messages,
    loadProjectCalls,
    vmFake,
    sendLoadProject,
    waitForLoaded,
    sendGetProject,
    waitForMessage,
    emit,
    advancePerf,
    switchBackdrop,
    startRun,
    sleep,
    get defaultLoadDoneAt() {
      return defaultLoadDoneAt
    },
  }
}

test('默认载入进行中发来的 load-project：等工程静止后才执行，不合并', async () => {
  const h = createHarness()
  // GUI 启动即 dispatch setProjectId（host.js 顶层已执行），默认载入在跑；
  // 50ms 后课程层发来 load-project（冷启动首测的时序）。
  await h.sleep(50)
  h.sendLoadProject()
  const loaded = await h.waitForLoaded()
  assert.ok(loaded, '宿主应回复 loaded')
  assert.deepEqual(loaded.msg.payload.targets, ['Stage', '路牌', '勇者'])
  // 课节载入须发生在默认载入最后一次变更之后＋500ms 静止窗口（约 800ms），
  // 而不是 load-project 到达时（约 50ms）就执行。
  assert.equal(h.loadProjectCalls.length, 1)
  assert.ok(
    h.loadProjectCalls[0] >= h.defaultLoadDoneAt + 400,
    `课节载入发生在 ${h.loadProjectCalls[0]}ms，默认载入完成于 ${h.defaultLoadDoneAt}ms，应在静止窗口之后`,
  )
  assert.ok(loaded.at < 5000, `loaded 回复在 ${loaded.at}ms，应远小于 10 秒超时`)
  // 最终工程只有课节目标，没有默认作品的 Sprite1（未合并）。
  assert.deepEqual(
    h.vmFake.runtime.targets.map((t) => t.name),
    ['Stage', '路牌', '勇者'],
  )
})

test('工程已静止时发来的 load-project：promptly 执行，不等满超时', async () => {
  const h = createHarness()
  // 等默认载入完成并静止。
  await h.sleep(1200)
  const sentAt = h.sendLoadProject()
  const loaded = await h.waitForLoaded(5000)
  assert.ok(loaded, '宿主应回复 loaded')
  // 已静止时只等一个 500ms 稳定窗口，总耗时应远小于 10 秒超时。
  assert.ok(
    loaded.at - sentAt < 2000,
    `loaded 回复在发送后 ${loaded.at - sentAt}ms，应远小于超时`,
  )
  assert.deepEqual(
    h.vmFake.runtime.targets.map((t) => t.name),
    ['Stage', '路牌', '勇者'],
  )
})

// G2-U2-L02 v2.1：按停止证据的宿主侧行为。

test('按红色停止按钮：快照本次运行的切换，带 sessionId 与计数器', async () => {
  const h = createHarness()
  await h.sleep(1200)
  h.sendLoadProject()
  const loaded = await h.waitForLoaded()
  assert.ok(loaded, '宿主应回复 loaded')
  const sessionId = loaded.msg.payload.sessionId
  assert.equal(typeof sessionId, 'string')
  assert.ok(sessionId.length > 0, 'loaded 应带 sessionId')
  assert.deepEqual([...loaded.msg.payload.capabilities], ['gui-stop-pressed', 'run-started'])

  h.vmFake.greenFlag() // 点绿旗：host 包装发 run-started，runSeq +1、runSwitches 清空
  const started = await h.waitForMessage('run-started')
  assert.ok(started, '绿旗应发 run-started')
  assert.equal(started.msg.payload.runId, 1)
  assert.equal(started.msg.payload.sessionId, sessionId)

  // 本次运行换 2 次背景（单调时钟 1000 → 4000），4500 时按停止。
  h.advancePerf(1000)
  h.switchBackdrop()
  h.advancePerf(3000)
  h.switchBackdrop()
  h.advancePerf(500)
  h.vmFake.stopAll() // 宿主包装后的 vm.stopAll：红色停止按钮的调用
  const pressed = await h.waitForMessage('gui-stop-pressed')
  assert.ok(pressed, '按停止应发 gui-stop-pressed')
  // 载荷对象在 vm 沙箱里创建（跨 realm），先经 JSON 回到本 realm 再比较。
  assert.deepEqual(JSON.parse(JSON.stringify(pressed.msg.payload)), {
    runId: 1,
    editSeq: 1, // 载入成功完成时 +1
    sessionId,
    switches: [1000, 4000],
    pressedAt: 4500,
    invalidated: false, // 本轮未被编辑/载入打断，证据有效
  })
  assert.equal(h.vmFake.runtime.threads.length, 0, '按停止后线程应停下')
})

test('绿旗与停止积木走 runtime.stopAll：不发 gui-stop-pressed', async () => {
  const h = createHarness()
  await h.sleep(1200)
  h.vmFake.greenFlag() // 点绿旗：host 包装发 run-started，runSeq +1、runSwitches 清空
  h.vmFake.runtime.stopAll() // 绿旗内部的 runtime.stopAll
  await h.sleep(100)
  assert.equal(
    h.messages.filter((m) => m.msg.type === 'gui-stop-pressed').length,
    0,
    'runtime.stopAll 不应被当成按停止',
  )
  // 空闲时再调一次，也不应发。
  h.vmFake.runtime.stopAll()
  await h.sleep(100)
  assert.equal(
    h.messages.filter((m) => m.msg.type === 'gui-stop-pressed').length,
    0,
  )
})

test('空闲时按停止（无活动线程）：不发 gui-stop-pressed', async () => {
  const h = createHarness()
  await h.sleep(1200)
  assert.deepEqual(h.vmFake.runtime.threads, [])
  h.vmFake.stopAll()
  await h.sleep(100)
  assert.equal(
    h.messages.filter((m) => m.msg.type === 'gui-stop-pressed').length,
    0,
    '没有活动线程时按停止不是一次有效的按停止',
  )
  // 只有监控线程在跑时也不发（监控线程不是学生程序）。
  h.vmFake.runtime.threads = [{ updateMonitor: true }]
  h.vmFake.stopAll()
  await h.sleep(100)
  assert.equal(
    h.messages.filter((m) => m.msg.type === 'gui-stop-pressed').length,
    0,
  )
})

test('载入期间的 vm.stopAll 清理：不发 gui-stop-pressed；载入使 editSeq + 1', async () => {
  const h = createHarness()
  await h.sleep(1200)
  h.sendGetProject('before-load')
  const before = await h.waitForMessage('project', 5000, (m) => m.requestId === 'before-load')
  assert.ok(before, '载入前应能取到作品')
  assert.equal(before.msg.payload.editSeq, 0)
  assert.equal(before.msg.payload.runId, 0)
  assert.equal(typeof before.msg.payload.sessionId, 'string')

  // 载入时作品正在运行：host 的 load-project 处理里先 stopAll 再 loadProject，
  // 此时 loading=true，包装不得把清理当成按停止。
  h.startRun()
  h.sendLoadProject()
  const loaded = await h.waitForLoaded()
  assert.ok(loaded, '宿主应回复 loaded')
  assert.equal(
    h.messages.filter((m) => m.msg.type === 'gui-stop-pressed').length,
    0,
    '载入清理的 stopAll 不应被当成按停止',
  )

  h.sendGetProject('after-load')
  const after = await h.waitForMessage('project', 5000, (m) => m.requestId === 'after-load')
  assert.ok(after, '载入后应能取到作品')
  assert.equal(after.msg.payload.editSeq, 1, '载入成功完成时 editSeq 应 + 1')
})

test('PROJECT_CHANGED 递增 editSeq；绿旗重启递增 runId 并清空切换', async () => {
  const h = createHarness()
  await h.sleep(1200)
  h.sendLoadProject()
  await h.waitForLoaded()

  h.emit('PROJECT_CHANGED')
  h.emit('PROJECT_CHANGED')
  h.sendGetProject('after-edits')
  const edited = await h.waitForMessage('project', 5000, (m) => m.requestId === 'after-edits')
  assert.equal(edited.msg.payload.editSeq, 3, '载入 +1、两次编辑 +2')

  h.vmFake.greenFlag() // 点绿旗：host 包装发 run-started，runSeq +1、runSwitches 清空
  h.advancePerf(1000)
  h.switchBackdrop()
  h.advancePerf(3000)
  h.switchBackdrop()
  // 再点绿旗：新运行，旧切换记录作废。
  h.vmFake.greenFlag() // 点绿旗：host 包装发 run-started，runSeq +1、runSwitches 清空
  const restarted = await h.waitForMessage('run-started', 5000, (m) => m.payload.runId === 2)
  assert.ok(restarted, '第二次绿旗应发 runId 2 的 run-started')
  h.advancePerf(500)
  h.vmFake.stopAll()
  const pressed = await h.waitForMessage('gui-stop-pressed')
  assert.ok(pressed, '第二次运行里按停止应发 gui-stop-pressed')
  assert.equal(pressed.msg.payload.runId, 2)
  assert.equal(pressed.msg.payload.switches.length, 0, '重启后旧切换记录应清空')
})

test('背景切换无条件记录；两个宿主实例的 sessionId 不同', async () => {
  const h = createHarness()
  await h.sleep(1200)
  h.sendLoadProject()
  await h.waitForLoaded()
  h.vmFake.greenFlag() // 点绿旗：host 包装发 run-started，runSeq +1、runSwitches 清空
  h.advancePerf(1000)
  // live GUI 里 util.target 不可靠（实测舞台脚本的 nextbackdrop 到达时
  // util.target 是精灵），host.js 因此无条件记录每次 looks_nextbackdrop
  // 调用（与无头 cycle.switches 同口径；该积木是舞台专属，精灵脚本里没有）。
  h.switchBackdrop(false)
  h.advancePerf(1000)
  h.switchBackdrop(true)
  h.vmFake.stopAll()
  const pressed = await h.waitForMessage('gui-stop-pressed')
  assert.ok(pressed)
  assert.deepEqual([...pressed.msg.payload.switches], [1000, 2000])

  const other = createHarness()
  await other.sleep(1200)
  other.sendLoadProject()
  const otherLoaded = await other.waitForLoaded()
  assert.ok(otherLoaded)
  assert.notEqual(
    otherLoaded.msg.payload.sessionId,
    pressed.msg.payload.sessionId,
    '重挂载的新宿主会话必须有不同的 sessionId，否则旧证据可能重合',
  )
})

// OPS-090 裁定第 4 项：运行尚未停止时连续点绿旗，前一轮的切换记录
// 不得进入下一轮。注意：上一轮的“绿旗重启递增 runId 并清空切换”用例
// 也是重启不清零的证明，但它只断言重启后按停止的快照为空；本用例
// 进一步断言：第 2 轮的新切换要正确归属到新运行（快照里恰好只有
// 第 2 轮的 1 次切换，第 1 轮的 [1000, 4000] 一条也不得混入）。
// 机制：host.js 直接包 vm.greenFlag——点绿旗的瞬间同步递增 runSeq、
// 清空 runSwitches、发 run-started。不能靠 PROJECT_RUN_START：真实
// scratch-vm 里绿旗先 stopAll 再起新线程，全程同步、中间没有 _step，
// 采样到的线程数从未归零，运行中重启根本不发该事件（l02-vm-probe
// 实测：第二次绿旗后 runStarts 恒为 1；n10 E2E 因此曾抓到泄漏）。
// 点绿旗后旧线程已死，旧切换不可能在清空之后再被记录。
test('OPS-090 运行中连续点绿旗：前一轮的切换记录不进入下一轮', async () => {
  const h = createHarness()
  await h.sleep(1200)
  h.sendLoadProject()
  const loaded = await h.waitForLoaded()
  assert.ok(loaded, '宿主应回复 loaded')
  const sessionId = loaded.msg.payload.sessionId

  // 第 1 轮运行：换 2 次背景（1000、4000），运行尚未停止。
  h.vmFake.greenFlag() // 点绿旗：host 包装发 run-started，runSeq +1、runSwitches 清空
  h.advancePerf(1000)
  h.switchBackdrop()
  h.advancePerf(3000)
  h.switchBackdrop()
  // 运行未停时再点绿旗（不经过 vm.stopAll 包装，不发按停止）。
  h.vmFake.greenFlag() // 点绿旗：host 包装发 run-started，runSeq +1、runSwitches 清空
  const restarted = await h.waitForMessage('run-started', 5000, (m) => m.payload.runId === 2)
  assert.ok(restarted, '运行中再点绿旗应发 runId 2 的 run-started')
  assert.equal(restarted.msg.payload.sessionId, sessionId)
  assert.equal(
    h.messages.filter((m) => m.msg.type === 'gui-stop-pressed').length,
    0,
    '绿旗重启本身不是按停止，不应发 gui-stop-pressed',
  )
  // 第 2 轮只换 1 次背景（5000），5500 时按停止。
  h.advancePerf(1000)
  h.switchBackdrop()
  h.advancePerf(500)
  h.vmFake.stopAll()
  const pressed = await h.waitForMessage('gui-stop-pressed')
  assert.ok(pressed, '第 2 轮按停止应发 gui-stop-pressed')
  assert.deepEqual(JSON.parse(JSON.stringify(pressed.msg.payload)), {
    runId: 2,
    editSeq: 1, // 载入成功完成时 +1
    sessionId,
    switches: [5000], // 只有第 2 轮的 1 次切换；第 1 轮的 [1000, 4000] 不得进入
    pressedAt: 5500,
    invalidated: false, // 第 2 轮未被编辑/载入打断，证据有效
  })
})

// OPS-090 HOLD 整改 1：运行中编辑使本轮证据失效。
// 机制：绿旗启动时 host.js 把当时的 editSeq 固定为 runEditSeq；运行期间
// PROJECT_CHANGED（编辑）把 runValid 置 false 并清空 runSwitches。
// 按停止的快照绑定的是启动时固定的版本（不是按压时的最新 editSeq），
// 并带 invalidated: true——父页面谓词必须拒绝它（run-invalidated）。
// 只递增 editSeq 不够：不失效的话，旧切换记录会被重新绑定到新作品版本。
test('OPS-090 HOLD 整改 1：运行中编辑使本轮证据失效，快照被标 invalidated', async () => {
  const h = createHarness()
  await h.sleep(1200)
  h.sendLoadProject()
  const loaded = await h.waitForLoaded()
  assert.ok(loaded, '宿主应回复 loaded')
  const sessionId = loaded.msg.payload.sessionId

  h.vmFake.greenFlag() // 点绿旗：runSeq 1，runEditSeq 固定为 1，runValid true
  h.advancePerf(1000)
  h.switchBackdrop()
  h.advancePerf(3000)
  h.switchBackdrop() // 本轮已换 2 次背景（1000、4000），本可通过
  // 运行中改积木：PROJECT_CHANGED（GUI 自身发起的编辑/载入都走这里）。
  h.emit('PROJECT_CHANGED')
  h.advancePerf(500)
  h.vmFake.stopAll()
  const pressed = await h.waitForMessage('gui-stop-pressed')
  assert.ok(pressed, '编辑后按停止仍应发快照（由谓词拒绝，而不是宿主吞掉）')
  assert.deepEqual(JSON.parse(JSON.stringify(pressed.msg.payload)), {
    runId: 1,
    editSeq: 1, // 启动时固定的版本，不是编辑后的 2——旧切换不得重新绑定
    sessionId,
    switches: [], // 失效时清空：旧切换记录不得带进新版本
    pressedAt: 4500,
    invalidated: true,
  })
  // 失效后重新点绿旗：新一轮重新固定版本、恢复有效，切换重新累计。
  h.vmFake.greenFlag()
  const restarted = await h.waitForMessage('run-started', 5000, (m) => m.payload.runId === 2)
  assert.ok(restarted, '失效后重新点绿旗应发 runId 2 的 run-started')
  h.advancePerf(1000)
  h.switchBackdrop()
  h.advancePerf(3000)
  h.switchBackdrop()
  h.advancePerf(500)
  h.vmFake.stopAll()
  const pressed2 = await h.waitForMessage('gui-stop-pressed', 5000, (m) => m.payload.runId === 2)
  assert.ok(pressed2, '新一轮按停止应发快照')
  assert.deepEqual(JSON.parse(JSON.stringify(pressed2.msg.payload)), {
    runId: 2,
    editSeq: 2, // 新一轮固定的是编辑后的版本 2
    sessionId,
    switches: [5500, 8500],
    pressedAt: 9000,
    invalidated: false,
  })
})

// OPS-090 HOLD 整改 1：载入（host load-project）使本轮证据失效。
// 审计结论：loadProject 本身会触发 stopAll 清理，但清理只停线程不清证据；
// 失效必须在载入成功后显式做（载入期间 PROJECT_CHANGED 被 loading 守卫
// 拦住，不会替我们失效）。正常流程里载入会停掉线程，所以载入后按停止
// 发不出快照（无活动线程）；这里注入一条活动线程，只为验证载入处理本身
// 已把本轮标为失效——万一将来 VM 改动让线程在载入后存活，快照仍被拒绝。
test('OPS-090 HOLD 整改 1：载入成功使本轮证据失效', async () => {
  const h = createHarness()
  await h.sleep(1200)
  h.sendLoadProject()
  const loaded = await h.waitForLoaded()
  assert.ok(loaded, '宿主应回复 loaded')
  const sessionId = loaded.msg.payload.sessionId

  h.vmFake.greenFlag()
  h.advancePerf(1000)
  h.switchBackdrop() // 本轮已换 1 次背景
  h.sendLoadProject('test-2') // 换一个作品（载入）
  // waitForLoaded 只找第一条 loaded；等第二条到达。
  const deadline = Date.now() + 15000
  while (Date.now() < deadline) {
    if (h.messages.filter((m) => m.msg.type === 'loaded').length >= 2) break
    await h.sleep(50)
  }
  assert.equal(
    h.messages.filter((m) => m.msg.type === 'loaded').length,
    2,
    '第二次载入应回复 loaded',
  )
  // 注入一条活动线程（模拟载入后仍存活的运行），再按停止。
  h.vmFake.runtime.threads = [{ updateMonitor: false }]
  h.advancePerf(500)
  h.vmFake.stopAll()
  const pressed = await h.waitForMessage('gui-stop-pressed')
  assert.ok(pressed, '载入后按停止应发快照（由谓词拒绝）')
  const payload = JSON.parse(JSON.stringify(pressed.msg.payload))
  assert.equal(payload.invalidated, true, '载入后的快照必须标 invalidated')
  assert.deepEqual(payload.switches, [], '载入后的快照不得带旧切换记录')
  assert.equal(payload.sessionId, sessionId)
})

// OPS-090 HOLD 整改 2：get-project 导出期间绿旗重启，丢弃拼接导出。
// 机制：导出先记下开始时的 editSeq/runId，await 之后再验；变了就回
// stale 错误（调用方重新检查），不变才回 project。旧作品内容不得与
// 新计数器拼接。
test('OPS-090 HOLD 整改 2：get-project 导出期间绿旗重启，回 stale 不拼接', async () => {
  const h = createHarness()
  await h.sleep(1200)
  h.sendLoadProject()
  await h.waitForLoaded()

  // 让 saveProjectSb3 挂起：导出进行到一半时重启绿旗。
  let resolveSave
  const saveDeferred = new Promise((resolve) => { resolveSave = resolve })
  h.vmFake.saveProjectSb3 = () => saveDeferred
  h.sendGetProject('race-restart')
  await h.sleep(50) // 让 get-project 处理跑到 await saveProjectSb3
  h.vmFake.greenFlag() // 检查期间重启：runSeq 0 → 1
  resolveSave({ size: 0, arrayBuffer: async () => new ArrayBuffer(0) })
  const stale = await h.waitForMessage('error', 5000, (m) => m.requestId === 'race-restart')
  assert.ok(stale, '导出期间重启应回 stale 错误')
  assert.equal(stale.msg.payload.code, 'stale')
  assert.equal(
    h.messages.filter((m) => m.msg.type === 'project' && m.requestId === 'race-restart').length,
    0,
    '失配的导出不得回 project',
  )
})

// OPS-090 HOLD 整改 2：get-project 导出期间编辑，同样丢弃并回 stale。
test('OPS-090 HOLD 整改 2：get-project 导出期间编辑，回 stale 不拼接', async () => {
  const h = createHarness()
  await h.sleep(1200)
  h.sendLoadProject()
  await h.waitForLoaded()

  let resolveSave
  const saveDeferred = new Promise((resolve) => { resolveSave = resolve })
  h.vmFake.saveProjectSb3 = () => saveDeferred
  h.sendGetProject('race-edit')
  await h.sleep(50)
  h.emit('PROJECT_CHANGED') // 检查期间编辑：editSeq 1 → 2
  resolveSave({ size: 0, arrayBuffer: async () => new ArrayBuffer(0) })
  const stale = await h.waitForMessage('error', 5000, (m) => m.requestId === 'race-edit')
  assert.ok(stale, '导出期间编辑应回 stale 错误')
  assert.equal(stale.msg.payload.code, 'stale')
  assert.equal(
    h.messages.filter((m) => m.msg.type === 'project' && m.requestId === 'race-edit').length,
    0,
    '失配的导出不得回 project',
  )
})
