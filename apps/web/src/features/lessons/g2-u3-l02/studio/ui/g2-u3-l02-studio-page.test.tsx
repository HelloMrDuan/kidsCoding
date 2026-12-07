/**
 * OPS-042《接住掉落水果》全屏课堂页测试。
 *
 * 覆盖：
 * 1. 外壳唯一性：StudioShell 唯一外壳、顶栏有关卡开关与检查入口、
 *    关卡面板默认收起、文件菜单只露真实能力。
 * 2. 恢复：无保存作品时载入第一关初始作品；有保存作品时载入它
 *    并回到“已保存”（绑定恢复作品）；恢复校验失败（共享
 *    validateRestoredProject 内容对不上）时不设已保存、不放行
 *    检查、不载入初始作品（OPS-081）；同名角色脚本不同也会被
 *    拦住（名集合校验会漏过）。
 * 3. 检查全流程：桥接直读 → 保存 → 真实运行轨迹（此处替身）→
 *    judge.ts 三层判定在面板呈现；第一关含预测对照。
 * 4. 保存真实性：保存失败时顶栏显示“未能保存”，判定结果仍在。
 * 5. 切关：先保存当前关，再载入目标关的初始作品；切关恢复失败
 *    （内容对不上或载入抛错）时留在当前关、不置已保存、检查
 *    保持禁用（先校验后切关，restoreFailed 门禁，OPS-081）。
 * 6. 导入异常分支：保存失败时不载入文件、不显示“已导入”，原作
 *    品未动；保存成功但载入失败时进 fail-closed，提示刷新恢复
 *    已导入的作品。
 * 7. 四操作互斥锁：导入、重置、检查、切关共用一把同步锁，导入
 *    进行中切关不执行，锁释放后切关恢复。
 * 8. 用户隔离与读取区分（#629 HOLD 两项，L03 同款）：身份未确
 *    认时不读任何存档；读存档异常进 fail-closed，不载入初始
 *    作品、不放行保存；账号锁住/中途切换不重读新账号存档。
 * 9. 历史作品安全恢复（#637 HOLD）：只列清单不自动认领，认领
 *    要点两次确认，目标已有作品时拒绝，认领当前关载入编辑器
 *    并校验；增量复审定向整改：写库成功后载入/校验抛错进
 *    fail-closed 锁（不覆盖已恢复作品），登录账号看不到旧作
 *    品入口（legacy-draft-claim.ts 共享原则）。
 *
 * 真实 VM 运行本身由 studio-core.test.ts 在真实 scratch-vm 上
 * 验证（五案），这里替身 runProjectTrace 只为驱动页面状态机，
 * 不冒充 VM 证据。
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { LESSON_DRAFT_OWNER_STORAGE_KEY } from '@/features/lessons/scoped-draft-key'

const mockWaitUntilNonEmpty = vi.fn()
const mockWaitUntilValid = vi.fn()
const mockLoadProject = vi.fn()
const mockGetProject = vi.fn()
const mockStart = vi.fn()
const mockDispose = vi.fn()
const mockLoadLastLevel = vi.fn()
const mockLoadLevelProject = vi.fn()
const mockSaveLevelProject = vi.fn()
const mockSaveLastLevel = vi.fn()
const mockListLegacyLevelArchives = vi.fn()
const mockLoadLegacyLevelProject = vi.fn()
const mockClaimLegacyLevelProject = vi.fn()
const mockRunTrace = vi.fn()
const mockOwner = vi.fn()
const mockOwnerLocked = vi.fn()

vi.mock('@/features/lessons/dance-show/gui-bridge', () => ({
  BRIDGE_MAX_PAYLOAD_BYTES: 5 * 1024 * 1024,
  ScratchBridgeClient: class MockBridgeClient {
    start = mockStart
    dispose = mockDispose
    waitUntilProjectNonEmpty = mockWaitUntilNonEmpty
    waitUntilProjectValid = mockWaitUntilValid
    loadProject = mockLoadProject
    getProject = mockGetProject
  },
}))

vi.mock('@/features/lessons/dance-show/evaluate-project', async () => {
  const actual = await vi.importActual<
    typeof import('@/features/lessons/dance-show/evaluate-project')
  >('@/features/lessons/dance-show/evaluate-project')
  return {
    ...actual,
    parseSb3: vi.fn(async () => minimalProject()),
    parseSb3File: vi.fn(async () => minimalProject()),
  }
})

vi.mock('../project-store', () => ({
  loadLastLevel: mockLoadLastLevel,
  loadLevelProject: mockLoadLevelProject,
  saveLevelProject: mockSaveLevelProject,
  saveLastLevel: mockSaveLastLevel,
  listLegacyLevelArchives: mockListLegacyLevelArchives,
  loadLegacyLevelProject: mockLoadLegacyLevelProject,
  claimLegacyLevelProject: mockClaimLegacyLevelProject,
}))

vi.mock('../run-trace', () => ({
  runProjectTrace: mockRunTrace,
}))

vi.mock('@/features/lessons/use-resolved-draft-owner', () => ({
  useResolvedDraftOwner: () => mockOwner(),
}))

vi.mock('@/features/lessons/use-draft-owner-lock', () => ({
  useDraftOwnerLock: () => mockOwnerLocked(),
}))

process.env.NEXT_PUBLIC_SCRATCH_GUI_URL =
  'https://gui.example.com/bridge-host.html'

const { default: G2U3L02StudioPage } = await import(
  '@/features/lessons/g2-u3-l02/studio/ui/g2-u3-l02-studio-page'
)

function minimalProject() {
  return {
    targets: [
      { isStage: true, name: 'Stage', costumes: [], sounds: [], blocks: {} },
      { isStage: false, name: '篮子', costumes: [], sounds: [], blocks: {} },
      { isStage: false, name: '水果', costumes: [], sounds: [], blocks: {} },
    ],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any
}

function bridgeProject() {
  return {
    project: minimalProject(),
    projectJson: '{}',
    sb3: new ArrayBuffer(16),
    byteLength: 16,
  }
}

function bridgeProjectWith(project: unknown) {
  return {
    project,
    projectJson: '{}',
    sb3: new ArrayBuffer(16),
    byteLength: 16,
  }
}

/** 同名角色但脚本不同：篮子角色多一块“移动 10 步”积木（共享校验须拦住，名集合校验会漏过）。 */
function projectWithExtraBlock() {
  const project = minimalProject()
  const basket = project.targets[1]
  basket.blocks = {
    b1: {
      opcode: 'motion_movesteps',
      next: null,
      parent: null,
      inputs: { STEPS: [1, [4, '10']] },
      fields: {},
      shadow: false,
      topLevel: true,
      x: 0,
      y: 0,
    },
  }
  return project
}

