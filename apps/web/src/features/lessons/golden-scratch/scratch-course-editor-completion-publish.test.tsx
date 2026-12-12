/**
 * OPS-082 P1-03: Golden Scratch 完成登记只在保存后最终身份确认后的
 * 发布阶段发生——保存期间身份切换、保存后核验未返回时都不得登记；
 * 正常同 owner 发布才登记一次。检查持久化先标记 completionPublished
 * false，发布后补写 true，历史扫描不得绕过未发布判定边界。
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { recordCourseCompletion } from '@/features/progress/course-completion'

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

vi.mock('./same-scratch-contents', () => ({
  sameScratchContents: vi.fn(async () => true),
}))

vi.mock('@/features/scratch-create/read-project', () => ({
  readScratchImport: vi.fn(async (file: File) => file.arrayBuffer()),
}))

vi.mock('@/features/progress/course-completion', () => ({
  openCourseIds: () => ['G3-U1-L01'],
  recordCourseCompletion: vi.fn(() => true),
}))

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => { resolve = res })
  return { promise, resolve }
}

const course: ScratchGoldenCourse = {
  id: 'G3-U1-L01',
  title: '正式课',
  story: '故事',
  sample: 'sample.sb3',
  completionTitle: '完成',
  badge: '徽章',
  activities: [{ title: '目标', goal: '目标', hints: [] }],
}

const identityFetches: Array<ReturnType<typeof deferred<Response>>> = []

function resolveIdentity(index: number, owner: string) {
  identityFetches[index].resolve(Response.json({ owner }))
}

async function renderEditor(
  save: () => Promise<number>,
  loaded: Record<string, unknown> = {},
  onSaved?: (info: { verified: boolean }) => void,
) {
  vi.mocked(loadCourseProject).mockResolvedValue({
    archive: new ArrayBuffer(8), stepIndex: 0, observed: false,
    achievementEarned: false, verified: false, revision: 0, ...loaded,
  } as never)
  vi.mocked(saveCourseProject).mockImplementation(save as never)
  render(
    <ScratchCourseEditor
      course={course}
      owner="guest:a"
      host="http://127.0.0.1:8610/host.html"
      judge={async () => ({ passed: true, detail: '通过' })}
      onSaved={onSaved}
      sessionEndpoint="/api/lesson-draft-owner"
    />,
  )
  await waitFor(() => expect(screen.getByTitle('Scratch 完整课程编辑器')).toBeInTheDocument())
  fireEvent.load(screen.getByTitle('Scratch 完整课程编辑器'))
  await waitFor(() => expect(screen.getByRole('button', { name: '检查任务' })).toBeEnabled())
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

describe('OPS-082 P1-03 completion registration at publish stage only', () => {
  it('identity switch during save: persisted unpublished, never registered', async () => {
    const saving = deferred<number>()
    await renderEditor(() => saving.promise)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(identityFetches).toHaveLength(1))
    await act(async () => resolveIdentity(0, 'guest:a'))
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledOnce())
    // 检查持久化标记未发布，历史扫描不得绕过。
    expect(vi.mocked(saveCourseProject).mock.calls[0][2]).toMatchObject({
      verified: true, completionPublished: false,
    })
    expect(recordCourseCompletion).not.toHaveBeenCalled()

    await act(async () => saving.resolve(1))
    await waitFor(() => expect(identityFetches).toHaveLength(2))
    // 保存后核验未返回：仍不得登记。
    expect(recordCourseCompletion).not.toHaveBeenCalled()
    // 保存期间身份已切换：发布被拒，永不登记。
    await act(async () => resolveIdentity(1, 'guest:b'))
    await act(async () => { await Promise.resolve() })
    expect(recordCourseCompletion).not.toHaveBeenCalled()
  })

  it('same owner: registers exactly once after post-save verification returns', async () => {
    let revision = 0
    await renderEditor(async () => ++revision)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(identityFetches).toHaveLength(1))
    await act(async () => resolveIdentity(0, 'guest:a'))
    await waitFor(() => expect(identityFetches).toHaveLength(2))
    expect(recordCourseCompletion).not.toHaveBeenCalled()
    await act(async () => resolveIdentity(1, 'guest:a'))
    await waitFor(() => expect(recordCourseCompletion).toHaveBeenCalledOnce())
    expect(recordCourseCompletion).toHaveBeenCalledWith('guest:a', 'G3-U1-L01')
    // 发布后记录补写已发布标记。
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledTimes(2))
    expect(vi.mocked(saveCourseProject).mock.calls[1][2]).toMatchObject({
      verified: true, completionPublished: true,
    })
    // 标记补写后还有一次保存后新鲜核验，确认同 owner 才发布回调。
    await waitFor(() => expect(identityFetches).toHaveLength(3))
    await act(async () => resolveIdentity(2, 'guest:a'))
  })

  it('unpublished record reopened: ordinary manual save keeps marker false and never registers', async () => {
    let revision = 3
    await renderEditor(async () => ++revision, {
      observed: true, achievementEarned: true, verified: true,
      completionPublished: false, revision: 3,
    })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(identityFetches).toHaveLength(1))
    await act(async () => resolveIdentity(0, 'guest:a'))
    await waitFor(() => expect(saveCourseProject).toHaveBeenCalledOnce())
    expect(vi.mocked(saveCourseProject).mock.calls[0][2]).toMatchObject({
      verified: true, completionPublished: false,
    })
    await waitFor(() => expect(identityFetches).toHaveLength(2))
    await act(async () => resolveIdentity(1, 'guest:a'))
    await act(async () => { await Promise.resolve() })
    expect(recordCourseCompletion).not.toHaveBeenCalled()
  })

  it('identity switch during marker backfill: registered to original owner only, callbacks not published', async () => {
    let revision = 0
    const onSaved = vi.fn()
    await renderEditor(async () => ++revision, {}, onSaved)
    fireEvent.click(screen.getByRole('button', { name: '检查任务' }))
    await waitFor(() => expect(identityFetches).toHaveLength(1))
    await act(async () => resolveIdentity(0, 'guest:a'))
    await waitFor(() => expect(identityFetches).toHaveLength(2))
    await act(async () => resolveIdentity(1, 'guest:a'))
    await waitFor(() => expect(recordCourseCompletion).toHaveBeenCalledOnce())
    expect(recordCourseCompletion).toHaveBeenCalledWith('guest:a', 'G3-U1-L01')
    // 补写完成后的新鲜核验发现身份已切换：不发布 onSaved，不串账。
    await waitFor(() => expect(identityFetches).toHaveLength(3))
    await act(async () => resolveIdentity(2, 'guest:b'))
    await act(async () => { await Promise.resolve() })
    expect(onSaved).not.toHaveBeenCalled()
    expect(recordCourseCompletion).toHaveBeenCalledOnce()
  })
})
