'use client'

/**
 * G2-U4 六节课共用的真实 Scratch GUI 课堂页。
 *
 * 复用仓库已有的能力，不另建编辑器：
 * - 官方 Scratch GUI（apps/scratch-host）通过 ScratchBridgeClient 桥接；
 * - StudioShell 唯一外壳、StepCoachCard 当前步骤引导与三级提示；
 * - 每关 .sb3 初始作品由课程配置生成（shared/project.ts）；
 * - 检查 = 桥接直读当前作品 → 保存到本机（owner+课程+关卡隔离）
 *   → 在隐藏 iframe 的真实 Scratch VM/渲染器里运行 → 本课 judge。
 *
 * 页面只读课程配置，不硬编码任何一课的判定规则。
 */

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { downloadWork } from '@/features/create/workspace'
import { PracticeWorkbenchBar, PracticeWorkbenchContext } from '@/features/practice/practice-workbench'

import { ScratchBridgeClient, createGuiKeyboardForwarder } from '@/features/lessons/dance-show/gui-bridge'
import { parseSb3, parseSb3File, projectHash } from '@/features/lessons/dance-show/evaluate-project'
import { decidePersistSave, hashOfSb3, validateRestoredProject } from '@/features/lessons/dance-show/restore-guard'
import { StudioShell } from '@/features/lessons/studio/studio-shell'
import type { StudioLesson } from '@/features/lessons/studio/studio-lesson'
import { StepCoachCard } from '@/features/lessons/workspace/step-coach-card'
import type { SaveState, ShellControl } from '@/features/lessons/workspace/workspace-slots'
import { scratchGuiUrl } from '@/features/scratch-create/gui-origin'

import { U4_LESSONS } from '../lessons'
import { FORMS, formComplete } from './forms'
import { buildSb3 } from './project'
import { runProjectInRealVm } from './runner'
import { loadCourseDraft, mergeLevel, saveCourseDraft, type U4CourseDraft } from './storage'
import type { U4LessonSpec, U4LevelSpec, U4Judgment } from './types'

const CARD = '#ffffff'
const BORDER = '#e7edf5'
const TEXT = '#18243a'

type SavePhase = 'unsaved' | 'saving' | 'saved' | 'failed'

/**
 * 作品异步操作共用同步互斥锁，导出期间也不能切换正在读取的关卡。
 */
type PageOperation = 'check' | 'switch' | 'import' | 'reset' | 'export'

/**
 * OPS-071：载入一关的恢复结果。
 * restored：库里的存档经校验后真正载入；fellBack：存档载入失败，已退回
 * 初始作品（旧草稿仍在库里）；failed：编辑器里的内容与存档对不上，
 * 未载入初始作品，须刷新重试（此时不放行检查/切关）。
 */
type RestoreOutcome = {
  restored: boolean
  fellBack: boolean
  failed: boolean
  notice: string
}

/**
 * 官方 standalone 编辑器的默认作品可能为空（没有舞台），因此不能先等
 * “作品非空”再载入课程工程。这里直接重试 load-project：宿主页面的
 * 监听脚本比 iframe 文档晚就绪时，前几次请求会超时，重试即可。
 */
async function loadWithBridge(client: ScratchBridgeClient, data: ArrayBuffer): Promise<void> {
  let lastError: unknown = null
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      // OPS-062：本函数自己已循环 30 次，loadProject 内层不再重试，
      // 避免内外两层相乘（30×3 次、每次 6 秒超时）拖长失败耗时。
      await client.loadProject({ format: 'sb3', data }, { retries: 0 })
      return
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 400))
    }
  }
  throw new Error(
    `创作环境没有响应载入请求：${lastError instanceof Error ? lastError.message : String(lastError)}`,
  )
}

/**
 * After-class practice wrapper: the caller supplies a one-level lesson built
 * from an existing classroom level (same starter, events, seed and real
 * judge), an independent storage key, and the envelope callbacks.
 */
export type U4PracticePageConfig = {
  lesson: U4LessonSpec
  /** Independent IndexedDB key; never the classroom lesson id. */
  draftKey: string
  label: string
  testId: string
  onSaved?: (passed: boolean) => void
  onPassed?: () => void
}

/**
 * 服务端页面只传课程编号：判定函数不能跨 RSC 边界序列化，
 * 课程配置（含 judge）统一在这个客户端组件里按编号取。
 */
export function ScratchCoursePage({
  lessonId,
  owner,
  host,
  practice,
}: {
  lessonId?: string
  owner: string
  host?: string
  practice?: U4PracticePageConfig
}) {
  if (practice) {
    return <CoursePage lesson={practice.lesson} owner={owner} host={host} practice={practice} />
  }
  const lesson = U4_LESSONS.find((item) => item.id === lessonId)
  if (!lesson) {
    return (
      <main className="kc-page-main">
        <p role="alert">找不到课程 {lessonId}，请从课程目录重新进入。</p>
      </main>
    )
  }
  return <CoursePage lesson={lesson} owner={owner} host={host} />
}

