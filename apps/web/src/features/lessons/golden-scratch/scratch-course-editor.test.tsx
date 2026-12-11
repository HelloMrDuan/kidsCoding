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

vi.mock('@/features/create/use-workspace-session', () => ({
  useWorkspaceSession: () => ({ locked: false, revalidate: vi.fn() }),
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
  render(
    <ScratchCourseEditor
      course={singleStepCourse}
      owner="test-owner"
      host="http://127.0.0.1:8610/host.html"
      judge={judge as never}
      onSaved={onSaved}
      onPassed={onPassed}
    />,
  )
  await waitFor(() => expect(screen.getByTitle('Scratch 完整课程编辑器')).toBeInTheDocument())
  fireEvent.load(screen.getByTitle('Scratch 完整课程编辑器'))
  await waitFor(() => expect(screen.getByRole('button', { name: '检查任务' })).toBeEnabled())
  return { judge, onPassed, onSaved }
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
})
