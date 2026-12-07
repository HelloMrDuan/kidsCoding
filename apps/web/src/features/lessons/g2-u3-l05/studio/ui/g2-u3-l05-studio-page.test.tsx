/**
 * OPS-074《倒计时游戏结束》全屏课堂页测试。
 *
 * 覆盖（与 L02 页测试一一对应，L05 专属差异见各用例）：
 * 1. 外壳唯一性：StudioShell 唯一外壳、顶栏有关卡开关与检查入口、
 *    关卡面板默认收起、文件菜单只露真实能力。
 * 2. 恢复：无保存作品时载入第一关初始作品；有保存作品时载入它
 *    并回到“已保存”（绑定恢复作品）。
 * 3. 恢复校验（P0-6 强校验，共享 validateRestoredProject）：载入存档
 *    后编辑器里的作品与已保存的有效内容对不上时，恢复失败——
 *    不设已保存、不放行检查/切关、不载入初始作品，提示恢复失败
 *    并给出具体原因；同名角色脚本不同也会被拦住（名集合校验会漏过）。
 * 4. 检查全流程：桥接直读 → 保存 → 真实运行轨迹（此处替身）→
 *    judge.ts 三层判定在面板呈现；第一关含预测对照（timeLeft
 *    数字 + 广播后得分还会不会变）。
 * 5. 保存真实性：保存失败时顶栏显示“未能保存”，判定结果仍在。
 * 6. 切关：先保存当前关，再载入目标关的初始作品；切关恢复
 *    失败时先校验后切关——目标关存档与编辑器有效内容对不上
 *    就留在当前关、不置已保存、不放行检查/切关；目标关作品
 *    载入抛错时进 fail-closed，锁住编辑器等刷新重试；保存失败
 *    时不切换。
 * 7. 导入异常分支：保存失败时不载入文件、不显示“已导入”，原作
 *    品未动；保存成功但载入失败时进 fail-closed，提示刷新恢复
 *    已导入的作品。
 * 8. 四操作互斥锁：导入、重置、检查、切关共用一把同步锁，导入
 *    进行中切关不执行，锁释放后切关恢复。
 * 9. 身份与隔离（HOLD 收口 1）：身份未确认时不读任何存档；切关
 *    时身份未确认进 fail-closed；账号锁住时检查禁用；账号中途
 *    切换不重读新账号存档。
 * 10. 读取区分（HOLD 收口 2）：初始化与切关读取异常进
 *     fail-closed，不载入初始作品、不放行保存、不记上次关卡。
 * 11. 保存守卫读旧存档（ChatGPT 首次复核收口）：读旧存档异常
 *     时终止本次保存，不执行写库、原存档字节不变，顶栏显示
 *     未能保存。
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

function bridgeProjectWith(project: unknown) {
  return {
    project,
    projectJson: '{}',
    sb3: new ArrayBuffer(16),
    byteLength: 16,
  }
}

/** 同名角色但脚本不同：水果角色多一块“移动 10 步”积木（共享校验须拦住，名集合校验会漏过）。 */
function projectWithExtraBlock() {
  const project = minimalProject()
  const fruit = project.targets[2]
  fruit.blocks = {
    block1: {
      opcode: 'motion_movesteps',
      next: null,
      parent: null,
      inputs: {},
      fields: {},
      shadow: false,
      topLevel: true,
      x: 0,
      y: 0,
    },
  }
  return project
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
    async (_owner: string, _level: string, bytes: ArrayBuffer) => ({
      bytes,
      savedAt: new Date('2026-11-17T10:30:00').getTime(),
    }),
  )
  mockSaveLastLevel.mockResolvedValue(undefined)
  mockRunTrace.mockResolvedValue(exploreTrace())
  mockOwner.mockReturnValue('guest:test-a')
  mockOwnerLocked.mockReturnValue(false)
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
      'guest:test-a',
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

  it('保存守卫读旧存档失败时终止本次保存：写库不执行，原存档字节不变（ChatGPT 首次复核收口）', async () => {
    // 初始化读库成功（无存档，走初始作品）；保存守卫再读旧存档
    // 时库报错。写库本身是好的（默认替身会成功写入），用来证明
    // 即使写库可用，读旧存档异常也必须终止保存、不执行覆盖。
    let loadCalls = 0
    mockLoadLevelProject.mockImplementation(async () => {
      loadCalls += 1
      if (loadCalls === 1) return null
      throw new Error('本机作品库读取失败')
    })
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    fireEvent.click(screen.getByTestId('l05-check-button'))
    await waitFor(() =>
      expect(screen.getByTestId('l05-result')).toBeInTheDocument(),
    )
    // 写库一次都没调：原存档字节不可能被覆盖。
    expect(mockSaveLevelProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('studio-save-chip')).toHaveTextContent(
      '未能保存',
    )
    // 失败原因按设计渲染在顶栏保存消息（studio-save-message）里，
    // 芯片（studio-save-chip）只显示短状态“未能保存”；同一文件其余
    // 用例（身份确认中、恢复失败等）均在 studio-save-message 断言细节。
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '本机作品库读取失败',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '检查完成了，但作品没能保存到本机',
    )
  })

  it('切关：先保存当前关，再载入目标关初始作品并记上次关卡', async () => {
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
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(mockSaveLastLevel).toHaveBeenCalledWith('guest:test-a', 'solve')
    expect(mockLoadProject).toHaveBeenCalledTimes(2)
  })

  it('切关恢复失败：目标关存档对不上就留在当前关，不置已保存、不放行检查', async () => {
    mockLoadLevelProject.mockImplementation(
      async (_owner: string, level: string) =>
        level === 'solve'
          ? {
              bytes: new ArrayBuffer(2048),
              savedAt: new Date('2026-11-17T09:00:00').getTime(),
            }
          : null,
    )
    // 目标关“第二关”在编辑器里的作品角色对不上存档：与存档的
    // 三个角色相比，编辑器里缺了水果。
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
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    fireEvent.click(screen.getByTestId('l05-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent('恢复失败'),
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '编辑器里的作品与你保存的不一致',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '已保存的作品还在库里',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '请刷新页面重试',
    )
    // 仍在第一关；当前关已经存好（切关前保存过一次）；
    // 恢复失败锁住，检查保持禁用。
    expect(
      screen.getByTestId('l05-level-current-explore'),
    ).toBeInTheDocument()
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
  })

  it('恢复校验失败：同名角色脚本不同时共享校验拦住（名集合校验会漏过）', async () => {
    const bytes = new ArrayBuffer(2048)
    mockLoadLevelProject.mockResolvedValue({
      bytes,
      savedAt: new Date('2026-11-17T09:00:00').getTime(),
    })
    // 角色名集合与存档完全一致，但水果角色多一块“移动 10 步”积木：
    // L02 旧的弱校验与本课旧分支的本地名集合校验都会放过，共享校验须拦住。
    mockWaitUntilValid.mockResolvedValue(
      bridgeProjectWith(projectWithExtraBlock()),
    )
    render(<G2U3L05StudioPage />)
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent('恢复失败'),
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '编辑器里的作品与你保存的不一致',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent('积木不一样')
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    expect(mockLoadProject.mock.calls[0][0].data).toBe(bytes)
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-chip')).not.toHaveTextContent(
      '已保存到本机',
    )
  })

  it('导入：保存失败时不载入文件、不显示“已导入”，原作品未动', async () => {
    mockSaveLevelProject.mockRejectedValue(new Error('配额不足'))
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    // 文件输入框只在关卡面板（panelOpen）里渲染：先打开面板。
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    const file = new File([new ArrayBuffer(64)], 'my-game.sb3')
    fireEvent.change(screen.getByTestId('l05-file-input'), {
      target: { files: [file] },
    })
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent('导入失败'),
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '这一版没能保存到本机',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent('原作品未动')
    // 载入次数仍为初始恢复的一次：导入的文件没进编辑器。
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
  })

  it('导入：保存成功但载入失败时进入 fail-closed，提示刷新恢复已导入的作品', async () => {
    mockLoadProject.mockImplementation(async ({ data }: { data: ArrayBuffer }) => {
      if (data.byteLength === 64) throw new Error('桥接无响应')
      return []
    })
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    // 文件输入框只在关卡面板（panelOpen）里渲染：先打开面板。
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    const file = new File([new ArrayBuffer(64)], 'my-game.sb3')
    fireEvent.change(screen.getByTestId('l05-file-input'), {
      target: { files: [file] },
    })
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent('导入的文件已保存到本机'),
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '请刷新页面重试',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '刷新后会载入已导入的这一版',
    )
    expect(mockSaveLevelProject).toHaveBeenCalledWith(
      'guest:test-a',
      'explore',
      expect.any(ArrayBuffer),
    )
    // fail-closed：检查被锁住，编辑器里的旧内容写不回库里覆盖刚保存的新存档。
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
  })

  it('切关载入失败：目标关作品载入抛错时留在当前关、锁住编辑器，等刷新重试', async () => {
    mockLoadLevelProject.mockImplementation(
      async (_owner: string, level: string) =>
        level === 'solve'
          ? {
              bytes: new ArrayBuffer(2048),
              savedAt: new Date('2026-11-17T09:00:00').getTime(),
            }
          : null,
    )
    mockLoadProject.mockImplementation(async ({ data }: { data: ArrayBuffer }) => {
      if (data.byteLength === 2048) throw new Error('桥接无响应')
      return []
    })
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    fireEvent.click(screen.getByTestId('l05-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent('切关时载入作品失败'),
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent('还留在上一关')
    expect(screen.getByTestId('l05-notice')).toHaveTextContent('请刷新页面重试')
    expect(
      screen.getByTestId('l05-level-current-explore'),
    ).toBeInTheDocument()
    // fail-closed：检查被锁住；没有记上次关卡（刷新后仍回到当前关）。
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
    expect(mockSaveLastLevel).not.toHaveBeenCalled()
  })

  it('切关保存失败时不切换：留在当前关，提示没能保存', async () => {
    mockSaveLevelProject.mockRejectedValue(new Error('配额不足'))
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    fireEvent.click(screen.getByTestId('l05-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent('没能保存到本机'),
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent('先不切换关卡')
    expect(
      screen.getByTestId('l05-level-current-explore'),
    ).toBeInTheDocument()
    expect(mockSaveLastLevel).not.toHaveBeenCalled()
  })

  it('导入与切关并发：导入进行中切关不执行，锁释放后切关恢复', async () => {
    let releaseImport: (() => void) | null = null
    const importGate = new Promise<void>((resolve) => {
      releaseImport = () => resolve()
    })
    mockLoadProject.mockImplementation(async ({ data }: { data: ArrayBuffer }) => {
      if (data.byteLength === 64) await importGate
      return []
    })
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    // 文件输入框只在关卡面板（panelOpen）里渲染：先打开面板。
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    const file = new File([new ArrayBuffer(64)], 'my-game.sb3')
    fireEvent.change(screen.getByTestId('l05-file-input'), {
      target: { files: [file] },
    })
    // 等导入进入保存阶段（桥接载入已挂起），再点切关：锁被导入占着，
    // 切关不执行。
    await waitFor(() =>
      expect(mockSaveLevelProject).toHaveBeenCalledTimes(1),
    )
    // 面板已在导入前打开（见上），这里不再点 toggle，否则会关掉面板。
    fireEvent.click(screen.getByTestId('l05-level-switch-solve'))
    expect(
      screen.getByTestId('l05-level-current-explore'),
    ).toBeInTheDocument()
    releaseImport?.()
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent('已导入'),
    )
    fireEvent.click(screen.getByTestId('l05-level-switch-solve'))
    await waitFor(() =>
      expect(
        screen.getByTestId('l05-level-current-solve'),
      ).toBeInTheDocument(),
    )
  })

  it('身份未确认时不读任何存档，检查保持禁用（HOLD 收口 1）', async () => {
    mockOwner.mockReturnValue(null)
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '正在确认身份…',
      ),
    )
    expect(mockLoadLevelProject).not.toHaveBeenCalled()
    expect(mockLoadLastLevel).not.toHaveBeenCalled()
    expect(mockLoadProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
  })

  it('初始化读取异常进 fail-closed：不载入初始作品、不放行保存（HOLD 收口 2）', async () => {
    mockLoadLevelProject.mockRejectedValue(new Error('本机作品库读取失败'))
    render(<G2U3L05StudioPage />)
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent(
        '读不到已保存的作品',
      ),
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '没有载入初始作品',
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '已保存的作品还在库里',
    )
    // 读不到存档：初始作品没有载入（loadProject 只在存档就绪或初始
    // 载入时调一次，这里一次都没调）。
    expect(mockLoadProject).not.toHaveBeenCalled()
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
    expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
      '恢复失败，请刷新页面重试',
    )
  })

  it('切关读取异常进 fail-closed：留在当前关、不记上次关卡（HOLD 收口 2）', async () => {
    mockLoadLevelProject.mockImplementation(
      async (_owner: string, level: string) => {
        if (level === 'solve') throw new Error('本机作品库读取失败')
        return null
      },
    )
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    fireEvent.click(screen.getByTestId('l05-level-switch-solve'))
    await waitFor(() =>
      expect(screen.getByTestId('l05-notice')).toHaveTextContent(
        '切关时载入作品失败',
      ),
    )
    expect(screen.getByTestId('l05-notice')).toHaveTextContent(
      '还留在上一关，请刷新页面重试',
    )
    expect(
      screen.getByTestId('l05-level-current-explore'),
    ).toBeInTheDocument()
    expect(mockSaveLastLevel).not.toHaveBeenCalled()
    expect(mockLoadProject).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
  })

  it('切关时身份未确认进 fail-closed：留在当前关、不读存档（HOLD 收口 1）', async () => {
    const { rerender } = render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    vi.clearAllMocks()
    mockOwner.mockReturnValue(null)
    rerender(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '正在确认身份…',
      ),
    )
    fireEvent.click(screen.getByTestId('l05-levels-toggle'))
    fireEvent.click(screen.getByTestId('l05-level-switch-solve'))
    expect(mockGetProject).not.toHaveBeenCalled()
    expect(mockLoadLevelProject).not.toHaveBeenCalled()
    expect(mockSaveLevelProject).not.toHaveBeenCalled()
    expect(mockSaveLastLevel).not.toHaveBeenCalled()
    expect(
      screen.getByTestId('l05-level-current-explore'),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('l05-notice')).not.toHaveTextContent(
      '没能保存到本机',
    )
  })

  it('账号锁住时检查禁用、保存入口被拦住（HOLD 收口 1）', async () => {
    mockOwnerLocked.mockReturnValue(true)
    render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '当前账号无法确认，课堂草稿已锁定',
      ),
    )
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
    fireEvent.click(screen.getByTestId('l05-check-button'))
    expect(mockGetProject).not.toHaveBeenCalled()
  })

  it('账号中途切换不重读新账号存档（HOLD 收口 1）', async () => {
    const { rerender } = render(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('l05-check-button')).not.toBeDisabled(),
    )
    vi.clearAllMocks()
    mockOwner.mockReturnValue('guest:family-b')
    mockOwnerLocked.mockReturnValue(true)
    rerender(<G2U3L05StudioPage />)
    await waitFor(() =>
      expect(screen.getByTestId('studio-save-message')).toHaveTextContent(
        '当前账号无法确认，课堂草稿已锁定',
      ),
    )
    expect(mockLoadLevelProject).not.toHaveBeenCalled()
    expect(mockLoadLastLevel).not.toHaveBeenCalled()
    expect(screen.getByTestId('l05-check-button')).toBeDisabled()
  })
})