function CoursePage({
  lesson,
  owner,
  host,
  practice,
}: {
  lesson: U4LessonSpec
  owner: string
  host?: string
  practice?: U4PracticePageConfig
}) {
  /** Practice gets its own course draft row; the classroom draft stays untouched. */
  const practiceWorkbench = useContext(PracticeWorkbenchContext)
  const workbench = practice ? practiceWorkbench : null
  const storageKey = practice?.draftKey ?? lesson.id
  const address = useMemo(() => scratchGuiUrl(host)?.href ?? '', [host])
  const origin = useMemo(() => {
    if (!address) return ''
    try {
      return new URL(address).origin
    } catch {
      return ''
    }
  }, [address])

  const [levelId, setLevelId] = useState(lesson.levels[0].id)
  const [panelOpen, setPanelOpen] = useState(practice != null)
  const [loadedFrame, setLoadedFrame] = useState('')
  const [projectReady, setProjectReady] = useState(false)
  const [exportError, setExportError] = useState('')
  const [restoring, setRestoring] = useState(false)
  const [checking, setChecking] = useState(false)
  // OPS-071 HOLD 整改项 2（收口：四操作共用 operationRef 同步锁）：
  // 切关进行中，检查/切关/重置/导入都不放行。
  const [switching, setSwitching] = useState(false)
  const [notice, setNotice] = useState('')
  const [judgments, setJudgments] = useState<Record<string, U4Judgment>>({})
  const [form, setForm] = useState<Record<string, string>>({})
  const [savePhase, setSavePhase] = useState<SavePhase>('unsaved')
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [saveError, setSaveError] = useState('')
  const [draft, setDraft] = useState<U4CourseDraft | undefined>(undefined)

  const levelIdRef = useRef(levelId)
  levelIdRef.current = levelId
  const formRef = useRef(form)
  formRef.current = form
  const draftRef = useRef<U4CourseDraft | undefined>(undefined)
  // OPS-071：本关初始作品的桥接侧往返哈希（载入初始作品时记下，与检查时
  // getProject 同一条序列化路径），供保存守卫识别“未经改动的初始作品”。
  const starterHashRef = useRef<Record<string, string>>({})
  // 显式“恢复初始作品”/“导入 .sb3”后，下一次保存允许写初始作品内容；
  // 恢复失败退回的初始作品不设此旗，保存守卫仍会拦。
  const allowStarterOverwriteRef = useRef(false)
  // OPS-071 HOLD 整改项 3：正处在“存档恢复失败、已退回初始作品”状态的
  // 关卡。集合里的关无论待写内容改没改过，都不许经普通检查/切关保存
  // 覆盖原存档；只有显式重置/导入（另一条用户明确点的路径）才清掉。
  const fellBackLevelsRef = useRef<Set<string>>(new Set())
  // 作品操作都在入口同步抢锁（第一个 await 之前），进行中其他操作一律不放行，
  // finally 释放。只用 ref 判锁，不等 state 刷新——state 版的 checking/
  // switching 只负责按钮禁用，不管互斥。锁的持有者只能由自己释放，
  // 避免一个操作的 finally 误放另一个操作的锁。
  const operationRef = useRef<PageOperation | null>(null)
  const tryStartOperation = useCallback((kind: PageOperation): boolean => {
    if (operationRef.current !== null) return false
    operationRef.current = kind
    return true
  }, [])
  const endOperation = useCallback((kind: PageOperation): void => {
    if (operationRef.current === kind) operationRef.current = null
  }, [])
  draftRef.current = draft
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const clientRef = useRef<ScratchBridgeClient | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const level = lesson.levels.find((item) => item.id === levelId) ?? lesson.levels[0]
  const judgment = judgments[level.id]
  const currentIndex = lesson.levels.findIndex((item) => item.id === level.id)

  const passedLevel = useCallback(
    (id: string) =>
      draftRef.current?.levels[id]?.passedAt != null || judgments[id]?.passed === true,
    [judgments],
  )

  const persistLevel = useCallback(
    async (archive: ArrayBuffer, targetLevel: string, passed: boolean): Promise<boolean> => {
      // OPS-071 收口：跨关写入拦截。保存只允许写发起时那一关；若页面
      // 已切到别的关（陈旧的异步续体），拒绝写入、不动库。调用方
      // （检查/切关/导入）都在入口绑定了关卡 ID，正常流程不会触发，
      // 这里是最后一道防线。
      if (targetLevel !== levelIdRef.current) {
        setSavePhase('failed')
        setSaveError('关卡已切换，这次保存没有写入，避免写到别的关。')
        return false
      }
      setSavePhase('saving')
      setSaveError('')
      const allowStarter = allowStarterOverwriteRef.current
      allowStarterOverwriteRef.current = false
      const prev = draftRef.current
      if (!allowStarter) {
        // OPS-071 HOLD 整改项 3：保存守卫统一走 decidePersistSave。
        // 回退态（存档恢复失败、已退回初始作品）下无论待写内容改没改过
        // 都不许写——只靠“待写 == 初始作品哈希”拦截不够，改过的回退
        // 作品哈希已变，会从旧守卫里漏网。显式重置/导入（allowStarter）
        // 是另一条用户明确点的路径，不走守卫。
        const storedArchive = prev?.levels[targetLevel]?.archive
        const starterHash = starterHashRef.current[targetLevel]
        const [incomingHash, storedHash] = await Promise.all([
          hashOfSb3(archive),
          storedArchive ? hashOfSb3(storedArchive) : Promise.resolve(null),
        ])
        const decision = decidePersistSave({
          fellBack: fellBackLevelsRef.current.has(targetLevel),
          explicitReset: false,
          incomingHash,
          storedHash,
          starterHash: starterHash ?? null,
        })
        if (decision.blocked) {
          setSavePhase('failed')
          setSaveError(
            decision.reason === 'fallback'
              ? '这一关的存档还没恢复成功，当前是初始作品，未覆盖已保存的作品。请刷新页面重试恢复，或点“恢复初始作品”重新开始。'
              : '当前还是初始作品，未覆盖已保存的作品',
          )
          return false
        }
      }
      const merged = mergeLevel(prev, targetLevel, {
        archive,
        updatedAt: Date.now(),
        passedAt: passed ? Date.now() : (prev?.levels[targetLevel]?.passedAt ?? null),
        form: formRef.current,
      })
      try {
        const revision = await saveCourseDraft(owner, storageKey, merged, prev?.revision ?? 0)
        const next = { ...merged, revision }
        draftRef.current = next
        setDraft(next)
        setSavedAt(Date.now())
        setSavePhase('saved')
        return true
      } catch (error) {
        setSavePhase('failed')
        setSaveError(error instanceof Error ? error.message : '保存到本机失败')
        return false
      }
    },
    [owner, storageKey],
  )

  const persistLastLevel = useCallback(
    async (target: string) => {
      const prev = draftRef.current
      const merged: U4CourseDraft = {
        revision: prev?.revision ?? 0,
        levels: prev?.levels ?? {},
        lastLevel: target,
      }
      try {
        const revision = await saveCourseDraft(owner, storageKey, merged, prev?.revision ?? 0)
        const next = { ...merged, revision }
        draftRef.current = next
        setDraft(next)
      } catch {
        // 只记住“上次关卡”这一步失败，不影响当前作品；下次打开回到第一关。
      }
    },
    [owner, storageKey],
  )

  const applyLoadedLevel = useCallback(
    async (
      client: ScratchBridgeClient,
      target: U4LevelSpec,
      storedArchive?: ArrayBuffer,
    ): Promise<RestoreOutcome> => {
      if (storedArchive) {
        try {
          await loadWithBridge(client, storedArchive)
          // OPS-071 HOLD 整改项 1：只看名集合不够——同名角色换了脚本/
          // 变量/素材也能通过。须等结构有效，再用 validateRestoredProject
          // 比对载入工程与库里存档的有效内容；对不上视为恢复失败，不设
          // 已保存、不放行检查/切关，等刷新重试。
          const check = await client.waitUntilProjectValid()
          const expected = await parseSb3(storedArchive)
          const validation = validateRestoredProject(check.project, expected)
          if (!validation.ok) {
            fellBackLevelsRef.current.add(target.id)
            return {
              restored: false,
              fellBack: false,
              failed: true,
              notice:
                `恢复失败：${validation.reason}，没有载入初始作品。请刷新页面重试；已保存的作品还在库里。`,
            }
          }
          fellBackLevelsRef.current.delete(target.id)
          return {
            restored: true,
            fellBack: false,
            failed: false,
            notice: `已恢复你在「${target.title}」保存的作品。可以接着改，或在关卡面板里换一关。`,
          }
        } catch {
          // 本地草稿损坏或载入超时：退回这一关的初始作品，并明确告诉孩子；
          // 记下初始作品的桥接侧哈希，供保存守卫识别；同时把这一关记为
          // 回退态——随后检查/切关都不许把回退作品写回库里覆盖原存档。
          fellBackLevelsRef.current.add(target.id)
        }
      } else {
        fellBackLevelsRef.current.delete(target.id)
      }
      const starter = await buildSb3(target.starter)
      await loadWithBridge(client, starter)
      const loaded = await client.waitUntilProjectValid()
      starterHashRef.current[target.id] = projectHash(loaded.project)
      return {
        restored: false,
        fellBack: Boolean(storedArchive),
        failed: false,
        notice: storedArchive
          ? '本地草稿载入失败，已载入初始作品。旧草稿仍在库里，未被覆盖。'
          : `已载入「${target.title}」的初始作品。先读右侧任务卡，再动手搭积木。`,
      }
    },
    [],
  )

  useEffect(() => {
    if (!address || !origin) return
    const iframe = iframeRef.current
    if (!iframe) return
    let cancelled = false
    let client: ScratchBridgeClient
    try {
      client = new ScratchBridgeClient({
        iframe,
        targetOrigin: origin,
        allowlist: [origin],
        requestTimeoutMs: 6000,
      })
    } catch (error) {
      setNotice(`创作环境配置有误：${error instanceof Error ? error.message : String(error)}`)
      return
    }
    clientRef.current = client
    client.start()
    // OPS-060：焦点在宿主文档时，空格/数字/方向键经桥接转发进 GUI 驱动舞台；
    // 焦点已在 GUI 里时宿主收不到按键，不会重复。随本 effect 清理而停止。
    const stopKeyForward = createGuiKeyboardForwarder({
      iframe,
      targetOrigin: origin,
      allowlist: [origin],
    })

    const setup = async () => {
      try {
        if (cancelled) return
        setRestoring(true)
        // A failed restore (including legacy materialisation) must
        // surface and lock the page, never fall through to the starter
        // as if no draft had been saved.
        const stored = await loadCourseDraft(owner, storageKey)
        if (cancelled) return
        if (stored) {
          draftRef.current = stored
          setDraft(stored)
        }
        const target =
          stored && lesson.levels.some((item) => item.id === stored.lastLevel)
            ? stored.lastLevel
            : lesson.levels[0].id
        const targetLevel = lesson.levels.find((item) => item.id === target) ?? lesson.levels[0]
        setLevelId(targetLevel.id)
        setForm(stored?.levels[targetLevel.id]?.form ?? {})
        const archive = stored?.levels[targetLevel.id]?.archive
        // OPS-071：只有校验通过的恢复才记“已保存”与保存时间；恢复失败或
        // 退回初始作品时不显示旧时间，避免孩子以为作品还在。
        const outcome = await applyLoadedLevel(client, targetLevel, archive)
        if (cancelled) return
        if (outcome.restored) {
          setSavePhase('saved')
          setSavedAt(stored?.levels[targetLevel.id]?.updatedAt ?? null)
        } else {
          setSavePhase('unsaved')
          setSavedAt(null)
        }
        setNotice(outcome.notice)
        if (!outcome.failed) setProjectReady(true)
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
      stopKeyForward()
      client.dispose()
      clientRef.current = null
    }
  }, [address, applyLoadedLevel, lesson.levels, origin, owner, storageKey])

  const handleCheck = useCallback(async () => {
    const client = clientRef.current
    if (!client || !projectReady || !tryStartOperation('check')) return
    // 检查绑定发起时的关卡 ID：后续的保存与判定都只针对这一关，
    // 进行中切关/导入/重置都被互斥锁拦住，不会跨关写入。
    const currentLevel = levelIdRef.current
    const spec = lesson.levels.find((item) => item.id === currentLevel)
    if (!spec) {
      endOperation('check')
      return
    }
    setChecking(true)
    setNotice('')
    try {
      const missingForm = spec.form ? formComplete(spec.form, formRef.current) : []
      if (missingForm.length > 0) {
        setNotice(`先补全记录表：${missingForm.join('、')}。写完整再检查。`)
        return
      }
      const res = await client.getProject()
      const saved = await persistLevel(res.sb3, currentLevel, judgments[currentLevel]?.passed === true)
      const trace = await runProjectInRealVm({
        sb3: res.sb3.slice(0),
        levelId: currentLevel,
        events: spec.events ?? [],
        maxFrames: spec.maxFrames,
        seed: spec.seed,
      })
      const judged = spec.judge(trace, { form: formRef.current })
      setJudgments((prev) => ({ ...prev, [currentLevel]: judged }))
      let recorded = saved
      if (judged.passed) {
        recorded = (await persistLevel(res.sb3, currentLevel, true)) || saved
        // Practice envelope and hub state are updated only after the real judge passes.
        practice?.onPassed?.()
      }
      if (recorded) practice?.onSaved?.(judged.passed)
      if (!saved) {
        setNotice('检查完成了，但这一版作品没能保存到本机（见顶栏保存状态）。判定只对这一版作品有效。')
      }
    } catch (error) {
      setNotice(
        `检查失败：${error instanceof Error ? error.message : '未知错误'}。你的作品还在编辑器里，没有丢。`,
      )
    } finally {
      setChecking(false)
      endOperation('check')
    }
  }, [endOperation, judgments, lesson.levels, persistLevel, practice, projectReady, tryStartOperation])

  /**
   * OPS-071 HOLD 整改项 2（收口：入口锁改为四操作共用的 operationRef）：
   * 切关先锁定入口，再载入及校验目标关作品，成功后才提交关卡状态。顺序是——
   * ① 锁住入口（切关中检查/切关/重置/导入都不放行）；
   * ② 读当前作品并保存当前关（保存失败就停，留在当前关）；
   * ③ 载入并校验目标关（载入失败、校验失败、抛错都留在当前关，
   *    不提交 levelId、不记 lastLevel，目标关的错内容进不了库）；
   * ④ 全部成功后才 setLevelId + 记 lastLevel。
   * 旧实现先 setLevelId 再载入：目标关载入一抛错，页面就停在新关
   * 卡上、编辑器里还是旧关的作品，随后一次检查就是错关保存。
   */
  const switchLevel = useCallback(
    async (targetId: string) => {
      const client = clientRef.current
      if (!client || !projectReady || !tryStartOperation('switch')) return
      if (targetId === levelIdRef.current) {
        endOperation('switch')
        return
      }
      const target = lesson.levels.find((item) => item.id === targetId)
      if (!target) {
        endOperation('switch')
        return
      }
      // 切关绑定发起时的关卡：先保存的只能是 fromId 这一关，载入的
      // 只能是 target 这一关；进行中检查/导入/重置都被互斥锁拦住。
      const fromId = levelIdRef.current
      setSwitching(true)
      try {
        try {
          const res = await client.getProject()
          const ok = await persistLevel(res.sb3, fromId, judgments[fromId]?.passed === true)
          if (!ok) {
            setNotice('当前关卡的作品没能保存到本机，先不切换关卡。处理好保存问题再试。')
            return
          }
        } catch {
          setNotice('还没能读到当前作品，先不切换关卡。请稍等再试。')
          return
        }
        let outcome: RestoreOutcome
        try {
          outcome = await applyLoadedLevel(client, target, draftRef.current?.levels[target.id]?.archive)
        } catch (error) {
          // 目标关初始作品本身载入失败（桥接多次重试后仍无响应）：
          // 留在当前关，并锁住编辑器，等刷新重试——此时编辑器里的
          // 内容状态不明，不放行检查/切关。
          setNotice(
            `切关时载入作品失败：${error instanceof Error ? error.message : '未知错误'}。还留在上一关，请刷新页面重试；已保存的作品还在库里。`,
          )
          setProjectReady(false)
          return
        }
        if (outcome.failed) {
          // 目标关存档校验失败：留在当前关，锁住编辑器，等刷新重试。
          setNotice(outcome.notice)
          setProjectReady(false)
          return
        }
        setLevelId(target.id)
        setForm(draftRef.current?.levels[target.id]?.form ?? {})
        if (outcome.restored) {
          setSavePhase('saved')
          setSavedAt(draftRef.current?.levels[target.id]?.updatedAt ?? null)
        } else {
          setSavePhase('unsaved')
          setSavedAt(null)
        }
        setNotice(
          outcome.restored
            ? `已切到「${target.title}」，载入的是你上次保存的这一关作品。`
            : outcome.fellBack
              ? `已切到「${target.title}」：本地草稿载入失败，已载入初始作品。旧草稿仍在库里，未被覆盖。`
              : `已切到「${target.title}」：这是这一关的初始作品。`,
        )
        await persistLastLevel(target.id)
      } finally {
        setSwitching(false)
        endOperation('switch')
      }
    },
    [applyLoadedLevel, endOperation, judgments, lesson.levels, persistLastLevel, persistLevel, projectReady, tryStartOperation],
  )

  const restoreStarter = useCallback(async () => {
    const client = clientRef.current
    if (!client || !projectReady || !tryStartOperation('reset')) return
    const spec = lesson.levels.find((item) => item.id === levelIdRef.current)
    if (!spec) {
      endOperation('reset')
      return
    }
    try {
      const starter = await buildSb3(spec.starter)
      await client.loadProject({ format: 'sb3', data: starter })
      // OPS-071：孩子主动点的重置，下一次保存允许写初始作品内容。
      // 这是显式重置路径（与普通检查保存区分）：清掉本关的回退态，
      // 用户明确点了重置，就是要丢掉旧存档、从初始作品重新开始。
      fellBackLevelsRef.current.delete(spec.id)
      allowStarterOverwriteRef.current = true
      setJudgments((prev) => {
        const next = { ...prev }
        delete next[spec.id]
        return next
      })
      setSavePhase('unsaved')
      setNotice(`已恢复「${spec.title}」的初始作品。`)
    } catch (error) {
      setNotice(`恢复初始作品失败：${error instanceof Error ? error.message : '未知错误'}。`)
    } finally {
      endOperation('reset')
    }
  }, [endOperation, lesson.levels, projectReady, tryStartOperation])

  const importFile = useCallback(
    async (file: File) => {
      const client = clientRef.current
      if (!client || !projectReady || !tryStartOperation('import')) return
      // 导入绑定发起时的关卡 ID：后续的保存与载入都只针对这一关，
      // 进行中检查/切关/重置都被互斥锁拦住，不会跨关写入。
      const targetLevel = levelIdRef.current
      const wasFellBack = fellBackLevelsRef.current.has(targetLevel)
      let savedToLibrary = false
      try {
        await parseSb3File(file)
        const bytes = await file.arrayBuffer()
        // OPS-071：孩子主动导入的文件，下一次保存允许写（即使恰好是初始作品）。
        // 这是显式替换路径（与普通检查保存区分）：清掉本关的回退态。
        fellBackLevelsRef.current.delete(targetLevel)
        allowStarterOverwriteRef.current = true
        // OPS-071 收口：导入必须看 persistLevel 的返回值。保存失败时
        // 不载入导入的文件（编辑器里仍是原作品），不显示“已导入”；
        // 原存档未动（persistLevel 未写库），并把本关的回退保护态
        // 恢复原样（之前清掉的那一位），下一次保存仍按回退态拦截。
        // 注意：allowStarterOverwrite 旗已被 persistLevel 消耗（置 false），
        // 失败后不恢复它——下一次普通保存仍走守卫判定。
        const saved = await persistLevel(bytes, targetLevel, false)
        if (!saved) {
          if (wasFellBack) fellBackLevelsRef.current.add(targetLevel)
          setNotice('导入失败：这一版没能保存到本机，原作品未动，顶栏有保存失败的原因。')
          return
        }
        savedToLibrary = true
        await client.loadProject({ format: 'sb3', data: bytes })
        setNotice(`已导入 ${file.name}。点“检查我的作品”判定这一版。`)
      } catch (error) {
        if (savedToLibrary) {
          // OPS-071 增量复审收口：保存成功但载入编辑器失败时进入
          // fail-closed（与切关载入失败同款：提示 + setProjectReady(false)）。
          // 检查/切关/重置/再导入的入口都查 projectReady，保存只经
          // 检查/切关/导入三条路径，全部被拦——编辑器里的旧内容写不回
          // 库里覆盖刚保存的新存档。刷新后恢复路径会载入已导入的这一版。
          setProjectReady(false)
        }
        setNotice(
          savedToLibrary
            ? '导入的文件已保存到本机，但载入编辑器失败。请刷新页面重试，刷新后会载入已导入的这一版。'
            : `导入失败：${error instanceof Error ? error.message : '这不是有效的 .sb3 作品'}。`,
        )
      } finally {
        endOperation('import')
      }
    },
    [endOperation, persistLevel, projectReady, tryStartOperation],
  )

  const studioLesson: StudioLesson = useMemo(
    () => ({
      lessonId: lesson.id,
      title: lesson.title,
      goal5: [
        lesson.goals[0] ?? '理解变量',
        lesson.goals[1] ?? '完成当前关卡',
        lesson.goals[2] ?? '用真实运行验证',
        lesson.goals[3] ?? '能解释自己的做法',
        `当前关卡：${level.title}`,
      ],
      brief: lesson.brief,
      step: level.task,
      hints: level.hints,
      engine: 'scratch-vm',
      judging: {
        stageRule: '真实 Scratch VM 与渲染器运行',
        taskRule: level.task,
        knowledgeRule: '变量、条件与广播来自学生自己搭的积木',
        scopeLabel: '教学定向',
      },
      draftKey: `kidscoding-draft:${storageKey}`,
      backHref: lesson.backHref,
      help: lesson.guide,
      demo: false,
    }),
    [lesson, level, storageKey],
  )

  const saveState: SaveState =
    savePhase === 'saved' ? 'saved' : savePhase === 'failed' ? 'failed' : 'unsaved'
  const saveMessage = restoring
    ? '正在恢复上次保存的作品…'
    : savePhase === 'saving'
      ? '正在保存到本机…'
      : savePhase === 'saved' && savedAt
        ? `最后保存 ${new Date(savedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`
        : savePhase === 'failed'
          ? `未能保存${saveError ? `：${saveError}` : ''}`
          : null

  const exportProject = useCallback(async () => {
    const client = clientRef.current
    if (!client || !projectReady || !tryStartOperation('export')) return
    setExportError('')
    try {
      const { sb3 } = await client.getProject()
      if (clientRef.current === client) downloadWork(sb3, `${lesson.title}-${level.title}`, 'sb3')
    } catch (error) {
      if (clientRef.current === client) {
        setExportError(`未能导出作品：${error instanceof Error ? error.message : '请稍后再试。'}`)
      }
    } finally {
      endOperation('export')
    }
  }, [endOperation, lesson.title, level.title, projectReady, tryStartOperation])

  const shellControl: ShellControl = useMemo(
    () => ({
      run: () => {},
      stop: () => {},
      save: () => {
        void handleCheck()
      },
      running: checking,
      saveState,
      judgment: null,
      file: {
        newLesson: () => {},
        export: () => { void exportProject() },
        import: () => fileRef.current?.click(),
        reset: () => {
          void restoreStarter()
        },
        capabilities: { canNew: false, canSave: true, canExport: projectReady, canImport: projectReady, canReset: true },
      },
      topbar: {
        showGoal: false,
        showHelp: false,
        actions: [
          {
            label: panelOpen ? '收起任务' : '关卡与提示',
            testId: 'u4-levels-toggle',
            onClick: () => setPanelOpen((value) => !value),
          },
          {
            label: checking ? '检查中…' : '检查我的作品',
            testId: 'u4-check-button',
            primary: true,
            disabled: !address || !projectReady || checking || switching,
            onClick: () => {
              void handleCheck()
            },
          },
        ],
      },
    }),
    [address, checking, exportProject, handleCheck, panelOpen, projectReady, restoreStarter, saveState, switching],
  )

  const passedCount = lesson.levels.filter((item) => passedLevel(item.id)).length

  return (
    <StudioShell
      lesson={workbench ? { ...studioLesson, backHref: workbench.backHref } : studioLesson}
      saveState={saveState}
      saveMessage={saveMessage}
      shellControl={shellControl}
      backLabel={workbench?.navigation ? '回课堂' : undefined}
      backTestId={workbench?.navigation ? 'practice-classroom-link' : undefined}
      toolbar={workbench?.navigation ? <PracticeWorkbenchBar /> : undefined}
    >
      <div
        data-testid="u4-studio-main"
        data-practice-testid={practice?.testId}
        data-engine={practice ? 'u4' : undefined}
        style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', background: '#fff' }}
      >
        <style>{`
          .u4-loading { position: absolute; inset: 0; display: grid; place-items: center;
            margin: 0; padding: 24px; text-align: center; }
          .u4-export-error { position: absolute; right: 12px; bottom: 12px; z-index: 15;
            max-width: min(390px, calc(100% - 24px)); margin: 0; padding: 8px 12px;
            border: 1px solid ${BORDER}; border-radius: 8px; background: ${CARD}; color: ${TEXT}; pointer-events: none; }
          .u4-panel { position: absolute; left: 0; top: 0; bottom: 0; width: min(390px, 94vw); z-index: 20;
            background: ${CARD}; color: ${TEXT}; border-right: 1px solid ${BORDER}; padding: 16px;
            overflow-y: auto; box-sizing: border-box; }
          .u4-check-list { list-style: none; padding: 0; margin: 8px 0; display: grid; gap: 6px; }
          .u4-check { border: 1px solid ${BORDER}; border-radius: 8px; padding: 8px; font-size: 13px; line-height: 1.6; }
          .u4-check[data-pass="false"] { background: #fff5f5; border-color: #ffc9c9; }
          .u4-check[data-pass="true"] { background: #f3fbf5; border-color: #b2f2bb; }
          .u4-check-layer { font-size: 11px; color: #6f7d92; margin-right: 6px; }
          .u4-form { display: grid; gap: 8px; margin: 10px 0; }
          .u4-form label { display: grid; gap: 4px; font-size: 13px; }
          .u4-form textarea { min-height: 52px; border: 1px solid ${BORDER}; border-radius: 8px; padding: 8px;
            font: inherit; font-size: 13px; resize: vertical; }
          .u4-levels { display: grid; gap: 6px; margin: 8px 0 12px; }
          .u4-levels button { text-align: left; }
          @media (max-width: 767px) {
            .u4-panel { width: 100%; border-right: none; }
          }
        `}</style>

        {address ? (
          <iframe
            ref={iframeRef}
            title={`Scratch 创作环境 — ${lesson.title}`}
            src={address}
            data-testid="u4-gui-iframe"
            onLoad={() => setLoadedFrame(address)}
            style={{ width: '100%', height: '100%', border: 'none', display: 'block', visibility: projectReady ? 'visible' : 'hidden' }}
          />
        ) : (
          <div
            data-testid="u4-gui-not-configured"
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
              <div style={{ fontWeight: 700, fontSize: 17, marginBottom: 8 }}>创作环境地址未配置</div>
              <div>Scratch 创作环境（GUI）需要部署时配置地址（SCRATCH_CREATE_GUI_URL），当前没有配置，因此不显示编辑器。</div>
            </div>
          </div>
        )}

        {address && !projectReady && (
          notice && !restoring ? (
            <p className="u4-loading" data-testid="u4-notice" role="alert">{notice}</p>
          ) : (
            <p className="u4-loading" role="status">
              {loadedFrame === address ? '正在把课堂作品载入 Scratch…' : '正在打开 Scratch 编辑器…'}
            </p>
          )
        )}
        {exportError && <p role="alert" className="u4-export-error">{exportError}</p>}
        <input
          ref={fileRef}
          data-testid="u4-file-input"
          type="file"
          accept=".sb3"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void importFile(file)
          }}
        />

        {panelOpen && (
          <aside data-testid="u4-panel" className="u4-panel" aria-label={practice ? '练习目标与提示' : '关卡与提示'}>
            {practice && (
              <p data-testid="practice-mode-label" style={{ fontSize: 12, fontWeight: 700, color: '#0f766e' }}>
                {practice.label} · 不计入正式课程完成
              </p>
            )}
            <p data-testid="u4-passed-count">
              已通过 {passedCount} / {lesson.levels.length} 关
            </p>

            <div className="u4-levels">
              {lesson.levels.map((item) => {
                const isCurrent = item.id === level.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={isCurrent ? 'studio-btn' : 'studio-btn-outline'}
                    data-testid={`u4-level-switch-${item.id}`}
                    disabled={!projectReady || checking || switching}
                    aria-pressed={isCurrent}
                    onClick={() => {
                      if (!isCurrent) void switchLevel(item.id)
                    }}
                  >
                    {item.title}
                    {passedLevel(item.id) ? '（已通过）' : ''}
                  </button>
                )
              })}
            </div>

            <h3 data-testid="u4-level-title">{level.title}</h3>
            <p>
              <strong>任务：</strong>
              {level.task}
            </p>
            <p>
              <strong>这样做：</strong>
              {level.step}
            </p>
            {workbench?.projectTask}

            <StepCoachCard
              key={`${lesson.id}-${level.id}`}
              coach={{ kind: level.kind, task: level.task, question: level.question, hints: level.hints }}
              testId="u4-coach"
              audioKeyPrefix={`${lesson.slug}/${level.id}`}
            />

            {level.form && (
              <div className="u4-form" data-testid={`u4-form-${level.form}`}>
                {FORMS[level.form].map((field) => (
                  <label key={field.id}>
                    <span>{field.label}</span>
                    <textarea
                      data-testid={`u4-form-${field.id}`}
                      value={form[field.id] ?? ''}
                      placeholder={field.placeholder}
                      onChange={(event) => {
                        const next = { ...formRef.current, [field.id]: event.target.value }
                        formRef.current = next
                        setForm(next)
                        setSavePhase((phase) => (phase === 'saved' ? 'unsaved' : phase))
                      }}
                    />
                  </label>
                ))}
                <p style={{ fontSize: 12, color: '#6f7d92' }}>记录只保存在本机，随这一关的草稿一起保存。</p>
              </div>
            )}

            {judgment && (
              <div data-testid="u4-result">
                <p data-testid="u4-conclusion">
                  <strong>{judgment.conclusion}</strong>
                </p>
                <ul className="u4-check-list">
                  {judgment.checks.map((item) => (
                    <li
                      key={item.id}
                      className="u4-check"
                      data-testid={`u4-check-${item.id}`}
                      data-pass={item.pass ? 'true' : 'false'}
                    >
                      <span className="u4-check-layer">
                        {item.layer === 'stage' ? '舞台' : item.layer === 'task' ? '任务' : '知识'}
                      </span>
                      {item.pass ? '✓ ' : '✗ '}
                      {item.label}：{item.detail}
                    </li>
                  ))}
                </ul>
                <p data-testid="u4-observation" style={{ fontSize: 12, color: '#6f7d92' }}>
                  {judgment.observation}
                </p>
                <p style={{ fontSize: 12, color: '#6f7d92' }}>
                  这份结果只对刚才检查的那一版作品有效；在编辑器里改动后，要再点一次“检查我的作品”。
                </p>
                {judgment.passed && currentIndex >= 0 && currentIndex < lesson.levels.length - 1 && (
                  <p>这一关过了！点上面的下一关名字继续。</p>
                )}
              </div>
            )}

            {notice && projectReady && <p data-testid="u4-notice">{notice}</p>}
          </aside>
        )}
      </div>
    </StudioShell>
  )
}
