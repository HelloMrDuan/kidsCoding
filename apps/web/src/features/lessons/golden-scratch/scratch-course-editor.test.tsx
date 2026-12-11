/**
 * 保存阶段尾部缺口回归测试（OPS-090，n15）。
 *
 * check() 的保存是异步 IndexedDB 事务：await save() 期间 iframe 仍可交互，
 * 重启绿旗 / 改积木 / 载入都可能发生。保存完成后、任何状态推进之前必须再
 * 做一次最终身份校验；不通过时回滚已持久化的通过记录，不推进、不调用
 * onPassed，并按现有中止路径抛错。
 *
 * 确定性：saveCourseProject 用可 deferred 的 promise（测试手动 resolve），
 * 不用 sleep / 固定等待；重启用真实桥接消息（run-started）驱动生产代码
 * 的同一路径（bridgeMessage → runIdRef），重挂载用新鲜 getProject 的
 * 身份变化驱动，导出期 stale 用桥接错误原文驱动。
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
  return { instances, hostState }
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
    createGuiKeyboardForwarder: () => () => undefined,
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
  const promise = new Promise<T>((res) => { resolve = res })
  return { promise, resolve }
}

/** 单关课程：第 1 关即最后一关，通过即写 verified: true（回滚写的可观测点）。 */
const singleStepCourse: ScratchGoldenCourse = {
  id: 'g2-u2-l02',
  title: '红色停止按钮',
  story: '故事',
  sample: 'sample.sb3',
  completionTitle: '全部完成',
  badge: '徽章',
  activities: [{ title: '第 1 关', goal: '跑够 2 次切换再按停止', hints: [] }],
}

async function renderReadyEditor(saveImpl: (owner: string, lessonId: string, next: unknown) => Promise<number>) {
  const judge = vi.fn(async () => ({ passed: true, detail: '目标已达成' }))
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

describe('ScratchCourseEditor 保存阶段尾部缺口（n15）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    bridgeHarness.instances.length = 0
    bridgeHarness.hostState.sessionId = 'session-1'
    bridgeHarness.hostState.runId = 1
    bridgeHarness.hostState.editSeq = 2
    bridgeHarness.hostState.throwStale = false
  })

  it('n15a 保存期间重启绿旗：回滚通过记录，不推进、不调用 onPassed', async () => {
    const firstSave = deferred<number>()
    const { onPassed, onSaved } = await renderReadyEditor(() => firstSave.promise)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    // 保存已挂起（deferred 未 resolve）：此时重启绿旗——run-started 推送
    // 走生产代码的同一路径（bridgeMessage → runIdRef = 2）。
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledTimes(1))
    const iframe = screen.getByTitle('Scratch 完整课程编辑器') as HTMLIFrameElement
    act(() => {
      window.dispatchEvent(new MessageEvent('message', {
        origin: 'http://127.0.0.1:8610',
        source: iframe.contentWindow,
        data: {
          protocol: BRIDGE_PROTOCOL,
          version: BRIDGE_VERSION,
          requestId: 'editor',
          type: 'run-started',
          payload: { runId: 2 },
        },
      }))
    })
    firstSave.resolve(1)
    // 旧判定干净中止：报错、不推进、不调 onPassed；已持久化的通过记录被回滚。
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expect(onPassed).not.toHaveBeenCalled()
    expect(saveCourseProject).toHaveBeenCalledTimes(2)
    expect(saveCourseProject).toHaveBeenNthCalledWith(1, 'test-owner', 'g2-u2-l02',
      expect.objectContaining({ stepIndex: 0, verified: true, achievementEarned: true }))
    expect(saveCourseProject).toHaveBeenNthCalledWith(2, 'test-owner', 'g2-u2-l02',
      expect.objectContaining({ stepIndex: 0, verified: false, achievementEarned: false }))
    expect(onSaved).toHaveBeenNthCalledWith(1, { verified: true })
    expect(onSaved).toHaveBeenNthCalledWith(2, { verified: false })
    expect(screen.getByText(/第 1 \/ 1 关/)).toBeInTheDocument()
    expect(screen.queryByText('全部完成')).not.toBeInTheDocument()
  })

  it('n15b 保存期间宿主重挂载（无推送）：新鲜 getProject 发现身份变化并回滚', async () => {
    const firstSave = deferred<number>()
    const { onPassed } = await renderReadyEditor(() => firstSave.promise)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledTimes(1))
    // 重挂载不产生任何推送：只改宿主侧会话，编辑器的追踪引用不变；
    // 只能由保存后的新鲜 getProject 发现。
    bridgeHarness.hostState.sessionId = 'session-2'
    firstSave.resolve(1)
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expect(onPassed).not.toHaveBeenCalled()
    expect(saveCourseProject).toHaveBeenCalledTimes(2)
    expect(saveCourseProject).toHaveBeenNthCalledWith(2, 'test-owner', 'g2-u2-l02',
      expect.objectContaining({ stepIndex: 0, verified: false, achievementEarned: false }))
  })

  it('n15c 保存后确认导出期间身份变化（宿主回 stale）：回滚并中止', async () => {
    const firstSave = deferred<number>()
    const { onPassed } = await renderReadyEditor(() => firstSave.promise)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledTimes(1))
    // 身份在保存后确认的导出期间变了：宿主一致性快照回 stale 错误。
    bridgeHarness.hostState.throwStale = true
    firstSave.resolve(1)
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expect(onPassed).not.toHaveBeenCalled()
    expect(saveCourseProject).toHaveBeenCalledTimes(2)
    expect(saveCourseProject).toHaveBeenNthCalledWith(2, 'test-owner', 'g2-u2-l02',
      expect.objectContaining({ stepIndex: 0, verified: false, achievementEarned: false }))
  })

  it('n15 正向对照：保存期间无重启，正常推进并调用 onPassed（修不过头）', async () => {
    const { onPassed, onSaved } = await renderReadyEditor(async () => 1)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
    expect(saveCourseProject).toHaveBeenCalledWith('test-owner', 'g2-u2-l02',
      expect.objectContaining({ stepIndex: 0, verified: true, achievementEarned: true }))
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onSaved).toHaveBeenCalledWith({ verified: true })
    expect(screen.getByText('全部完成')).toBeInTheDocument()
  })
})