/** 第一关演示程序的真实轨迹形状：篮子到 40，循环内移动 2 次。 */
function exploreTrace() {
  return {
    levelId: 'explore',
    runId: 1,
    fingerprint: 'x',
    endedBy: 'landed' as const,
    framesRun: 30,
    start: { basketX: 0, fruitX: 100 },
    landing: { frame: 28, basketX: 40, fruitX: 100, fruitY: -140 },
    basketMoves: [
      { frame: 1, dx: 20, inLoop: true },
      { frame: 2, dx: 20, inLoop: true },
    ],
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  mockWaitUntilNonEmpty.mockResolvedValue(undefined)
  mockWaitUntilValid.mockResolvedValue(bridgeProject())
  mockLoadProject.mockResolvedValue([])
  mockGetProject.mockResolvedValue(bridgeProject())
  mockLoadLastLevel.mockResolvedValue(null)
  mockLoadLevelProject.mockResolvedValue(null)
  mockOwner.mockReturnValue('guest:test-a')
  mockOwnerLocked.mockReturnValue(false)
  mockSaveLevelProject.mockImplementation(
    async (_owner: string, _level: string, bytes: ArrayBuffer) => ({
      bytes,
      savedAt: new Date('2026-11-17T10:30:00').getTime(),
    }),
  )
  mockSaveLastLevel.mockResolvedValue(undefined)
  mockRunTrace.mockResolvedValue(exploreTrace())
  mockListLegacyLevelArchives.mockResolvedValue([])
  mockLoadLegacyLevelProject.mockResolvedValue(null)
  mockClaimLegacyLevelProject.mockImplementation(async () => ({
    bytes: new ArrayBuffer(32),
    savedAt: new Date('2026-11-10T09:00:00').getTime(),
  }))
})

