/**
 * OPS-071 HOLD 整改项 4：G2-U4 课堂页状态机及异常路径测试。
 *
 * 覆盖（duan 2026-12-05 16:38 裁定第 4 项）：
 * - 同名不同脚本恢复失败 → 不放行检查，提示指明积木差异；
 * - 载入抛错退回初始作品 → 编辑回退作品后检查不覆盖原存档，
 *   原存档字节不变（显式重置后才放行保存）；
 * - 切关失败留在当前关（目标关校验失败不提交状态）；
 * - 切关加锁：切关进行中再点切关只执行一次；
 * - 连续切关 l1→l2→l1 落在正确关卡，内容仍是已保存的作品。
 *
 * 桥接/存储/运行走替身（与 g2-u3-l02-studio-page.test.tsx 同款）；
 * 恢复校验与保存守卫走真实 restore-guard.ts，不冒充校验证据。
 * 真实 GUI 往返由 CI 的 g2-u4-browser-trial（E2E）覆盖。
 */
import JSZip from 'jszip'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ScratchProject, ScratchTarget } from '@/features/lessons/dance-show/evaluate-project'
import type { U4CourseDraft } from './storage'

const mockStart = vi.fn()
const mockDispose = vi.fn()
const mockWaitUntilValid = vi.fn()
const mockLoadProject = vi.fn()
const mockGetProject = vi.fn()
const mockStopKeys = vi.fn()
const mockLoadCourseDraft = vi.fn()
const mockSaveCourseDraft = vi.fn()
const mockRunTrace = vi.fn()
const mockBuildSb3 = vi.fn()
const mockJudge = vi.fn()

vi.mock('@/features/lessons/dance-show/gui-bridge', () => ({
  ScratchBridgeClient: class MockBridgeClient {
    start = mockStart
    dispose = mockDispose
    waitUntilProjectValid = mockWaitUntilValid
    loadProject = mockLoadProject
    getProject = mockGetProject
  },
  createGuiKeyboardForwarder: () => mockStopKeys,
}))

vi.mock('@/features/scratch-create/gui-origin', () => ({
  scratchGuiUrl: () => new URL('https://gui.example.com/bridge-host.html'),
}))

const mockLessons = [
  {
    id: 'g2-u4-l02',
    slug: 'l02',
    title: '测试课',
    subtitle: '副标题',
    intro: '介绍',
    goals: ['目标一', '目标二', '目标三'],
    brief: '简介',
    backHref: '/learn',
    guide: { title: '指南', body: ['第一条'] },
    levels: [
      {
        id: 'l1',
        title: '第一关',
        kind: 'apply',
        task: '完成第一关',
        step: '先读任务，再动手',
        question: '会发生什么？',
        hints: ['提示一', '提示二', '提示三'],
        starter: { level: 'l1' },
        events: [],
        maxFrames: 100,
        seed: 1,
        judge: mockJudge,
      },
      {
        id: 'l2',
        title: '第二关',
        kind: 'apply',
        task: '完成第二关',
        step: '先读任务，再动手',
        question: '会发生什么？',
        hints: ['提示一', '提示二', '提示三'],
        starter: { level: 'l2' },
        events: [],
        maxFrames: 100,
        seed: 1,
        judge: mockJudge,
      },
    ],
  },
]

vi.mock('../lessons', () => ({ U4_LESSONS: mockLessons }))

vi.mock('./storage', async () => {
  const actual = await vi.importActual<typeof import('./storage')>('./storage')
  return { ...actual, loadCourseDraft: mockLoadCourseDraft, saveCourseDraft: mockSaveCourseDraft }
})

vi.mock('./runner', () => ({ runProjectInRealVm: mockRunTrace }))

vi.mock('./project', () => ({ buildSb3: mockBuildSb3 }))

vi.mock('./forms', () => ({ FORMS: {}, formComplete: () => [] }))

