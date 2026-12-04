'use client'

/**
 * OPS-074：《倒计时游戏结束》Scratch GUI 全屏课堂（正式入口
 * /studio/scratch/g2-u3-l05，StudioShell 唯一外壳）。
 *
 * 骨架与 L02（OPS-042）同一套已验证的实现（桥接直读、IndexedDB
 * 保存恢复与恢复竞态保护、顶栏检查入口、页面自管关卡面板、四态
 * 保存状态机），判定换成本课的真实运行判定：
 * - 检查 = 桥接直读当前作品（getProject 的 .sb3）→ 先保存到本机
 *   （按关分开存）→ 在本机真实 Scratch VM 里完整运行一遍
 *   （run-trace.ts，虚拟时钟逐帧）→ judge.ts 三层判定
 *   （舞台/任务/知识）；
 * - 初始作品按关在页内生成（build-starter.ts：compile.ts 同源
 *   结构 + 真实素材 .sb3），经桥接 loadProject 载入，不依赖外部
 *   starter 托管地址；
 * - 切关先保存当前关再载入目标关（存不下就不切，不丢作品）；
 *   恢复回到上次的关卡与其在本机的作品，没有才载入初始作品。
 *
 * 恢复校验（P0-6 强校验，不用 L02 旧的弱校验
 * `targets.length > 0`）：载入存档统一走 loadStoredAndCheck——
 * 先调 waitUntilProjectValid() 等编辑器里的工程结构就绪，再比对
 * 角色/舞台名集合；对不上视为恢复失败——置 restoreFailed 锁死
 * 等刷新，不设已保存、不放行检查/切关、不退回初始作品
 * （fail-closed），提示写明已保存的作品还在库里。初始恢复与
 * 切关两处共用同一校验；切关先校验、通过再切关。
 *
 * 保存状态的诚实边界与 L02 相同：页面感知不到 GUI 内部的每次
 * 编辑，顶栏只报告“最后保存 HH:MM”（绑定实际保存的作品哈希）；
 * 检查成功但保存失败时明确显示“未能保存”，判定结果照常呈现
 * 但不冒充已保存。窄屏（<1024px）明确提示 GUI 自身文件菜单
 * 不可用，不假装移动端已完整适配。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  parseSb3,
  parseSb3File,
  projectHash,
  type ScratchProject,
} from '@/features/lessons/dance-show/evaluate-project'
import {
  BRIDGE_MAX_PAYLOAD_BYTES,
  ScratchBridgeClient,
} from '@/features/lessons/dance-show/gui-bridge'
import { StudioShell } from '@/features/lessons/studio/studio-shell'
import type {
  SaveState,
  ShellControl,
} from '@/features/lessons/workspace/workspace-slots'

import { L05_CONTENT, L05_DEMO_REPEAT } from '../../contract'
import { finalOf, judgeRun, type RunJudgment } from '../../judge'
import { L05_LEVEL_ORDER, L05_LEVELS, type LevelId } from '../../params'
import {
  buildLevelStarterSb3,
  buildStarterSb3,
  starterProgramFor,
} from '../build-starter'
import {
  buildL05StudioLesson,
  L05_LEVEL_TITLES,
} from '../l05-studio-lesson'
import {
  loadLastLevel,
  loadLevelProject,
  saveLastLevel,
  saveLevelProject,
} from '../project-store'

/**
 * GUI 地址只读环境变量，无默认值（fail-closed，与 L02 一致）：
 * 未配置时不渲染 iframe、不连任何 localhost，明确提示未配置。
 */
const GUI_URL = process.env.NEXT_PUBLIC_SCRATCH_GUI_URL ?? ''
const GUI_ORIGIN = (() => {
  if (GUI_URL === '') return ''
  try {
    return new URL(GUI_URL).origin
  } catch {
    return ''
  }
})()
const GUI_CONFIGURED = GUI_URL !== '' && GUI_ORIGIN !== ''

const CARD = '#ffffff'
const BORDER = '#e7edf5'
const TEXT = '#18243a'