describe('G2U3L02StudioPage (OPS-042)', () => {
  it('渲染在 StudioShell 里：顶栏关卡/检查入口、面板默认收起、文件菜单只露真实能力', async () => {
    mockWaitUntilNonEmpty.mockReturnValue(new Promise(() => {}))
    render(<G2U3L02StudioPage />)

    expect(screen.getByTestId('studio-shell')).toBeInTheDocument()
    expect(screen.getByTestId('studio-title')).toHaveTextContent(
      '接住掉落水果',
    )
    expect(screen.getByTestId('l02-levels-toggle')).toBeInTheDocument()
    const check = screen.getByTestId('l02-check-button')
    expect(check).toBeInTheDocument()
    expect(check).toBeDisabled()
    expect(screen.queryByTestId('l02-guide')).not.toBeInTheDocument()
    expect(screen.getByTestId('l02-gui-iframe')).toHaveAttribute(
      'src',
      'https://gui.example.com/bridge-host.html',
    )
    fireEvent.click(screen.getByTestId('studio-file-menu-button'))
    expect(screen.getByTestId('studio-file-save')).toBeInTheDocument()
    expect(screen.getByTestId('studio-file-import')).toBeInTheDocument()
    expect(screen.getByTestId('studio-file-reset')).toBeInTheDocument()
    expect(screen.queryByTestId('studio-file-new')).not.toBeInTheDocument()
    expect(screen.queryByTestId('studio-file-export')).not.toBeInTheDocument()
  })

  it('无保存作品时载入第一关初始作品并启用检查', async () => {
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    const arg = mockLoadProject.mock.calls[0][0]
    expect(arg.format).toBe('sb3')
    expect(arg.data).toBeInstanceOf(ArrayBuffer)
    expect(arg.data.byteLength).toBeGreaterThan(1000)
  })

  it('有保存作品时恢复它并回到已保存', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLastLevel.mockResolvedValue('solve')
    mockLoadLevelProject.mockResolvedValue({
      bytes,
      savedAt: new Date('2026-11-17T09:00:00').getTime(),
    })
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    const arg = mockLoadProject.mock.calls[0][0]
    expect(arg.data).toBe(bytes)
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '已保存到本机',
    )
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '最后保存',
    )
  })

  it('初始恢复失败：角色名对不上时不设已保存、不放行检查、不载入初始作品', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLastLevel.mockResolvedValue('solve')
    mockLoadLevelProject.mockResolvedValue({
      bytes,
      savedAt: new Date('2026-11-17T09:00:00').getTime(),
    })
    // 编辑器里载入的工程角色名与存档不一致（水果被改名）。
    mockWaitUntilValid.mockResolvedValue({
      project: {
        targets: [
          { isStage: true, name: 'Stage', costumes: [], sounds: [], blocks: {} },
          { isStage: false, name: '篮子', costumes: [], sounds: [], blocks: {} },
          { isStage: false, name: '苹果', costumes: [], sounds: [], blocks: {} },
        ],
      },
      projectJson: '{}',
      sb3: new ArrayBuffer(16),
      byteLength: 16,
    })
    render(<G2U3L02StudioPage />)
    // 恢复校验在 setup 里完成：等桥接校验走完，再打开面板看提示
    //（提示只在面板里渲染）。
    await waitFor(() => expect(mockWaitUntilValid).toHaveBeenCalled())
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent('恢复失败'),
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '没有载入初始作品',
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '编辑器里的作品与你保存的不一致',
    )
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-chip')).not.toHaveTextContent(
      '已保存到本机',
    )
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
    // 只载入了一次存档，没有退回初始作品再载入一次。
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
  })

  it('恢复校验失败：同名角色脚本不同时共享校验拦住（名集合校验会漏过）', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLastLevel.mockResolvedValue('solve')
    mockLoadLevelProject.mockResolvedValue({
      bytes,
      savedAt: new Date('2026-11-17T09:00:00').getTime(),
    })
    // 编辑器里的作品与已保存的同名（Stage/篮子/水果），但篮子角色多了一块积木。
    mockWaitUntilValid.mockResolvedValue(
      bridgeProjectWith(projectWithExtraBlock()),
    )
    render(<G2U3L02StudioPage />)
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent('恢复失败'),
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent('积木不一样')
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '已保存的作品还在库里',
    )
    // 只载入过一次（存档那次），没有退回初始作品。
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-chip')).not.toHaveTextContent(
      '已保存到本机',
    )
  })

  it('检查全流程：三层判定呈现，第一关含预测对照', async () => {
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    fireEvent.change(screen.getByTestId('l02-prediction-x'), {
      target: { value: '40' },
    })
    fireEvent.click(screen.getByTestId('l02-prediction-接不住'))
    fireEvent.click(screen.getByTestId('l02-check-button'))

    await waitFor(() =>
      expect(screen.getByTestId('l02-result')).toBeInTheDocument(),
    )
    expect(mockGetProject).toHaveBeenCalled()
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(mockRunTrace).toHaveBeenCalled()
    expect(screen.getByTestId('l02-layer-stage')).toHaveTextContent('✗')
    expect(screen.getByTestId('l02-layer-task')).toHaveTextContent('✗')
    expect(screen.getByTestId('l02-layer-knowledge')).toHaveTextContent('✓')
    expect(screen.getByTestId('l02-prediction-compare')).toHaveTextContent(
      '篮子停在 x=40',
    )
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '已保存到本机',
    )
  })

  it('保存失败：顶栏显示未能保存，判定结果仍呈现', async () => {
    mockSaveLevelProject.mockRejectedValue(new Error('配额不足'))
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    fireEvent.click(screen.getByTestId('l02-check-button'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-result')).toBeInTheDocument(),
    )
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '未能保存',
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '没能保存到本机',
    )
  })

  it('切关：先保存当前关，再载入目标关初始作品', async () => {
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    fireEvent.click(screen.getByTestId('l02-level-switch-solve'))
    await waitFor(() =>
      expect(
        screen.getByTestId('l02-level-current-solve'),
      ).toBeInTheDocument(),
    )
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    // 载入目标关作品在切关状态更新之后异步完成，等它真正发生再断言。
    await waitFor(() => expect(mockLoadProject).toHaveBeenCalledTimes(2))
    expect(mockSaveLastLevel).toHaveBeenCalledWith('guest:test-a', 'solve')
  })

  it('切关恢复失败：目标关存档与编辑器名集合对不上时留在当前关、不置已保存、检查保持禁用', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLevelProject.mockImplementation(async (_owner: string, level: string) =>
      level === 'solve'
        ? { bytes, savedAt: new Date('2026-11-17T09:00:00').getTime() }
        : null,
    )
    // 切关校验时编辑器里是另一份作品（水果被改名）。
    mockWaitUntilValid.mockResolvedValueOnce({
      project: {
        targets: [
          { isStage: true, name: 'Stage', costumes: [], sounds: [], blocks: {} },
          { isStage: false, name: '篮子', costumes: [], sounds: [], blocks: {} },
          { isStage: false, name: '苹果', costumes: [], sounds: [], blocks: {} },
        ],
      },
      projectJson: '{}',
      sb3: new ArrayBuffer(16),
      byteLength: 16,
    })
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    fireEvent.click(screen.getByTestId('l02-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent('恢复失败'),
    )
    // 先校验后切关：面板仍显示当前关，目标关未切入。
    expect(
      screen.getByTestId('l02-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l02-level-current-solve'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '没有载入初始作品',
    )
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-chip')).not.toHaveTextContent(
      '已保存到本机',
    )
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
    // 当前关已存好才走到校验；失败后不记目标关为上次关卡，
    // 目标关作品也未被检查写回。
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(mockSaveLevelProject).not.toHaveBeenCalledWith(
      'guest:test-a',
      'solve',
      expect.any(ArrayBuffer),
    )
    expect(mockSaveLastLevel).not.toHaveBeenCalledWith('guest:test-a', 'solve')
    // 只载入过两次（初始作品 + 目标关存档），没有退回初始作品。
    expect(mockLoadProject).toHaveBeenCalledTimes(2)
    expect(mockLoadProject.mock.calls[1][0].data).toBe(bytes)
  })

  it('切关载入抛错：锁住检查、不置已保存、留在当前关', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLevelProject.mockImplementation(async (_owner: string, level: string) =>
      level === 'solve'
        ? { bytes, savedAt: new Date('2026-11-17T09:00:00').getTime() }
        : null,
    )
    // 目标关存档载入时桥接抛错（初始作品载入正常）。
    mockLoadProject.mockImplementation(async (arg: { data: ArrayBuffer }) => {
      if (arg.data === bytes) throw new Error('桥接超时')
      return []
    })
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    fireEvent.click(screen.getByTestId('l02-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent(
        '切关时载入作品失败',
      ),
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '还留在上一关，请刷新页面重试',
    )
    // 先校验后切关：抛错时还没切关，面板仍显示当前关。
    expect(
      screen.getByTestId('l02-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l02-level-current-solve'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-chip')).not.toHaveTextContent(
      '已保存到本机',
    )
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(mockSaveLevelProject).not.toHaveBeenCalledWith(
      'guest:test-a',
      'solve',
      expect.any(ArrayBuffer),
    )
    expect(mockSaveLastLevel).not.toHaveBeenCalledWith('guest:test-a', 'solve')
  })

  it('导入：保存失败时不载入文件、不显示“已导入”，原作品未动', async () => {
    mockSaveLevelProject.mockRejectedValue(new Error('配额不足'))
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    const file = new File([new ArrayBuffer(16)], 'import.sb3', {
      type: 'application/octet-stream',
    })
    fireEvent.change(screen.getByTestId('l02-file-input'), {
      target: { files: [file] },
    })
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent('导入失败'),
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '这一版没能保存到本机，原作品未动',
    )
    expect(screen.getByTestId('l02-notice')).not.toHaveTextContent('已导入')
    // 只载入过一次（初始作品），导入的文件没有被载入。
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('l02-check-button')).not.toBeDisabled()
  })

  it('导入：保存成功但载入失败时进入 fail-closed，提示刷新恢复已导入的作品', async () => {
    let loads = 0
    mockLoadProject.mockImplementation(async () => {
      loads += 1
      if (loads > 1) throw new Error('桥接超时')
      return []
    })
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    const file = new File([new ArrayBuffer(64)], 'import.sb3', {
      type: 'application/octet-stream',
    })
    fireEvent.change(screen.getByTestId('l02-file-input'), {
      target: { files: [file] },
    })
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent(
        '导入的文件已保存到本机，但载入编辑器失败',
      ),
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '请刷新页面重试，刷新后会载入已导入的这一版',
    )
    // 已导入存档只写过一次（导入那次），之后检查/切关都被拦住，不会再写。
    expect(mockSaveLevelProject).toHaveBeenCalledTimes(1)
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
  })

  it('导入与切关并发：导入进行中切关不执行，锁释放后切关恢复', async () => {
    let releaseImport: (() => void) | null = null
    mockLoadProject.mockImplementation(async (arg: { data: ArrayBuffer }) => {
      if (arg.data.byteLength === 64) {
        await new Promise<void>((resolve) => {
          releaseImport = resolve
        })
      }
      return []
    })
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    const file = new File([new ArrayBuffer(64)], 'import.sb3', {
      type: 'application/octet-stream',
    })
    fireEvent.change(screen.getByTestId('l02-file-input'), {
      target: { files: [file] },
    })
    // 等导入进入载入等待（保存已发生，载入被挂起）。
    await waitFor(() => expect(mockSaveLevelProject).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByTestId('l02-level-switch-solve'))
    // 切关被互斥锁拦住：没有为切关保存当前关，也没有切过去。
    expect(mockSaveLevelProject).toHaveBeenCalledTimes(1)
    expect(
      screen.getByTestId('l02-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l02-level-current-solve'),
    ).not.toBeInTheDocument()
    // 放行导入，导入完成后再切关，恢复正常。
    releaseImport?.()
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent('已导入'),
    )
    fireEvent.click(screen.getByTestId('l02-level-switch-solve'))
    await waitFor(() =>
      expect(
        screen.getByTestId('l02-level-current-solve'),
      ).toBeInTheDocument(),
    )
  })

  it('身份未确认时不读任何存档，检查保持禁用（HOLD 收口 1）', async () => {
    mockOwner.mockReturnValue(null)
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '正在确认身份',
      ),
    )
    expect(mockLoadLastLevel).not.toHaveBeenCalled()
    expect(mockLoadLevelProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
  })

  it('初始化读取异常进 fail-closed：不载入初始作品、不放行保存（HOLD 收口 2）', async () => {
    mockLoadLevelProject.mockRejectedValue(
      new Error('本机存档损坏，无法读取'),
    )
    render(<G2U3L02StudioPage />)
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent(
        '读不到已保存的作品',
      ),
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '没有载入初始作品',
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '已保存的作品还在库里',
    )
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
    // 没有载入初始作品：loadProject 一次都没调。
    expect(mockLoadProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
  })

  it('切关读取异常进 fail-closed：留在当前关、不记上次关卡（HOLD 收口 2）', async () => {
    mockLoadLevelProject.mockImplementation(
      async (_owner: string, level: string) => {
        if (level === 'solve') {
          throw new Error('本机存档损坏，无法读取')
        }
        return null
      },
    )
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    fireEvent.click(screen.getByTestId('l02-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent(
        '切关时载入作品失败',
      ),
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '还留在上一关，请刷新页面重试',
    )
    expect(
      screen.getByTestId('l02-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l02-level-current-solve'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
    expect(mockSaveLastLevel).not.toHaveBeenCalledWith(
      'guest:test-a',
      'solve',
    )
    // 只载入过一次（初始作品），目标关存档读失败后没有退回初始作品。
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
  })

  it('切关时身份未确认进 fail-closed：留在当前关、不读存档（HOLD 收口 1）', async () => {
    const { rerender } = render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    // 恢复已完成，清掉恢复期的调用，只看切关这次。
    mockGetProject.mockClear()
    mockLoadLastLevel.mockClear()
    mockLoadLevelProject.mockClear()
    mockSaveLevelProject.mockClear()
    mockSaveLastLevel.mockClear()
    mockOwner.mockReturnValue(null)
    rerender(<G2U3L02StudioPage />)
    // 身份未确认，顶栏如实显示正在确认身份。
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '正在确认身份',
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    fireEvent.click(screen.getByTestId('l02-level-switch-solve'))
    // 入口守卫直接拦住：还没读当前作品就返回，不会走到“保存失败”。
    expect(mockGetProject).not.toHaveBeenCalled()
    // 留在当前关：不读目标关存档、不记上次关卡、不写库。
    expect(
      screen.getByTestId('l02-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l02-level-current-solve'),
    ).not.toBeInTheDocument()
    expect(mockLoadLevelProject).not.toHaveBeenCalled()
    expect(mockLoadLastLevel).not.toHaveBeenCalled()
    expect(mockSaveLastLevel).not.toHaveBeenCalled()
    expect(mockSaveLevelProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l02-notice')).not.toHaveTextContent(
      '没能保存到本机',
    )
  })

  it('账号锁住时检查禁用、保存入口被拦住（HOLD 收口 1）', async () => {
    mockOwnerLocked.mockReturnValue(true)
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '课堂草稿已锁定',
      ),
    )
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
    // 即使点下去，四操作入口也拦住：不读 GUI、不写库。
    fireEvent.click(screen.getByTestId('l02-check-button'))
    expect(mockGetProject).not.toHaveBeenCalled()
    expect(mockSaveLevelProject).not.toHaveBeenCalled()
  })

  it('账号中途切换不重读新账号存档（HOLD 收口 1）', async () => {
    const { rerender } = render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    mockLoadLastLevel.mockClear()
    mockLoadLevelProject.mockClear()
    mockOwner.mockReturnValue('guest:family-b')
    mockOwnerLocked.mockReturnValue(true)
    rerender(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '课堂草稿已锁定',
      ),
    )
    // 恢复已做过一次，不重读 B 的存档。
    expect(mockLoadLastLevel).not.toHaveBeenCalled()
    expect(mockLoadLevelProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
  })
})

