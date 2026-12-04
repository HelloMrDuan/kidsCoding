/**
 * OPS-072《随机出现的礼物》全屏课堂页测试。
 *
 * 覆盖：
 * 1. 外壳唯一性：StudioShell 唯一外壳、顶栏有关卡开关与检查入口、
 *    关卡面板默认收起、文件菜单只露真实能力。
 * 2. 恢复：无保存作品时载入第一关初始作品；有保存作品时载入它
 *    并回到“已保存”（绑定恢复作品）。
 * 3. 恢复校验（P0-6 强校验）：载入存档后编辑器里的作品与已保存
 *    的名集合对不上时，恢复失败——不设已保存、不放行检查/切关、
 *    不载入初始作品，提示恢复失败。
 * 4. 检查全流程：桥接直读 → 保存 → 真实运行轨迹（此处替身）→
 *    judge.ts 三层判定在面板呈现；第一关含预测对照。
 * 5. 保存真实性：保存失败时顶栏显示“未能保存”，判定结果仍在。
 * 6. 切关：先保存当前关，再载入目标关的初始作品；切关恢复
 *    失败时先校验后切关——目标关存档与编辑器名集合对不上
 *    就留在当前关、不置已保存、不放行检查/切关。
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

beforeEach(() => {
  vi.clearAllMocks()
  mockWaitUntilNonEmpty.mockResolvedValue(undefined)
  mockWaitUntilProjectValid.mockResolvedValue(bridgeProject())
  mockLoadProject.mockResolvedValue([])
  mockGetProject.mockResolvedValue(bridgeProject())
  mockLoadLastLevel.mockResolvedValue(null)
  mockLoadLevelProject.mockResolvedValue(null)
  mockSaveLevelProject.mockImplementation(
    async (_level: string, bytes: ArrayBuffer) => ({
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

  it('恢复校验失败：名集合对不上时不设已保存、不放行检查、不载入初始作品', async () => {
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
      'explore',
      expect.any(ArrayBuffer),
    )
    // 载入目标关作品在切关状态更新之后异步完成，等它真正发生再断言。
    await waitFor(() => expect(mockLoadProject).toHaveBeenCalledTimes(2))
    expect(mockSaveLastLevel).toHaveBeenCalledWith('solve')
  })

  it('切关恢复失败：目标关存档与编辑器名集合对不上时留在当前关、不置已保存、检查保持禁用', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLevelProject.mockImplementation(async (level: string) =>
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
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(mockSaveLastLevel).not.toHaveBeenCalledWith('solve')
    // 只载入过两次（初始作品 + 目标关存档），没有退回初始作品。
    expect(mockLoadProject).toHaveBeenCalledTimes(2)
    expect(mockLoadProject.mock.calls[1][0].data).toBe(bytes)
  })
})
