'use client'

/**
 * OPS-042：《接住掉落水果》Scratch GUI 全屏课堂（正式入口
 * /studio/scratch/g2-u3-l02，StudioShell 唯一外壳）。
 *
 * 骨架与 OPS-040 舞蹈秀同一套已验证的实现（桥接直读、IndexedDB
 * 保存恢复与恢复竞态保护、顶栏检查入口、页面自管关卡面板、四态
 * 保存状态机），判定换成本课的真实运行判定：
 * - 检查 = 桥接直读当前作品（getProject 的 .sb3）→ 先保存到本机
 *   （按关分开存）→ 在本机真实 Scratch VM 里完整运行一遍
 *   （run-trace.ts）→ judge.ts 三层判定（舞台/任务/知识）；
 * - 初始作品按关在页内生成（build-starter.ts：compile.ts 同源
 *   结构 + 真实素材 .sb3），经桥接 loadProject 载入，不依赖外部
 *   starter 托管地址；
 * - 切关先保存当前关，校验目标关后再切换（先校验后切关，
 *   OPS-081）：目标关存档载入后等工程有效再用共享
 *   validateRestoredProject 比对有效内容，对不上或载入抛错都
 *   置 restoreFailed 锁：不设已保存、不放行检查/切关/导入/
 *   恢复初始作品，等刷新重试；
 *   恢复回到上次的关卡与其在本机的作品，没有才载入初始作品。
 * - 四操作（检查/切关/导入/恢复初始作品）共用一把同步互斥锁，
 *   同一时间只允许一个在跑；切关绑定发起时的关卡 ID。
 * - 存档按 owner 隔离（HOLD 收口 1，复用 currentLessonDraftOwner
 *   身份机制）：身份未确认时不读不写；读存档区分“确实不存在”
 *   与“读取异常”，读取异常进 fail-closed（HOLD 收口 2）。
 * - 历史作品（#637 HOLD，ChatGPT 增量复审）：改复合键之前写入
 *   的旧单键存档可被用户在关卡面板里主动找回——“找回旧作品”
 *   只列清单（不自动认领）；“恢复到我的账号”要点两次确认，
 *   认领是复制（旧记录保留）、目标关已有保存作品时拒绝覆盖；
 *   “下载 .sb3”只导出文件，不写库、不认领。旧存档无归属不代表
 *   所有账号共有：只有可认领旧访客存档的访客能找回/认领/下载
 *   （legacy-draft-claim.ts 共享原则），登录账号看不到入口；
 *   认领原子写入（store.add，键已存在时拒绝、不覆盖）；写库成
 *   功后载入/校验抛错进 restoreFailed 锁。
 *
 * 保存状态的诚实边界与舞蹈秀相同：页面感知不到 GUI 内部的每次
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
import { validateRestoredProject } from '@/features/lessons/dance-show/restore-guard'
import { canReadLegacyDrafts } from '@/features/lessons/legacy-draft-claim'
import { useDraftOwnerLock } from '@/features/lessons/use-draft-owner-lock'
import { useResolvedDraftOwner } from '@/features/lessons/use-resolved-draft-owner'
import { StudioShell } from '@/features/lessons/studio/studio-shell'
import type {
  SaveState,
  ShellControl,
} from '@/features/lessons/workspace/workspace-slots'

import { L02_CONTENT } from '../../contract'
import { judgeRun, type RunJudgment } from '../../judge'
import { L02_LEVEL_ORDER, L02_LEVELS, type LevelId } from '../../params'
import {
  buildLevelStarterSb3,
  buildStarterSb3,
  starterProgramFor,
} from '../build-starter'
import {
  buildL02StudioLesson,
  L02_LEVEL_TITLES,
} from '../l02-studio-lesson'
import {
  claimLegacyLevelProject,
  listLegacyLevelArchives,
  loadLastLevel,
  loadLegacyLevelProject,
  loadLevelProject,
  saveLastLevel,
  saveLevelProject,
  type LegacyLevelArchive,
  type StoredProject,
} from '../project-store'

/**
 * GUI 地址只读环境变量，无默认值（fail-closed，与舞蹈秀一致）：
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

/** 恢复失败的统一提示（初始恢复与切关共用，L03 同款）。 */
function restoreFailedNotice(reason: string | null): string {
  return `恢复失败：编辑器里的作品与你保存的不一致${reason ? `（${reason}）` : ''}，没有载入初始作品。请刷新页面重试；已保存的作品还在库里。`
}

