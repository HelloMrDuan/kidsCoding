/**
 * OPS-074《倒计时游戏结束》全屏课堂页测试。
 *
 * 覆盖（与 L02 页测试一一对应，L05 专属差异见各用例）：
 * 1. 外壳唯一性：StudioShell 唯一外壳、顶栏有关卡开关与检查入口、
 *    关卡面板默认收起、文件菜单只露真实能力。
 * 2. 恢复：无保存作品时载入第一关初始作品；有保存作品时载入它
 *    并回到“已保存”（绑定恢复作品）；恢复校验：编辑器里的作品
 *    与存档角色/舞台名对不上时报“恢复失败”，不设已保存、不放行
 *    检查/切关、不退回初始作品（P0-6 强校验）。
 * 3. 检查全流程：桥接直读 → 保存 → 真实运行轨迹（此处替身）→
 *    judge.ts 三层判定在面板呈现；第一关含预测对照（timeLeft
 *    数字 + 广播后得分还会不会变）。
 * 4. 保存真实性：保存失败时顶栏显示“未能保存”，判定结果仍在。
 * 5. 切关：先保存当前关，再载入目标关的初始作品。
 * 6. 切关恢复失败：目标关存档与编辑器名集合对不上时锁死
 *    （restoreFailed，等刷新），不切关、不设已保存，检查/切关
 *    保持禁用，提示写明恢复失败与刷新重试（P0-6 强校验）。
 *
 * 真实 VM 运行本身由 studio-core.test.ts 在真实 scratch-vm 上
 * 验证（七案），这里替身 runProjectTrace 只为驱动页面状态机，
 * 不冒充 VM 证据。
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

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
const mockRunTrace = vi.fn()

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
}))

vi.mock('../run-trace', () => ({
  runProjectTrace: mockRunTrace,
}))

process.env.NEXT_PUBLIC_SCRATCH_GUI_URL =
  'https://gui.example.com/bridge-host.html'

const { default: G2U3L05StudioPage } = await import(
  '@/features/lessons/g2-u3-l05/studio/ui/g2-u3-l05-studio-page'
)

function minimalProject() {
  return {
    targets: [
      { isStage: true, name: 'Stage', costumes: [], sounds: [], blocks: {} },
      { isStage: false, name: '学生', costumes: [], sounds: [], blocks: {} },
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

/** 第一关演示程序的真实轨迹形状：timeLeft 从 10 数到 -5，广播 1 次，之后得分不再变化，无判断求值。 */
function exploreTrace() {
  const frames = Array.from({ length: 466 }, (_, i) => ({
    frame: i + 1,
    timeLeft: Math.max(10 - Math.floor(i / 30), -5),
    score: 19,
  }))
  return {
    levelId: 'explore',
    runId: 1,
    fingerprint: 'x',
    endedBy: 'finished' as const,
    frames,
    broadcasts: [466],
    checks: [],
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockWaitUntilNonEmpty.mockResolvedValue(undefined)
  mockWaitUntilValid.mockResolvedValue(bridgeProject())
  mockLoadProject.mockResolvedValue([])
  mockGetProject.mockResolvedValue(bridgeProject())
  mockLoadLastLevel.mockResolvedValue(null)
  mockLoadLevelProject.mockResolvedValue(null)
  mockSaveLevelProject.mockImplementation(
    async (_level: string, bytes: ArrayBuffer) => ({
      bytes,
      savedAt: new Date('2026-11-17T10:30:00').getTime(),
    }),
  )
  mockSaveLastLevel.mockResolvedValue(undefined)
  mockRunTrace.mockResolvedValue(exploreTrace())
})

