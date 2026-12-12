/**
 * 最终提交阶段保护回归测试（OPS-090，n15 重写）。
 *
 * duan 2026-12-11 否决“保存后回滚”：先写 verified=true 再回滚会留下
 * 粘性练习通过记录。新方案顺序固定：接通提交保护（iframe inert + 宿主
 * 推送忽略 + 键盘转发门控 + 编辑入口禁用）→ 校验身份 → 持久化（唯一
 * 事务提交点）→ 发布结果 → finally 释放保护。
 *
 * 负例验证的是“没有提前发布 verified=true”：身份在提交点之前变化时，
 * saveCourseProject 根本不被调用（更不会收到 verified:true），onSaved /
 * onPassed 从未触发——不是先 true 再 false。保护接通期间的交互尝试
 * （绿旗重启推送、积木编辑推送、键盘、编辑入口点击）必须全部无效，
 * 提交按校验时的身份正常发布一次。
 *
 * 确定性：judge / saveCourseProject 用可 deferred 的 promise（测试手动
 * resolve/reject），不用 sleep；重启/编辑用真实桥接消息驱动生产代码的
 * 同一路径（bridgeMessage），重挂载用新鲜 getProject 的身份变化驱动，
 * 导出期 stale 用桥接错误原文驱动。
 *
 * 后半部分是 duan 6 项风险验证（OPS-090）：在途消息迟到、VM 运行时
 * 变化、持久化中身份切换、observed 保存分支零写入、身份中止后重试、
 * 重复点击只发布一次。结论与论证见 risk-report.md。
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { BRIDGE_PROTOCOL, BRIDGE_VERSION } from '@/features/lessons/dance-show/gui-bridge'
import { loadCourseProject, saveCourseProject } from './course-project-store'
import { ScratchCourseEditor, type ScratchGoldenCourse } from './scratch-course-editor'

/** 宿主侧可变身份：mock 的 getProject 每次调用都读它（模拟真实宿主状态）。 */
const bridgeHarness = vi.hoisted(() => {
  const instances: Array<Record<string, unknown>> = []
  const hostState = {
    sessionId: 'session-1' as string | undefined,
    runId: 1 as number | undefined,
    editSeq: 2 as number | undefined,
    throwStale: false,
    sb3: new ArrayBuffer(8),
  }
  /** 键盘转发桩实际转发的按键（门控关闭时不应新增）。 */
  const forwardedKeys: string[] = []
  return { instances, hostState, forwardedKeys }
})

vi.mock('@/features/lessons/dance-show/gui-bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/lessons/dance-show/gui-bridge')>()
  class MockScratchBridgeClient {
    loadedInfo = { sessionId: 'session-1', capabilities: ['gui-stop-pressed'] }
    start = vi.fn()
    dispose = vi.fn()
    loadProject = vi.fn(async () => ['stage'])
    waitUntilProjectValid = vi.fn(async () => undefined)
    getProject = vi.fn(async () => {
      if (bridgeHarness.hostState.throwStale) {
        throw new Error('GUI 桥接返回错误：stale（检查期间作品或运行状态变了，请重新检查。）')
      }
      const { sessionId, runId, editSeq, sb3 } = bridgeHarness.hostState
      return { sb3, sessionId, runId, editSeq }
    })
    constructor() {
      bridgeHarness.instances.push(this as unknown as Record<string, unknown>)
    }
  }
  return {
    ...actual,
    ScratchBridgeClient: MockScratchBridgeClient,
    // 忠实于生产门控语义的转发桩：isEnabled() 为 false 时 keydown 不转发。
    // 生产实现本身的门控另有 gui-bridge.test.ts 覆盖；这里验证编辑器
    // 把提交保护状态正确接到了门控上。
    createGuiKeyboardForwarder: (options: { isEnabled?: () => boolean }) => {
      const onKeyDown = (event: KeyboardEvent) => {
        if (options.isEnabled && !options.isEnabled()) return
        bridgeHarness.forwardedKeys.push(event.key)
      }
      window.addEventListener('keydown', onKeyDown)
      return () => window.removeEventListener('keydown', onKeyDown)
    },
  }
})

vi.mock('@/features/scratch-create/gui-origin', () => ({
  scratchGuiUrl: () => new URL('http://127.0.0.1:8610/host.html'),
}))

