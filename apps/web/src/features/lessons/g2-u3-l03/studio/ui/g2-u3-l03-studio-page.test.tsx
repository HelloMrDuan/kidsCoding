/**
 * OPS-072《随机出现的礼物》全屏课堂页测试。
 *
 * 覆盖：
 * 1. 外壳唯一性：StudioShell 唯一外壳、顶栏有关卡开关与检查入口、
 *    关卡面板默认收起、文件菜单只露真实能力。
 * 2. 恢复：无保存作品时载入第一关初始作品；有保存作品时载入它
 *    并回到“已保存”（绑定恢复作品）。
 * 3. 恢复校验（P0-6 强校验，共享 validateRestoredProject）：载入存档
 *    后编辑器里的作品与已保存的有效内容对不上时，恢复失败——
 *    不设已保存、不放行检查/切关、不载入初始作品，提示恢复失败
 *    并给出具体原因；同名角色脚本不同也会被拦住（名集合校验会漏过）。
 * 4. 检查全流程：桥接直读 → 保存 → 真实运行轨迹（此处替身）→
 *    judge.ts 三层判定在面板呈现；第一关含预测对照。
 * 5. 保存真实性：保存失败时顶栏显示“未能保存”，判定结果仍在。
 * 6. 切关：先保存当前关，再载入目标关的初始作品；切关恢复
 *    失败时先校验后切关——目标关存档与编辑器有效内容对不上
 *    就留在当前关、不置已保存、不放行检查/切关；目标关作品
 *    载入抛错时进 fail-closed，锁住编辑器等刷新重试。
 * 7. 导入异常分支：保存失败时不载入文件、不显示“已导入”，原作
 *    品未动；保存成功但载入失败时进 fail-closed，提示刷新恢复
 *    已导入的作品。
 * 8. 四操作互斥锁：导入、重置、检查、切关共用一把同步锁，导入
 *    进行中切关不执行，锁释放后切关恢复。
 *
 * 真实 VM 运行本身由 studio-core.test.ts 与 judge.vm.test.ts 在
 * 真实 scratch-vm 上验证，这里替身 runProjectTrace 只为驱动页面
 * 状态机，不冒充 VM 证据。
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockWaitUntilNonEmpty = vi.fn()
const mockWaitUntilProjectValid = vi.fn()
const mockLoadProject = vi.fn()
const mockGetProject = vi.fn()
const mockStart = vi.fn()
const mockDispose = vi.fn()
const mockLoadLastLevel = vi.fn()
const mockLoadLevelProject = vi.fn()
const mockSaveLevelProject = vi.fn()
const mockSaveLastLevel = vi.fn()
const mockRunTrace = vi.fn()
const mockOwner = vi.fn()
const mockOwnerLocked = vi.fn()

vi.mock('@/features/lessons/dance-show/gui-bridge', () => ({
  BRIDGE_MAX_PAYLOAD_BYTES: 5 * 1024 * 1024,
  ScratchBridgeClient: class MockBridgeClient {
    start = mockStart
    dispose = mockDispose
    waitUntilProjectNonEmpty = mockWaitUntilNonEmpty
    waitUntilProjectValid = mockWaitUntilProjectValid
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

const { default: G2U3L03StudioPage } = await import(
  '@/features/lessons/g2-u3-l03/studio/ui/g2-u3-l03-studio-page'
)

function minimalProject(names: string[] = ['Stage', '礼物']) {
  return {
    targets: names.map((name, i) => ({
      isStage: i === 0,
      name,
      costumes: [],
      sounds: [],
      blocks: {},
    })),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any
}

function bridgeProject(names?: string[]) {
  return {
    project: minimalProject(names),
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

/** 同名角色但脚本不同：礼物角色多一块“移动 10 步”积木（共享校验须拦住，名集合校验会漏过）。 */
function projectWithExtraBlock() {
  const project = minimalProject()
  const gift = project.targets[1]
  gift.blocks = {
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

/** 第一关演示程序的真实轨迹形状：固定种子 10 个位置，3 次跑出范围。 */
function exploreTrace() {
  const values = [-293, -263, 287, 120, 13, -57, -20, -156, 32, 138]
  return {
    levelId: 'explore',
    runId: 1,
    fingerprint: 'x',
    endedBy: 'finished' as const,
    framesRun: 12,
    seeded: true,
    draws: values.map((value, i) => ({
      frame: i + 1,
      from: -300,
      to: 300,
      value,
      inLoop: true,
    })),
    placements: values.map((x, i) => ({ frame: i + 1, x })),
  }
}

function passingTrace(levelId: string, from: number, to: number) {
  const values = Array.from({ length: 10 }, (_, i) => Math.round(from + ((to - from) * i) / 9))
  return {
    levelId, runId: 1, fingerprint: 'x', endedBy: 'finished' as const,
    framesRun: 12, seeded: levelId === 'explore',
    draws: values.map((value, i) => ({ frame: i + 1, from, to, value, inLoop: true })),
    placements: values.map((x, i) => ({ frame: i + 1, x })),
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  window.localStorage.clear()
  mockWaitUntilNonEmpty.mockResolvedValue(undefined)
  mockWaitUntilProjectValid.mockResolvedValue(bridgeProject())
  mockLoadProject.mockResolvedValue([])
  mockGetProject.mockResolvedValue(bridgeProject())
  mockLoadLastLevel.mockResolvedValue(null)
  mockLoadLevelProject.mockResolvedValue(null)
  mockOwner.mockReturnValue('guest:test-a')
  mockOwnerLocked.mockReturnValue(false)
  mockSaveLevelProject.mockImplementation(
    async (_owner: string, _level: string, bytes: ArrayBuffer) => ({
      bytes,
      savedAt: new Date('2026-12-04T10:30:00').getTime(),
    }),
  )
  mockSaveLastLevel.mockResolvedValue(undefined)
  mockRunTrace.mockResolvedValue(exploreTrace())
})

describe('G2U3L03StudioPage (OPS-072)', () => {
  it('渲染在 StudioShell 里：顶栏关卡/检查入口、面板默认收起、文件菜单只露真实能力', async () => {
    mockWaitUntilNonEmpty.mockReturnValue(new Promise(() => {}))
    render(<G2U3L03StudioPage />)

    expect(screen.getByTestId('studio-shell')).toBeInTheDocument()
    expect(screen.getByTestId('studio-title')).toHaveTextContent(
      '随机出现的礼物',
    )
    expect(screen.getByTestId('l03-levels-toggle')).toBeInTheDocument()
    const check = screen.getByTestId('l03-check-button')
    expect(check).toBeInTheDocument()
    expect(check).toBeDisabled()
    expect(screen.queryByTestId('l03-guide')).not.toBeInTheDocument()
    expect(screen.getByTestId('l03-gui-iframe')).toHaveAttribute(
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
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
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
      savedAt: new Date('2026-12-04T09:00:00').getTime(),
    })
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    const arg = mockLoadProject.mock.calls[0][0]
    expect(arg.data).toBe(bytes)
    expect(mockWaitUntilProjectValid).toHaveBeenCalled()
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '已保存到本机',
    )
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '最后保存',
    )
  })

  it('恢复校验失败：内容对不上时不设已保存、不放行检查、不载入初始作品', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLastLevel.mockResolvedValue('solve')
    mockLoadLevelProject.mockResolvedValue({
      bytes,
      savedAt: new Date('2026-12-04T09:00:00').getTime(),
    })
    // 编辑器里是另一份作品（角色名对不上已保存的 Stage/礼物）。
    mockWaitUntilProjectValid.mockResolvedValue(
      bridgeProject(['Stage', '小猫']),
    )
    render(<G2U3L03StudioPage />)
    // 提示在关卡面板里：先打开面板再读提示；顶栏保存芯片本身已显示“未能保存”。
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('l03-notice')).toHaveTextContent('恢复失败'),
    )
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '编辑器里的作品与你保存的不一致',
    )
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '已保存的作品还在库里',
    )
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
    // 只载入过一次（存档那次），没有退回初始作品。
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    expect(mockLoadProject.mock.calls[0][0].data).toBe(bytes)
    expect(screen.getByTestId('l03-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-chip')).not.toHaveTextContent(
      '已保存到本机',
    )
  })

  it('检查全流程：三层判定呈现，第一关含预测对照', async () => {
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    fireEvent.change(screen.getByTestId('l03-prediction-count'), {
      target: { value: '3' },
    })
    fireEvent.click(screen.getByTestId('l03-prediction-会'))
    fireEvent.click(screen.getByTestId('l03-check-button'))

    await waitFor(() =>
      expect(screen.getByTestId('l03-result')).toBeInTheDocument(),
    )
    expect(mockGetProject).toHaveBeenCalled()
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(mockRunTrace).toHaveBeenCalled()
    expect(screen.getByTestId('l03-layer-stage')).toHaveTextContent('✗')
    expect(screen.getByTestId('l03-layer-task')).toHaveTextContent('✗')
    expect(screen.getByTestId('l03-layer-knowledge')).toHaveTextContent('✗')
    expect(screen.getByTestId('l03-prediction-compare')).toHaveTextContent(
      '10 次里有 3 次跑出范围',
    )
    expect(screen.getByTestId('l03-prediction-compare')).toHaveTextContent(
      '跑到了整个舞台之外',
    )
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '已保存到本机',
    )
  })

  it('保存失败：顶栏显示未能保存，判定结果仍呈现', async () => {
    mockSaveLevelProject.mockRejectedValue(new Error('配额不足'))
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    fireEvent.click(screen.getByTestId('l03-check-button'))
    await waitFor(() =>
      expect(screen.getByTestId('l03-result')).toBeInTheDocument(),
    )
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '未能保存',
    )
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '没能保存到本机',
    )
  })

  it('切关：先保存当前关，再载入目标关初始作品', async () => {
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    fireEvent.click(screen.getByTestId('l03-level-switch-solve'))
    await waitFor(() =>
      expect(
        screen.getByTestId('l03-level-current-solve'),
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

  it('切关恢复失败：目标关存档与编辑器内容对不上时留在当前关、不置已保存、检查保持禁用', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLevelProject.mockImplementation(
      async (_owner: string, level: string) =>
        level === 'solve'
          ? { bytes, savedAt: new Date('2026-12-04T09:00:00').getTime() }
          : null,
    )
    // 切关校验时编辑器里是另一份作品（角色名对不上已保存的 Stage/礼物）。
    mockWaitUntilProjectValid.mockResolvedValueOnce(
      bridgeProject(['Stage', '小猫']),
    )
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    fireEvent.click(screen.getByTestId('l03-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l03-notice')).toHaveTextContent('恢复失败'),
    )
    // 先校验后切关：面板仍显示当前关，目标关未切入。
    expect(
      screen.getByTestId('l03-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l03-level-current-solve'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '编辑器里的作品与你保存的不一致',
    )
    expect(screen.getByTestId('l03-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-chip')).not.toHaveTextContent(
      '已保存到本机',
    )
    // 当前关已存好才走到校验；失败后不记目标关为上次关卡。
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(mockSaveLastLevel).not.toHaveBeenCalledWith('guest:test-a', 'solve')
    // 只载入过两次（初始作品 + 目标关存档），没有退回初始作品。
    expect(mockLoadProject).toHaveBeenCalledTimes(2)
    expect(mockLoadProject.mock.calls[1][0].data).toBe(bytes)
  })

  it('恢复校验失败：同名角色脚本不同时共享校验拦住（名集合校验会漏过）', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLastLevel.mockResolvedValue('solve')
    mockLoadLevelProject.mockResolvedValue({
      bytes,
      savedAt: new Date('2026-12-04T09:00:00').getTime(),
    })
    // 编辑器里的作品与已保存的同名（Stage/礼物），但礼物角色多了一块积木。
    mockWaitUntilProjectValid.mockResolvedValue(
      bridgeProjectWith(projectWithExtraBlock()),
    )
    render(<G2U3L03StudioPage />)
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('l03-notice')).toHaveTextContent('恢复失败'),
    )
    expect(screen.getByTestId('l03-notice')).toHaveTextContent('积木不一样')
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '已保存的作品还在库里',
    )
    // 只载入过一次（存档那次），没有退回初始作品。
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('l03-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-chip')).not.toHaveTextContent(
      '已保存到本机',
    )
  })

  it('导入：保存失败时不载入文件、不显示“已导入”，原作品未动', async () => {
    mockSaveLevelProject.mockRejectedValue(new Error('配额不足'))
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    const file = new File([new ArrayBuffer(16)], 'import.sb3', {
      type: 'application/octet-stream',
    })
    fireEvent.change(screen.getByTestId('l03-file-input'), {
      target: { files: [file] },
    })
    await waitFor(() =>
      expect(screen.getByTestId('l03-notice')).toHaveTextContent('导入失败'),
    )
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '这一版没能保存到本机，原作品未动',
    )
    expect(screen.getByTestId('l03-notice')).not.toHaveTextContent('已导入')
    // 只载入过一次（初始作品），导入的文件没有被载入。
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('l03-check-button')).not.toBeDisabled()
  })

  it('导入：保存成功但载入失败时进入 fail-closed，提示刷新恢复已导入的作品', async () => {
    let loads = 0
    mockLoadProject.mockImplementation(async () => {
      loads += 1
      if (loads > 1) throw new Error('桥接超时')
      return []
    })
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    const file = new File([new ArrayBuffer(64)], 'import.sb3', {
      type: 'application/octet-stream',
    })
    fireEvent.change(screen.getByTestId('l03-file-input'), {
      target: { files: [file] },
    })
    await waitFor(() =>
      expect(screen.getByTestId('l03-notice')).toHaveTextContent(
        '导入的文件已保存到本机，但载入编辑器失败',
      ),
    )
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '请刷新页面重试，刷新后会载入已导入的这一版',
    )
    // 已导入存档只写过一次（导入那次），之后检查/切关都被拦住，不会再写。
    expect(mockSaveLevelProject).toHaveBeenCalledTimes(1)
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(screen.getByTestId('l03-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
  })

  it('切关载入失败：目标关作品载入抛错时留在当前关、锁住编辑器，等刷新重试', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLevelProject.mockImplementation(
      async (_owner: string, level: string) =>
        level === 'solve'
          ? { bytes, savedAt: new Date('2026-12-04T09:00:00').getTime() }
          : null,
    )
    // 目标关存档载入时桥接抛错（初始作品载入正常）。
    mockLoadProject.mockImplementation(async (arg: { data: ArrayBuffer }) => {
      if (arg.data === bytes) throw new Error('桥接超时')
      return []
    })
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    fireEvent.click(screen.getByTestId('l03-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l03-notice')).toHaveTextContent(
        '切关时载入作品失败',
      ),
    )
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '还留在上一关，请刷新页面重试',
    )
    expect(
      screen.getByTestId('l03-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l03-level-current-solve'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('l03-check-button')).toBeDisabled()
    expect(mockSaveLastLevel).not.toHaveBeenCalledWith('guest:test-a', 'solve')
    // 只载入过两次（初始作品 + 目标关存档那次尝试）。
    expect(mockLoadProject).toHaveBeenCalledTimes(2)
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
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    const file = new File([new ArrayBuffer(64)], 'import.sb3', {
      type: 'application/octet-stream',
    })
    fireEvent.change(screen.getByTestId('l03-file-input'), {
      target: { files: [file] },
    })
    // 等导入进入载入等待（保存已发生，载入被挂起）。
    await waitFor(() => expect(mockSaveLevelProject).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByTestId('l03-level-switch-solve'))
    // 切关被互斥锁拦住：没有为切关保存当前关，也没有切过去。
    expect(mockSaveLevelProject).toHaveBeenCalledTimes(1)
    expect(
      screen.getByTestId('l03-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l03-level-current-solve'),
    ).not.toBeInTheDocument()
    // 放行导入，导入完成后再切关，恢复正常。
    releaseImport?.()
    await waitFor(() =>
      expect(screen.getByTestId('l03-notice')).toHaveTextContent('已导入'),
    )
    fireEvent.click(screen.getByTestId('l03-level-switch-solve'))
    await waitFor(() =>
      expect(
        screen.getByTestId('l03-level-current-solve'),
      ).toBeInTheDocument(),
    )
  })

  it('身份未确认时不读任何存档，检查保持禁用（HOLD 收口 1）', async () => {
    mockOwner.mockReturnValue(null)
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '正在确认身份',
      ),
    )
    expect(mockLoadLastLevel).not.toHaveBeenCalled()
    expect(mockLoadLevelProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l03-check-button')).toBeDisabled()
  })

  it('初始化读取异常进 fail-closed：不载入初始作品、不放行保存（HOLD 收口 2）', async () => {
    mockLoadLevelProject.mockRejectedValue(
      new Error('本机存档损坏，无法读取'),
    )
    render(<G2U3L03StudioPage />)
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('l03-notice')).toHaveTextContent(
        '读不到已保存的作品',
      ),
    )
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '没有载入初始作品',
    )
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '已保存的作品还在库里',
    )
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
    // 没有载入初始作品：loadProject 一次都没调。
    expect(mockLoadProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l03-check-button')).toBeDisabled()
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
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    fireEvent.click(screen.getByTestId('l03-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l03-notice')).toHaveTextContent(
        '切关时载入作品失败',
      ),
    )
    expect(screen.getByTestId('l03-notice')).toHaveTextContent(
      '还留在上一关，请刷新页面重试',
    )
    expect(
      screen.getByTestId('l03-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l03-level-current-solve'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('l03-check-button')).toBeDisabled()
    expect(mockSaveLastLevel).not.toHaveBeenCalledWith(
      'guest:test-a',
      'solve',
    )
    // 只载入过一次（初始作品），目标关存档读失败后没有退回初始作品。
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
  })

  it('切关时身份未确认进 fail-closed：留在当前关、不读存档（HOLD 收口 1）', async () => {
    const { rerender } = render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    // 恢复已完成，清掉恢复期的调用，只看切关这次。
    mockGetProject.mockClear()
    mockLoadLastLevel.mockClear()
    mockLoadLevelProject.mockClear()
    mockSaveLevelProject.mockClear()
    mockSaveLastLevel.mockClear()
    mockOwner.mockReturnValue(null)
    rerender(<G2U3L03StudioPage />)
    // 身份未确认，顶栏如实显示正在确认身份。
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '正在确认身份',
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    fireEvent.click(screen.getByTestId('l03-level-switch-solve'))
    // 入口守卫直接拦住：还没读当前作品就返回，不会走到“保存失败”。
    expect(mockGetProject).not.toHaveBeenCalled()
    // 留在当前关：不读目标关存档、不记上次关卡、不写库。
    expect(
      screen.getByTestId('l03-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l03-level-current-solve'),
    ).not.toBeInTheDocument()
    expect(mockLoadLevelProject).not.toHaveBeenCalled()
    expect(mockLoadLastLevel).not.toHaveBeenCalled()
    expect(mockSaveLastLevel).not.toHaveBeenCalled()
    expect(mockSaveLevelProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l03-notice')).not.toHaveTextContent(
      '没能保存到本机',
    )
  })

  it('账号锁住时检查禁用、保存入口被拦住（HOLD 收口 1）', async () => {
    mockOwnerLocked.mockReturnValue(true)
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '课堂草稿已锁定',
      ),
    )
    expect(screen.getByTestId('l03-check-button')).toBeDisabled()
    // 即使点下去，四操作入口也拦住：不读 GUI、不写库。
    fireEvent.click(screen.getByTestId('l03-check-button'))
    expect(mockGetProject).not.toHaveBeenCalled()
    expect(mockSaveLevelProject).not.toHaveBeenCalled()
  })

  it('账号中途切换不重读新账号存档（HOLD 收口 1）', async () => {
    const { rerender } = render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    mockLoadLastLevel.mockClear()
    mockLoadLevelProject.mockClear()
    mockOwner.mockReturnValue('guest:family-b')
    mockOwnerLocked.mockReturnValue(true)
    rerender(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '课堂草稿已锁定',
      ),
    )
    // 恢复已做过一次，不重读 B 的存档。
    expect(mockLoadLastLevel).not.toHaveBeenCalled()
    expect(mockLoadLevelProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l03-check-button')).toBeDisabled()
  })

  it('OPS-082: 四关全部真实判定通过后登记统一完成（explore 预测不要求正确）', async () => {
    const { readGuestProgress } = await import('@/features/progress/local-progress')
    render(<G2U3L03StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l03-levels-toggle'))
    const levels = [
      ['explore', -180, 180],
      ['solve', -180, 180],
      ['transferRight', 0, 180],
      ['transferMiddle', -60, 60],
    ] as const
    for (const [levelId, from, to] of levels) {
      if (levelId !== 'explore') {
        fireEvent.click(screen.getByTestId(`l03-level-switch-${levelId}`))
        await waitFor(() =>
          expect(screen.getByTestId(`l03-level-current-${levelId}`)).toBeInTheDocument(),
        )
        await waitFor(() =>
          expect(screen.getByTestId('l03-check-button')).not.toBeDisabled(),
        )
      } else {
        // 预测故意填错：预测仅观察对照，不参与完成登记。
        fireEvent.change(screen.getByTestId('l03-prediction-count'), { target: { value: '9' } })
        fireEvent.click(screen.getByTestId('l03-prediction-会'))
      }
      mockRunTrace.mockResolvedValue(passingTrace(levelId, from, to))
      fireEvent.click(screen.getByTestId('l03-check-button'))
      await waitFor(() =>
        expect(screen.getByTestId('l03-layer-knowledge')).toHaveTextContent('✓'),
      )
      if (levelId !== 'transferMiddle') {
        expect(readGuestProgress('guest:test-a').completedCourseIds).not.toContain('G2-U3-L03')
      }
    }
    await waitFor(() =>
      expect(readGuestProgress('guest:test-a').completedCourseIds).toContain('G2-U3-L03'),
    )
  })
})