const { ScratchCoursePage } = await import('./scratch-course-page')

function stageTarget(): ScratchTarget {
  return {
    isStage: true,
    name: '舞台',
    variables: {},
    lists: {},
    broadcasts: {},
    blocks: {},
    comments: {},
    costumes: [{ name: '背景1' }],
    sounds: [],
    currentCostume: 0,
  } as unknown as ScratchTarget
}

function catTarget(blocks: Record<string, unknown>): ScratchTarget {
  return {
    isStage: false,
    name: '猫咪',
    variables: { v1: ['得分', 0] },
    lists: {},
    broadcasts: {},
    blocks,
    comments: {},
    costumes: [{ name: '造型1' }],
    sounds: [],
    currentCostume: 0,
  } as unknown as ScratchTarget
}

function savedBlocks(): Record<string, unknown> {
  return {
    b1: { opcode: 'event_whenflagclicked', next: 'b2', parent: null, topLevel: true, inputs: {}, fields: {} },
    b2: { opcode: 'control_wait', next: null, parent: 'b1', topLevel: false, inputs: { DURATION: [1, [5, '1']] }, fields: {} },
  }
}

function starterBlocks(): Record<string, unknown> {
  return {
    b1: { opcode: 'event_whenflagclicked', next: null, parent: null, topLevel: true, inputs: {}, fields: {} },
  }
}

function projectOf(blocks: Record<string, unknown>): ScratchProject {
  return { targets: [stageTarget(), catTarget(blocks)] } as unknown as ScratchProject
}

async function sb3Of(project: ScratchProject): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file('project.json', JSON.stringify(project))
  return zip.generateAsync({ type: 'arraybuffer' })
}

function bridgeResult(project: ScratchProject, sb3: ArrayBuffer) {
  return { project, projectJson: JSON.stringify(project), sb3, byteLength: sb3.byteLength }
}

/** 简单字节摘要：断言“原存档字节不变”用（长度 + FNV 风格累加）。 */
function bytesHash(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let hash = 0
  for (const byte of bytes) hash = (Math.imul(hash, 31) + byte) | 0
  return `${buf.byteLength}:${hash}`
}

const savedProject = projectOf(savedBlocks())
const starterProject = projectOf(starterBlocks())
const differentScriptProject = projectOf({
  ...savedBlocks(),
  b2: { opcode: 'control_repeat', next: null, parent: 'b1', topLevel: false, inputs: {}, fields: {} },
})
const editedFallbackProject = projectOf({
  ...starterBlocks(),
  f1: { opcode: 'motion_movesteps', next: null, parent: null, topLevel: true, inputs: { STEPS: [1, [5, '10']] }, fields: {} },
})

let savedBytes: ArrayBuffer
let starterBytes: ArrayBuffer
let differentBytes: ArrayBuffer
let editedFallbackBytes: ArrayBuffer
let mockDraft: U4CourseDraft | undefined

function draftWith(levels: Record<string, ArrayBuffer>): U4CourseDraft {
  const entries = Object.entries(levels).map(([levelId, archive]) => [
    levelId,
    { archive, updatedAt: 1000, passedAt: null, form: {} },
  ])
  return { revision: 1, lastLevel: 'l1', levels: Object.fromEntries(entries) } as U4CourseDraft
}

beforeEach(async () => {
  vi.clearAllMocks()
  savedBytes = await sb3Of(savedProject)
  starterBytes = await sb3Of(starterProject)
  differentBytes = await sb3Of(differentScriptProject)
  editedFallbackBytes = await sb3Of(editedFallbackProject)
  mockDraft = undefined
  mockLoadProject.mockResolvedValue([])
  mockGetProject.mockResolvedValue(bridgeResult(savedProject, savedBytes))
  mockWaitUntilValid.mockResolvedValue(bridgeResult(starterProject, starterBytes))
  mockBuildSb3.mockResolvedValue(starterBytes)
  mockLoadCourseDraft.mockImplementation(async () => mockDraft)
  mockSaveCourseDraft.mockImplementation(
    async (_owner: string, _key: string, draft: U4CourseDraft, baseRevision: number) => {
      mockDraft = { ...draft, revision: baseRevision + 1 }
      return baseRevision + 1
    },
  )
  mockRunTrace.mockResolvedValue({})
  mockJudge.mockReturnValue({
    passed: false,
    conclusion: '还没通过',
    checks: [],
    observation: '真实运行',
  })
})

