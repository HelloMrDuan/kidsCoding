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
  const mkTarget = (name, isStage) => ({ name, isStage, getName: () => name })
  const vmFake = {
    runtime: {
      targets: [],
      getTargetForStage() {
        return this.targets.find((t) => t.isStage) ?? null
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
    on() {},
    stopAll() {},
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

  return {
    messages,
    loadProjectCalls,
    vmFake,
    sendLoadProject,
    waitForLoaded,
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