describe('G2U3L05StudioPage (OPS-074)', () => {
  it('渲染在 StudioShell 里：顶栏关卡/检查入口、面板默认收起、文件菜单只露真实能力', async () => {
    mockWaitUntilNonEmpty.mockReturnValue(new Promise(() => {}))
    render(<G2U3L05StudioPage />)

    expect(screen.getByTestId('studio-shell')).toBeInTheDocument()
    expect(screen.getByTestId('studio-title')).toHaveTextContent(
      '倒计时游戏结束',
    )
    expect(screen.getByTestId('l05-levels-toggle')).toBeInTheDocument()
    const check = screen.getByTestId('l05-check-button')
    expect(check).toBeInTheDocument()
    expect(check).toBeDisabled()
    expect(screen.queryByTestId('l05-guide')).not.toBeInTheDocument()
    expect(screen.getByTestId('l05-gui-iframe')).toHaveAttribute(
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
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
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
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    const arg = mockLoadProject.mock.calls[0][0]
    expect(arg.data).toBe(bytes)
    expect(mockWaitUntilValid).toHaveBeenCalled()
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '已保存到本机',
    )
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '最后保存',
    )
  })

  it('恢复校验失败：编辑器里的作品与存档角色对不上，不设已保存、不放行检查、不退回初始作品', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLastLevel.mockResolvedValue('solve')
    mockLoadLevelProject.mockResolvedValue({
      bytes,
      savedAt: new Date('2026-11-17T09:00:00').getTime(),
    })
    // 编辑器里只有舞台和学生，缺了水果：与存档（舞台/学生/水果）对不上。
    mockWaitUntilValid.mockResolvedValue({
      project: {
        targets: [
          { isStage: true, name: 'Stage', costumes: [], sounds: [], blocks: {} },
          { isStage: false, name: '学生', costumes: [], sounds: [], blocks: {} },
        ],
      },
      projectJson: '{}',
      sb3: new ArrayBuffer(16),
      byteLength: 16,
    })
    render(<G2U3L05StudioPage />)
    // 提示只在关卡面板内渲染：先打开面板，再等恢复失败的提示出现。
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent('恢复失败'),
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '编辑器里的作品与你保存的不一致',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '已保存的作品还在库里',
    )
    // 只载入过一次存档，没有退回初始作品；检查保持禁用。
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    expect(mockLoadProject.mock.calls[0][0].data).toBe(bytes)
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-chip')).not.toHaveTextContent(
      '已保存到本机',
    )
  })

  it('检查全流程：三层判定呈现，第一关含预测对照', async () => {
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    fireEvent.change(screen.getByTestId('l05-prediction-time'), {
      target: { value: '-3' },
    })
    fireEvent.click(screen.getByTestId('l05-prediction-不会'))
    fireEvent.click(screen.getByTestId('l05-check-button'))

    await waitFor(() =>
      expect(screen.getByTestId('l05-result')).toBeInTheDocument(),
    )
    expect(mockGetProject).toHaveBeenCalled()
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(mockRunTrace).toHaveBeenCalled()
    expect(screen.getByTestId('l05-layer-stage')).toHaveTextContent('✗')
    expect(screen.getByTestId('l05-layer-task')).toHaveTextContent('✗')
    expect(screen.getByTestId('l05-layer-knowledge')).toHaveTextContent('✗')
    expect(screen.getByTestId('l05-prediction-compare')).toHaveTextContent(
      'timeLeft 最后是 -5',
    )
    expect(screen.getByTestId('l05-prediction-compare')).toHaveTextContent(
      '不再变化',
    )
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '已保存到本机',
    )
  })

  it('保存失败：顶栏显示未能保存，判定结果仍呈现', async () => {
    mockSaveLevelProject.mockRejectedValue(new Error('配额不足'))
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    fireEvent.click(screen.getByTestId('l05-check-button'))
    await waitFor(() =>
      expect(screen.getByTestId('l05-result')).toBeInTheDocument(),
    )
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '未能保存',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '没能保存到本机',
    )
  })

  it('切关：先保存当前关，再载入目标关初始作品', async () => {
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    fireEvent.click(screen.getByTestId('l05-level-switch-solve'))
    await waitFor(() =>
      expect(
        screen.getByTestId('l05-level-current-solve'),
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

  it('切关恢复失败：目标关存档与编辑器名集合对不上，锁死等刷新、不切关、不设已保存', async () => {
    // 目标关（solve）有保存作品，当前关（explore）没有：初始恢复
    // 载入第一关初始作品，检查放行。
    const bytes = new ArrayBuffer(2048)
    mockLoadLevelProject.mockImplementation(async (level: string) =>
      level === 'solve'
        ? { bytes, savedAt: new Date('2026-11-17T09:00:00').getTime() }
        : null,
    )
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    // 切关时编辑器里只有舞台和学生，缺了水果：与目标关存档
    // （舞台/学生/水果）对不上。
    mockWaitUntilValid.mockResolvedValue({
      project: {
        targets: [
          { isStage: true, name: 'Stage', costumes: [], sounds: [], blocks: {} },
          { isStage: false, name: '学生', costumes: [], sounds: [], blocks: {} },
        ],
      },
      projectJson: '{}',
      sb3: new ArrayBuffer(16),
      byteLength: 16,
    })
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    fireEvent.click(screen.getByTestId('l05-level-switch-solve'))
    // 仍在当前关（explore），没有切到 solve；提示写明恢复失败与刷新重试。
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent('切关恢复失败'),
    )
    expect(screen.getByTestId('l05-level-current-explore')).toBeInTheDocument()
    expect(
      screen.queryByTestId('l05-level-current-solve'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '没有切换关卡',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '请刷新页面重试',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '已保存的作品还在库里',
    )
    // 锁死：检查与切关均保持禁用，编辑器里的不明内容绝不能再存回库里。
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
    expect(screen.getByTestId('l05-level-switch-solve')).toBeDisabled()
    // 没有记录切关（saveLastLevel 没记 solve），也没有退回初始作品
    // 或第三次载入：只载入过初始作品与目标关存档各一次。
    expect(mockSaveLastLevel).not.toHaveBeenCalledWith('solve')
    expect(mockLoadProject).toHaveBeenCalledTimes(2)
    expect(mockLoadProject.mock.calls[1][0].data).toBe(bytes)
  })
})
