'use client'

import { useContext, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { PracticeWorkbenchBar, PracticeWorkbenchContext } from '@/features/practice/practice-workbench'
import { BRIDGE_PROTOCOL, BRIDGE_VERSION, ScratchBridgeClient, createGuiKeyboardForwarder, isValidGuiStopPressedPayload } from '@/features/lessons/dance-show/gui-bridge'
import { decodeSampleArchive } from '@/features/scratch-g2/scratch-g2-draft'
import { scratchGuiUrl } from '@/features/scratch-create/gui-origin'
import { readScratchImport } from '@/features/scratch-create/read-project'
import { downloadWork, WorkspaceLink } from '@/features/create/workspace'
import { useWorkspaceSession } from '@/features/create/use-workspace-session'
import { loadCourseProject, saveCourseProject } from './course-project-store'
import { openCourseIds, recordCourseCompletion } from '@/features/progress/course-completion'
import { sameScratchContents } from './same-scratch-contents'
import { evaluateLiveStop, type LiveStopEvidence, type LiveStopVerdict } from './live-stop-evidence'
import { ReadAloudButton } from '@/features/lessons/voice/read-aloud'
import './scratch-course-editor.css'

export type ScratchGoldenActivity = {
  title: string
  goal: string
  hints: readonly string[]
  prediction?: { question: string; choices: readonly string[] }
}

export type ScratchGoldenCourse = {
  id: string
  title: string
  story: string
  sample: string
  fitPhone?: boolean
  completionTitle: string
  badge: string
  nextLessonId?: string
  /**
   * OPS-086 / PR #644 review: the retired old-lab route for this lesson.
   * The old G2 lab still restores and exports the legacy `kidscoding-scratch-g2-v1`
   * archives; showing a discoverable link here keeps historical works reachable
   * after the workbench migration instead of silently orphaning them. The link
   * only points to the real old route — it never copies, claims or deletes the
   * legacy archive.
   */
  legacyLabHref?: string
  activities: readonly ScratchGoldenActivity[]
}

export type CourseJudgment = {
  passed: boolean
  detail: string
  observed?: boolean
  /**
   * OPS-088：判定方持有的候选状态（如练习的累计观测）在这里正式落账。
   * 编辑器只在本次判定被正式接受时调用一次：需要持久化时在持久化成功
   * （#650 唯一提交点）之后；不需要持久化时在保护阶段内重新确认身份之后。
   * 身份失效、作品版本变化、持久化失败等任何中止路径都不会调用它。
   * 正式课堂的判定不返回本字段，行为不变。
   */
  commit?: () => void
}

/**
 * Optional practice presentation for the same real editor/judge. Practice uses
 * its own draft key (course.id), shows a practice label instead of classroom
 * steps, and reports saves/passes so the practice envelope can record them.
 */
export type CoursePracticeChrome = {
  label: string
  backHref: string
  note: string
  testId?: string
  links?: ReadonlyArray<{ href: string; label: string }>
}

export function ScratchCourseEditor({ course, owner, host, judge, practice, sessionEndpoint, onSaved, onPassed, onWorkLoaded }: {
  course: ScratchGoldenCourse
  owner: string
  host?: string
  /**
   * 第 4 参数是 G2-U2-L02 v2.1 的 live 按停止判定（父页面在 check() 里
   * 用新鲜 get-project 计数器算出）；其他课的 judge 忽略它。
   */
  judge: (bytes: ArrayBuffer, stepIndex: number, observed: boolean, liveStopVerdict?: LiveStopVerdict) => Promise<CourseJudgment>
  practice?: CoursePracticeChrome
  /** Identity endpoint matching the owner source; defaults to /create/session. Practice passes /api/lesson-draft-owner. */
  sessionEndpoint?: string
  onSaved?: (info: { verified: boolean }) => void
  onPassed?: () => void
  /**
   * OPS-088：每次把一份作品装进 GUI 时调用（首次载入、重试、宿主重挂载后的
   * 重新载入、导入）。练习据此重建判定会话，不让两份作品共享累计观测。
   */
  onWorkLoaded?: () => void
}) {
  const practiceWorkbench = useContext(PracticeWorkbenchContext)
  const workbench = practice ? practiceWorkbench : null
  const hostUrl = scratchGuiUrl(host)
  if (course.fitPhone) hostUrl?.searchParams.set('layout', 'fit-phone')
  const address = hostUrl?.href
  const frame = useRef<HTMLIFrameElement>(null)
  const importInput = useRef<HTMLInputElement>(null)
  const bridge = useRef<ScratchBridgeClient | null>(null)
  const initialArchive = useRef<ArrayBuffer | null>(null)
  // OPS-088：载入 effect 经它调用最新的 onWorkLoaded（见载入处注释）。
  const onWorkLoadedRef = useRef(onWorkLoaded)
  useEffect(() => { onWorkLoadedRef.current = onWorkLoaded }, [onWorkLoaded])
  const edited = useRef(0)
  const revision = useRef(0)
  // OPS-082 HOLD 收口 1：未发布标记的本机镜像。载入时从记录恢复，
  // 普通保存/导入/后续编辑一律原样带回（persist 兜底），未正式发布
  // 的判定不得被普通保存升级为完成；只有 check 发布阶段改写。
  const completionPublishedRef = useRef<boolean | undefined>(undefined)
  const busyRef = useRef(false)
  // G2-U2-L02 v2.1：按红色停止按钮的 live 证据（宿主按压瞬间快照）。
  // ref 是判定用的真值（check() 在异步闭包里读），state 只驱动状态行显示。
  const liveStopRef = useRef<LiveStopEvidence | null>(null)
  const [liveStop, setLiveStopState] = useState<LiveStopEvidence | null>(null)
  // 最近一次按停止的证据（绿旗重启 / 编辑后仍保留，只在载入、导入、
  // 宿主会话变化时清掉）：check() 在 liveStop 为空时用它判定，
  // 使“按停止后又点了绿旗”能报 stale-run 而不是 not-pressed。
  const lastPressRef = useRef<LiveStopEvidence | null>(null)
  // 最近一次载入的宿主会话（loaded 回复的 sessionId）；变了即宿主重挂载。
  const hostSessionRef = useRef<string | undefined>(undefined)
  // OPS-090 HOLD 整改 2：检查期间的身份追踪——run-started / project-changed
  // 推送事件到达时同步更新；check() 在每个 await 之后拿它们与检查开始时
  // 捕获的身份比对，任一不一致即干净中止（不推进、不写通过记录）。
  const runIdRef = useRef<number | undefined>(undefined)
  const editSeqRef = useRef<number | undefined>(undefined)
  // OPS-090 最终提交阶段保护（duan 2026-12-11 裁定，替代被否决的保存后
  // 回滚）：check() 进入最终提交时接通——iframe 容器 inert（绿旗/积木点
  // 不动）、宿主推送忽略（身份引用不被改动）、键盘转发门控关闭、编辑入口
  // 禁用。顺序固定：接通保护 → 校验身份 → 持久化（唯一提交点）→ 发布
  // 结果 → finally 释放。提交点成功之前不写 verified:true、不调
  // onSaved/onPassed；失败即中止、什么都不发布，不需要回滚。
  // ref 是桥接消息处理与键盘门控读的真值，state 驱动 inert/禁用渲染。
  const commitGuardRef = useRef(false)
  const [commitGuard, setCommitGuard] = useState(false)
  function engageCommitGuard() {
    if (commitGuardRef.current) throw new Error('正在提交检查结果，请稍候。')
    try {
      commitGuardRef.current = true
      setCommitGuard(true)
    } catch (cause) {
      // 接通失败：释放已接通的部分，绝不带着半套保护进入提交。
      commitGuardRef.current = false
      setCommitGuard(false)
      throw cause
    }
  }
  function releaseCommitGuard() {
    commitGuardRef.current = false
    setCommitGuard(false)
  }
  const [hostCaps, setHostCaps] = useState<string[] | undefined>(undefined)
  function setLiveStop(evidence: LiveStopEvidence | null) {
    liveStopRef.current = evidence
    setLiveStopState(evidence)
  }
  /** 载入 / 导入 / 宿主会话变化时清掉全部按停止证据（新作品、新会话）。 */
  function clearLiveStop() {
    liveStopRef.current = null
    lastPressRef.current = null
    setLiveStopState(null)
  }
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<{ attempt: number }>()
  const [initialized, setInitialized] = useState(false)
  const [projectImported, setProjectImported] = useState(false)
  const [ready, setReady] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const [stepIndex, setStepIndex] = useState(0)
  const [observed, setObserved] = useState(false)
  const [achievementEarned, setAchievementEarned] = useState(false)
  const [verified, setVerified] = useState(false)
  const [guide, setGuide] = useState(Boolean(workbench?.projectTask))
  const [hint, setHint] = useState(0)
  const [prediction, setPrediction] = useState('')
  const { locked: sessionLocked, isLocked, isRevalidating, revalidate: revalidateSession, verifyIdentity } = useWorkspaceSession(owner, dirty, sessionEndpoint)
  useEffect(() => {
    if (sessionLocked) onWorkLoadedRef.current?.()
  }, [sessionLocked])
  const canEdit = ready && !busy && !sessionLocked && !commitGuard
  const step = course.activities[stepIndex]

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const draft = await loadCourseProject(owner, course.id)
        const archive = draft?.archive ?? await fetch(course.sample).then(async response => {
          if (!response.ok) throw new Error('无法加载课程初始作品。')
          return course.sample.endsWith('.b64') ? decodeSampleArchive(await response.text()) : response.arrayBuffer()
        })
        if (!active) return
        if (!archive?.byteLength) throw new Error('课程初始作品文件无效。')
        initialArchive.current = archive
        if (draft) {
          revision.current = draft.revision
          completionPublishedRef.current = draft.completionPublished
          setStepIndex(Math.max(0, Math.min(draft.stepIndex, course.activities.length - 1)))
          setObserved(draft.observed)
          setAchievementEarned(draft.achievementEarned)
          setVerified(draft.verified)
          setGuide(draft.achievementEarned)
        }
        setInitialized(true)
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : '本机草稿读取失败。')
      }
    })()
    return () => { active = false }
  }, [attempt, course, owner])

  useEffect(() => {
    const iframe = frame.current
    const archive = initialArchive.current
    if (!address || !iframe || !archive || !initialized || loaded?.attempt !== attempt) return
    const origin = new URL(address).origin
    const client = new ScratchBridgeClient({ iframe, targetOrigin: origin, allowlist: [origin], requestTimeoutMs: 15_000 })
    bridge.current = client
    let active = true
    let acceptsEdits = false
    const bridgeMessage = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== iframe.contentWindow ||
          event.data?.protocol !== BRIDGE_PROTOCOL || event.data.version !== BRIDGE_VERSION ||
          event.data.requestId !== 'editor') return
      // OPS-090 提交保护接通期间：宿主推送一律忽略——iframe 已 inert，
      // 绿旗重启 / 积木编辑 / 按停止在源头就发生不了；即使有推送到达，
      // 也不得改动 in-flight 提交的身份引用与按停止证据。
      if (commitGuardRef.current) return
      // G2-U2-L02 v2.1：按停止观测不走 acceptsEdits 门——观测事件在作品
      // 载入前也可能到达（绿旗/停止不依赖编辑就绪），且 run-started 必须
      // 在任何时刻都能清掉旧证据；只有 project-changed（编辑）才等载入完成。
      if (event.data.type === 'gui-stop-pressed') {
        if (isValidGuiStopPressedPayload(event.data.payload)) {
          const evidence: LiveStopEvidence = {
            runId: event.data.payload.runId,
            editSeq: event.data.payload.editSeq,
            sessionId: event.data.payload.sessionId,
            switches: [...event.data.payload.switches],
            pressedAt: event.data.payload.pressedAt,
            // OPS-090 HOLD 整改 1：本轮运行已失效时宿主置 true；缺失按 false
            // （旧宿主不发本字段，失效另有固定版本与新鲜计数器检查做后备）。
            invalidated: event.data.payload.invalidated === true,
          }
          setLiveStop(evidence)
          lastPressRef.current = evidence
        }
        return
      }
      if (event.data.type === 'run-started') {
        // 绿旗重启：旧的按停止证据作废。
        // OPS-090 HOLD 整改 2：同步记录新运行编号，供 check() 的身份校验用。
        const startedRunId = event.data.payload?.runId
        if (typeof startedRunId === 'number') runIdRef.current = startedRunId
        setLiveStop(null)
        return
      }
      if (event.data.type !== 'project-changed' || !acceptsEdits) return
      edited.current += 1
      // OPS-090 HOLD 整改 2：同步记录新作品版本，供 check() 的身份校验用。
      const changedEditSeq = event.data.payload?.editSeq
      if (typeof changedEditSeq === 'number') editSeqRef.current = changedEditSeq
      setVerified(false)
      setDirty(true)
      setResult('')
      // 作品改了：旧的按停止证据对新版本无效（检查时还会用 editSeq 再验一次）。
      setLiveStop(null)
    }
    window.addEventListener('message', bridgeMessage)
    client.start()
    // OPS-060：焦点在宿主文档时，空格/数字/方向键经桥接转发进 GUI 驱动舞台；
    // 焦点已在 GUI 里时宿主收不到按键，不会重复。随本 effect 清理而停止。
    const stopKeyForward = createGuiKeyboardForwarder({
      iframe, targetOrigin: origin, allowlist: [origin],
      // OPS-090 提交保护：保护接通期间键盘不转发进 GUI（keyup 放行）。
      isEnabled: () => !commitGuardRef.current,
    })
    // 冷启动时 load-project 回 'loaded' 后，首个 get-project 仍可能读到
    // 载入中的瞬时工程（0 targets / 舞台未就位），直接启用检查会让首测
    // 被 readScratchImport 以“缺少有效舞台”拒收、无判定可出（G3-U2-L01
    // 首测 5 败 1 胜）。先轮询到作品结构有效再启用检查按钮与编辑事件。
    // OPS-088：作品要重新装进 GUI 了（首载 / 重试 / 重挂载）——先通知判定方
    // 丢弃旧作品的累计观测；此后迟到的旧判定结果也无法再落账。
    // 经 ref 读最新回调：回调不进依赖，父组件重渲染不会触发重新载入作品。
    onWorkLoadedRef.current?.()
    void client.loadProject({ format: 'sb3', data: archive }).then(async targets => {
      if (!active) return
      if (!targets.length) throw new Error('Scratch 没有恢复作品舞台。')
      setProjectImported(true)
      await client.waitUntilProjectValid()
      if (!active) return
      acceptsEdits = true
      // G2-U2-L02 v2.1：记下这次载入的宿主会话与能力；sessionId 变了
      // （宿主重挂载）即清掉旧的按停止证据（检查时还会用新鲜值再验一次）。
      const info = client.loadedInfo
      if (hostSessionRef.current !== undefined && info.sessionId !== undefined && info.sessionId !== hostSessionRef.current) {
        clearLiveStop()
      }
      hostSessionRef.current = info.sessionId
      setHostCaps(info.capabilities)
      setReady(true)
    }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Scratch 加载失败。') })
    return () => {
      active = false
      acceptsEdits = false
      window.removeEventListener('message', bridgeMessage)
      stopKeyForward()
      client.dispose()
      bridge.current = null
    }
  }, [address, attempt, initialized, loaded])

  async function act(operation: (client: ScratchBridgeClient) => Promise<void>) {
    if (!bridge.current || !ready || busyRef.current || sessionLocked || (onWorkLoaded && isLocked())) return
    busyRef.current = true
    setBusy(true)
    setError('')
    try { await operation(bridge.current) }
    catch (cause) { setError(cause instanceof Error ? cause.message : '操作失败，请重试。') }
    finally { busyRef.current = false; setBusy(false) }
  }

  /**
   * 只持久化、不发布：写 IndexedDB 并同步本机镜像状态，不调 onSaved、
   * 不改 verified 显示。check() 的最终提交以它为事务提交点——提交成功
   * 之前对外零可观测结果；发布（onSaved/onPassed/状态推进）由调用方在
   * 提交成功后显式做。手动保存/导入走下面的 save() 包装，行为不变。
   */
  async function persist(bytes: ArrayBuffer, progress: {
    stepIndex: number; observed: boolean; achievementEarned: boolean; verified: boolean
    completionPublished?: boolean
  }, captured: number) {
    const completionPublished = progress.completionPublished ?? completionPublishedRef.current
    revision.current = await saveCourseProject(owner, course.id, {
      archive: bytes, ...progress,
      ...(completionPublished !== undefined ? { completionPublished } : {}),
      revision: revision.current,
    })
    completionPublishedRef.current = completionPublished
    initialArchive.current = bytes
    setDirty(edited.current !== captured)
    return progress.verified && edited.current === captured
  }

  async function save(bytes: ArrayBuffer, progress: {
    stepIndex: number; observed: boolean; achievementEarned: boolean; verified: boolean
  }, captured: number) {
    // OPS-091 发布门：新鲜核验确认同一 owner 才持久化发布（手动保存与
    // 导入发布共用此包装）。
    if (!(await verifyIdentity())) throw new Error('当前账号无法确认，作品未保存。请恢复原账号后重试。')
    const publishedVerified = await persist(bytes, progress, captured)
    // 持久化期间身份可能已切换：发布依据必须是保存完成后发出的新鲜
    // 核验（#656 新鲜核验语义），不得复用保存前已发出的在途请求；
    // 失效则不发布回调/状态（记录只落在原 owner 命名空间）。
    if (!(await verifyIdentity())) throw new Error('保存期间账号已变化，结果未发布。请恢复原账号后重试。')
    // OPS-082 P1-03: 完成登记只在最终身份确认后的发布阶段发生。
    // HOLD 收口 1：记录带未发布标记时，普通保存/导入不得把未正式
    // 发布的判定升级为完成——登记仍只等 check 发布阶段。
    if (publishedVerified && completionPublishedRef.current !== false) {
      recordCourseCompletion(owner, course.id)
    }
    setVerified(publishedVerified)
    onSaved?.({ verified: publishedVerified })
  }

  function check() {
    if (!verified && step.prediction && !prediction) {
      setGuide(true)
      setResult('先选择你的预测，再检查实际运行。')
      return
    }
    void act(async client => {
      const captured = edited.current
      const { sb3, editSeq, runId, sessionId } = await client.getProject()
      // OPS-090 HOLD 整改 2：检查开始时捕获身份——导出内容、现场证据与最终
      // 判定提交必须属于一致的 sessionId/runId/editSeq。此后每个 await 之后
      // 都重新校验，任一不一致即干净中止（不推进、不写通过记录、不崩溃）。
      const checkIdentity = { sessionId, runId, editSeq }
      // 同步追踪引用到新鲜值：此后到达的 run-started / project-changed
      // 推送会改动它们，校验即能发现检查期间的重启与编辑。
      runIdRef.current = runId
      editSeqRef.current = editSeq
      const practiceSessionChanged = () => onWorkLoaded && (bridge.current !== client || isLocked())
      const identityChanged = () =>
        practiceSessionChanged() ||
        runIdRef.current !== checkIdentity.runId ||
        editSeqRef.current !== checkIdentity.editSeq ||
        hostSessionRef.current !== checkIdentity.sessionId ||
        edited.current !== captured
      const assertIdentity = () => {
        if (identityChanged()) throw new Error('检查期间运行或作品又变了，请重新检查。')
      }
      // G2-U2-L02 v2.1：用检查时刻新鲜取回的计数器判定按停止证据——
      // 证据必须属于“现在这个宿主会话、这次运行、当前作品”，否则不通过。
      // liveStop 为空时用最近一次按停止（绿旗重启 / 编辑后仍保留），
      // 使旧证据报出 stale-run / stale-work 而不是 not-pressed。
      const liveVerdict = evaluateLiveStop(liveStopRef.current ?? lastPressRef.current, { sessionId, runId, editSeq })
      const bytes = await readScratchImport(new File([sb3], `${course.id}.sb3`))
      assertIdentity()
      const outcome = await judge(bytes, stepIndex, observed, liveVerdict)
      assertIdentity()
      const nextObserved = observed || !!outcome.observed
      const nextStep = outcome.passed && stepIndex < course.activities.length - 1 ? stepIndex + 1 : stepIndex
      const checked = outcome.passed && stepIndex === course.activities.length - 1
      const earned = achievementEarned || checked
      const needsSave = outcome.passed || nextObserved !== observed || verified
      if (!outcome.passed && !onWorkLoaded) setVerified(false)
      if (needsSave || onWorkLoaded || outcome.commit) {
        // OPS-090 最终提交阶段（duan 2026-12-11 裁定）：顺序固定——
        // 先接通提交保护，再校验身份，再持久化，最后发布结果；保护在
        // finally 释放。持久化是唯一事务提交点：提交成功之前不写
        // verified:true、不调 onSaved/onPassed；身份失败或持久化异常
        // 时什么都不发布、直接中止，不回滚（什么都没写出去）。
        engageCommitGuard()
        try {
          // 练习累积观测也是一次提交。复用工作区身份源确认学习 owner，
          // 再取宿主快照，覆盖推送事件未到达的作品替换或运行重启。
          if (onWorkLoaded && !await verifyIdentity()) throw new Error('当前学习身份无法确认，请重新核对。')
          assertIdentity()
          // 校验身份：新鲜 getProject 只比对身份（字节丢弃）。推送追踪
          // 覆盖重启与编辑；新鲜取回覆盖载入与宿主重挂载——载入不经过
          // project-changed 推送（loading 守卫拦住），重挂载不产生任何
          // 推送，只有新鲜取回能发现。任一不一致即中止，不持久化。
          // 宿主导出一致性快照回 stale（桥接错误）同样在提交点之前
          // 抛出：不持久化、不发布，异常原样上抛。
          const confirm = await client.getProject()
          if (
            confirm.sessionId !== checkIdentity.sessionId ||
            confirm.runId !== checkIdentity.runId ||
            confirm.editSeq !== checkIdentity.editSeq
          ) {
            throw new Error('检查期间运行或作品又变了，请重新检查。')
          }
          assertIdentity()
          if (captured !== edited.current) throw new Error('检查期间发现积木又改了。请用新的作品再检查。')
          // OPS-091 发布门（与 #650 提交保护衔接）：提交保护已接通、宿主
          // 身份已校验后，持久化之前新鲜核验身份——核验未返回时旧判定
          // 不发布，核验失效拒绝，确认同一 owner 才进入提交点。
          if (!(await verifyIdentity())) throw new Error('检查期间账号已变化，结果未发布。请恢复原账号后重新检查。')
          // 持久化 = 事务提交点。保护接通期间 iframe inert、宿主推送
          // 忽略、键盘不转发、编辑入口禁用，身份不可能在提交窗口内
          // 被交互改动；提交抛错即未提交，不发布任何结果。无需保存时
          // （练习累积观测）不写作品记录，但候选观测的 commit 同样是
          // 一次提交，必须走同一发布门。
          const formalCourse = openCourseIds().includes(course.id)
          const publishedVerified = needsSave ? await persist(bytes, {
            stepIndex: nextStep, observed: nextObserved, achievementEarned: earned, verified: checked,
            // OPS-082 P1-03: 发布前先标记未发布，历史扫描不得绕过
            // 尚未发布的判定边界；发布阶段登记后改写为已发布。
            ...(checked && formalCourse ? { completionPublished: false } : {}),
          }, captured) : false
          // 持久化期间真实 owner 切换：发布依据必须是持久化完成后发出
          // 的新鲜核验（#656 新鲜核验语义），不得复用持久化前已发出的
          // 在途请求。失效则拒绝发布（不推进界面、不调回调、不 commit
          // 候选观测）；记录只落在原 owner 命名空间，新身份零继承。
          if (practiceSessionChanged()) return
          if (!(await verifyIdentity()) || isRevalidating()) throw new Error('检查期间账号已变化，结果未发布。请恢复原账号后重新检查。')
          if (practiceSessionChanged()) return
          // 候选观测 commit 与结果发布同属提交后阶段：身份确认后才
          // commit，先 onSaved 后 onPassed（练习包络据此记录）。
          outcome.commit?.()
          if (needsSave && publishedVerified && formalCourse) {
            // OPS-082 P1-03: 最终身份确认后才登记统一完成，并把记录
            // 标记为已发布（历史扫描此后可识别）；标记写失败不回滚
            // 已登记的完成，登记表本身即发布证据。
            recordCourseCompletion(owner, course.id)
            try {
              // 标记补写绑定原 owner 与当前 revision（乐观锁不变）；
              // 补写是新增异步操作，完成后须再做一次保存后新鲜核验，
              // 身份在补写期间切换则不发布回调（登记已按确认过的原
              // owner 落账，不串到新身份），不重新打开 #656 竞态。
              revision.current = await saveCourseProject(owner, course.id, {
                archive: bytes, stepIndex: nextStep, observed: nextObserved,
                achievementEarned: earned, verified: checked,
                completionPublished: true, revision: revision.current,
              })
              completionPublishedRef.current = true
            } catch { /* 登记已落账，标记补写失败不影响发布 */ }
            if (practiceSessionChanged()) return
            if (!(await verifyIdentity()) || isRevalidating()) {
              throw new Error('检查期间账号已变化，结果未发布。请恢复原账号后重新检查。')
            }
            if (practiceSessionChanged()) return
          }
          if (needsSave) {
            setVerified(publishedVerified)
            onSaved?.({ verified: publishedVerified })
            setStepIndex(nextStep)
            setObserved(nextObserved)
            setAchievementEarned(earned)
            if (checked && !verified) onPassed?.()
            if (outcome.passed) {
              setHint(0)
              setPrediction('')
            }
          }
        } finally {
          releaseCommitGuard()
        }
      }
      setResult(prediction ? `你的预测：${prediction}。实际运行：${outcome.detail}` : outcome.detail)
      setGuide(true)
    })
  }

  function importProject(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0]
    event.target.value = ''
    // OPS-090 提交保护：提交窗口内作品编辑入口关闭，导入直接拒绝。
    if (commitGuardRef.current) return
    if (!picked) return
    if (dirty && !window.confirm('导入会替换当前未保存的作品。继续吗？')) return
    void act(async client => {
      const bytes = await readScratchImport(picked)
      if (onWorkLoaded && (bridge.current !== client || isLocked())) return
      // 一旦开始替换，宿主可能已经动过作品，即使最终载入失败也清空旧观测。
      onWorkLoaded?.()
      if (!(await client.loadProject({ format: 'sb3', data: bytes })).length) throw new Error('导入的作品缺少有效舞台。')
      if (onWorkLoaded && (bridge.current !== client || isLocked())) return
      // 导入换了一个作品：旧的按停止证据作废（宿主载入时 editSeq + 1，
      // 检查时还会用新鲜值再验一次）。
      clearLiveStop()
      hostSessionRef.current = client.loadedInfo.sessionId
      setHostCaps(client.loadedInfo.capabilities)
      setVerified(false)
      setDirty(true)
      setStepIndex(0)
      setObserved(false)
      await save(bytes, { stepIndex: 0, observed: false, achievementEarned, verified: false }, edited.current)
      setHint(0)
      setPrediction('')
      setResult('作品已导入。请从第一个目标开始验证。')
    })
  }

  const loadingMessage = !initialized ? '正在读取课堂作品…' :
    loaded?.attempt !== attempt ? '正在打开 Scratch 编辑器…' :
    projectImported ? '正在确认作品舞台…' : '正在把课堂作品载入 Scratch…'

  return (
    <main className="kc-scratch-course" data-testid={practice?.testId} data-practice={practice ? 'true' : undefined} data-layout={workbench ? 'practice' : !practice ? 'classroom' : undefined}>
      {practice && !workbench && (
        <section className="kc-scratch-course-practice" aria-label="练习目标">
          <p className="kc-scratch-course-practice-eyebrow">{practice.label}</p>
          <h2>{step.title}</h2>
          <p data-testid="practice-goal">{step.goal}</p>
          <p className="kc-scratch-course-practice-note">{practice.note}</p>
        </section>
      )}
      <header className="kc-scratch-course-toolbar">
        <div><h1>{course.title}</h1><p>{workbench ? '' : practice ? `${practice.label} · ${step.title} · ${practice.note} · ` : `第 ${stepIndex + 1} / ${course.activities.length} 关 · `}{dirty ? '有改动未保存' : '本机作品'}{achievementEarned && (verified ? ' · 当前作品已通过检查' : ' · 当前作品待重新检查')}</p></div>
        <div className="kc-scratch-course-actions">
          <WorkspaceLink href={workbench?.backHref ?? practice?.backHref ?? `/learn/catalog/${course.id}`} data-testid={workbench?.navigation ? 'practice-classroom-link' : undefined} className="kc-action-surface kc-btn-outline kc-btn-sm">
            {workbench?.projectTask || !practice ? '返回' : '回课堂'}
          </WorkspaceLink>
          {!workbench && practice?.links?.map((link) => (
            <WorkspaceLink key={link.href} href={link.href} className="kc-action-surface kc-btn-outline kc-btn-sm">{link.label}</WorkspaceLink>
          ))}
          <button className="kc-action-surface kc-btn-outline kc-btn-sm" type="button" onClick={() => setGuide(v => !v)} aria-expanded={guide}>任务指引</button>
          {course.legacyLabHref && (
            <WorkspaceLink href={course.legacyLabHref} className="kc-action-surface kc-btn-outline kc-btn-sm">旧课堂作品</WorkspaceLink>
          )}
          <button className="kc-action-surface kc-btn-outline kc-btn-sm" type="button" disabled={!canEdit} onClick={() => void act(async client => {
            const captured = edited.current
            const { sb3 } = await client.getProject()
            const bytes = await readScratchImport(new File([sb3], course.id + '.sb3'))
            const previous = initialArchive.current
            const sameArchive = verified && previous !== null && await sameScratchContents(previous, bytes)
            await save(bytes, { stepIndex, observed, achievementEarned, verified: sameArchive }, captured)
            setResult('作品已保存到本机。')
          })}>保存</button>
          <button className="kc-action-surface kc-btn-outline kc-btn-sm" type="button" disabled={!canEdit} onClick={() => importInput.current?.click()}>导入 .sb3</button>
          <input type="file" ref={importInput} accept=".sb3" hidden onChange={importProject} />
          <button className="kc-action-surface kc-btn-outline kc-btn-sm" type="button" disabled={!canEdit} onClick={() => void act(async client => {
            downloadWork((await client.getProject()).sb3, course.title, 'sb3')
          })}>导出 .sb3</button>
          <button className="kc-action-surface kc-btn-sm" type="button" disabled={!canEdit} onClick={check}>{busy ? '正在处理…' : '检查任务'}</button>
        </div>
      </header>
      {workbench && practice && (
        <PracticeWorkbenchBar>
          <p data-testid="practice-goal"><strong>{practice.label}</strong> · {practice.note} · {step.goal}</p>
        </PracticeWorkbenchBar>
      )}
      <p role={error || sessionLocked ? 'alert' : 'status'} className="kc-scratch-course-status">
        {sessionLocked ? '当前账号无法确认，课堂作品已锁定。请恢复原账号或返回课程。' :
          error || (!address ? 'Scratch 编辑服务尚未配置。' : !ready ? loadingMessage : result || '在 Scratch 中用绿旗运行、用红色按钮停止，再检查任务。空格、数字与方向键不用先点进编辑器。')}
        {ready && liveStop && '已按红色停止按钮。'}
        {ready && hostCaps !== undefined && !hostCaps.includes('gui-stop-pressed') && '当前编辑器版本不会记录按停止。'}
        {sessionLocked && <button type="button" onClick={() => void revalidateSession()}>重新核对</button>}
        {error && !ready && <button type="button" onClick={() => {
          setError('')
          setInitialized(false)
          setLoaded(undefined)
          setProjectImported(false)
          setAttempt(n => n + 1)
        }}>重试</button>}
      </p>
      <div className="kc-scratch-course-editor" hidden={sessionLocked}
        inert={sessionLocked || commitGuard} data-commit-guard={commitGuard ? 'on' : 'off'}>
        {initialized && address && <iframe ref={frame} key={attempt} src={address} title="Scratch 完整课程编辑器"
          data-ready={ready} sandbox="allow-scripts allow-same-origin allow-downloads" onLoad={() => {
            if (onWorkLoadedRef.current) {
              bridge.current = null
              setReady(false)
              setProjectImported(false)
              setResult('')
              setError('')
              setLoaded({ attempt })
            } else {
              setLoaded(current => current?.attempt === attempt ? current : { attempt })
            }
          }} />}
        {guide && <aside className="kc-scratch-course-guide" aria-label="任务指引">
          <button type="button" className="kc-action-surface kc-btn-outline kc-btn-sm" onClick={() => setGuide(false)}>收起指引</button>
          <p>{course.story}</p>
          {/* OPS-102: coach read-aloud for Scratch Golden/G3 classrooms.
              Static recordings are generated separately (audio-needed list);
              until then the button honestly falls back to browser TTS. */}
          <ReadAloudButton text={course.story} testId="scratch-read-story" label="听故事" audioKey={`${course.id}/opening`} className="kc-read-aloud-sm" />
          {course.legacyLabHref && <p data-testid="legacy-lab-note">以前在旧课堂保存的作品不会丢：点“旧课堂作品”打开旧课堂，用“导出 .sb3”下载，再回到这里用“导入 .sb3”继续。</p>}
          <h2>{verified ? course.completionTitle : step.title}</h2>
          {achievementEarned && !practice && <p>历史成就 · {course.badge}</p>}
          {verified && course.nextLessonId && <WorkspaceLink href={`/learn/catalog/${course.nextLessonId}`} className="kc-action-surface kc-btn-outline kc-btn-sm">下一课</WorkspaceLink>}
          {!verified && <p>{step.goal}</p>}
          {!verified && <ReadAloudButton text={step.goal} testId="scratch-read-task" label="听任务" audioKey={`${course.id}/activity-${stepIndex + 1}/task`} className="kc-read-aloud-sm" />}
          {verified && <ReadAloudButton text={course.completionTitle} testId="scratch-read-completion" label="听完成回顾" speaker="xiaoyi" audioKey={`${course.id}/completion`} className="kc-read-aloud-sm" />}
          {workbench?.projectTask}
          {!verified && step.prediction && <label className="kc-scratch-course-prediction">
            {step.prediction.question}
            <select value={prediction} disabled={busy || commitGuard} onChange={event => setPrediction(event.target.value)}>
              <option value="">选择你的预测</option>
              {step.prediction.choices.map(choice => <option key={choice}>{choice}</option>)}
            </select>
          </label>}
          {!verified && <button type="button" className="kc-action-surface kc-btn-outline kc-btn-sm" disabled={hint >= step.hints.length} onClick={() => setHint(n => n + 1)}>下一层提示</button>}
          {step.hints.slice(0, hint).map((line, index) => (
            <div key={line}>
              <p>提示 {index + 1} · {line}</p>
              <ReadAloudButton text={line} testId={`scratch-read-hint-${index + 1}`} label={`听第 ${index + 1} 层提示`} audioKey={`${course.id}/activity-${stepIndex + 1}/hint-${index + 1}`} className="kc-read-aloud-sm" />
            </div>
          ))}
        </aside>}
      </div>
    </main>
  )
}
