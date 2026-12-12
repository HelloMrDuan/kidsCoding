/**
 * OPS-088 / #656 复审 P1-01、P1-02：判定方候选状态的正式提交边界与作品载入通知。
 *
 * `CourseJudgment.commit` 只能在编辑器正式接受本次判定时调用一次：
 * - 需要持久化：在 #650 唯一提交点（持久化）成功之后；
 * - 不需要持久化：在判定后的身份校验通过之后。
 * 身份变化（重启 / 编辑 / 宿主重挂载）、导出 stale、持久化抛错都不得调用它。
 * `onWorkLoaded` 在每次把作品装进 GUI（首载、导入）时调用。
 *
 * 夹具与 #650 的 scratch-course-editor.test.tsx 同一写法：桥接、存储为桩，
 * 身份变化经生产代码同一路径（bridgeMessage / 新鲜 getProject）驱动；
 * 判定与持久化用 deferred promise，不用 sleep。
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BRIDGE_PROTOCOL, BRIDGE_VERSION } from '@/features/lessons/dance-show/gui-bridge'
import { loadCourseProject, saveCourseProject } from './course-project-store'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from './scratch-course-editor'

const hostState = vi.hoisted(() => ({
  sessionId: 'session-1' as string | undefined,
  runId: 1 as number | undefined,
  editSeq: 2 as number | undefined,
  throwStale: false,
  owner: 'guest:a' as string | null,
  loadTargets: ['stage'],
}))

vi.mock('@/features/lessons/dance-show/gui-bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/lessons/dance-show/gui-bridge')>()
  class MockScratchBridgeClient {
    loadedInfo = { sessionId: hostState.sessionId, capabilities: ['gui-stop-pressed'] }
    start = vi.fn()
    dispose = vi.fn()
    loadProject = vi.fn(async () => hostState.loadTargets)
    waitUntilProjectValid = vi.fn(async () => undefined)
    getProject = vi.fn(async () => {
      if (hostState.throwStale) throw new Error('GUI 桥接返回错误：stale（检查期间作品或运行状态变了，请重新检查。）')
      return { sb3: new ArrayBuffer(8), sessionId: hostState.sessionId, runId: hostState.runId, editSeq: hostState.editSeq }
    })
  }
  return { ...actual, ScratchBridgeClient: MockScratchBridgeClient, createGuiKeyboardForwarder: () => () => undefined }
})

vi.mock('@/features/scratch-create/gui-origin', () => ({
  scratchGuiUrl: () => new URL('http://127.0.0.1:8610/host.html'),
}))

beforeEach(() => {
  hostState.owner = 'guest:a'
  hostState.loadTargets = ['stage']
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ owner: hostState.owner })))
})

afterEach(() => vi.unstubAllGlobals())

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

const practiceCourse: ScratchGoldenCourse = {
  id: 'G2-U1-L04-advanced',
  title: '小橘猫找小鱼',
  story: '故事',
  sample: 'sample.sb3',
  completionTitle: '练习通过',
  badge: '练习完成',
  activities: [{ title: '练习目标', goal: '先向左再向右', hints: [] }],
}

async function renderEditor(
  judge: () => Promise<CourseJudgment>,
  save: () => Promise<number> = async () => 1,
  practiceSession = true,
) {
  const run = vi.fn(judge)
  const onWorkLoaded = vi.fn()
  const onSaved = vi.fn()
  const onPassed = vi.fn()
  vi.mocked(loadCourseProject).mockResolvedValue({
    archive: new ArrayBuffer(8), stepIndex: 0, observed: false, achievementEarned: false, verified: false, revision: 0,
  })
  vi.mocked(saveCourseProject).mockImplementation(save as never)
  const view = render(
    <ScratchCourseEditor
      course={practiceCourse}
      owner="guest:a"
      host="http://127.0.0.1:8610/host.html"
      judge={run}
      sessionEndpoint={practiceSession ? '/api/lesson-draft-owner' : undefined}
      onSaved={onSaved}
      onPassed={onPassed}
      onWorkLoaded={practiceSession ? onWorkLoaded : undefined}
    />,
  )
  await waitFor(() => expect(screen.getByTitle('Scratch 完整课程编辑器')).toBeInTheDocument())
  fireEvent.load(screen.getByTitle('Scratch 完整课程编辑器'))
  await waitFor(() => expect(screen.getByRole('button', { name: '检查任务' })).toBeEnabled())
  return { ...view, run, onWorkLoaded, onSaved, onPassed }
}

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

const check = () => fireEvent.click(screen.getByRole('button', { name: '检查任务' }))

describe('OPS-088 #656 P1-01 judged state commits only when the editor accepts the judgment', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    hostState.sessionId = 'session-1'
    hostState.runId = 1
    hostState.editSeq = 2
    hostState.throwStale = false
  })

  it('passing check: commits once after persistence and renewed owner confirmation', async () => {
    const commit = vi.fn()
    const saving = deferred<number>()
    const publishCheck = deferred<Response>()
    const { onSaved, onPassed } = await renderEditor(async () => ({ passed: true, detail: '达到目标', commit }), () => saving.promise)
    check()
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledTimes(1))
    expect(commit).not.toHaveBeenCalled()
    const fetchCount = vi.mocked(fetch).mock.calls.length
    vi.mocked(fetch).mockImplementationOnce(() => publishCheck.promise)
    await act(async () => saving.resolve(1))
    expect(fetch).toHaveBeenCalledTimes(fetchCount + 1)
    expect(fetch).toHaveBeenLastCalledWith('/api/lesson-draft-owner', { cache: 'no-store', signal: expect.any(AbortSignal) })
    expect(commit).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()

    publishCheck.resolve(Response.json({ owner: 'guest:a' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ verified: true }))
    expect(onPassed).toHaveBeenCalledOnce()
    expect(commit).toHaveBeenCalledTimes(1)
  })

  it('persistence fails: nothing is committed', async () => {
    const commit = vi.fn()
    await renderEditor(async () => ({ passed: true, detail: '达到目标', commit }), async () => { throw new Error('本机保存失败，请重试。') })
    check()
    await screen.findByText('本机保存失败，请重试。')
    expect(commit).not.toHaveBeenCalled()
  })

  it('green flag restarted while judging: nothing is committed', async () => {
    const commit = vi.fn()
    const judging = deferred<CourseJudgment>()
    await renderEditor(() => judging.promise)
    check()
    await waitFor(() => expect(screen.getByRole('button', { name: '正在处理…' })).toBeDisabled())
    dispatchBridge('run-started', { runId: 2 })
    judging.resolve({ passed: false, detail: '还没有达到目标', commit })
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expect(commit).not.toHaveBeenCalled()
  })

  it('blocks edited while judging (no-save path): nothing is committed', async () => {
    const commit = vi.fn()
    const judging = deferred<CourseJudgment>()
    await renderEditor(() => judging.promise)
    check()
    await waitFor(() => expect(screen.getByRole('button', { name: '正在处理…' })).toBeDisabled())
    dispatchBridge('project-changed', { editSeq: 3 })
    judging.resolve({ passed: false, detail: '还没有达到目标', commit })
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expect(commit).not.toHaveBeenCalled()
    expect(saveCourseProject).not.toHaveBeenCalled()
  })

  it('host remounted before the commit point (fresh identity differs): nothing is committed', async () => {
    const commit = vi.fn()
    const judging = deferred<CourseJudgment>()
    await renderEditor(() => judging.promise)
    check()
    await waitFor(() => expect(screen.getByRole('button', { name: '正在处理…' })).toBeDisabled())
    hostState.sessionId = 'session-2'
    judging.resolve({ passed: true, detail: '达到目标', commit })
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expect(commit).not.toHaveBeenCalled()
    expect(saveCourseProject).not.toHaveBeenCalled()
  })

  it('rejects a no-save candidate when the host changed without a push', async () => {
    const commit = vi.fn()
    const judging = deferred<CourseJudgment>()
    const { run } = await renderEditor(() => judging.promise)
    check()
    await waitFor(() => expect(run).toHaveBeenCalledOnce())
    hostState.editSeq = 3
    judging.resolve({ passed: false, detail: '旧候选结果', commit })
    await screen.findByText('检查期间运行或作品又变了，请重新检查。')
    expect(commit).not.toHaveBeenCalled()
    expect(saveCourseProject).not.toHaveBeenCalled()
    expect(screen.queryByText('旧候选结果')).not.toBeInTheDocument()
  })

  it.each(['user:b', null])('rejects a pending result when the session endpoint returns %s', async owner => {
    const commit = vi.fn()
    const judging = deferred<CourseJudgment>()
    const { run, onSaved, onPassed } = await renderEditor(() => judging.promise)
    check()
    await waitFor(() => expect(run).toHaveBeenCalledOnce())
    hostState.owner = owner
    judging.resolve({ passed: true, detail: '旧候选结果', commit })
    await screen.findByRole('button', { name: '重新核对' })
    expect(commit).not.toHaveBeenCalled()
    expect(saveCourseProject).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
  })

  it('does not publish after the old owner changes during an already-started write', async () => {
    const commit = vi.fn()
    const saving = deferred<number>()
    const { onSaved, onPassed } = await renderEditor(async () => ({ passed: true, detail: '旧候选结果', commit }), () => saving.promise)
    check()
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledWith('guest:a', practiceCourse.id, expect.objectContaining({ verified: true })))
    hostState.owner = 'user:b'
    fireEvent(window, new Event('focus'))
    await screen.findByRole('button', { name: '重新核对' })
    await act(async () => saving.resolve(1))
    expect(commit).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
    expect(saveCourseProject).toHaveBeenCalledTimes(1)
  })

  it('keeps a saved judgment unpublished while identity checks are pending', async () => {
    const commit = vi.fn()
    const saving = deferred<number>()
    const focusCheck = deferred<Response>()
    const publishCheck = deferred<Response>()
    const { onSaved, onPassed } = await renderEditor(async () => ({ passed: true, detail: '旧候选结果', commit }), () => saving.promise)
    check()
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledOnce())

    vi.mocked(fetch).mockImplementationOnce(() => focusCheck.promise).mockImplementationOnce(() => publishCheck.promise)
    fireEvent(window, new Event('focus'))
    await act(async () => saving.resolve(1))

    expect(commit).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
    expect(screen.queryByText('旧候选结果')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '正在处理…' })).toBeDisabled()

    await act(async () => focusCheck.resolve(Response.json({ owner: 'guest:a' })))
    expect(commit).not.toHaveBeenCalled()
    publishCheck.resolve(Response.json({ owner: 'user:b' }))
    await screen.findByRole('button', { name: '重新核对' })
    expect(commit).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
    expect(screen.queryByText('旧候选结果')).not.toBeInTheDocument()
    expect(saveCourseProject).toHaveBeenCalledExactlyOnceWith('guest:a', practiceCourse.id, expect.objectContaining({ verified: true }))
  })

  it('checks the owner after saving even when switching identities does not fire focus', async () => {
    const commit = vi.fn()
    const saving = deferred<number>()
    const { onSaved, onPassed } = await renderEditor(async () => ({ passed: true, detail: '旧候选结果', commit }), () => saving.promise)
    check()
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledOnce())

    hostState.owner = 'user:b'
    await act(async () => saving.resolve(1))

    expect(commit).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onPassed).not.toHaveBeenCalled()
    expect(screen.queryByText('旧候选结果')).not.toBeInTheDocument()
    await screen.findByRole('button', { name: '重新核对' })
    expect(saveCourseProject).toHaveBeenCalledExactlyOnceWith('guest:a', practiceCourse.id, expect.objectContaining({ verified: true }))
  })

  it('export went stale inside the commit guard: nothing is committed', async () => {
    const commit = vi.fn()
    const judging = deferred<CourseJudgment>()
    await renderEditor(() => judging.promise)
    check()
    await waitFor(() => expect(screen.getByRole('button', { name: '正在处理…' })).toBeDisabled())
    hostState.throwStale = true
    judging.resolve({ passed: true, detail: '达到目标', commit })
    await screen.findByText(/stale/)
    expect(commit).not.toHaveBeenCalled()
  })

  it('legal failed check that needs no save: committed once after the identity check', async () => {
    const commit = vi.fn()
    await renderEditor(async () => ({ passed: false, detail: '还没有达到目标：先向左再向右', commit }))
    check()
    await screen.findByText('还没有达到目标：先向左再向右')
    expect(commit).toHaveBeenCalledTimes(1)
    expect(saveCourseProject).not.toHaveBeenCalled()
  })

  it('classroom judgments without commit behave as before', async () => {
    const { onPassed } = await renderEditor(async () => ({ passed: true, detail: '达到目标' }), undefined, false)
    check()
    await waitFor(() => expect(onPassed).toHaveBeenCalledTimes(1))
    // OPS-091: formal classroom checks publish through the same fresh
    // verifyIdentity gate (default /create/session endpoint).
    expect(fetch).toHaveBeenCalledWith('/create/session', { cache: 'no-store', signal: expect.any(AbortSignal) })
  })
})

describe('OPS-088 #656 P1-02 the editor reports every work it loads into the GUI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    hostState.sessionId = 'session-1'
    hostState.runId = 1
    hostState.editSeq = 2
    hostState.throwStale = false
  })

  it('first load and an import each report a newly loaded work', async () => {
    const { onWorkLoaded, container } = await renderEditor(async () => ({ passed: false, detail: '还没有达到目标' }))
    expect(onWorkLoaded).toHaveBeenCalledTimes(1)
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File([new ArrayBuffer(16)], 'other.sb3')] } })
    await screen.findByText('作品已导入。请从第一个目标开始验证。')
    expect(onWorkLoaded).toHaveBeenCalledTimes(2)
  })

  it('a same-element iframe reload rejects the old result and reloads the work', async () => {
    const commit = vi.fn()
    const judging = deferred<CourseJudgment>()
    const { run, onWorkLoaded } = await renderEditor(() => judging.promise)
    check()
    await waitFor(() => expect(run).toHaveBeenCalledOnce())
    hostState.sessionId = 'session-2'
    fireEvent.load(screen.getByTitle('Scratch 完整课程编辑器'))
    await waitFor(() => expect(onWorkLoaded).toHaveBeenCalledTimes(2))
    await act(async () => judging.resolve({ passed: true, detail: '旧候选结果', commit }))
    expect(screen.getByRole('button', { name: '检查任务' })).toBeEnabled()
    expect(screen.queryByText('旧候选结果')).not.toBeInTheDocument()
    expect(commit).not.toHaveBeenCalled()
    expect(saveCourseProject).not.toHaveBeenCalled()
  })

  it('clears observations when a replacement started but failed to load', async () => {
    const { onWorkLoaded, container } = await renderEditor(async () => ({ passed: false, detail: '还没有达到目标' }))
    hostState.loadTargets = []
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File([new ArrayBuffer(16)], 'broken.sb3')] } })
    await screen.findByText('导入的作品缺少有效舞台。')
    expect(onWorkLoaded).toHaveBeenCalledTimes(2)
    expect(saveCourseProject).not.toHaveBeenCalled()
  })

  it('check, import, check: the import is reported between the two accepted judgments', async () => {
    // The editor serializes checks and imports (busy), so an import always sits
    // between two whole checks: the judge side resets on the report, and the
    // second accepted judgment belongs to the imported work. (A judgment still
    // running when the session resets is refused by the session itself; see
    // g2-golden-legacy-practice.test.ts.)
    const commits: string[] = []
    let n = 0
    const { onWorkLoaded, container } = await renderEditor(async () => {
      const id = `run-${++n}`
      return { passed: false, detail: `还没有达到目标 ${id}`, commit: () => commits.push(id) }
    })
    check()
    await screen.findByText('还没有达到目标 run-1')
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File([new ArrayBuffer(16)], 'other.sb3')] } })
    await screen.findByText('作品已导入。请从第一个目标开始验证。')
    expect(onWorkLoaded).toHaveBeenCalledTimes(2)
    check()
    await screen.findByText('还没有达到目标 run-2')
    expect(commits).toEqual(['run-1', 'run-2'])
  })
})