/**
 * OPS-071 同逻辑的本地版；#628 合并后改为 import 共享模块。
 * 恢复校验：编辑器里的作品与存档的角色/舞台名集合必须完全一致
 * （含舞台名 Stage 与角色名 学生/水果），只比名字不比积木内容。
 */
function sameTargetNames(a: ScratchProject, b: ScratchProject): boolean {
  const an = a.targets.map((t) => t.name).sort()
  const bn = b.targets.map((t) => t.name).sort()
  return an.length === bn.length && an.every((name, i) => name === bn[i])
}

type SavePhase = 'unsaved' | 'saving' | 'saved' | 'failed'

type LevelResult = {
  judgment: RunJudgment
  /** 这份判定对应的作品哈希（projectHash 口径）。 */
  projectHash: string
  /** 本次运行最后一帧的 timeLeft（供第一关预测对照用，读自真实轨迹）。 */
  finalTimeLeft: number
  /** 广播“游戏结束”之后得分是否还在变（读自真实轨迹）。 */
  scoreChangedAfterBroadcast: boolean
}

export default function G2U3L05StudioPage() {
  const [panelOpen, setPanelOpen] = useState(false)
  const [levelId, setLevelId] = useState<LevelId>('explore')
  const [results, setResults] = useState<
    Partial<Record<LevelId, LevelResult>>
  >({})
  const [checking, setChecking] = useState(false)
  const [projectReady, setProjectReady] = useState(false)
  // 恢复校验失败后锁死等刷新（#628 L02 同款）：检查/切关/导入/
  // 恢复初始作品全部禁用，编辑器里的不明内容绝不能再存回库里。
  const [restoreFailed, setRestoreFailed] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [notice, setNotice] = useState('')
  const [revealedHints, setRevealedHints] = useState(0)
  const [predictionTime, setPredictionTime] = useState('')
  const [predictionAfter, setPredictionAfter] = useState<string | null>(null)

  const [savePhase, setSavePhase] = useState<SavePhase>('unsaved')
  const [savedInfo, setSavedInfo] = useState<{
    at: number
    hash: string
  } | null>(null)
  const [saveError, setSaveError] = useState('')

  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const clientRef = useRef<ScratchBridgeClient | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const runIdRef = useRef(0)
  const levelIdRef = useRef(levelId)
  levelIdRef.current = levelId

  const content = L05_CONTENT[levelId]
  const result = results[levelId]
  const judgment = result?.judgment
  const passedLevels = useMemo(
    () =>
      L05_LEVEL_ORDER.filter((id) => {
        const j = results[id]?.judgment
        return j?.status === 'judged' && j.passed
      }),
    [results],
  )

  /* ---------- 保存：桥接/文件来的作品统一走这里 ---------- */

  const persistProject = useCallback(
    async (sb3: ArrayBuffer, level: LevelId): Promise<string | null> => {
      setSavePhase('saving')
      setSaveError('')
      try {
        const stored = await saveLevelProject(level, sb3)
        const project = await parseSb3(sb3)
        const hash = projectHash(project)
        setSavedInfo({ at: stored.savedAt, hash })
        setSavePhase('saved')
        return hash
      } catch (error) {
        setSavePhase('failed')
        setSaveError(
          error instanceof Error ? error.message : '保存到本机失败',
        )
        return null
      }
    },
    [],
  )

  /**
   * 载入一份存档并强校验：等编辑器里的工程结构有效，再比对
   * 角色/舞台名集合。返回载入的工程，名集合对不上返回 null
   * （调用方按恢复失败处理：置 restoreFailed 锁死，不设已保存、
   * 不放行）。初始恢复与切关共用（L06 loadStoredAndCheck 同款）。
   */
  const loadStoredAndCheck = useCallback(
    async (bytes: ArrayBuffer): Promise<ScratchProject | null> => {
      const client = clientRef.current
      if (!client) return null
      await client.loadProject({ format: 'sb3', data: bytes })
      const check = await client.waitUntilProjectValid()
      const expected = await parseSb3(bytes)
      if (!sameTargetNames(check.project, expected)) return null
      return check.project
    },
    [],
  )

  /* ---------- 桥接接线与恢复（与 L02 同一竞态纪律） ---------- */

  useEffect(() => {
    if (!GUI_CONFIGURED || !GUI_ORIGIN) return
    const iframe = iframeRef.current
    if (!iframe) return
    let cancelled = false
    let client: ScratchBridgeClient
    try {
      client = new ScratchBridgeClient({
        iframe,
        targetOrigin: GUI_ORIGIN,
        allowlist: [GUI_ORIGIN],
      })
    } catch (error) {
      setNotice(
        `创作环境配置有误：${error instanceof Error ? error.message : String(error)}`,
      )
      return
    }
    clientRef.current = client
    client.start()
    const setup = async () => {
      try {
        await client.waitUntilProjectNonEmpty()
        if (cancelled) return
        // 恢复完成前 projectReady 保持 false：检查/切关保持禁用，
        // 避免把 GUI 默认作品写进本机库覆盖已保存作品（#542 纪律）。
        setRestoring(true)
        const last = await loadLastLevel().catch(() => null)
        const target =
          last && L05_LEVEL_ORDER.includes(last) ? last : 'explore'
        if (cancelled) return
        setLevelId(target)
        const stored = await loadLevelProject(target).catch(() => null)
        if (cancelled) return
        if (stored) {
          const restored = await loadStoredAndCheck(stored.bytes)
          if (cancelled) return
          if (!restored) {
            // 恢复失败：fail-closed，锁死等刷新——不设已保存、不放行
            // 检查/切关、不退回初始作品；已保存的作品还在库里。
            setRestoreFailed(true)
            setNotice(
              '恢复失败：编辑器里的作品与你保存的不一致（角色/舞台对不上），没有载入初始作品。请刷新页面重试；已保存的作品还在库里。',
            )
            return
          }
          setSavedInfo({
            at: stored.savedAt,
            hash: projectHash(restored),
          })
          setSavePhase('saved')
          setNotice(
            `已恢复你上次在「${L05_LEVEL_TITLES[target]}」保存的作品。可以接着改，或在关卡面板里换一关。`,
          )
        } else {
          const starter = await buildLevelStarterSb3(target)
          await client.loadProject({ format: 'sb3', data: starter })
          if (cancelled) return
          setNotice(
            target === 'explore'
              ? '第一关的程序已经搭好放在编辑器里。先在关卡面板里写下你的预测，再点“检查我的作品”看真实结果。'
              : `已载入「${L05_LEVEL_TITLES[target]}」的初始作品：舞台和角色都准备好了，倒计时的程序等你来搭。`,
          )
        }
        if (cancelled) return
        setProjectReady(true)
      } catch (error) {
        if (!cancelled) {
          setNotice(
            `创作环境还没准备好：${error instanceof Error ? error.message : String(error)}。可以刷新页面重试。`,
          )
        }
      } finally {
        if (!cancelled) setRestoring(false)
      }
    }
    void setup()
    return () => {
      cancelled = true
      client.dispose()
      clientRef.current = null
    }
  }, [loadStoredAndCheck])

  /* ---------- 检查：直读 → 保存 → 真实运行 → 三层判定 ---------- */

  const handleBridgeCheck = useCallback(async () => {
    const client = clientRef.current
    if (!client || !projectReady || restoreFailed || checking) return
    const level = levelIdRef.current
    setChecking(true)
    setNotice('')
    try {
      const res = await client.getProject()
      const savedHash = await persistProject(res.sb3, level)
      const { runProjectTrace } = await import('../run-trace')
      runIdRef.current += 1
      const trace = await runProjectTrace(res.sb3, {
        levelId: level,
        runId: runIdRef.current,
        fingerprint: projectHash(res.project),
      })
      const judged = judgeRun(trace, L05_LEVELS[level])
      const firstBroadcast = trace.broadcasts[0]
      const scoreAtOver =
        firstBroadcast !== undefined
          ? (trace.frames.find((f) => f.frame === firstBroadcast)?.score ??
            0)
          : 0
      setResults((prev) => ({
        ...prev,
        [level]: {
          judgment: judged,
          projectHash: projectHash(res.project),
          finalTimeLeft: finalOf(trace)?.timeLeft ?? 0,
          scoreChangedAfterBroadcast:
            firstBroadcast !== undefined &&
            trace.frames.some(
              (f) => f.frame > firstBroadcast && f.score !== scoreAtOver,
            ),
        },
      }))
      setRevealedHints(0)
      if (!savedHash) {
        setNotice(
          '检查完成了，但作品没能保存到本机（见顶栏保存状态）。判定结果只对这一次检查的作品有效。',
        )
      }
    } catch (error) {
      setNotice(
        `检查失败：${error instanceof Error ? error.message : '未知错误'}。你的作品还在编辑器里，没有丢。`,
      )
    } finally {
      setChecking(false)
    }
  }, [checking, persistProject, projectReady, restoreFailed])

  /* ---------- 切关：先保存当前关，校验目标关后再切换 ---------- */

  const switchLevel = useCallback(
    async (target: LevelId) => {
      const client = clientRef.current
      if (!client || !projectReady || restoreFailed || checking) return
      if (target === levelIdRef.current) return
      setNotice('')
      try {
        const res = await client.getProject()
        const ok = await persistProject(res.sb3, levelIdRef.current)
        if (!ok) {
          setNotice(
            '当前这一关的作品没能保存到本机，先不切换关卡。处理好保存问题（或先在编辑器里导出 .sb3 备份）后再试。',
          )
          return
        }
      } catch {
        setNotice('还没能读到当前作品，先不切换关卡。请稍等再试。')
        return
      }
      // 先把目标关的作品载入并校验，通过了再切换关卡状态；
      // 校验失败锁死等刷新：编辑器里是不明内容，不设已保存、
      // 不放行检查/切关，绝不能让一次检查把它作为当前关存回库里。
      try {
        const stored = await loadLevelProject(target).catch(() => null)
        let restored: ScratchProject | null = null
        if (stored) {
          restored = await loadStoredAndCheck(stored.bytes)
          if (!restored) {
            setRestoreFailed(true)
            setNotice(
              '切关恢复失败：目标关保存的作品与编辑器里载入的不一致（角色/舞台对不上），没有切换关卡。请刷新页面重试；已保存的作品还在库里。',
            )
            return
          }
        }
        setLevelId(target)
        setRevealedHints(0)
        setPredictionTime('')
        setPredictionAfter(null)
        void saveLastLevel(target).catch(() => undefined)
        if (stored && restored) {
          setSavedInfo({
            at: stored.savedAt,
            hash: projectHash(restored),
          })
          setSavePhase('saved')
          setNotice(
            `已切到「${L05_LEVEL_TITLES[target]}」，载入的是你上次保存的这一关作品。`,
          )
        } else {
          const starter = await buildLevelStarterSb3(target)
          await client.loadProject({ format: 'sb3', data: starter })
          setSavePhase('unsaved')
          setSavedInfo(null)
          setNotice(
            target === 'explore'
              ? '第一关的程序已经搭好。先写下预测，再点检查。'
              : `已切到「${L05_LEVEL_TITLES[target]}」：这是这一关的初始作品，倒计时的程序等你来搭。`,
          )
        }
      } catch (error) {
        setNotice(
          `切关时载入作品失败：${error instanceof Error ? error.message : '未知错误'}。`,
        )
      }
    },
    [checking, loadStoredAndCheck, persistProject, projectReady, restoreFailed],
  )

  /* ---------- 文件：导入 / 恢复本关初始作品 ---------- */

  const handleImportFile = useCallback(
    async (file: File) => {
      const client = clientRef.current
      if (!client || !projectReady || restoreFailed) return
      const level = levelIdRef.current
      setNotice('')
      try {
        await parseSb3File(file)
        const bytes = await file.arrayBuffer()
        if (bytes.byteLength > BRIDGE_MAX_PAYLOAD_BYTES) {
          throw new Error('文件超过 5MB 上限，无法载入')
        }
        await persistProject(bytes, level)
        await client.loadProject({ format: 'sb3', data: bytes })
        setResults((prev) => ({ ...prev, [level]: undefined }))
        setNotice(
          `已导入 ${file.name}（作为「${L05_LEVEL_TITLES[level]}」的作品）。点“检查我的作品”可以判定它。`,
        )
      } catch (error) {
        setNotice(
          `导入失败：${error instanceof Error ? error.message : '这不是有效的 .sb3 作品'}。编辑器里的作品没有被改动。`,
        )
      }
    },
    [persistProject, projectReady, restoreFailed],
  )

  const handleRestoreStarter = useCallback(async () => {
    const client = clientRef.current
    if (!client || !projectReady || restoreFailed) return
    const level = levelIdRef.current
    setNotice('')
    try {
      const starter = await buildStarterSb3(starterProgramFor(level))
      await client.loadProject({ format: 'sb3', data: starter })
      setResults((prev) => ({ ...prev, [level]: undefined }))
      setSavePhase('unsaved')
      setSavedInfo(null)
      setNotice(
        `已恢复「${L05_LEVEL_TITLES[level]}」的初始作品。点“检查我的作品”会把新作品保存到本机。`,
      )
    } catch (error) {
      setNotice(
        `恢复初始作品失败：${error instanceof Error ? error.message : '未知错误'}。`,
      )
    }
  }, [projectReady, restoreFailed])

  /* ---------- 外壳接线 ---------- */

  const lesson = useMemo(() => buildL05StudioLesson(levelId), [levelId])

  const saveState: SaveState =
    savePhase === 'saved'
      ? 'saved'
      : savePhase === 'failed'
        ? 'failed'
        : 'unsaved'
  const saveMessage = restoring
    ? '正在恢复上次保存的作品…'
    : savePhase === 'saving'
      ? '正在保存到本机…'
      : savePhase === 'saved' && savedInfo
        ? `最后保存 ${new Date(savedInfo.at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`
        : savePhase === 'failed'
          ? `未能保存${saveError ? `：${saveError}` : ''}。点“检查我的作品”会重试保存`
          : null

  const shellControl: ShellControl = useMemo(
    () => ({
      run: () => {},
      stop: () => {},
      save: () => {
        void handleBridgeCheck()
      },
      running: checking,
      saveState,
      judgment: null,
      file: {
        newLesson: () => {},
        export: () => {},
        import: () => fileRef.current?.click(),
        reset: () => {
          void handleRestoreStarter()
        },
        capabilities: {
          canNew: false,
          canSave: true,
          canExport: false,
          canImport: true,
          canReset: true,
        },
      },
      topbar: {
        showGoal: false,
        showHelp: false,
        actions: [
          {
            label: panelOpen ? '收起关卡' : '关卡',
            testId: 'l05-levels-toggle',
            onClick: () => setPanelOpen((v) => !v),
          },
          {
            label: checking ? '检查中…' : '检查我的作品',
            testId: 'l05-check-button',
            primary: true,
            disabled:
              !GUI_CONFIGURED || !projectReady || restoreFailed || checking,
            onClick: () => {
              void handleBridgeCheck()
            },
          },
        ],
      },
    }),
    [
      checking,
      saveState,
      handleBridgeCheck,
      handleRestoreStarter,
      panelOpen,
      projectReady,
      restoreFailed,
    ],
  )

  /* ---------- 渲染 ---------- */

  return (
    <StudioShell
      lesson={lesson}
      saveState={saveState}
      saveMessage={saveMessage}
      shellControl={shellControl}
    >
      <div
        data-testid="l05-studio-main"
        style={{
          position: 'relative',
          flex: 1,
          minHeight: 0,
          display: 'flex',
          background: '#fff',
        }}
      >
        <style>{`
          .l05-narrow-note { display: none; }
          @media (max-width: 1023px) {
            .l05-narrow-note {
              display: block; position: absolute; left: 12px; bottom: 12px; z-index: 15;
              max-width: min(420px, calc(100vw - 24px));
              background: #fff5e9; border: 1px solid #ffba47; border-radius: 10px;
              padding: 8px 10px; font-size: 12px; line-height: 1.6; color: #7a4d12;
            }
          }
        `}</style>

        {GUI_CONFIGURED ? (
          <iframe
            ref={iframeRef}
            title="Scratch GUI — 倒计时游戏结束创作环境"
            src={GUI_URL}
            data-testid="l05-gui-iframe"
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              display: 'block',
            }}
          />
        ) : (
          <div
            data-testid="l05-gui-not-configured"
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 32,
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                maxWidth: 560,
                border: `1px solid ${BORDER}`,
                borderRadius: 12,
                padding: 24,
                background: CARD,
                lineHeight: 1.8,
                fontSize: 15,
                color: TEXT,
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 17, marginBottom: 8 }}>
                创作环境地址未配置，请联系负责人
              </div>
              <div>
                Scratch 创作环境（GUI）需要部署时配置地址
                （NEXT_PUBLIC_SCRATCH_GUI_URL），当前没有配置，
                所以这里不显示编辑器，也不会去连任何本机地址。
              </div>
            </div>
          </div>
        )}

        <p data-testid="l05-narrow-note" className="l05-narrow-note">
          小屏幕提示：Scratch 编辑器自己的“文件”菜单在这个宽度下点不到
          （Scratch 本身的限制）。保存、检查和切换关卡请用上方顶栏；
          导出 .sb3 请在大屏幕上用编辑器自己的文件菜单。
        </p>

        {panelOpen && (
          <aside
            data-testid="l05-guide"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: 'min(360px, 92vw)',
              zIndex: 20,
              background: CARD,
              color: TEXT,
              borderRight: `1px solid ${BORDER}`,
              padding: 16,
              overflowY: 'auto',
              boxSizing: 'border-box',
            }}
          >
            <p data-testid="l05-passed-count">
              已通过 {passedLevels.length} / {L05_LEVEL_ORDER.length} 关
            </p>

            {L05_LEVEL_ORDER.map((id) => {
              const isCurrent = id === levelId
              const j = results[id]?.judgment
              const passed = j?.status === 'judged' && j.passed
              if (!isCurrent) {
                return (
                  <div key={id}>
                    <button
                      type="button"
                      data-testid={`l05-level-switch-${id}`}
                      disabled={!projectReady || restoreFailed || checking}
                      onClick={() => void switchLevel(id)}
                    >
                      {L05_CONTENT[id].title}
                      {passed ? '（已通过）' : ''}
                    </button>
                  </div>
                )
              }
              return (
                <section key={id} data-testid={`l05-level-current-${id}`}>
                  <h3>
                    {content.title}
                    {passed ? '（已通过）' : ''}
                  </h3>
                  <p>
                    <strong>任务：</strong>
                    {content.task}
                  </p>
                  <p>
                    <strong>这样做：</strong>
                    {content.step}
                  </p>
                  <p>
                    <strong>预期结果：</strong>
                    {id === 'explore'
                      ? `timeLeft 最后会变成 ${L05_LEVELS.explore.startSeconds - L05_DEMO_REPEAT}（从 ${L05_LEVELS.explore.startSeconds} 数 ${L05_DEMO_REPEAT} 次），广播之后得分不再变化——先写下你的预测，再点检查看真实结果`
                      : `timeLeft 从 ${L05_LEVELS[id].startSeconds} 秒数到 0，广播一次“游戏结束”，之后得分不再变化`}
                  </p>

                  {id === 'explore' && content.prediction && (
                    <fieldset data-testid="l05-prediction">
                      <legend>先写下你的预测</legend>
                      <label>
                        {content.prediction.numberLabel}
                        <input
                          data-testid="l05-prediction-time"
                          inputMode="numeric"
                          value={predictionTime}
                          onChange={(e) => setPredictionTime(e.target.value)}
                        />
                      </label>
                      <div>
                        <span>{content.prediction.choiceLabel}</span>
                        {content.prediction.choices.map((choice) => (
                          <button
                            key={choice}
                            type="button"
                            data-testid={`l05-prediction-${choice}`}
                            aria-pressed={predictionAfter === choice}
                            onClick={() => setPredictionAfter(choice)}
                          >
                            {choice}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  )}

                  {content.hints.length > 0 && (
                    <div>
                      {revealedHints === 0 ? (
                        <button
                          type="button"
                          data-testid="l05-hint-reveal"
                          onClick={() => setRevealedHints(1)}
                        >
                          需要提示？
                        </button>
                      ) : (
                        <>
                          <ol data-testid="l05-hints">
                            {content.hints
                              .slice(0, revealedHints)
                              .map((hint) => (
                                <li key={hint}>{hint}</li>
                              ))}
                          </ol>
                          {revealedHints < content.hints.length && (
                            <button
                              type="button"
                              data-testid="l05-hint-reveal"
                              onClick={() => setRevealedHints((n) => n + 1)}
                            >
                              再给一条提示
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {judgment && (
                    <div data-testid="l05-result">
                      {judgment.status === 'not-judged' ? (
                        <p data-testid="l05-not-judged">
                          这一次没有判定：{judgment.reason}
                        </p>
                      ) : (
                        <>
                          <p data-testid="l05-conclusion">
                            <strong>{judgment.conclusion}</strong>
                          </p>
                          <ul>
                            <li data-testid="l05-layer-stage">
                              {judgment.stage.passed ? '✓ ' : '✗ '}
                              {judgment.stage.line}
                            </li>
                            <li data-testid="l05-layer-task">
                              {judgment.task.passed ? '✓ ' : '✗ '}
                              {judgment.task.line}
                            </li>
                            <li data-testid="l05-layer-knowledge">
                              {judgment.knowledge.passed ? '✓ ' : '✗ '}
                              {judgment.knowledge.line}
                            </li>
                          </ul>
                          <p>{judgment.understanding}</p>
                          {id === 'explore' &&
                            result &&
                            (predictionTime !== '' || predictionAfter) && (
                              <p data-testid="l05-prediction-compare">
                                你的预测：timeLeft 最后是
                                {predictionTime || '（没填）'}，
                                广播之后得分还会不会变：
                                {predictionAfter ?? '（没选）'}。真实结果：
                                timeLeft 最后是 {result.finalTimeLeft}，
                                广播之后得分
                                {result.scoreChangedAfterBroadcast
                                  ? '还在变'
                                  : '不再变化'}
                                。
                                {content.reflection[0]}
                              </p>
                            )}
                          {!judgment.passed && (
                            <p>
                              下一步：看上面哪一层没过，对照提示改一改程序，
                              再点一次检查。
                            </p>
                          )}
                          {judgment.passed &&
                            L05_LEVEL_ORDER.indexOf(id) <
                              L05_LEVEL_ORDER.length - 1 && (
                              <p>
                                下一步：这一关过了！点下面的关卡名字，
                                去试试下一关。
                              </p>
                            )}
                        </>
                      )}
                      <p>
                        这份结果只对刚才检查的那一版作品有效；之后在编辑器
                        里再改动，要再点一次“检查我的作品”才会保存新版本
                        并重新判定。
                      </p>
                    </div>
                  )}
                </section>
              )
            })}

            {notice && <p data-testid="l05-notice">{notice}</p>}

            <input
              ref={fileRef}
              data-testid="l05-file-input"
              type="file"
              accept=".sb3"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void handleImportFile(file)
              }}
            />
          </aside>
        )}
      </div>
    </StudioShell>
  )
}
