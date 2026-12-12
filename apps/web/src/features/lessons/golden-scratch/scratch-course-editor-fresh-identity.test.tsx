/**
 * OPS-091 HOLD 收口 1：公共身份核验吸收 #656（7a4ead44）新鲜核验语义。
 *
 * 直接复用 Claude 的两个竞态负例形态（真实 useWorkspaceSession +
 * deferred fetch / deferred persist，不 mock 身份门）：
 * - 保存前发出的在途核验（focus 触发）即使返回同一 owner，也不能
 *   作为保存后发布依据；发布只认保存完成后发出的新鲜核验；
 * - 身份切换不触发 focus 时，保存后仍新鲜核验并拒绝失效身份。
 * 正式课堂检查、手动保存、导入发布三条发布路径都执行该规则。
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { loadCourseProject, saveCourseProject } from './course-project-store'
import { ScratchCourseEditor, type ScratchGoldenCourse } from './scratch-course-editor'

const hostState = vi.hoisted(() => ({
  sessionId: 'session-1' as string | undefined,
  runId: 1 as number | undefined,
  editSeq: 2 as number | undefined,
}))

vi.mock('@/features/lessons/dance-show/gui-bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/lessons/dance-show/gui-bridge')>()
  class MockScratchBridgeClient {
    loadedInfo = { sessionId: hostState.sessionId, capabilities: ['gui-stop-pressed'] }
    start = vi.fn()
    dispose = vi.fn()
    loadProject = vi.fn(async () => ['stage'])
    waitUntilProjectValid = vi.fn(async () => undefined)
    getProject = vi.fn(async () => ({
      sb3: new ArrayBuffer(8),
      sessionId: hostState.sessionId,
      runId: hostState.runId,
      editSeq: hostState.editSeq,
    }))
  }
  return { ...actual, ScratchBridgeClient: MockScratchBridgeClient, createGuiKeyboardForwarder: () => () => undefined }
})

vi.mock('@/features/scratch-create/gui-origin', () => ({
  scratchGuiUrl: () => new URL('http://127.0.0.1:8610/host.html'),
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

const course: ScratchGoldenCourse = {
  id: 'G2-U1-L04-advanced',
  title: '小橘猫找小鱼',
  story: '故事',
  sample: 'sample.sb3',
  completionTitle: '练习通过',
  badge: '练习目标',
  activities: [{ title: '练习目标', goal: '先向左再向右', hints: [] }],
}

/** Every identity fetch is a manually-resolved deferred, in issue order. */
const identityFetches: Array<ReturnType<typeof deferred<Response>>> = []

function resolveIdentity(index: number, owner: string) {
  identityFetches[index].resolve(Response.json({ owner }))
}

async function renderEditor(save: () => Promise<number>) {
  const onSaved = vi.fn()
  const onPassed = vi.fn()
  vi.mocked(loadCourseProject).mockResolvedValue({
    archive: new ArrayBuffer(8), stepIndex: 0, observed: false,
    achievementEarned: false, verified: false, revision: 0,
  })
  vi.mocked(saveCourseProject).mockImplementation(save as never)
  const view = render(
    <ScratchCourseEditor
      course={course}
      owner="guest:a"
      host="http://127.0.0.1:8610/host.html"
      judge={async () => ({ passed: true, detail: '旧候选结果' })}
      sessionEndpoint="/api/lesson-draft-owner"
      onSaved={onSaved}
      onPassed={onPassed}
    />,
  )
  await waitFor(() => expect(screen.getByTitle('Scratch 完整课程编辑器')).toBeInTheDocument())
  fireEvent.load(screen.getByTitle('Scratch 完整课程编辑器'))
  await waitFor(() => expect(screen.getByRole('button', { name: '检查任务' })).toBeEnabled())
  return { ...view, onSaved, onPassed }
}

beforeEach(() => {
  vi.clearAllMocks()
  identityFetches.length = 0
  vi.stubGlobal('fetch', vi.fn(() => {
    const pending = deferred<Response>()
    identityFetches.push(pending)
    return pending.promise
  }))
})

afterEach(() => vi.unstubAllGlobals())