describe('G2U3L02StudioPage 旧单键存档安全恢复（#637 HOLD）', () => {
  beforeEach(() => {
    // 归属戳只活在 localStorage 里：上一个用例盖的戳不能挡住下一个
    // 用例的另一个访客（jsdom 下 window/localStorage 真实存在）。
    window.localStorage.removeItem(LESSON_DRAFT_OWNER_STORAGE_KEY)
  })

  async function openPanelReady() {
    render(<G2U3L02StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l02-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
  }

  it('无旧存档：提示没有找到，不列出任何关', async () => {
    await openPanelReady()
    fireEvent.click(screen.getByTestId('l02-legacy-recover'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent(
        '没有找到旧版存档',
      ),
    )
    expect(mockListLegacyLevelArchives).toHaveBeenCalledWith('guest:test-a')
    expect(screen.getByTestId('l02-legacy-empty')).toBeInTheDocument()
    expect(screen.queryByTestId('l02-legacy-list')).not.toBeInTheDocument()
  })

  it('列出旧存档：导出只下载不认领', async () => {
    mockListLegacyLevelArchives.mockResolvedValue([
      { levelId: 'solve', savedAt: new Date('2026-11-10T09:00:00').getTime() },
    ])
    const legacyBytes = new ArrayBuffer(32)
    mockLoadLegacyLevelProject.mockResolvedValue({
      bytes: legacyBytes,
      savedAt: new Date('2026-11-10T09:00:00').getTime(),
    })

    await openPanelReady()
    fireEvent.click(screen.getByTestId('l02-legacy-recover'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-legacy-list')).toBeInTheDocument(),
    )
    expect(screen.getByTestId('l02-legacy-list')).toHaveTextContent(
      '自己搭程序',
    )
    // 导出才需要 Blob URL：此时再替身 URL，避免影响渲染路径。
    const createObjectURL = vi.fn(() => 'blob:fake')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})
    fireEvent.click(screen.getByTestId('l02-legacy-export-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent('已下载'),
    )
    expect(mockLoadLegacyLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'solve',
    )
    // 只导出：没有认领、不写库。
    expect(mockClaimLegacyLevelProject).not.toHaveBeenCalled()
    expect(mockSaveLevelProject).not.toHaveBeenCalled()
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '没有改动本机存档，也没有认领到当前账号',
    )
    clickSpy.mockRestore()
    vi.unstubAllGlobals()
  })

  it('恢复需点两次确认：第一次只预备，第二次才认领', async () => {
    mockListLegacyLevelArchives.mockResolvedValue([
      { levelId: 'solve', savedAt: new Date('2026-11-10T09:00:00').getTime() },
    ])
    await openPanelReady()
    fireEvent.click(screen.getByTestId('l02-legacy-recover'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-legacy-list')).toBeInTheDocument(),
    )
    // 第一次点：只预备，不认领。
    fireEvent.click(screen.getByTestId('l02-legacy-claim-solve'))
    expect(mockClaimLegacyLevelProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l02-legacy-claim-solve')).toHaveTextContent(
      '确认恢复到我的账号',
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '再点一次同一按钮确认',
    )
    // 第二次点：真正认领，非当前关只写库、不载入编辑器。
    fireEvent.click(screen.getByTestId('l02-legacy-claim-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent(
        '已把「自己搭程序」的旧作品恢复到你的账号',
      ),
    )
    expect(mockClaimLegacyLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'solve',
    )
    expect(mockClaimLegacyLevelProject).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '切到那一关就能看到它',
    )
    // 认领过的关从清单里消失（旧记录本身还在库里，store 层已验）。
    expect(
      screen.queryByTestId('l02-legacy-claim-solve'),
    ).not.toBeInTheDocument()
  })

  it('认领被拒：目标关已有保存作品时不覆盖、不载入编辑器', async () => {
    mockListLegacyLevelArchives.mockResolvedValue([
      { levelId: 'solve', savedAt: new Date('2026-11-10T09:00:00').getTime() },
    ])
    mockClaimLegacyLevelProject.mockRejectedValue(
      new Error('这一关已有保存的作品，旧存档没有覆盖它'),
    )
    await openPanelReady()
    fireEvent.click(screen.getByTestId('l02-legacy-recover'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-legacy-list')).toBeInTheDocument(),
    )
    fireEvent.click(screen.getByTestId('l02-legacy-claim-solve'))
    fireEvent.click(screen.getByTestId('l02-legacy-claim-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent(
        '恢复旧作品失败',
      ),
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '这一关已有保存的作品，旧存档没有覆盖它',
    )
    // 拒绝后没有写库、没有载入编辑器（只载入过一次初始作品）。
    expect(mockSaveLevelProject).not.toHaveBeenCalled()
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
  })

  it('认领当前关：载入编辑器并校验，恢复完成才置已保存', async () => {
    const legacyBytes = new ArrayBuffer(32)
    mockListLegacyLevelArchives.mockResolvedValue([
      { levelId: 'explore', savedAt: new Date('2026-11-10T09:00:00').getTime() },
    ])
    mockClaimLegacyLevelProject.mockResolvedValue({
      bytes: legacyBytes,
      savedAt: new Date('2026-11-10T09:00:00').getTime(),
    })
    await openPanelReady()
    fireEvent.click(screen.getByTestId('l02-legacy-recover'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-legacy-list')).toBeInTheDocument(),
    )
    fireEvent.click(screen.getByTestId('l02-legacy-claim-explore'))
    fireEvent.click(screen.getByTestId('l02-legacy-claim-explore'))
    // 第二次载入是认领的旧作品（第一次是初始作品）。
    await waitFor(() => expect(mockLoadProject).toHaveBeenCalledTimes(2))
    expect(mockLoadProject.mock.calls[1][0].data).toBe(legacyBytes)
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '编辑器里现在就是它',
    )
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '已保存到本机',
    )
  })

  it('认领当前关：写库成功后载入编辑器抛错，进 fail-closed 锁、不覆盖已恢复作品', async () => {
    const legacyBytes = new ArrayBuffer(32)
    mockListLegacyLevelArchives.mockResolvedValue([
      { levelId: 'explore', savedAt: new Date('2026-11-10T09:00:00').getTime() },
    ])
    mockClaimLegacyLevelProject.mockResolvedValue({
      bytes: legacyBytes,
      savedAt: new Date('2026-11-10T09:00:00').getTime(),
    })
    // 初始作品载入成功，认领的旧作品载入抛错（第一次是初始作品）。
    let loads = 0
    mockLoadProject.mockImplementation(async () => {
      loads += 1
      if (loads > 1) throw new Error('桥接超时')
      return []
    })
    await openPanelReady()
    fireEvent.click(screen.getByTestId('l02-legacy-recover'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-legacy-list')).toBeInTheDocument(),
    )
    fireEvent.click(screen.getByTestId('l02-legacy-claim-explore'))
    fireEvent.click(screen.getByTestId('l02-legacy-claim-explore'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent('恢复失败'),
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '请刷新页面重试',
    )
    // 写库已成功、锁已进：检查禁用，页头不再显示已保存。
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
    // 锁住之后检查/切关都被拦住，不会再写库覆盖刚恢复的作品。
    expect(mockSaveLevelProject).not.toHaveBeenCalled()
  })

  it('认领当前关：写库成功后校验抛错，进 fail-closed 锁、不置已保存', async () => {
    const legacyBytes = new ArrayBuffer(32)
    mockListLegacyLevelArchives.mockResolvedValue([
      { levelId: 'explore', savedAt: new Date('2026-11-10T09:00:00').getTime() },
    ])
    mockClaimLegacyLevelProject.mockResolvedValue({
      bytes: legacyBytes,
      savedAt: new Date('2026-11-10T09:00:00').getTime(),
    })
    await openPanelReady()
    // 初始恢复不调 waitUntilValid（无存档只载初始作品）；从现在起校验抛错。
    mockWaitUntilValid.mockRejectedValue(new Error('工程迟迟没有变有效'))
    fireEvent.click(screen.getByTestId('l02-legacy-recover'))
    await waitFor(() =>
      expect(screen.getByTestId('l02-legacy-list')).toBeInTheDocument(),
    )
    fireEvent.click(screen.getByTestId('l02-legacy-claim-explore'))
    fireEvent.click(screen.getByTestId('l02-legacy-claim-explore'))
    // 第二次载入是认领的旧作品（第一次是初始作品），但校验抛错。
    await waitFor(() => expect(mockLoadProject).toHaveBeenCalledTimes(2))
    expect(mockLoadProject.mock.calls[1][0].data).toBe(legacyBytes)
    await waitFor(() =>
      expect(screen.getByTestId('l02-notice')).toHaveTextContent('恢复失败'),
    )
    expect(screen.getByTestId('l02-notice')).toHaveTextContent(
      '工程迟迟没有变有效',
    )
    expect(screen.getByTestId('l02-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
    expect(mockSaveLevelProject).not.toHaveBeenCalled()
  })

  it('登录账号看不到旧作品入口：找回按钮禁用，不查旧存档', async () => {
    mockOwner.mockReturnValue('user:alice')
    // openPanelReady 已打开关卡面板（再点一次反而会收起）。
    await openPanelReady()
    const button = screen.getByTestId('l02-legacy-recover')
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(mockListLegacyLevelArchives).not.toHaveBeenCalled()
  })

  it('身份未确认时找回按钮禁用，不查旧存档', async () => {
    mockOwner.mockReturnValue(null)
    render(<G2U3L02StudioPage />)
    // 等身份提示出现（把桥接就绪的异步更新冲掉，避免 act 警告）。
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '正在确认身份',
      ),
    )
    fireEvent.click(screen.getByTestId('l02-levels-toggle'))
    const button = screen.getByTestId('l02-legacy-recover')
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(mockListLegacyLevelArchives).not.toHaveBeenCalled()
  })
})