/** OPS-091 身份核验门桩：默认确认同一 owner；用例可注入 deferred 核验。 */
const identityHarness = vi.hoisted(() => ({
  verifyImpl: null as null | (() => Promise<boolean>),
}))

vi.mock('@/features/create/use-workspace-session', () => ({
  useWorkspaceSession: () => ({
    locked: false,
    isLocked: () => false,
    isRevalidating: () => false,
    revalidate: vi.fn(async () => true),
    verifyIdentity: () => identityHarness.verifyImpl ? identityHarness.verifyImpl() : Promise.resolve(true),
  }),
}))

vi.mock('./course-project-store', () => ({
  restoreCourseProject: vi.fn(),
  loadCourseProject: vi.fn(),
  saveCourseProject: vi.fn(),
  removeCourseProject: vi.fn(),
}))

vi.mock('@/features/scratch-create/read-project', () => ({
  readScratchImport: vi.fn(async (file: File) => file.arrayBuffer()),
}))

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (cause: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

/** 单关课程：第 1 关即最后一关，通过即写 verified: true（提交点的可观测点）。 */
const singleStepCourse: ScratchGoldenCourse = {
  id: 'g2-u2-l02',
  title: '红色停止按钮',
  story: '故事',
  sample: 'sample.sb3',
  completionTitle: '全部完成',
  badge: '徽章',
  activities: [{ title: '第 1 关', goal: '跑够 2 次切换再按停止', hints: [] }],
}

type SaveImpl = (owner: string, lessonId: string, next: unknown) => Promise<number>
type JudgeImpl = () => Promise<{ passed: boolean; detail: string }>

async function renderReadyEditor(
  saveImpl: SaveImpl,
  judgeImpl: JudgeImpl = async () => ({ passed: true, detail: '目标已达成' }),
  owner = 'test-owner',
) {
  const judge = vi.fn(judgeImpl)
  const onPassed = vi.fn()
  const onSaved = vi.fn()
  vi.mocked(loadCourseProject).mockResolvedValue({
    archive: new ArrayBuffer(8),
    stepIndex: 0,
    observed: false,
    achievementEarned: false,
    verified: false,
    revision: 0,
  })
  vi.mocked(saveCourseProject).mockImplementation(saveImpl as never)
  const view = render(
    <ScratchCourseEditor
      key={owner}
      course={singleStepCourse}
      owner={owner}
      host="http://127.0.0.1:8610/host.html"
      judge={judge as never}
      onSaved={onSaved}
      onPassed={onPassed}
    />,
  )
  await waitFor(() => expect(screen.getByTitle('Scratch 完整课程编辑器')).toBeInTheDocument())
  fireEvent.load(screen.getByTitle('Scratch 完整课程编辑器'))
  await waitFor(() => expect(screen.getByRole('button', { name: '检查任务' })).toBeEnabled())
  // Simulate the identity-boundary remount after an account switch:
  // a fresh editor for the new owner with its own callbacks, while the
  // previous owner's in-flight submission is still pending.
  const switchOwner = async (nextOwner: string) => {
    const nextOnPassed = vi.fn()
    const nextOnSaved = vi.fn()
    view.rerender(
      <ScratchCourseEditor
        key={nextOwner}
        course={singleStepCourse}
        owner={nextOwner}
        host="http://127.0.0.1:8610/host.html"
        judge={judge as never}
        onSaved={nextOnSaved}
        onPassed={nextOnPassed}
      />,
    )
    await waitFor(() => expect(screen.getByTitle('Scratch 完整课程编辑器')).toBeInTheDocument())
    fireEvent.load(screen.getByTitle('Scratch 完整课程编辑器'))
    await waitFor(() => expect(screen.getByRole('button', { name: '检查任务' })).toBeEnabled())
    return { onPassed: nextOnPassed, onSaved: nextOnSaved }
  }
  return { judge, onPassed, onSaved, switchOwner }
}

/** 经生产代码同一路径（bridgeMessage）注入宿主推送。 */
function dispatchBridge(type: string, payload: unknown) {
  const iframe = screen.getByTitle('Scratch 完整课程编辑器') as HTMLIFrameElement
  act(() => {
    window.dispatchEvent(new MessageEvent('message', {
      origin: 'http://127.0.0.1:8610',
      source: iframe.contentWindow,
      data: { protocol: BRIDGE_PROTOCOL, version: BRIDGE_VERSION, requestId: 'editor', type, payload },
    }))
  })
}

function commitGuardState(): string | null {
  return screen.getByTitle('Scratch 完整课程编辑器')
    .closest('[data-commit-guard]')?.getAttribute('data-commit-guard') ?? null
}

/**
 * 负例核心断言：没有提前发布 verified=true——持久化根本没发生（任何一次
 * 调用都不许带 verified:true），onSaved / onPassed 从未触发。
 */
function expectNoEarlyPublish(onPassed: ReturnType<typeof vi.fn>, onSaved: ReturnType<typeof vi.fn>) {
  expect(onPassed).not.toHaveBeenCalled()
  expect(onSaved).not.toHaveBeenCalled()
  for (const call of vi.mocked(saveCourseProject).mock.calls) {
    expect((call[2] as { verified?: boolean }).verified).not.toBe(true)
  }
  expect(saveCourseProject).not.toHaveBeenCalled()
  expect(screen.queryByText('全部完成')).not.toBeInTheDocument()
}

/** 保护已释放：容器解除 inert 标记、检查按钮恢复可用、键盘转发恢复。 */
function expectGuardReleased() {
  expect(commitGuardState()).toBe('off')
  expect(screen.getByRole('button', { name: '检查任务' })).toBeEnabled()
  const before = bridgeHarness.forwardedKeys.length
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', code: 'Digit1' })) })
  expect(bridgeHarness.forwardedKeys.length).toBe(before + 1)
}

describe('ScratchCourseEditor 最终提交阶段保护（n15 重写）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    bridgeHarness.instances.length = 0
    bridgeHarness.forwardedKeys.length = 0
    bridgeHarness.hostState.sessionId = 'session-1'
    bridgeHarness.hostState.runId = 1
    bridgeHarness.hostState.editSeq = 2
    bridgeHarness.hostState.throwStale = false
    identityHarness.verifyImpl = null
  })

  it('n15a 提交点之前重启绿旗：校验发现身份变化，中止且无提前发布', async () => {
    const judging = deferred<{ passed: boolean; detail: string }>()
    const { judge, onPassed, onSaved } = await renderReadyEditor(
      async () => 1,
      () => judging.promise,
    )
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(judge).toHaveBeenCalledTimes(1))
    // 判定期间重启绿旗：run-started 推送走生产路径更新 runIdRef。
    dispatchBridge('run-started', { runId: 2 })
    judging.resolve({ passed: true, detail: '目标已达成' })
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expectNoEarlyPublish(onPassed, onSaved)
    expect(screen.getByText(/第 1 \/ 1 关/)).toBeInTheDocument()
    expectGuardReleased()
  })

  it('n15b 提交点之前宿主重挂载（无推送）：新鲜 getProject 校验发现，中止且无提前发布', async () => {
    const judging = deferred<{ passed: boolean; detail: string }>()
    const { judge, onPassed, onSaved } = await renderReadyEditor(
      async () => 1,
      () => judging.promise,
    )
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(judge).toHaveBeenCalledTimes(1))
    // 重挂载不产生任何推送：只改宿主侧会话；只能由保护内校验的新鲜
    // getProject 发现——且必须在持久化之前发现。
    bridgeHarness.hostState.sessionId = 'session-2'
    judging.resolve({ passed: true, detail: '目标已达成' })
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expectNoEarlyPublish(onPassed, onSaved)
    expectGuardReleased()
  })

  it('n15c 校验导出期间身份变化（宿主回 stale）：中止且无提前发布', async () => {
    const judging = deferred<{ passed: boolean; detail: string }>()
    const { judge, onPassed, onSaved } = await renderReadyEditor(
      async () => 1,
      () => judging.promise,
    )
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(judge).toHaveBeenCalledTimes(1))
    // 身份在保护内校验的导出期间变了：宿主一致性快照回 stale 错误。
    bridgeHarness.hostState.throwStale = true
    judging.resolve({ passed: true, detail: '目标已达成' })
    await screen.findByText(/stale/)
    expectNoEarlyPublish(onPassed, onSaved)
    expectGuardReleased()
  })

  it('保护有效性：持久化期间重启/编辑/键盘/编辑入口尝试全部无效，提交按校验身份发布一次', async () => {
    const saving = deferred<number>()
    const { onPassed, onSaved } = await renderReadyEditor(() => saving.promise)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    // 已进入提交点（持久化挂起）：保护必须已接通。
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledTimes(1))
    expect(commitGuardState()).toBe('on')
    expect(screen.getByRole('button', { name: '正在处理…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '导入 .sb3' })).toBeDisabled()
    // 交互尝试：绿旗重启推送、积木编辑推送、按停止推送、键盘、编辑入口点击。
    dispatchBridge('run-started', { runId: 2 })
    dispatchBridge('project-changed', { editSeq: 3 })
    dispatchBridge('gui-stop-pressed', {
      runId: 1, editSeq: 2, sessionId: 'session-1', switches: [100, 200, 300], pressedAt: 400,
    })
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', code: 'Digit1' })) })
    fireEvent.click(screen.getByRole('button', { name: '导入 .sb3' }))
    // 键盘未转发；推送未生效（按停止状态行不出现、身份引用未被改动）。
    expect(bridgeHarness.forwardedKeys).toEqual([])
    expect(screen.queryByText(/已按红色停止按钮/)).not.toBeInTheDocument()
    expect(onPassed).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    saving.resolve(1)
    // 提交按校验时的身份发布恰好一次。
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(saveCourseProject).toHaveBeenCalledWith('test-owner', 'g2-u2-l02',
      expect.objectContaining({ stepIndex: 0, verified: true, achievementEarned: true }))
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onSaved).toHaveBeenCalledWith({ verified: true })
    expect(screen.getByText('全部完成')).toBeInTheDocument()
    // 成功路径保护释放；释放后推送处理恢复（按停止状态行出现）。
    expectGuardReleased()
    dispatchBridge('gui-stop-pressed', {
      runId: 1, editSeq: 2, sessionId: 'session-1', switches: [100, 200, 300], pressedAt: 400,
    })
    expect(screen.getByText(/已按红色停止按钮/)).toBeInTheDocument()
  })

  it('异常：持久化中途抛错不发布任何结果，保护释放且可重新检查通过', async () => {
    let attempt = 0
    const { onPassed, onSaved } = await renderReadyEditor(async () => {
      attempt += 1
      if (attempt === 1) throw new Error('本机保存失败，请重试。')
      return attempt
    })
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await screen.findByText('本机保存失败，请重试。')
    // 提交点未成功：onSaved/onPassed 从未触发，无通过状态发布。
    expect(onPassed).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.queryByText('全部完成')).not.toBeInTheDocument()
    expectGuardReleased()
    // 保护释放后界面不锁死：再次检查可正常提交并发布。
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onSaved).toHaveBeenCalledWith({ verified: true })
    expect(screen.getByText('全部完成')).toBeInTheDocument()
    expectGuardReleased()
  })

  it('n15 正向对照：无干扰时正常推进并调用 onPassed，成功后保护释放（修不过头）', async () => {
    const { onPassed, onSaved } = await renderReadyEditor(async () => 1)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(saveCourseProject).toHaveBeenCalledWith('test-owner', 'g2-u2-l02',
      expect.objectContaining({ stepIndex: 0, verified: true, achievementEarned: true }))
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onSaved).toHaveBeenCalledWith({ verified: true })
    expect(screen.getByText('全部完成')).toBeInTheDocument()
    expectGuardReleased()
  })

  // —— duan 6 项风险验证（OPS-090）——
  // 重点证明“保护期间忽略宿主推送”不造成数据不一致：推送只是通知，
  // 提交身份由保护内新鲜 getProject 校验（宿主计数器是真值），落盘
  // 字节是判定过的快照；忽略迟到推送不会丢失变化检测，也不会污染引用。

  it('风险1 在途消息迟到：真实变化在保护前已发生、推送保护期间才到达，confirm 仍捕获并中止', async () => {
    const judging = deferred<{ passed: boolean; detail: string }>()
    const { onPassed, onSaved } = await renderReadyEditor(
      async () => 1,
      () => judging.promise,
    )
    // 让保护内 confirm 的 getProject 可控挂起，以便在保护接通期间
    // 投递迟到的在途推送（第一次 getProject 是检查开始捕获，照常返回）。
    const client = bridgeHarness.instances[0] as { getProject: ReturnType<typeof vi.fn> }
    const confirmGate = deferred<void>()
    let getProjectCalls = 0
    client.getProject = vi.fn(async () => {
      getProjectCalls += 1
      if (getProjectCalls === 2) await confirmGate.promise
      const { sessionId, runId, editSeq, sb3 } = bridgeHarness.hostState
      return { sb3, sessionId, runId, editSeq }
    })
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(getProjectCalls).toBe(1))
    // 判定期间宿主已真实重启（runSeq 已递增），但 run-started 推送
    // 还在途、尚未投递到父页面。
    bridgeHarness.hostState.runId = 2
    judging.resolve({ passed: true, detail: '目标已达成' })
    // 保护已接通、confirm 挂起时，迟到推送才到达：必须被忽略，
    // 不得改动身份引用与按停止证据。
    await waitFor(() => expect(commitGuardState()).toBe('on'))
    await waitFor(() => expect(getProjectCalls).toBe(2))
    dispatchBridge('run-started', { runId: 2 })
    dispatchBridge('project-changed', { editSeq: 3 })
    dispatchBridge('gui-stop-pressed', {
      runId: 2, editSeq: 2, sessionId: 'session-1', switches: [100, 200, 300], pressedAt: 400,
    })
    expect(screen.queryByText(/已按红色停止按钮/)).not.toBeInTheDocument()
    // confirm 读宿主计数器真值：runId 已变 → 中止。忽略推送没有
    // 丢失变化检测，因为检测不依赖推送、依赖新鲜取回。
    confirmGate.resolve()
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expectNoEarlyPublish(onPassed, onSaved)
    expectGuardReleased()
    // 释放后推送处理恢复：同一条按停止推送现在才被记录。
    dispatchBridge('gui-stop-pressed', {
      runId: 2, editSeq: 2, sessionId: 'session-1', switches: [100, 200, 300], pressedAt: 400,
    })
    expect(screen.getByText(/已按红色停止按钮/)).toBeInTheDocument()
  })

  it('风险2 VM 运行时变化：持久化期间宿主作品已变，落盘仍是已判定字节', async () => {
    const saving = deferred<number>()
    const { judge, onPassed, onSaved } = await renderReadyEditor(() => saving.promise)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledTimes(1))
    expect(commitGuardState()).toBe('on')
    // VM 线程/广播/克隆继续运行，宿主侧作品运行时状态已变化
    // （以 sb3 字节变化模拟）：不得影响已导出的判定快照与落盘内容。
    bridgeHarness.hostState.sb3 = new ArrayBuffer(16)
    saving.resolve(1)
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    // judge 收到的是检查开始导出的 8 字节快照，落盘的也是同一份。
    const judgeBytes = (judge.mock.calls as unknown as Array<[ArrayBuffer]>)[0][0]
    expect(judgeBytes.byteLength).toBe(8)
    const saved = vi.mocked(saveCourseProject).mock.calls[0][2] as { archive: ArrayBuffer; verified: boolean }
    expect(saved.archive.byteLength).toBe(8)
    expect(saved.verified).toBe(true)
    expect(onSaved).toHaveBeenCalledTimes(1)
    expectGuardReleased()
  })

  it('风险3 持久化中身份切换：提交按校验身份完成一次，后续检查干净中止不写新会话', async () => {
    const saving = deferred<number>()
    const { judge, onPassed, onSaved } = await renderReadyEditor(() => saving.promise)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledTimes(1))
    expect(commitGuardState()).toBe('on')
    // 持久化在途时宿主重挂载：会话/运行/版本全变，推送也到达（被忽略）。
    bridgeHarness.hostState.sessionId = 'session-2'
    bridgeHarness.hostState.runId = 7
    bridgeHarness.hostState.editSeq = 9
    dispatchBridge('run-started', { runId: 7 })
    dispatchBridge('project-changed', { editSeq: 9 })
    saving.resolve(1)
    // 提交按校验时的身份完成：已判定字节 + verified 只写一次，
    // 记录键是 owner/course（不带会话），不存在写进新会话的问题。
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(saveCourseProject).toHaveBeenCalledWith('test-owner', 'g2-u2-l02',
      expect.objectContaining({ verified: true }))
    expect(onSaved).toHaveBeenCalledTimes(1)
    expectGuardReleased()
    // 新会话下再次检查：身份不一致干净中止，绝不二次写入/发布。
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expect(judge).toHaveBeenCalledTimes(1)
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onPassed).toHaveBeenCalledTimes(1)
    expectGuardReleased()
  })

  it('风险4 observed 进度保存分支身份失败：零写入、零发布', async () => {
    const judging = deferred<{ passed: boolean; detail: string; observed?: boolean }>()
    const { judge, onPassed, onSaved } = await renderReadyEditor(
      async () => 1,
      () => judging.promise,
    )
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(judge).toHaveBeenCalledTimes(1))
    // 未通过但 observed 翻转 → 同样进入最终提交保存分支；
    // 判定期间宿主重挂载，confirm 必须在写任何东西之前中止。
    bridgeHarness.hostState.sessionId = 'session-2'
    judging.resolve({ passed: false, detail: '还没达成', observed: true })
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expect(saveCourseProject).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
    expectGuardReleased()
  })

  it('风险5 身份中止后重试：新运行下重新检查正常提交发布', async () => {
    const judging = deferred<{ passed: boolean; detail: string }>()
    let judgeCalls = 0
    const { onPassed, onSaved } = await renderReadyEditor(
      async () => 1,
      () => {
        judgeCalls += 1
        return judgeCalls === 1
          ? judging.promise
          : Promise.resolve({ passed: true, detail: '目标已达成' })
      },
    )
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(judgeCalls).toBe(1))
    // 判定期间重启绿旗（推送正常投递）：本次检查干净中止。
    bridgeHarness.hostState.runId = 2
    dispatchBridge('run-started', { runId: 2 })
    judging.resolve({ passed: true, detail: '目标已达成' })
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expectNoEarlyPublish(onPassed, onSaved)
    expectGuardReleased()
    // 界面不锁死、引用不污染：新运行下重新检查，身份重新捕获后
    // 正常提交并发布恰好一次。
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(saveCourseProject).toHaveBeenCalledWith('test-owner', 'g2-u2-l02',
      expect.objectContaining({ verified: true }))
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(screen.getByText('全部完成')).toBeInTheDocument()
    expectGuardReleased()
  })

  it('风险6 重复点击与重入：判定/持久化期间重复触发只发布一次，成功后复查不重复 onPassed', async () => {
    const judging = deferred<{ passed: boolean; detail: string }>()
    const saving = deferred<number>()
    const { judge, onPassed, onSaved } = await renderReadyEditor(
      () => saving.promise,
      () => judging.promise,
    )
    const button = screen.getByRole('button', { name: '检查任务' })
    // 连点两次：act 的 busyRef 同步占位，第二次直接返回。
    fireEvent.click(button)
    fireEvent.click(button)
    await waitFor(() => expect(judge).toHaveBeenCalledTimes(1))
    judging.resolve({ passed: true, detail: '目标已达成' })
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledTimes(1))
    expect(commitGuardState()).toBe('on')
    // 持久化期间再点（按钮已禁用 + busyRef 双保险）：不重入提交。
    fireEvent.click(screen.getByRole('button', { name: '正在处理…' }))
    saving.resolve(1)
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    expect(judge).toHaveBeenCalledTimes(1)
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onPassed).toHaveBeenCalledTimes(1)
    expectGuardReleased()
    // 成功后复查：可再次保存（onSaved 再次报告 verified:true，
    // 与手动保存语义一致），但通过发布 onPassed 绝不重复。
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(2))
    expect(onSaved).toHaveBeenLastCalledWith({ verified: true })
    expect(onPassed).toHaveBeenCalledTimes(1)
    expect(saveCourseProject).toHaveBeenCalledTimes(2)
    for (const call of vi.mocked(saveCourseProject).mock.calls) {
      expect((call[2] as { verified?: boolean }).verified).toBe(true)
    }
    expectGuardReleased()
  })
})