describe('OPS-091 fresh identity verification at publish (reused #656 race negatives)', () => {
  it('check: keeps a saved judgment unpublished while identity checks are pending', async () => {
    const saving = deferred<number>()
    const { onSaved, onPassed } = await renderEditor(() => saving.promise)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    // Pre-persist gate: fresh verification #0 confirms the same owner.
    await waitFor(() => expect(identityFetches).toHaveLength(1))
    await act(async () => resolveIdentity(0, 'guest:a'))
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledOnce())

    // A focus verification (#1) is issued before the save completes.
    fireEvent(window, new Event('focus'))
    await waitFor(() => expect(identityFetches).toHaveLength(2))
    await act(async () => saving.resolve(1))
    // Post-save gate must issue its own fresh request (#2), never join #1.
    await waitFor(() => expect(identityFetches).toHaveLength(3))
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
    expect(screen.queryByText('旧候选结果')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '正在处理…' })).toBeDisabled()

    // The pre-save request returns the same owner: stale, still unpublished.
    await act(async () => resolveIdentity(1, 'guest:a'))
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()

    // The fresh post-save verification finds the identity changed.
    await act(async () => resolveIdentity(2, 'user:b'))
    await screen.findByRole('button', { name: '重新核对' })
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
    expect(screen.queryByText('旧候选结果')).not.toBeInTheDocument()
    expect(saveCourseProject).toHaveBeenCalledExactlyOnceWith(
      'guest:a', course.id, expect.objectContaining({ verified: true }),
    )
  })

  it('check: verifies fresh after saving even when switching identities does not fire focus', async () => {
    const saving = deferred<number>()
    const { onSaved, onPassed } = await renderEditor(() => saving.promise)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(identityFetches).toHaveLength(1))
    await act(async () => resolveIdentity(0, 'guest:a'))
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledOnce())

    await act(async () => saving.resolve(1))
    await waitFor(() => expect(identityFetches).toHaveLength(2))
    await act(async () => resolveIdentity(1, 'user:b'))
    await screen.findByRole('button', { name: '重新核对' })
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
    expect(screen.queryByText('旧候选结果')).not.toBeInTheDocument()
    expect(saveCourseProject).toHaveBeenCalledExactlyOnceWith(
      'guest:a', course.id, expect.objectContaining({ verified: true }),
    )
  })

  it('manual save: post-save fresh verification rejects a changed identity', async () => {
    const saving = deferred<number>()
    const { onSaved } = await renderEditor(() => saving.promise)
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(identityFetches).toHaveLength(1))
    await act(async () => resolveIdentity(0, 'guest:a'))
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledOnce())

    fireEvent(window, new Event('focus'))
    await waitFor(() => expect(identityFetches).toHaveLength(2))
    await act(async () => saving.resolve(1))
    await waitFor(() => expect(identityFetches).toHaveLength(3))
    await act(async () => resolveIdentity(1, 'guest:a'))
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.queryByText('作品已保存到本机。')).not.toBeInTheDocument()
    await act(async () => resolveIdentity(2, 'user:b'))
    await screen.findByRole('button', { name: '重新核对' })
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.queryByText('作品已保存到本机。')).not.toBeInTheDocument()
  })

  it('import publish: post-save fresh verification rejects a changed identity', async () => {
    const saving = deferred<number>()
    const { container, onSaved } = await renderEditor(() => saving.promise)
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File([new ArrayBuffer(8)], 'work.sb3')
    fireEvent.change(input, { target: { files: [file] } })
    await waitFor(() => expect(identityFetches).toHaveLength(1))
    await act(async () => resolveIdentity(0, 'guest:a'))
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledOnce())

    fireEvent(window, new Event('focus'))
    await waitFor(() => expect(identityFetches).toHaveLength(2))
    await act(async () => saving.resolve(1))
    await waitFor(() => expect(identityFetches).toHaveLength(3))
    await act(async () => resolveIdentity(1, 'guest:a'))
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.queryByText('作品已导入。请从第一个目标开始验证。')).not.toBeInTheDocument()
    await act(async () => resolveIdentity(2, 'user:b'))
    await screen.findByRole('button', { name: '重新核对' })
    expect(onSaved).not.toHaveBeenCalled()
    expect(screen.queryByText('作品已导入。请从第一个目标开始验证。')).not.toBeInTheDocument()
  })
})