/**
 * OPS-081：页面异步操作的种类。导入、重置、检查、切关共用一把
 * 同步互斥锁（operationRef），同一时间只允许一个操作在跑；
 * 进行中其他操作一律不放行。
 */
type PageOperation = 'check' | 'switch' | 'import' | 'reset' | 'legacy'

type SavePhase = 'unsaved' | 'saving' | 'saved' | 'failed'

type LevelResult = {
  judgment: RunJudgment
  /** 这份判定对应的作品哈希（projectHash 口径）。 */
  projectHash: string
}

export default function G2U3L02StudioPage() {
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
  const [predictionX, setPredictionX] = useState('')
  const [predictionCaught, setPredictionCaught] = useState<string | null>(
    null,
  )

  const [savePhase, setSavePhase] = useState<SavePhase>('unsaved')
  const [savedInfo, setSavedInfo] = useState<{
    at: number
    hash: string
  } | null>(null)
  const [saveError, setSaveError] = useState('')

  // 历史作品（#637 HOLD）：旧单键存档清单（null = 还没找过）、
  // 找回进行中、认领待二次确认的关卡、认领/导出进行中。
  const [legacyArchives, setLegacyArchives] = useState<
    LegacyLevelArchive[] | null
  >(null)
  const [legacyLoading, setLegacyLoading] = useState(false)
  const [legacyConfirmLevel, setLegacyConfirmLevel] = useState<LevelId | null>(
    null,
  )
  const [legacyBusy, setLegacyBusy] = useState(false)

  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const clientRef = useRef<ScratchBridgeClient | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const runIdRef = useRef(0)
  const levelIdRef = useRef(levelId)
  levelIdRef.current = levelId

  // HOLD 收口 1：身份确认前不读不写。owner 来自仓库唯一的身份来源
  // `currentLessonDraftOwner()`（`useResolvedDraftOwner` 在客户端解析，
  // 未确认时为 null）；ownerLocked 在身份未确认或账号中途切换时为真。
  const owner = useResolvedDraftOwner()
  const ownerLocked = useDraftOwnerLock(owner)
  const identityPending = owner === null

  // #637 增量复审 fix 3：旧存档无归属不代表所有账号共有——只有可认领
  // 旧访客存档的访客能找回/认领/下载（legacy-draft-claim.ts 共享原则）；
  // 登录账号 user:<id>、已被另一访客认领时按钮禁用、入口不查。
  const canReadLegacy = canReadLegacyDrafts(owner)

  const content = L02_CONTENT[levelId]
  const result = results[levelId]
  const judgment = result?.judgment
  const passedLevels = useMemo(
    () =>
      L02_LEVEL_ORDER.filter((id) => {
        const j = results[id]?.judgment
        return j?.status === 'judged' && j.passed
      }),
    [results],
  )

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

  /* ---------- 保存：桥接/文件来的作品统一走这里 ---------- */

  const persistProject = useCallback(
    async (sb3: ArrayBuffer, level: LevelId): Promise<string | null> => {
      // 身份未确认时不写库（四操作入口已拦，这里是纵深防线）。
      if (!owner) return null
      setSavePhase('saving')
      setSaveError('')
      try {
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
            last && L02_LEVEL_ORDER.includes(last) ? last : 'explore'
          if (cancelled) return
          setLevelId(target)
          stored = await loadLevelProject(owner, target)
        } catch (error) {
          if (cancelled) return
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
            setSavedInfo({
              at: stored.savedAt,
              hash: projectHash(restored),
            })
            setSavePhase('saved')
            setNotice(
              `已恢复你上次在「${L02_LEVEL_TITLES[target]}」保存的作品。可以接着改，或在关卡面板里换一关。`,
            )
          } else {
            // 恢复失败：不设已保存、不放行检查/切关，不载入初始作品。
            setRestoreFailed(true)
            setSavePhase('failed')
            setSavedInfo(null)
            setNotice(restoreFailedNotice(reason))
            restoreDoneRef.current = true
            return
          }
        } else {
          const starter = await buildLevelStarterSb3(target)
          await client.loadProject({ format: 'sb3', data: starter })
          if (cancelled) return
          setNotice(
            target === 'explore'
              ? '第一关的程序已经搭好放在编辑器里。先在关卡面板里写下你的预测，再点“检查我的作品”看真实结果。'
              : `已载入「${L02_LEVEL_TITLES[target]}」的初始作品：水果和舞台都准备好了，篮子的程序等你来搭。`,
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
      const judged = judgeRun(trace, L02_LEVELS[level])
      setResults((prev) => ({
        ...prev,
        [level]: { judgment: judged, projectHash: projectHash(res.project) },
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

  /* ---------- 切关：先保存当前关，校验目标关后再切换 ---------- */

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
        // （先校验后切关）；校验失败留在当前关，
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
              setRestoreFailed(true)
              setSavePhase('failed')
              setSavedInfo(null)
              setNotice(restoreFailedNotice(checked.reason))
              return
            }
          } else {
            const starter = await buildLevelStarterSb3(target)
            await client.loadProject({ format: 'sb3', data: starter })
          }
        } catch (error) {
          // 目标关作品载入失败（桥接无响应或载入抛错）：留在当前关，
          // 并锁住编辑器，等刷新重试——此时编辑器里的内容状态不明，
          // 不放行检查/切关（OPS-071 切关载入失败同款 fail-closed）。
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
        setPredictionX('')
        setPredictionCaught(null)
        void saveLastLevel(owner, target).catch(() => undefined)
        if (hasStored && restored) {
          setSavedInfo({
            at: storedAt,
            hash: projectHash(restored),
          })
          setSavePhase('saved')
          setNotice(
            `已切到「${L02_LEVEL_TITLES[target]}」，载入的是你上次保存的这一关作品。`,
          )
        } else {
          setSavePhase('unsaved')
          setSavedInfo(null)
          setNotice(
            target === 'explore'
              ? '第一关的程序已经搭好。先写下预测，再点检查。'
              : `已切到「${L02_LEVEL_TITLES[target]}」：这是这一关的初始作品，篮子的程序等你来搭。`,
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
      let savedToLibrary = false
      setNotice('')
      try {
        await parseSb3File(file)
        const bytes = await file.arrayBuffer()
        if (bytes.byteLength > BRIDGE_MAX_PAYLOAD_BYTES) {
          throw new Error('文件超过 5MB 上限，无法载入')
        }
        // OPS-071 收口：导入必须看 persistProject 的返回值。保存失败时
        // 不载入导入的文件（编辑器里仍是原作品），不显示“已导入”；
        // 原存档未动（persistProject 未写库）。
        const savedHash = await persistProject(bytes, level)
        if (!savedHash) {
          setNotice('导入失败：这一版没能保存到本机，原作品未动，顶栏有保存失败的原因。')
          return
        }
        savedToLibrary = true
        await client.loadProject({ format: 'sb3', data: bytes })
        setResults((prev) => ({ ...prev, [level]: undefined }))
        setNotice(
          `已导入 ${file.name}（作为「${L02_LEVEL_TITLES[level]}」的作品）。点“检查我的作品”可以判定它。`,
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
      const starter = await buildStarterSb3(
        starterProgramFor(level),
        L02_LEVELS[level],
      )
      await client.loadProject({ format: 'sb3', data: starter })
      setResults((prev) => ({ ...prev, [level]: undefined }))
      setSavePhase('unsaved')
      setSavedInfo(null)
      setNotice(
        `已恢复「${L02_LEVEL_TITLES[level]}」的初始作品。点“检查我的作品”会把新作品保存到本机。`,
      )
    } catch (error) {
      setNotice(
        `恢复初始作品失败：${error instanceof Error ? error.message : '未知错误'}。`,
      )
    } finally {
      endOperation('reset')
    }
  }, [endOperation, ownerLocked, projectReady, restoreFailed, tryStartOperation])

  /* ---------- 历史作品：旧单键存档的安全恢复 / 导出（#637 HOLD） ---------- */

  /**
   * 找回旧作品：只列出旧单键存档清单，不认领、不写库、不删除。
   * 身份未确认、恢复失败、账号锁住时不查（入口守卫）。
   */
  const handleListLegacy = useCallback(async () => {
    if (
      !projectReady ||
      restoreFailed ||
      ownerLocked ||
      owner === null ||
      !canReadLegacy ||
      !tryStartOperation('legacy')
    )
      return
    setNotice('')
    setLegacyLoading(true)
    try {
      const found = await listLegacyLevelArchives(owner)
      setLegacyArchives(found)
      setLegacyConfirmLevel(null)
      setNotice(
        found.length === 0
          ? '没有找到旧版存档（改版之前保存的作品）。现在的作品不受影响。'
          : `找到 ${found.length} 关旧版存档：只列出来，没有自动认领。想恢复哪一关就点它旁边的“恢复到我的账号”，想只拿文件就点“下载 .sb3”。`,
      )
    } catch (error) {
      setNotice(
        `找旧作品失败：${error instanceof Error ? error.message : '未知错误'}。现在的作品没有动。`,
      )
    } finally {
      setLegacyLoading(false)
      endOperation('legacy')
    }
  }, [canReadLegacy, endOperation, owner, ownerLocked, projectReady, restoreFailed, tryStartOperation])

  /**
   * 认领一份旧存档到当前账号：两步确认——第一次点只“预备”，
   * 第二次点同一按钮才真正认领。旧存档无归属，绝不能一点就划给
   * 当前账号。认领是复制（旧记录保留）；目标关已有保存作品时
   * store 层拒绝覆盖。认领当前关时把旧作品载入编辑器并校验，
   * 通过了才算恢复完成；认领其他关只写库，切过去就能看到。
   * 写库与恢复分两个阶段（#637 增量复审 fix 2）：写库失败（认领
   * 被拒、无旧存档）只提示，库里什么都没变；写库成功后载入编辑
   * 器或校验抛错时，已恢复的作品已经在库里，必须进 restoreFailed
   * 锁，否则用户还能继续检查/保存，把未知内容写回覆盖刚恢复的
   * 作品。
   */
  const handleClaimLegacy = useCallback(
    async (level: LevelId) => {
      const client = clientRef.current
      if (
        !client ||
        !projectReady ||
        restoreFailed ||
        ownerLocked ||
        owner === null ||
        !canReadLegacy
      )
        return
      if (legacyConfirmLevel !== level) {
        setLegacyConfirmLevel(level)
        setNotice(
          `确认要把「${L02_LEVEL_TITLES[level]}」的旧作品恢复到当前账号吗？${level === levelIdRef.current ? '恢复后编辑器里的当前内容会被旧作品替换。' : ''}再点一次同一按钮确认；旧存档本身会保留，不会被删掉。`,
        )
        return
      }
      if (!tryStartOperation('legacy')) return
      setLegacyConfirmLevel(null)
      setLegacyBusy(true)
      setNotice('')
      try {
        // 写库阶段：认领失败只提示，库里什么都没变，不进锁。
        const claimed = await claimLegacyLevelProject(owner, level)
        setLegacyArchives((prev) =>
          (prev ?? []).filter((a) => a.levelId !== level),
        )
        if (level !== levelIdRef.current) {
          setNotice(
            `已把「${L02_LEVEL_TITLES[level]}」的旧作品恢复到你的账号。切到那一关就能看到它；旧存档还留在库里，没有被删掉。`,
          )
          return
        }
        // 写库已成功：之后载入/校验抛错也进 fail-closed 锁。
        try {
          await client.loadProject({ format: 'sb3', data: claimed.bytes })
          const checked = await verifyRestoredProject(client, claimed.bytes)
          if (!checked.project) {
            setRestoreFailed(true)
            setSavePhase('failed')
            setSavedInfo(null)
            setNotice(restoreFailedNotice(checked.reason))
            return
          }
          setSavedInfo({
            at: claimed.savedAt,
            hash: projectHash(checked.project),
          })
          setSavePhase('saved')
          setResults((prev) => ({ ...prev, [level]: undefined }))
          setNotice(
            `已把「${L02_LEVEL_TITLES[level]}」的旧作品恢复到你的账号，编辑器里现在就是它。旧存档还留在库里，没有被删掉。`,
          )
        } catch (error) {
          setRestoreFailed(true)
          setSavePhase('failed')
          setSavedInfo(null)
          setNotice(
            restoreFailedNotice(
              error instanceof Error ? error.message : null,
            ),
          )
        }
      } catch (error) {
        setNotice(
          `恢复旧作品失败：${error instanceof Error ? error.message : '未知错误'}。现在的作品没有动。`,
        )
      } finally {
        setLegacyBusy(false)
        endOperation('legacy')
      }
    },
    [
      canReadLegacy,
      endOperation,
      legacyConfirmLevel,
      owner,
      ownerLocked,
      projectReady,
      restoreFailed,
      tryStartOperation,
      verifyRestoredProject,
    ],
  )

  /**
   * 导出一份旧存档为 .sb3 文件：只下载，不写库、不认领、
   * 不改动本机存档。身份未确认、恢复失败、账号锁住时不导出。
   */
  const handleExportLegacy = useCallback(
    async (level: LevelId) => {
      if (
        !projectReady ||
        restoreFailed ||
        ownerLocked ||
        owner === null ||
        !canReadLegacy ||
        !tryStartOperation('legacy')
      )
        return
      setNotice('')
      try {
        const legacy = await loadLegacyLevelProject(owner, level)
        if (!legacy) {
          setNotice(`「${L02_LEVEL_TITLES[level]}」没有旧存档，无法导出。`)
          return
        }
        const blob = new Blob([legacy.bytes], {
          type: 'application/octet-stream',
        })
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = `l02-${level}-旧作品.sb3`
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        URL.revokeObjectURL(url)
        setNotice(
          `已下载「${L02_LEVEL_TITLES[level]}」的旧作品 .sb3 文件。只导出，没有改动本机存档，也没有认领到当前账号。`,
        )
      } catch (error) {
        setNotice(
          `导出旧作品失败：${error instanceof Error ? error.message : '未知错误'}。现在的作品没有动。`,
        )
      } finally {
        endOperation('legacy')
      }
    },
    [canReadLegacy, endOperation, owner, ownerLocked, projectReady, restoreFailed, tryStartOperation],
  )

  /* ---------- 外壳接线 ---------- */

  const lesson = useMemo(() => buildL02StudioLesson(levelId), [levelId])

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
            testId: 'l02-levels-toggle',
            onClick: () => setPanelOpen((v) => !v),
          },
          {
            label: checking ? '检查中…' : '检查我的作品',
            testId: 'l02-check-button',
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
        data-testid="l02-studio-main"
        style={{
          position: 'relative',
          flex: 1,
          minHeight: 0,
          display: 'flex',
          background: '#fff',
        }}
      >
        <style>{`
          .l02-narrow-note { display: none; }
          @media (max-width: 1023px) {
            .l02-narrow-note {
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
            title="Scratch GUI — 接住掉落水果创作环境"
            src={GUI_URL}
            data-testid="l02-gui-iframe"
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              display: 'block',
            }}
          />
        ) : (
          <div
            data-testid="l02-gui-not-configured"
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

        <p data-testid="l02-narrow-note" className="l02-narrow-note">
          小屏幕提示：Scratch 编辑器自己的“文件”菜单在这个宽度下点不到
          （Scratch 本身的限制）。保存、检查和切换关卡请用上方顶栏；
          导出 .sb3 请在大屏幕上用编辑器自己的文件菜单。
        </p>

        {panelOpen && (
          <aside
            data-testid="l02-guide"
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
            <p data-testid="l02-passed-count">
              已通过 {passedLevels.length} / {L02_LEVEL_ORDER.length} 关
            </p>

            {L02_LEVEL_ORDER.map((id) => {
              const isCurrent = id === levelId
              const j = results[id]?.judgment
              const passed = j?.status === 'judged' && j.passed
              if (!isCurrent) {
                return (
                  <div key={id}>
                    <button
                      type="button"
                      data-testid={`l02-level-switch-${id}`}
                      disabled={
                        !projectReady ||
                        restoreFailed ||
                        ownerLocked ||
                        checking ||
                        switching
                      }
                      onClick={() => void switchLevel(id)}
                    >
                      {L02_CONTENT[id].title}
                      {passed ? '（已通过）' : ''}
                    </button>
                  </div>
                )
              }
              return (
                <section key={id} data-testid={`l02-level-current-${id}`}>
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
                      ? '篮子最后停在 x=40，水果在 x=100——先写下你的预测，再点检查看真实结果'
                      : `水果落地时篮子要在 x=${L02_LEVELS[id].fruitX} 附近（相差不超过 40）才算接住`}
                  </p>

                  {id === 'explore' && (
                    <fieldset data-testid="l02-prediction">
                      <legend>先写下你的预测</legend>
                      <label>
                        篮子最后会停在 x 等于多少？
                        <input
                          data-testid="l02-prediction-x"
                          inputMode="numeric"
                          value={predictionX}
                          onChange={(e) => setPredictionX(e.target.value)}
                        />
                      </label>
                      <div>
                        {['能接住', '接不住'].map((choice) => (
                          <button
                            key={choice}
                            type="button"
                            data-testid={`l02-prediction-${choice}`}
                            aria-pressed={predictionCaught === choice}
                            onClick={() => setPredictionCaught(choice)}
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
                          data-testid="l02-hint-reveal"
                          onClick={() => setRevealedHints(1)}
                        >
                          需要提示？
                        </button>
                      ) : (
                        <>
                          <ol data-testid="l02-hints">
                            {content.hints
                              .slice(0, revealedHints)
                              .map((hint) => (
                                <li key={hint}>{hint}</li>
                              ))}
                          </ol>
                          {revealedHints < content.hints.length && (
                            <button
                              type="button"
                              data-testid="l02-hint-reveal"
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
                    <div data-testid="l02-result">
                      {judgment.status === 'not-judged' ? (
                        <p data-testid="l02-not-judged">
                          这一次没有判定：{judgment.reason}
                        </p>
                      ) : (
                        <>
                          <p data-testid="l02-conclusion">
                            <strong>{judgment.conclusion}</strong>
                          </p>
                          <ul>
                            <li data-testid="l02-layer-stage">
                              {judgment.stage.passed ? '✓ ' : '✗ '}
                              {judgment.stage.line}
                            </li>
                            <li data-testid="l02-layer-task">
                              {judgment.task.passed ? '✓ ' : '✗ '}
                              {judgment.task.line}
                            </li>
                            <li data-testid="l02-layer-knowledge">
                              {judgment.knowledge.passed ? '✓ ' : '✗ '}
                              {judgment.knowledge.line}
                            </li>
                          </ul>
                          <p>{judgment.understanding}</p>
                          {id === 'explore' &&
                            (predictionX !== '' || predictionCaught) && (
                              <p data-testid="l02-prediction-compare">
                                你的预测：篮子停在 x=
                                {predictionX || '（没填）'}，
                                {predictionCaught ?? '（没选）'}。真实结果：
                                篮子停在 x=
                                {judgment.stage.line.match(
                                  /篮子 x=(-?\d+)/,
                                )?.[1] ?? '—'}
                                ，{judgment.stage.passed ? '接住了' : '没接住'}。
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
                            L02_LEVEL_ORDER.indexOf(id) <
                              L02_LEVEL_ORDER.length - 1 && (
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

            <div>
              <button
                type="button"
                data-testid="l02-legacy-recover"
                disabled={
                  !projectReady ||
                  restoreFailed ||
                  ownerLocked ||
                  !canReadLegacy ||
                  checking ||
                  switching ||
                  legacyLoading ||
                  legacyBusy
                }
                onClick={() => void handleListLegacy()}
              >
                {legacyLoading ? '正在找旧作品…' : '找回旧作品'}
              </button>
              {legacyArchives && legacyArchives.length === 0 && (
                <p data-testid="l02-legacy-empty">没有找到旧版存档。</p>
              )}
              {legacyArchives && legacyArchives.length > 0 && (
                <ul data-testid="l02-legacy-list">
                  {legacyArchives.map((archive) => (
                    <li key={archive.levelId}>
                      「{L02_LEVEL_TITLES[archive.levelId]}」·
                      {new Date(archive.savedAt).toLocaleDateString(
                        'zh-CN',
                      )}
                      保存的旧作品
                      <button
                        type="button"
                        data-testid={`l02-legacy-claim-${archive.levelId}`}
                        disabled={
                          !projectReady ||
                          restoreFailed ||
                          ownerLocked ||
                          !canReadLegacy ||
                          checking ||
                          switching ||
                          legacyLoading ||
                          legacyBusy
                        }
                        onClick={() => void handleClaimLegacy(archive.levelId)}
                      >
                        {legacyConfirmLevel === archive.levelId
                          ? '确认恢复到我的账号'
                          : '恢复到我的账号'}
                      </button>
                      <button
                        type="button"
                        data-testid={`l02-legacy-export-${archive.levelId}`}
                        disabled={
                          !projectReady ||
                          restoreFailed ||
                          ownerLocked ||
                          !canReadLegacy ||
                          checking ||
                          switching ||
                          legacyLoading ||
                          legacyBusy
                        }
                        onClick={() =>
                          void handleExportLegacy(archive.levelId)
                        }
                      >
                        下载 .sb3
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {notice && <p data-testid="l02-notice">{notice}</p>}

            <input
              ref={fileRef}
              data-testid="l02-file-input"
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
