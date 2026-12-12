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
 * - 切关先保存当前关、再校验目标关存档，通过才切状态（失败
 *   留在当前关，不丢作品、不置已保存）；恢复回到上次的关卡
 *   与其在本机的作品，没有才载入初始作品。
 *
 * 恢复校验（P0-6 强校验，复用 OPS-071 共享模块
 * `validateRestoredProject`）：载入存档后调
 * client.waitUntilProjectValid()，再比对编辑器里作品与已保存
 * 作品的有效内容（脚本、变量、列表、广播、造型、声音、当前造型、
 * 角色位置/朝向/大小/显示状态、自定义积木 mutation、造型顺序）；
 * 对不上视为恢复失败——不设已保存、不放行检查/切关，提示恢复
 * 失败并给出具体原因；载入失败不退回初始作品
 * （fail-closed，等刷新）。不用 L02 旧的弱校验
 * `targets.length > 0`（空作品以外的任何错作品都会漏过），也不用
 * 本课旧分支的本地名集合校验（同名角色换了脚本也能通过）。
 *
 * 身份与隔离（HOLD 收口 1，复用 OPS-072 同款）：作品与 lastLevel
 * 按 owner 隔离（owner 来自 `useResolvedDraftOwner()`，即仓库唯一
 * 的身份来源 `currentLessonDraftOwner()`；未确认时不读不写；账号
 * 中途切换锁住课堂，不重读他人存档）。
 *
 * 读取区分（HOLD 收口 2，复用 OPS-072 同款）：初始化与切关读存档
 * 时，确实不存在走“无存档”载入初始作品；读取异常（库报错、记录
 * 损坏）进 fail-closed，不载入初始作品、不放行保存。
 *
 * 保存守卫（OPS-071 U4 同款 `decidePersistSave`）：回退态（存档
 * 恢复失败、已退回初始作品）下无论待写内容改没改过都不许写；
 * 待写是初始作品、库里已有非初始存档时也拦截；显式重置/导入
 * （用户明确点的另一条路径）跳过守卫。跨关写入拦截：保存只允
 * 许写发起时那一关。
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
import {
  decidePersistSave,
  hashOfSb3,
  validateRestoredProject,
} from '@/features/lessons/dance-show/restore-guard'
import { StudioShell } from '@/features/lessons/studio/studio-shell'
import { useDraftOwnerLock } from '@/features/lessons/use-draft-owner-lock'
import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'
import { recordCourseCompletion, studioCompletionReady } from '@/features/progress/course-completion'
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
  type StoredProject,
} from '../project-store'

// 恢复失败提示：保留“编辑器里的作品与你保存的不一致”这一孩子可读的
// 说法，括号里附共享校验给出的具体原因（OPS-071 同款）。
function restoreFailedNotice(reason: string | null): string {
  return `恢复失败：编辑器里的作品与你保存的不一致${reason ? `（${reason}）` : ''}，没有载入初始作品。请刷新页面重试；已保存的作品还在库里。`
}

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

type SavePhase = 'unsaved' | 'saving' | 'saved' | 'failed'

/**
 * OPS-072 同款：页面异步操作的种类。导入、重置、检查、切关共用一把
 * 同步互斥锁（operationRef），同一时间只允许一个操作在跑；进行中
 * 其他操作一律不放行。
 */
