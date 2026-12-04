/**
 * OPS-073《判断碰撞得分》全屏课堂页测试。
 *
 * 覆盖：
 * 1. 外壳唯一性：StudioShell 唯一外壳、顶栏有关卡开关与检查入口、
 *    关卡面板默认收起、文件菜单只露真实能力。
 * 2. 恢复：无保存作品时载入第一关初始作品；有保存作品时载入它
 *    并回到“已保存”（绑定恢复作品）；名集合对不上时恢复失败、
 *    不放行检查、不载入初始作品（P0-6 强校验）。
 * 3. 检查全流程：桥接直读 → 保存 → 真实运行轨迹（此处替身）→
 *    judge.ts 三层判定在面板呈现；第一关含预测对照。
 * 4. 保存真实性：保存失败时顶栏显示“未能保存”，判定结果仍在。
 * 5. 切关：先保存当前关，再载入目标关的初始作品；目标关有存档
 *    时先校验再切换，名集合对得上才切关并回到“已保存”。
 * 6. 切关恢复失败：目标关存档与编辑器名集合对不上时留在当前
 *    关、不置已保存、检查与切关保持禁用（P0-6 切关强校验）。
 *
 * 真实 VM 运行本身由 studio-core.test.ts 与 judge.vm.test.ts 在
 * 真实 scratch-vm 上验证，这里替身 runProjectTrace 只为驱动页面
 * 状态机，不冒充 VM 证据。
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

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

const { default: G2U3L04StudioPage } = await import(
  '@/features/lessons/g2-u3-l04/studio/ui/g2-u3-l04-studio-page'
)

function minimalProject() {
  return {
    targets: [
      { isStage: true, name: 'Stage', costumes: [], sounds: [], blocks: {} },
      { isStage: false, name: '篮子', costumes: [], sounds: [], blocks: {} },
      { isStage: false, name: '红球', costumes: [], sounds: [], blocks: {} },
      { isStage: false, name: '蓝球', costumes: [], sounds: [], blocks: {} },
    ],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any
}

function mismatchedProject() {
  return {
    targets: [
      { isStage: true, name: 'Stage', costumes: [], sounds: [], blocks: {} },
      { isStage: false, name: '篮子', costumes: [], sounds: [], blocks: {} },
      { isStage: false, name: '红球2', costumes: [], sounds: [], blocks: {} },
      { isStage: false, name: '蓝球', costumes: [], sounds: [], blocks: {} },
    ],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any
}

function bridgeProject(project = minimalProject()) {
  return {
    project,
    projectJson: '{}',
    sb3: new ArrayBuffer(16),
    byteLength: 16,
  }
}

/** 第一关标准做法的真实轨迹形状：红球第 21 帧碰到篮子、得分 1、隐藏。 */
function passingTrace() {
  return {
    levelId: 'explore',
    runId: 1,
    fingerprint: 'x',
    endedBy: 'finished' as const,
    framesRun: 41,
    checks: [{ frame: 21, ball: '红球', result: true }],
    scores: [{ frame: 21, ball: '红球', by: 1 }],
    hides: [{ frame: 21, ball: '红球' }],
    finalScore: 1,
    visible: { 红球: false, 蓝球: true },
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockWaitUntilProjectValid.mockResolvedValue(bridgeProject())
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
  mockRunTrace.mockResolvedValue(passingTrace())
})