function renderPage() {
  return render(<ScratchCoursePage lessonId="g2-u4-l02" owner="guest" />)
}

async function waitReady() {
  await waitFor(() => expect(screen.getByTestId('u4-check-button')).not.toBeDisabled())
}

async function openPanel() {
  fireEvent.click(screen.getByTestId('u4-levels-toggle'))
  await waitFor(() => expect(screen.getByTestId('u4-panel')).toBeInTheDocument())
}

describe('ScratchCoursePage 状态机（OPS-071 HOLD 整改）', () => {
  it('初始无存档：载入初始作品并启用检查', async () => {
    renderPage()
    await waitReady()
    // 提示条 u4-notice 渲染在关卡面板内（面板默认收起），须先打开面板。
    await openPanel()
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    const arg = mockLoadProject.mock.calls[0][0]
    expect(arg.format).toBe('sb3')
    expect(arg.data).toBe(starterBytes)
    expect(screen.getByTestId('u4-notice')).toHaveTextContent('初始作品')
  })

  it('同名不同脚本恢复失败：不放行检查，提示指明积木差异', async () => {
    mockDraft = draftWith({ l1: savedBytes })
    mockWaitUntilValid.mockResolvedValue(bridgeResult(differentScriptProject, differentBytes))
    renderPage()
    await openPanel()
    await waitFor(() =>
      expect(screen.getByTestId('u4-notice')).toHaveTextContent('积木不一样'),
    )
    expect(screen.getByTestId('u4-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent('未保存')
    expect(mockSaveCourseDraft).not.toHaveBeenCalled()
  })

  it('载入抛错退回初始作品：编辑后检查不覆盖原存档，字节不变；显式重置后才放行', async () => {
    // loadWithBridge 对损坏存档重试 30 次（每次约 400 毫秒），本用例约 12 秒。
    mockDraft = draftWith({ l1: savedBytes })
    const archiveBefore = bytesHash(savedBytes)
    mockLoadProject.mockImplementation(async ({ data }: { data: ArrayBuffer }) => {
      if (data === savedBytes) throw new Error('损坏的存档')
      return []
    })
    renderPage()
    await openPanel()
    await waitFor(
      () => expect(screen.getByTestId('u4-notice')).toHaveTextContent('本地草稿载入失败'),
      { timeout: 30_000 },
    )
    await waitReady()

    // 回退作品改过一笔（多一块浮动积木）：旧哈希守卫会漏网，回退态必须照样拦。
    mockGetProject.mockResolvedValue(bridgeResult(editedFallbackProject, editedFallbackBytes))
    fireEvent.click(screen.getByTestId('u4-check-button'))
    await waitFor(() =>
      expect(screen.getByTestId('u4-notice')).toHaveTextContent('没能保存到本机'),
    )
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent('未能保存')
    expect(mockSaveCourseDraft).not.toHaveBeenCalled()
    expect(mockDraft?.levels.l1.archive).toBe(savedBytes)
    expect(bytesHash(mockDraft?.levels.l1.archive as ArrayBuffer)).toBe(archiveBefore)

    // 显式重置是另一条用户明确点的路径：清回退态后，保存初始作品放行。
    fireEvent.click(screen.getByTestId('studio-file-menu-button'))
    fireEvent.click(screen.getByTestId('studio-file-reset'))
    await waitFor(() =>
      expect(screen.getByTestId('u4-notice')).toHaveTextContent('已恢复「第一关」的初始作品'),
    )
    mockGetProject.mockResolvedValue(bridgeResult(starterProject, starterBytes))
    fireEvent.click(screen.getByTestId('u4-check-button'))
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-chip')).toHaveTextContent('已保存到本机'),
    )
    expect(mockSaveCourseDraft).toHaveBeenCalledTimes(1)
  }, 60_000)

  it('切关失败留在当前关：目标关校验失败不提交状态', async () => {
    mockDraft = draftWith({ l1: savedBytes, l2: savedBytes })
    // 第 1 次 waitUntilProjectValid（初始恢复 l1）返回已保存的作品；
    // 之后（切关载入 l2）返回同名不同脚本的作品，校验应失败。
    mockWaitUntilValid
      .mockImplementationOnce(async () => bridgeResult(savedProject, savedBytes))
      .mockImplementation(async () => bridgeResult(differentScriptProject, differentBytes))
    renderPage()
    await waitReady()
    await openPanel()
    fireEvent.click(screen.getByTestId('u4-level-switch-l2'))
    await waitFor(() =>
      expect(screen.getByTestId('u4-notice')).toHaveTextContent('积木不一样'),
    )
    expect(screen.getByTestId('u4-level-title')).toHaveTextContent('第一关')
    expect(screen.getByTestId('u4-check-button')).toBeDisabled()
    // 切关只保存了当前关（1 次），没记 lastLevel、没写目标关。
    expect(mockSaveCourseDraft).toHaveBeenCalledTimes(1)
    expect(mockDraft?.lastLevel).toBe('l1')
    expect(mockDraft?.levels.l2.archive).toBe(savedBytes)
  })

  it('切关加锁：切关进行中再点切关只执行一次', async () => {
    let resolveGetProject: ((value: unknown) => void) | undefined
    const deferred = new Promise((resolve) => {
      resolveGetProject = resolve
    })
    mockGetProject.mockImplementation(() => deferred)
    renderPage()
    await waitReady()
    await openPanel()
    fireEvent.click(screen.getByTestId('u4-level-switch-l2'))
    await waitFor(() => expect(screen.getByTestId('u4-level-switch-l1')).toBeDisabled())
    expect(mockGetProject).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('u4-check-button')).toBeDisabled()
    // 切关进行中再点一次：守卫拦住，不再读作品、不再载入。
    fireEvent.click(screen.getByTestId('u4-level-switch-l2'))
    expect(mockGetProject).toHaveBeenCalledTimes(1)
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    resolveGetProject?.(bridgeResult(savedProject, savedBytes))
    await waitFor(() =>
      expect(screen.getByTestId('u4-level-title')).toHaveTextContent('第二关'),
    )
    expect(mockGetProject).toHaveBeenCalledTimes(1)
    expect(mockLoadProject).toHaveBeenCalledTimes(2)
    // 切关成功保存两次：当前关内容（persistLevel）+ 记 lastLevel
    // （persistLastLevel）。两处都是切关成功路径的既有行为，
    // 旧 switchLevel（8eb175e7）同样在成功后调 persistLastLevel。
    expect(mockSaveCourseDraft).toHaveBeenCalledTimes(2)
  })

  it('连续切关 l1→l2→l1：落在正确关卡，内容仍是已保存的作品', async () => {
    mockDraft = draftWith({ l1: savedBytes })
    mockWaitUntilValid.mockResolvedValue(bridgeResult(savedProject, savedBytes))
    mockJudge.mockReturnValue({
      passed: true,
      conclusion: '三种障碍都触发了',
      checks: [{ id: 'c1', layer: 'task', pass: true, label: '三种障碍', detail: '都触发了' }],
      observation: '真实运行',
    })
    renderPage()
    await waitReady()
    await openPanel()
    fireEvent.click(screen.getByTestId('u4-level-switch-l2'))
    await waitFor(() =>
      expect(screen.getByTestId('u4-level-title')).toHaveTextContent('第二关'),
    )
    fireEvent.click(screen.getByTestId('u4-level-switch-l1'))
    await waitFor(() =>
      expect(screen.getByTestId('u4-level-title')).toHaveTextContent('第一关'),
    )
    await waitFor(() =>
      expect(screen.getByTestId('u4-notice')).toHaveTextContent('已切到「第一关」'),
    )
    fireEvent.click(screen.getByTestId('u4-check-button'))
    await waitFor(() =>
      expect(screen.getByTestId('u4-conclusion')).toHaveTextContent('三种障碍都触发了'),
    )
    // 判定通过后 handleCheck 还会再调一次 persistLevel（记通过态）：
    // 结论先出现、保存后落库，本用例必须等这第 6 次写库完成再结束，
    // 否则该保存会泄漏到下一个用例，污染它的 mockSaveCourseDraft 计数
    // 与 mockDraft（2026-12-05 CI 失败 #5：下一用例断言保存未调用时
    // 收到了这笔 baseRevision 6 的调用）。两次切关各保存 2 次
    // （当前关 + 记 lastLevel）+ 检查 2 次（检查保存 + 通过后记通过）= 6 次。
    await waitFor(() => expect(mockSaveCourseDraft).toHaveBeenCalledTimes(6))
    expect(mockDraft?.levels.l1.archive).toBe(savedBytes)
  })

  /**
   * 收口整改项 2（ChatGPT 复审 HOLD）：导入、重置、检查、切关共用
   * 同步互斥锁；异步操作绑定发起时的关卡 ID；导入须看 persistLevel
   * 返回值，保存失败时不载入、不报成功、原存档与保护态都保留。
   */
  it('导入与切关并发：切关进行中导入不执行', async () => {
    mockDraft = draftWith({ l1: savedBytes })
    mockWaitUntilValid.mockResolvedValue(bridgeResult(savedProject, savedBytes))
    let resolveGetProject: ((value: unknown) => void) | undefined
    const deferred = new Promise((resolve) => {
      resolveGetProject = resolve
    })
    mockGetProject.mockImplementation(() => deferred)
    renderPage()
    await waitReady()
    await openPanel()
    fireEvent.click(screen.getByTestId('u4-level-switch-l2'))
    await waitFor(() => expect(mockGetProject).toHaveBeenCalledTimes(1))
    // 切关进行中导入：互斥锁拦住，不保存、不载入导入的文件。
    const importFile = new File([differentBytes], 'import.sb3', { type: 'application/octet-stream' })
    fireEvent.change(screen.getByTestId('u4-file-input'), { target: { files: [importFile] } })
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(mockSaveCourseDraft).not.toHaveBeenCalled()
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    expect(mockLoadProject.mock.calls[0][0].data).toBe(savedBytes)
    expect(screen.getByTestId('u4-notice')).not.toHaveTextContent('已导入')
    resolveGetProject?.(bridgeResult(savedProject, savedBytes))
    await waitFor(() =>
      expect(screen.getByTestId('u4-level-title')).toHaveTextContent('第二关'),
    )
    // 切关成功保存两次（当前关 + 记 lastLevel），导入全程没写过库。
    expect(mockSaveCourseDraft).toHaveBeenCalledTimes(2)
    expect(mockLoadProject).toHaveBeenCalledTimes(2)
    // toContain 对 ArrayBuffer 按引用比较：字节相同的新副本也不会命中，改按字节摘要比对。
    expect(mockLoadProject.mock.calls.map((call) => bytesHash(call[0].data))).not.toContain(bytesHash(differentBytes))
    expect(mockDraft?.levels.l1.archive).toBe(savedBytes)
  })

  it('导入与切关并发：导入进行中切关不执行，锁释放后切关恢复', async () => {
    mockDraft = draftWith({ l1: savedBytes })
    mockWaitUntilValid.mockResolvedValue(bridgeResult(savedProject, savedBytes))
    let resolveSave: ((value: number) => void) | undefined
    const deferredSave = new Promise<number>((resolve) => {
      resolveSave = resolve
    })
    mockSaveCourseDraft.mockImplementationOnce(() => deferredSave)
    renderPage()
    await waitReady()
    await openPanel()
    const importFile = new File([differentBytes], 'import.sb3', { type: 'application/octet-stream' })
    fireEvent.change(screen.getByTestId('u4-file-input'), { target: { files: [importFile] } })
    // 导入已走到保存（写库挂起），此时点切关：互斥锁拦住，不读作品。
    await waitFor(() => expect(mockSaveCourseDraft).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByTestId('u4-level-switch-l2'))
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(mockGetProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('u4-level-title')).toHaveTextContent('第一关')
    resolveSave?.(2)
    await waitFor(() =>
      expect(screen.getByTestId('u4-notice')).toHaveTextContent('已导入 import.sb3'),
    )
    // toContain 对 ArrayBuffer 按引用比较；importFile 经 file.arrayBuffer() 拿到的是新副本，
    // 与 differentBytes 不是同一对象、字节相同也不会命中。按字节摘要比对，确认导入的作品确实被载入。
    expect(mockLoadProject.mock.calls.map((call) => bytesHash(call[0].data))).toContain(bytesHash(differentBytes))
    // 锁已释放：再点切关能正常执行。
    fireEvent.click(screen.getByTestId('u4-level-switch-l2'))
    await waitFor(() =>
      expect(screen.getByTestId('u4-level-title')).toHaveTextContent('第二关'),
    )
  })

  it('导入保存失败：不载入、不报成功、原存档字节不变', async () => {
    mockDraft = draftWith({ l1: savedBytes })
    const archiveBefore = bytesHash(savedBytes)
    mockWaitUntilValid.mockResolvedValue(bridgeResult(savedProject, savedBytes))
    mockSaveCourseDraft.mockRejectedValue(new Error('写库失败'))
    renderPage()
    await waitReady()
    await openPanel()
    const importFile = new File([differentBytes], 'import.sb3', { type: 'application/octet-stream' })
    fireEvent.change(screen.getByTestId('u4-file-input'), { target: { files: [importFile] } })
    await waitFor(() =>
      expect(screen.getByTestId('u4-notice')).toHaveTextContent('导入失败'),
    )
    expect(screen.getByTestId('u4-notice')).not.toHaveTextContent('已导入')
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent('未能保存')
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    // toContain 对 ArrayBuffer 按引用比较：字节相同的新副本也不会命中，改按字节摘要比对。
    expect(mockLoadProject.mock.calls.map((call) => bytesHash(call[0].data))).not.toContain(bytesHash(differentBytes))
    expect(mockDraft?.levels.l1.archive).toBe(savedBytes)
    expect(bytesHash(mockDraft?.levels.l1.archive as ArrayBuffer)).toBe(archiveBefore)
  })

  it('导入保存失败且本关处在回退态：回退保护态保留，随后检查仍被拦截', async () => {
    // loadWithBridge 对损坏存档重试 30 次（每次约 400 毫秒），本用例约 12 秒。
    mockDraft = draftWith({ l1: savedBytes })
    const archiveBefore = bytesHash(savedBytes)
    mockLoadProject.mockImplementation(async ({ data }: { data: ArrayBuffer }) => {
      if (data === savedBytes) throw new Error('损坏的存档')
      return []
    })
    renderPage()
    await openPanel()
    await waitFor(
      () => expect(screen.getByTestId('u4-notice')).toHaveTextContent('本地草稿载入失败'),
      { timeout: 30_000 },
    )
    await waitReady()
    mockSaveCourseDraft.mockRejectedValue(new Error('写库失败'))
    const importFile = new File([differentBytes], 'import.sb3', { type: 'application/octet-stream' })
    fireEvent.change(screen.getByTestId('u4-file-input'), { target: { files: [importFile] } })
    await waitFor(() =>
      expect(screen.getByTestId('u4-notice')).toHaveTextContent('导入失败'),
    )
    // toContain 对 ArrayBuffer 按引用比较：字节相同的新副本也不会命中，改按字节摘要比对。
    expect(mockLoadProject.mock.calls.map((call) => bytesHash(call[0].data))).not.toContain(bytesHash(differentBytes))
    expect(mockDraft?.levels.l1.archive).toBe(savedBytes)
    expect(bytesHash(mockDraft?.levels.l1.archive as ArrayBuffer)).toBe(archiveBefore)
    // 回退保护态还在：随后检查仍被守卫拦截，不会再调写库。
    mockGetProject.mockResolvedValue(bridgeResult(editedFallbackProject, editedFallbackBytes))
    fireEvent.click(screen.getByTestId('u4-check-button'))
    await waitFor(() =>
      expect(screen.getByTestId('u4-notice')).toHaveTextContent(
        '检查完成了，但这一版作品没能保存到本机',
      ),
    )
    expect(mockSaveCourseDraft).toHaveBeenCalledTimes(1)
  }, 60_000)

  it('导入保存成功但载入失败：进 fail-closed，检查/切关被拦截，已导入存档字节不变', async () => {
    mockDraft = draftWith({ l1: savedBytes })
    mockWaitUntilValid.mockResolvedValue(bridgeResult(savedProject, savedBytes))
    // 载入导入文件时抛错：按字节内容识别导入调用（importFile 经
    // file.arrayBuffer() 拿到的是新副本，不能按引用比 differentBytes）；
    // 初始载入 savedBytes 正常通过。
    mockLoadProject.mockImplementation(async ({ data }: { data: ArrayBuffer }) => {
      if (bytesHash(data) === bytesHash(differentBytes)) throw new Error('载入失败')
      return []
    })
    renderPage()
    await waitReady()
    await openPanel()
    const importFile = new File([differentBytes], 'import.sb3', { type: 'application/octet-stream' })
    fireEvent.change(screen.getByTestId('u4-file-input'), { target: { files: [importFile] } })
    await waitFor(() =>
      expect(screen.getByTestId('u4-notice')).toHaveTextContent('载入编辑器失败'),
    )
    expect(screen.getByTestId('u4-notice')).toHaveTextContent('刷新页面重试')
    // 保存已成功（只 1 次写库），载入只尝试了 1 次（importFile 直接调
    // client.loadProject，不走 loadWithBridge 的 30 次重试）。
    expect(mockSaveCourseDraft).toHaveBeenCalledTimes(1)
    expect(mockLoadProject).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent('已保存到本机')
    // 已导入的存档在库里，字节与导入文件内容一致、未被旧内容覆盖。
    expect(mockDraft?.levels.l1.archive).not.toBe(savedBytes)
    expect(bytesHash(mockDraft?.levels.l1.archive as ArrayBuffer)).toBe(bytesHash(differentBytes))
    // fail-closed：检查与切关按钮都禁用；即使点检查，入口守卫也拦住，
    // 不读作品、不再写库，存档字节仍不变。
    expect(screen.getByTestId('u4-check-button')).toBeDisabled()
    expect(screen.getByTestId('u4-level-switch-l2')).toBeDisabled()
    fireEvent.click(screen.getByTestId('u4-check-button'))
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(mockGetProject).not.toHaveBeenCalled()
    expect(mockSaveCourseDraft).toHaveBeenCalledTimes(1)
    expect(bytesHash(mockDraft?.levels.l1.archive as ArrayBuffer)).toBe(bytesHash(differentBytes))
  })
})