type PageOperation = 'check' | 'switch' | 'import' | 'reset'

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
  // 切关进行中：检查/切关/重置/导入都不放行（按钮禁用由 state 管，互斥由 operationRef 管）。
  const [switching, setSwitching] = useState(false)
  const [projectReady, setProjectReady] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [restoreFailed, setRestoreFailed] = useState(false)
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

  // HOLD 收口 1：身份确认前不读不写。owner 来自仓库唯一的身份来源
  // `currentLessonDraftOwner()`（`useResolvedDraftOwner` 在客户端解析，
  // 未确认时为 null）；ownerLocked 在身份未确认或账号中途切换时为真。
  const owner = useResolvedDraftOwner()
  const ownerLocked = useDraftOwnerLock(owner)
  const identityPending = owner === null

  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const clientRef = useRef<ScratchBridgeClient | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const runIdRef = useRef(0)
  const levelIdRef = useRef(levelId)
  levelIdRef.current = levelId

  // 四操作共用一把同步互斥锁：都在入口同步抢锁（第一个 await 之前），
  // 进行中其他操作一律不放行，finally 释放。只用 ref 判锁，不等 state
  // 刷新——state 版的 checking/switching 只负责按钮禁用，不管互斥。
  // 锁的持有者只能由自己释放，避免一个操作的 finally 误放另一个操作的锁。
  const operationRef = useRef<PageOperation | null>(null)
  const tryStartOperation = useCallback((kind: PageOperation): boolean => {
    if (operationRef.current !== null) return false
    operationRef.current = kind
    return true
  }, [])
  const endOperation = useCallback((kind: PageOperation): void => {
    if (operationRef.current === kind) operationRef.current = null
  }, [])

  // OPS-071 U4 同款：正处在“存档恢复失败、已退回初始作品”状态的关卡。
  // 集合里的关无论待写内容改没改过，都不许经普通检查/切关保存覆盖原
  // 存档；只有显式重置/导入（另一条用户明确点的路径）才清掉。
  const fellBackLevelsRef = useRef<Set<LevelId>>(new Set())
  // 显式“恢复初始作品”/“导入 .sb3”后，下一次保存允许写初始作品内容；
  // 恢复失败退回的初始作品不设此旗，保存守卫仍会拦。
  const allowStarterOverwriteRef = useRef(false)
  // 各关初始作品的桥接侧往返哈希（载入初始作品时记下，与检查时
  // getProject 同一条序列化路径），供保存守卫识别“未经改动的初始作品”。
  const starterHashRef = useRef<Partial<Record<LevelId, string>>>({})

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

  // OPS-082 P1-04: 全部关卡真实判定通过（页面既有「已通过 x/y 关」
  // 口径）才登记统一完成；身份锁定/未确认时不登记，保存作品不登记。
  // explore 预测仅教学观察/对照，不要求预测正确（必填规则不变），不参与登记。
  useEffect(() => {
    if (owner && studioCompletionReady(passedLevels.length, L05_LEVEL_ORDER.length, ownerLocked)) {
      recordCourseCompletion(owner, 'G2-U3-L05')
    }
  }, [owner, ownerLocked, passedLevels])

  /* ---------- 保存：桥接/文件来的作品统一走这里 ---------- */

  const persistProject = useCallback(
    async (sb3: ArrayBuffer, level: LevelId): Promise<string | null> => {
      // 身份未确认时不写库（四操作入口已拦，这里是纵深防线）。
      if (!owner) return null
      // 跨关写入拦截：保存只允许写发起时那一关；若页面已切到别的关
      // （陈旧的异步续体），拒绝写入、不动库（OPS-071 U4 同款）。
      if (level !== levelIdRef.current) {
        setSavePhase('failed')
        setSaveError('关卡已切换，这次保存没有写入，避免写到别的关。')
        return null
      }
      setSavePhase('saving')
      setSaveError('')
      try {
        // OPS-071 保存守卫统一走 decidePersistSave（U4 同款）。
        // 显式重置/导入消耗 allowStarter 后跳过守卫；否则回退态下
        // 无论待写内容改没改过都不许写，待写是初始作品、库里已有
        // 非初始存档时也拦截。
        const allowStarter = allowStarterOverwriteRef.current
        allowStarterOverwriteRef.current = false
        if (!allowStarter) {
          const [incomingHash, storedHash, starterHash] = await Promise.all([
            hashOfSb3(sb3),
            (async () => {
              // 读旧存档是保存守卫的前提：读不到就不知道库里有
              // 什么，必须终止本次保存。异常不捕获，直接上抛到
              // 外层 catch 置失败态，saveLevelProject 不执行，
              // 绝不在“旧存档未知”的情况下写库覆盖原存档
              // （ChatGPT 首次复核收口）。
              const prev = await loadLevelProject(owner, level)
              return prev ? await hashOfSb3(prev.bytes) : null
            })(),
            (async () => {
              const cached = starterHashRef.current[level]
              if (cached) return cached
              try {
                const starterBytes = await buildLevelStarterSb3(level)
                const hash = await hashOfSb3(starterBytes)
                if (hash) starterHashRef.current[level] = hash
                return hash
              } catch {
                return null
              }
            })(),
          ])
          const decision = decidePersistSave({
            fellBack: fellBackLevelsRef.current.has(level),
            explicitReset: false,
            incomingHash,
            storedHash,
            starterHash,
          })
          if (decision.blocked) {
            setSavePhase('failed')
            setSaveError(
              decision.reason === 'fallback'
                ? '这一关的存档还没恢复成功，当前是初始作品，未覆盖已保存的作品。请刷新页面重试恢复，或点“恢复初始作品”重新开始。'
                : '当前还是初始作品，未覆盖已保存的作品',
            )
            return null
          }
        }
        const stored = await saveLevelProject(owner, level, sb3)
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
    [owner],
  )

  /* ---------- 恢复校验：载入存档后等作品有效再比对有效内容 ---------- */

  /**
   * 恢复校验：载入存档后等作品结构有效，再用共享
   * `validateRestoredProject` 比对编辑器里作品与已保存作品的
   * 有效内容；对不上返回 project null + 中文原因（恢复失败）。
   */
  const verifyRestoredProject = useCallback(
    async (
      client: ScratchBridgeClient,
      expectedBytes: ArrayBuffer,
    ): Promise<{ project: ScratchProject | null; reason: string | null }> => {
      const check = await client.waitUntilProjectValid()
      const expected = await parseSb3(expectedBytes)
      const validation = validateRestoredProject(check.project, expected)
      return validation.ok
        ? { project: check.project, reason: null }
        : { project: null, reason: validation.reason }
    },
    [],
  )

  /* ---------- 桥接接线与恢复（与 L02 同一竞态纪律） ---------- */

  // 桥接只建一次（与身份无关）：建好、等 GUI 作品非空后置 clientReady；
  // 存档恢复在下一条 effect 里，等身份确认后再读库。
  const [clientReady, setClientReady] = useState(false)
  // 恢复只做一次：第一次确认的 owner 被采用，之后账号切换不重读
  // （四操作入口与按钮都查 ownerLocked，存档不再重读）。
  const adoptedOwnerRef = useRef<string | null>(null)
  const restoreDoneRef = useRef(false)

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
    const waitReady = async () => {
      try {
        await client.waitUntilProjectNonEmpty()
        if (cancelled) return
        setClientReady(true)
      } catch (error) {
        if (!cancelled) {
          setNotice(
            `创作环境还没准备好：${error instanceof Error ? error.message : String(error)}。可以刷新页面重试。`,
          )
        }
      }
    }
    void waitReady()
    return () => {
      cancelled = true
      client.dispose()
      clientRef.current = null
    }
  }, [])

  /* ---------- 恢复：身份确认后读本机存档 ---------- */

  useEffect(() => {
    if (!clientReady || owner === null) return
    if (restoreDoneRef.current) return
    if (
      adoptedOwnerRef.current !== null &&
      adoptedOwnerRef.current !== owner
    ) {
      // 账号中途切换：不读新账号的存档，锁住等刷新（四操作入口与
      // 按钮都查 ownerLocked；顶栏与面板提示见 saveMessage/notice）。
      setNotice(
        '当前账号无法确认，课堂草稿已锁定。请恢复原账号后重新打开课堂。',
      )
      return
    }
    adoptedOwnerRef.current = owner
    const client = clientRef.current
    if (!client) return
    let cancelled = false
    const setup = async () => {
      try {
        // 恢复完成前 projectReady 保持 false：检查/切关保持禁用，
        // 避免把 GUI 默认作品写进本机库覆盖已保存作品（#542 纪律）。
        setRestoring(true)
        // HOLD 收口 2：存档读不到分两种——确实不存在（null）走“无存档”
        // 载入初始作品；读取异常（库报错、记录损坏）抛错，进 fail-closed，
        // 不载入初始作品、不放行保存（projectReady 保持 false）。
        let last: LevelId | null
        let stored: StoredProject | null
        let target: LevelId = 'explore'
        try {
          last = await loadLastLevel(owner)
          target =
            last && L05_LEVEL_ORDER.includes(last) ? last : 'explore'
          if (cancelled) return
          setLevelId(target)
          stored = await loadLevelProject(owner, target)
        } catch (error) {
          if (cancelled) return
          fellBackLevelsRef.current.add(target)
          restoreDoneRef.current = true
          setRestoreFailed(true)
          setSavePhase('failed')
          setNotice(
            `读不到已保存的作品：${error instanceof Error ? error.message : '本机作品库读取失败'}。没有载入初始作品，请刷新页面重试；已保存的作品还在库里。`,
          )
          return
        }
        if (cancelled) return
        if (stored) {
          await client.loadProject({ format: 'sb3', data: stored.bytes })
          const { project: restored, reason } =
            await verifyRestoredProject(client, stored.bytes)
          if (cancelled) return
          if (restored) {
            fellBackLevelsRef.current.delete(target)
            setSavedInfo({
              at: stored.savedAt,
              hash: projectHash(restored),
            })
            setSavePhase('saved')
            setNotice(
              `已恢复你上次在「${L05_LEVEL_TITLES[target]}」保存的作品。可以接着改，或在关卡面板里换一关。`,
            )
          } else {
            // 恢复失败：不设已保存、不放行检查/切关，不载入初始作品。
            fellBackLevelsRef.current.add(target)
            setRestoreFailed(true)
            setSavePhase('failed')
            setNotice(restoreFailedNotice(reason))
            restoreDoneRef.current = true
            return
          }
        } else {
          const starter = await buildLevelStarterSb3(target)
          const starterHash = await hashOfSb3(starter)
          if (starterHash) starterHashRef.current[target] = starterHash
          await client.loadProject({ format: 'sb3', data: starter })
          fellBackLevelsRef.current.delete(target)
          if (cancelled) return
          setNotice(
            target === 'explore'
              ? '第一关的程序已经搭好放在编辑器里。先在关卡面板里写下你的预测，再点“检查我的作品”看真实结果。'
              : `已载入「${L05_LEVEL_TITLES[target]}」的初始作品：舞台和角色都准备好了，倒计时的程序等你来搭。`,
          )
        }
        if (cancelled) return
        restoreDoneRef.current = true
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
    }
  }, [clientReady, owner, verifyRestoredProject])

  /* ---------- 检查：直读 → 保存 → 真实运行 → 三层判定 ---------- */

  const handleBridgeCheck = useCallback(async () => {
    const client = clientRef.current
    if (
      !client ||
      !projectReady ||
      restoreFailed ||
      ownerLocked ||
      !tryStartOperation('check')
    )
      return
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
      endOperation('check')
    }
  }, [endOperation, ownerLocked, persistProject, projectReady, restoreFailed, tryStartOperation])

  /* ---------- 切关：先保存当前关，再载入目标关 ---------- */

  const switchLevel = useCallback(
    async (target: LevelId) => {
      const client = clientRef.current
      // 显式判空收窄 owner：ownerLocked 已在身份未确认时拦住切关，但
      // 类型检查无法从布尔值反推 owner 非空；显式收窄后，本回调内
      // 传给 project-store 的 owner 均为 string。
      if (
        !client ||
        !projectReady ||
        restoreFailed ||
        ownerLocked ||
        owner === null ||
        !tryStartOperation('switch')
      )
        return
      if (target === levelIdRef.current) {
        endOperation('switch')
        return
      }
      // 切关绑定发起时的关卡：先保存的只能是当前这一关，载入的只能是
      // 目标这一关；进行中检查/导入/重置都被互斥锁拦住，不会跨关写入。
      const fromId = levelIdRef.current
      setSwitching(true)
      setNotice('')
      try {
        try {
          const res = await client.getProject()
          const ok = await persistProject(res.sb3, fromId)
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
        // 先把目标关的作品载入并校验，通过了再切换关卡状态
        // （先校验后切关，与 L06 一致）；校验失败留在当前关，
        // 面板显示的关卡与编辑器内容一致，当前关作品已经存好。
        // 注意：初始作品也在提交关卡状态之前载入——载入失败时
        // 关卡状态还没动，catch 里“还留在上一关”才成立。
        let restored: ScratchProject | null = null
        let hasStored = false
        let storedAt = 0
        try {
          // HOLD 收口 2：读存档不再吞错——确实不存在返回 null 走初始
          // 作品；读取异常抛错，进外层 catch 的 fail-closed（留在当前关）。
          const stored = await loadLevelProject(owner, target)
          if (stored) {
            hasStored = true
            storedAt = stored.savedAt
            await client.loadProject({ format: 'sb3', data: stored.bytes })
            const checked = await verifyRestoredProject(client, stored.bytes)
            restored = checked.project
            if (!restored) {
              fellBackLevelsRef.current.add(target)
              setRestoreFailed(true)
              setSavePhase('failed')
              setSavedInfo(null)
              setNotice(restoreFailedNotice(checked.reason))
              return
            }
            fellBackLevelsRef.current.delete(target)
          } else {
            const starter = await buildLevelStarterSb3(target)
            const starterHash = await hashOfSb3(starter)
            if (starterHash) starterHashRef.current[target] = starterHash
            await client.loadProject({ format: 'sb3', data: starter })
            fellBackLevelsRef.current.delete(target)
          }
        } catch (error) {
          // 目标关作品载入失败（桥接无响应或载入抛错）：留在当前关，
          // 并锁住编辑器，等刷新重试——此时编辑器里的内容状态不明，
          // 不放行检查/切关（OPS-071 切关载入失败同款 fail-closed）。
          fellBackLevelsRef.current.add(target)
          setRestoreFailed(true)
          setSavePhase('failed')
          setSavedInfo(null)
          setNotice(
            `切关时载入作品失败：${error instanceof Error ? error.message : '未知错误'}。还留在上一关，请刷新页面重试；已保存的作品还在库里。`,
          )
          return
        }
        setLevelId(target)
        setRevealedHints(0)
        setPredictionTime('')
        setPredictionAfter(null)
        void saveLastLevel(owner, target).catch(() => undefined)
        if (hasStored && restored) {
          setSavedInfo({
            at: storedAt,
            hash: projectHash(restored),
          })
          setSavePhase('saved')
          setNotice(
            `已切到「${L05_LEVEL_TITLES[target]}」，载入的是你上次保存的这一关作品。`,
          )
        } else {
          setSavePhase('unsaved')
          setSavedInfo(null)
          setNotice(
            target === 'explore'
              ? '第一关的程序已经搭好。先写下预测，再点检查。'
              : `已切到「${L05_LEVEL_TITLES[target]}」：这是这一关的初始作品，倒计时的程序等你来搭。`,
          )
        }
      } finally {
        setSwitching(false)
        endOperation('switch')
      }
    },
    [endOperation, owner, ownerLocked, persistProject, projectReady, restoreFailed, tryStartOperation, verifyRestoredProject],
  )

  /* ---------- 文件：导入 / 恢复本关初始作品 ---------- */

  const handleImportFile = useCallback(
    async (file: File) => {
      const client = clientRef.current
      if (
        !client ||
        !projectReady ||
        restoreFailed ||
        ownerLocked ||
        !tryStartOperation('import')
      )
        return
      // 导入绑定发起时的关卡 ID：后续的保存与载入都只针对这一关，
      // 进行中检查/切关/重置都被互斥锁拦住，不会跨关写入。
      const level = levelIdRef.current
      const wasFellBack = fellBackLevelsRef.current.has(level)
      let savedToLibrary = false
      setNotice('')
      try {
        await parseSb3File(file)
        const bytes = await file.arrayBuffer()
        if (bytes.byteLength > BRIDGE_MAX_PAYLOAD_BYTES) {
          throw new Error('文件超过 5MB 上限，无法载入')
        }
        // OPS-071：孩子主动导入的文件，下一次保存允许写（即使恰好是
        // 初始作品）。这是显式替换路径（与普通检查保存区分）：清掉
        // 本关的回退态。
        fellBackLevelsRef.current.delete(level)
        allowStarterOverwriteRef.current = true
        // OPS-071 收口：导入必须看 persistProject 的返回值。保存失败时
        // 不载入导入的文件（编辑器里仍是原作品），不显示“已导入”；
        // 原存档未动（persistProject 未写库），并把本关的回退保护态
        // 恢复原样（之前清掉的那一位），下一次保存仍按回退态拦截。
        // 注意：allowStarterOverwrite 旗已被 persistProject 消耗（置 false），
        // 失败后不恢复它——下一次普通保存仍走守卫判定。
        const savedHash = await persistProject(bytes, level)
        if (!savedHash) {
          if (wasFellBack) fellBackLevelsRef.current.add(level)
          setNotice('导入失败：这一版没能保存到本机，原作品未动，顶栏有保存失败的原因。')
          return
        }
        savedToLibrary = true
        await client.loadProject({ format: 'sb3', data: bytes })
        setResults((prev) => ({ ...prev, [level]: undefined }))
        setNotice(
          `已导入 ${file.name}（作为「${L05_LEVEL_TITLES[level]}」的作品）。点“检查我的作品”可以判定它。`,
        )
      } catch (error) {
        if (savedToLibrary) {
          // OPS-071 增量复审收口：保存成功但载入编辑器失败时进入
          // fail-closed（与切关载入失败同款：提示 + restoreFailed）。
          // 检查/切关/重置/再导入的入口都查 restoreFailed，保存只经
          // 检查/切关/导入三条路径，全部被拦——编辑器里的旧内容写不回
          // 库里覆盖刚保存的新存档。刷新后恢复路径会载入已导入的这一版。
          setRestoreFailed(true)
          setSavePhase('failed')
          setSavedInfo(null)
        }
        setNotice(
          savedToLibrary
            ? '导入的文件已保存到本机，但载入编辑器失败。请刷新页面重试，刷新后会载入已导入的这一版。'
            : `导入失败：${error instanceof Error ? error.message : '这不是有效的 .sb3 作品'}。编辑器里的作品没有被改动。`,
        )
      } finally {
        endOperation('import')
      }
    },
    [endOperation, ownerLocked, persistProject, projectReady, restoreFailed, tryStartOperation],
  )

  const handleRestoreStarter = useCallback(async () => {
    const client = clientRef.current
    if (
      !client ||
      !projectReady ||
      restoreFailed ||
      ownerLocked ||
      !tryStartOperation('reset')
    )
      return
    const level = levelIdRef.current
    setNotice('')
    try {
      const starter = await buildStarterSb3(starterProgramFor(level))
      await client.loadProject({ format: 'sb3', data: starter })
      // OPS-071：孩子主动点的重置，下一次保存允许写初始作品内容。
      // 这是显式重置路径（与普通检查保存区分）：清掉本关的回退态，
      // 用户明确点了重置，就是要丢掉旧存档、从初始作品重新开始。
      fellBackLevelsRef.current.delete(level)
      allowStarterOverwriteRef.current = true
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
    } finally {
      endOperation('reset')
    }
  }, [endOperation, ownerLocked, projectReady, restoreFailed, tryStartOperation])

  /* ---------- 外壳接线 ---------- */

  const lesson = useMemo(() => buildL05StudioLesson(levelId), [levelId])

  const saveState: SaveState =
    savePhase === 'saved'
      ? 'saved'
      : savePhase === 'failed'
        ? 'failed'
        : 'unsaved'
  const saveMessage = identityPending
    ? '正在确认身份…'
    : restoring
      ? '正在恢复上次保存的作品…'
      : ownerLocked
        ? '当前账号无法确认，课堂草稿已锁定'
        : restoreFailed
          ? '恢复失败，请刷新页面重试'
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
              !GUI_CONFIGURED ||
              !projectReady ||
              restoreFailed ||
              ownerLocked ||
              checking ||
              switching,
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
      switching,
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
                      disabled={
                        !projectReady ||
                        restoreFailed ||
                        ownerLocked ||
                        checking ||
                        switching
                      }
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