describe('G2U3L04StudioPage (OPS-073)', () => {
  it('渲染在 StudioShell 里：顶栏关卡/检查入口、面板默认收起、文件菜单只露真实能力', async () => {
    mockWaitUntilProjectValid.mockReturnValue(new Promise(() => {}))
    render(<G2U3L04StudioPage />)

    expect(screen.getByTestId('studio-shell')).toBeInTheDocument()
    expect(screen.getByTestId('studio-title')).toHaveTextContent(
      '判断碰撞得分',
    )
    expect(screen.getByTestId('l04-levels-toggle')).toBeInTheDocument()
    const check = screen.getByTestId('l04-check-button')
    expect(check).toBeInTheDocument()
    expect(check).toBeDisabled()
    expect(screen.queryByTestId('l04-guide')).not.toBeInTheDocument()
    expect(screen.getByTestId('l04-gui-iframe')).toHaveAttribute(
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
    render(<G2U3L04StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l04-check-button')).not.toBeDisabled(),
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
    render(<G2U3L04StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l04-check-button')).not.toBeDisabled(),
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

  it('恢复失败：编辑器里的角色名与保存的不一致——不放行检查、不载入初始作品', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLastLevel.mockResolvedValue('solve')
    mockLoadLevelProject.mockResolvedValue({
      bytes,
      savedAt: new Date('2026-11-17T09:00:00').getTime(),
    })
    mockWaitUntilProjectValid.mockResolvedValue(
      bridgeProject(mismatchedProject()),
    )
    mockGetProject.mockResolvedValue(bridgeProject(mismatchedProject()))
    render(<G2U3L04StudioPage />)
    // 通知与其他提示一样放在关卡面板内：先打开面板再断言。
    fireEvent.click(screen.getByTestId('l04-levels-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('l04-notice')).toHaveTextContent('恢复失败'),
    )
    expect(screen.getByTestId('l04-notice')).toHaveTextContent(
      '已保存的作品还在库里',
    )
    // 检查按钮保持禁用（没有放行），且只载入了一次存档、没有退回初始作品。
    expect(screen.getByTestId('l04-check-button')).toBeDisabled()
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    expect(mockLoadProject.mock.calls[0][0].data).toBe(bytes)
  })

  it('检查全流程：三层判定呈现，第一关含预测对照', async () => {
    render(<G2U3L04StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l04-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l04-levels-toggle'))
    fireEvent.change(screen.getByTestId('l04-prediction-score'), {
      target: { value: '1' },
    })
    fireEvent.click(screen.getByTestId('l04-prediction-不会'))
    fireEvent.click(screen.getByTestId('l04-check-button'))

    await waitFor(() =>
      expect(screen.getByTestId('l04-result')).toBeInTheDocument(),
    )
    expect(mockGetProject).toHaveBeenCalled()
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(mockRunTrace).toHaveBeenCalled()
    expect(screen.getByTestId('l04-layer-stage')).toHaveTextContent('✓')
    expect(screen.getByTestId('l04-layer-task')).toHaveTextContent('✓')
    expect(screen.getByTestId('l04-layer-knowledge')).toHaveTextContent('✓')
    expect(screen.getByTestId('l04-prediction-compare')).toHaveTextContent(
      '最终得分 1 分，红球加了 1 次、蓝球加了 0 次',
    )
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '已保存到本机',
    )
  })

  it('保存失败：顶栏显示未能保存，判定结果仍呈现', async () => {
    mockSaveLevelProject.mockRejectedValue(new Error('配额不足'))
    render(<G2U3L04StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l04-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l04-levels-toggle'))
    fireEvent.click(screen.getByTestId('l04-check-button'))
    await waitFor(() =>
      expect(screen.getByTestId('l04-result')).toBeInTheDocument(),
    )
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '未能保存',
    )
    expect(screen.getByTestId('l04-notice')).toHaveTextContent(
      '没能保存到本机',
    )
  })

  it('切关：先保存当前关，再载入目标关初始作品', async () => {
    render(<G2U3L04StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l04-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l04-levels-toggle'))
    fireEvent.click(screen.getByTestId('l04-level-switch-solve'))
    await waitFor(() =>
      expect(
        screen.getByTestId('l04-level-current-solve'),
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
        ? { bytes, savedAt: new Date('2026-11-17T09:00:00').getTime() }
        : null,
    )
    render(<G2U3L04StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l04-check-button')).not.toBeDisabled(),
    )
    // 切关校验时编辑器里是另一份作品（红球被改名）。
    mockWaitUntilProjectValid.mockResolvedValueOnce(
      bridgeProject(mismatchedProject()),
    )
    fireEvent.click(screen.getByTestId('l04-levels-toggle'))
    fireEvent.click(screen.getByTestId('l04-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l04-notice')).toHaveTextContent('恢复失败'),
    )
    // 先校验后切关：面板仍显示当前关，目标关未切入。
    expect(
      screen.getByTestId('l04-level-current-explore'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('l04-level-current-solve'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('l04-notice')).toHaveTextContent(
      '没有载入初始作品',
    )
    expect(screen.getByTestId('l04-check-button')).toBeDisabled()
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

  it('切关恢复成功：目标关存档名集合对得上时切关并回到已保存', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLevelProject.mockImplementation(async (level: string) =>
      level === 'solve'
        ? { bytes, savedAt: new Date('2026-11-17T09:00:00').getTime() }
        : null,
    )
    render(<G2U3L04StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l04-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l04-levels-toggle'))
    fireEvent.click(screen.getByTestId('l04-level-switch-solve'))
    await waitFor(() =>
      expect(
        screen.getByTestId('l04-level-current-solve'),
      ).toBeInTheDocument(),
    )
    // 校验通过才切关：目标关存档被载入，保存状态回到已保存。
    await waitFor(() => expect(mockLoadProject).toHaveBeenCalledTimes(2))
    expect(mockLoadProject.mock.calls[1][0].data).toBe(bytes)
    expect(mockSaveLastLevel).toHaveBeenCalledWith('solve')
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '已保存到本机',
    )
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '最后保存',
    )
  })
})