/**
 * OPS-091 HOLD round 2: owner-switch in-flight isolation for signed-in
 * identities. The E2E trial has no Supabase, so a real browser cannot
 * mount a `user:` owner; these component tests drive the same editor
 * submission path with deferred judge/save and the identity-boundary
 * remount (`key={owner}`), asserting the in-flight submission lands
 * only under the original owner and publishes only to its callbacks.
 * Guest A→B judgement/persistence/callback isolation is covered by
 * real-browser E2E in the ops-091 trial.
 */
describe('ScratchCourseEditor owner-switch in-flight isolation (OPS-091 HOLD round 2)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    bridgeHarness.instances.length = 0
    bridgeHarness.forwardedKeys.length = 0
    bridgeHarness.hostState.sessionId = 'session-1'
    bridgeHarness.hostState.runId = 1
    bridgeHarness.hostState.editSeq = 2
    bridgeHarness.hostState.throwStale = false
    identityHarness.verifyImpl = null
  })

  it('user:A judgement in flight, switch to user:B: submission lands only under A, B inherits nothing', async () => {
    const judging = deferred<{ passed: boolean; detail: string }>()
    const { judge, onPassed, onSaved, switchOwner } = await renderReadyEditor(
      async () => 1,
      () => judging.promise,
      'user:a',
    )
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(judge).toHaveBeenCalledTimes(1))
    // Account switch mid-judgement: boundary remounts a fresh editor
    // for user:B while A's judgement is still pending.
    const b = await switchOwner('user:b')
    expect(loadCourseProject).toHaveBeenCalledWith('user:b', 'g2-u2-l02')
    judging.resolve({ passed: true, detail: '目标已达成' })
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    // Persisted exactly once, under A only; B's namespace untouched.
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(saveCourseProject).toHaveBeenCalledWith('user:a', 'g2-u2-l02',
      expect.objectContaining({ verified: true, achievementEarned: true }))
    expect(onSaved).toHaveBeenCalledTimes(1)
    // No callback publication to B, and B's surface shows no pass.
    expect(b.onPassed).not.toHaveBeenCalled()
    expect(b.onSaved).not.toHaveBeenCalled()
    expect(screen.queryByText('全部完成')).not.toBeInTheDocument()
  })

  it('guest persistence in flight, switch to user: submission lands only under the guest', async () => {
    const saving = deferred<number>()
    const { onPassed, onSaved, switchOwner } = await renderReadyEditor(
      () => saving.promise,
      async () => ({ passed: true, detail: '目标已达成' }),
      'guest:11111111-1111-4111-8111-111111111111',
    )
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    // Judgement done, persistence (the commit point) still in flight.
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledTimes(1))
    expect(saveCourseProject).toHaveBeenCalledWith(
      'guest:11111111-1111-4111-8111-111111111111', 'g2-u2-l02', expect.anything())
    const b = await switchOwner('user:alice')
    saving.resolve(1)
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    expect(onSaved).toHaveBeenCalledTimes(1)
    // The signed-in account inherits no pass, work or callback.
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(b.onPassed).not.toHaveBeenCalled()
    expect(b.onSaved).not.toHaveBeenCalled()
    expect(screen.queryByText('全部完成')).not.toBeInTheDocument()
  })

  it('identity verifying: old judgement does not publish until verification returns', async () => {
    const verifying = deferred<boolean>()
    identityHarness.verifyImpl = () => verifying.promise
    const { onPassed, onSaved } = await renderReadyEditor(async () => 1)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    // Judgement finished, commit guard engaged, identity verification
    // still in flight: nothing persisted, nothing published.
    await waitFor(() => expect(document.querySelector('[data-commit-guard="on"]')).not.toBeNull())
    await act(async () => { await Promise.resolve() })
    expect(saveCourseProject).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
    verifying.resolve(true)
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  it('identity invalid after verification: judgement publication is rejected', async () => {
    const verifying = deferred<boolean>()
    identityHarness.verifyImpl = () => verifying.promise
    const { onPassed, onSaved } = await renderReadyEditor(async () => 1)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(document.querySelector('[data-commit-guard="on"]')).not.toBeNull())
    verifying.resolve(false)
    await waitFor(() => expect(screen.getByText(/结果未发布/)).toBeInTheDocument())
    expect(saveCourseProject).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
    expect(screen.queryByText('全部完成')).not.toBeInTheDocument()
  })

  it('identity confirmed same owner: judgement publishes normally', async () => {
    identityHarness.verifyImpl = async () => true
    const { onPassed, onSaved } = await renderReadyEditor(async () => 1)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(onSaved).toHaveBeenCalledWith({ verified: true })
  })

  it('identity changes during persistence: record lands under A, publication rejected', async () => {
    let calls = 0
    identityHarness.verifyImpl = async () => { calls += 1; return calls === 1 }
    const { onPassed, onSaved } = await renderReadyEditor(async () => 1)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(screen.getByText(/结果未发布/)).toBeInTheDocument())
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
  })
})
