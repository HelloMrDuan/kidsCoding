/* global GUI, KC_SCRATCH_PARENT, KC_SCRATCH_PARENTS */
(() => {
  'use strict'

  const root = document.getElementById('scratch-root')
  // OPS-110：多父 origin 白名单（kc 域名 + 裸 IP 入口）；旧 config 只有
  // 单值 KC_SCRATCH_PARENT 时退化为单元素。回复只发给已校验的实际父 origin。
  const parentOrigins = (typeof KC_SCRATCH_PARENTS !== 'undefined' && Array.isArray(KC_SCRATCH_PARENTS) && KC_SCRATCH_PARENTS.length > 0
    ? KC_SCRATCH_PARENTS
    : [KC_SCRATCH_PARENT]).filter((o) => typeof o === 'string' && o && o !== location.origin)
  let parentOrigin = parentOrigins[0]
  if (window.parent === window || parentOrigins.length === 0) {
    root.textContent = '请从已配置的 KidsCoding 创作中心打开 Scratch。'
    return
  }
  if (new URLSearchParams(location.search).get('layout') === 'fit-phone') {
    root.dataset.layout = 'fit-phone'
  }

  const editorState = new GUI.EditorState({ locale: 'zh-cn' })
  const phone = matchMedia('(max-width: 450px)')
  if (phone.matches) editorState.dispatch(GUI.setStageSize('small'))
  phone.addEventListener('change', (event) => {
    editorState.dispatch(GUI.setStageSize(event.matches ? 'small' : 'large'))
  })
  GUI.setAppElement(root)
  const editor = GUI.createStandaloneRoot(editorState, root)
  editor.render({ menuBarHidden: true, canSave: false, canShare: false, backpackVisible: false })
  // 默认作品：createStandaloneRoot 不含 HashParserHOC、不调 setProjectId，
  // 不补这一行 VM 永远空作品（0 targets），舞蹈秀等非空会 30 秒超时锁死。
  // 与旧 bridge-host.html 同款做法（GUI.setProjectId(GUI.defaultProjectId)）。
  editorState.dispatch(GUI.setProjectId(GUI.defaultProjectId))

  const vm = editorState.store.getState().scratchGui.vm
  const protocol = 'kidscoding-scratch-bridge'
  const max = 5 * 1024 * 1024
  let loading = false
  // G2-U2-L02 v2.1：按停止证据的绑定。
  // sessionId：宿主每次页面加载生成一次的随机标识（重挂载即换新）。
  // 计数器从 0 重启可能与旧 liveStop 偶然重合，sessionId 让旧证据在
  // 构造上无法复用（见 l02-v2.1-revision.md §2 第 4 项）。
  const sessionId = (() => {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID()
      }
    } catch { /* 回退到下面的随机标识 */ }
    return `host-${Date.now().toString(36)}-${Math.floor(Math.random() * 0xffffffffffff).toString(16)}`
  })()
  // 单调时钟（performance.now 不受系统时钟跳变影响）；无 performance 时回退 Date.now。
  const nowMs = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now())
  // runId：运行计数，PROJECT_RUN_START 时 +1；editSeq：作品版本计数，
  // 编辑（PROJECT_CHANGED，非载入期间）与载入成功完成时 +1。
  // runEditSeq：本轮运行启动时固定的作品版本（绿旗瞬间记录）；runValid：
  // 本轮现场证据是否仍有效——运行期间发生编辑、载入或导入即失效，
  // 必须重新点绿旗才能取得有效证据（OPS-090 HOLD 整改 1）。
  let runSeq = 0
  let editSeq = 0
  let runEditSeq = 0
  let runValid = true
  // 本次运行里舞台换背景的时间戳（单调时钟毫秒），按压瞬间同步快照。
  let runSwitches = []
  // 新宿主能力（随 SYS-125 激活后才实际可用；旧宿主不发本字段，父页面据此显提示）。
  const capabilities = ['gui-stop-pressed', 'run-started']
  // 首次载入的串行化（RELEASE-105 main 回归：#620 默认作品 × #622 结构门禁）。
  // GUI 启动时 dispatch setProjectId(defaultProjectId) 异步载入默认作品，
  // 与课程层随即发来的 load-project 在同一 VM 上并发调 vm.loadProject；
  // scratch-vm 的 loadProject 不是可重入的，两次载入交错会把两个工程的
  // 目标合并进同一个 runtime（2 个舞台＋两边角色：课节角色与默认作品的
  // Sprite1 共存），之后 get-project 读到的永远是合并工程，
  // waitUntilProjectValid 30 秒始终见“舞台数量不是 1 个”而报错，检查按钮
  // 永远不启用（main 6bf200fa 上 g3-u1/u2/u4 首测同款失败，仅首测挂、
  // 其余全过——后续载入时默认载入早已完成，无竞态）。
  // 因此首次 load-project 先等 VM 工程静止（projectJson 连续 500ms 不变，
  // 上限 10 秒；超时按旧行为直接载入，绝不 hang 住），再执行课节载入；
  // 默认载入一旦完成，后续载入不再等待。get-project 是只读，不参与竞态。
  const SETTLE_TIMEOUT_MS = 10_000
  const SETTLE_INTERVAL_MS = 100
  const SETTLE_STABLE_MS = 500
  let initialLoadSettled = false
  const waitForProjectSettled = async () => {
    const started = Date.now()
    let lastJson = null
    let lastChangeAt = started
    for (;;) {
      let json = null
      try { json = vm.toJSON() } catch { json = null }
      const now = Date.now()
      if (json !== null && json !== lastJson) {
        lastJson = json
        lastChangeAt = now
      }
      if (json !== null && now - lastChangeAt >= SETTLE_STABLE_MS) return
      if (now - started > SETTLE_TIMEOUT_MS) return
      await new Promise((resolve) => setTimeout(resolve, SETTLE_INTERVAL_MS))
    }
  }
  const reply = (type, requestId, payload, transfer = []) => {
    window.parent.postMessage({ protocol, version: 1, type, requestId, payload }, parentOrigin, transfer)
  }
  vm.on('PROJECT_CHANGED', () => {
    if (!loading) {
      editSeq += 1
      // OPS-090 HOLD 整改 1：运行期间的任何编辑都使本轮现场证据失效——
      // 只递增 editSeq 不够，按停止时若仍用最新 editSeq 绑定此前累计的
      // 切换，会把旧切换记录重新绑定到新作品版本。失效标志 + 清空切换，
      // 必须重新点绿旗才能取得有效证据。
      runValid = false
      runSwitches = []
      reply('project-changed', 'editor', { editSeq })
    }
  })
  // G2-U2-L02 v2.1：绿旗重启即新运行——旧的按停止证据与切换记录同时作废。
  // OPS-090 修正（v2.1 原实现误信 PROJECT_RUN_START，n10 E2E 抓到泄漏）：
  // 真实 scratch-vm（5.0.300）里，PROJECT_RUN_START 只在 _step 采样到线程数
  // 0→>0 时才发；greenFlag() 先 stopAll（线程清零）再起新线程，全程同步、
  // 中间没有 _step，于是采样到的计数从未归零、0→>0 的跃迁不存在——运行中
  // 再点绿旗根本不发 PROJECT_RUN_START（实测：l02-vm-probe，第二次绿旗
  // 后 runStarts 恒为 1）。因此 run-started 不再依赖该事件，改为直接包
  // vm.greenFlag（与 vm.stopAll 包装同款做法）：点绿旗的瞬间同步递增 runSeq、
  // 清空 runSwitches、发 run-started。GUI 里一切运行都从绿旗按钮出发，
  // 点精灵/点积木启动的线程不跑舞台 forever 循环、加不了切换，也造不出
  // 未挣到的通过；旧事件监听已删，避免重启后停再启动时双计 runId。
  const hostGreenFlag = vm.greenFlag.bind(vm)
  vm.greenFlag = (...args) => {
    runSeq += 1
    runSwitches = []
    // OPS-090 HOLD 整改 1：固定本轮的作品版本，并恢复本轮证据有效。
    runEditSeq = editSeq
    runValid = true
    reply('run-started', 'editor', { runId: runSeq, sessionId })
    return hostGreenFlag(...args)
  }

  // G2-U2-L02 v2.1：现场观测——包舞台的 looks_nextbackdrop 原语
  // （与无头运行时 runtime._primitives 同款包装技术），记录本次运行里
  // 每次换背景的时间戳。注意：这里不按 util.target.isStage 过滤——
  // 实测（probe/diag-nextbackdrop.mjs）在 live GUI 里，舞台脚本的
  // nextbackdrop 调用到达时 util.target 是精灵（小橘猫）而非舞台，
  // isStage 门会把全部切换都漏掉；与无头 cycle.switches 同款做法是
  // 无条件记录。安全依据：looks_nextbackdrop 是舞台专属积木
  // （精灵面板里没有它，学生无法把它放进精灵脚本），所以每次调用
  // 本身就是一次舞台换背景；无头运行时同样无条件记录，两边口径一致。
  const primitives = vm.runtime._primitives
  const origNextBackdrop = primitives?.looks_nextbackdrop
  if (typeof origNextBackdrop === 'function') {
    primitives.looks_nextbackdrop = (args, util) => {
      const value = origNextBackdrop(args, util)
      runSwitches.push(nowMs())
      return value
    }
  }

  // G2-U2-L02 v2.1：只认宿主侧的 vm.stopAll 包装调用。
  // 探针已证（probe/probe-report.md）：真实调用栈集合恰好是
  // {controls.jsx handleStopAllClick, host.js load-project 清理}；
  // 绿旗、停止积木（runtime.stopAll）、vm.loadProject 都不经过这里。
  // 按压瞬间同步快照（先记后执行 stopAll），再发给父页面。
  const hostStopAll = vm.stopAll.bind(vm)
  vm.stopAll = (...args) => {
    if (!loading && (vm.runtime.threads ?? []).some((t) => !t.updateMonitor)) {
      // OPS-090 HOLD 整改 1：快照绑定本轮启动时固定的作品版本（runEditSeq），
      // 不是按压时的最新 editSeq；本轮若已失效（运行期间编辑/载入/导入），
      // 快照带 invalidated 标志，父页面谓词必须拒绝它（失败态 run-invalidated）。
      reply('gui-stop-pressed', 'editor', {
        runId: runSeq,
        editSeq: runEditSeq,
        sessionId,
        switches: [...runSwitches],
        pressedAt: nowMs(),
        invalidated: !runValid,
      })
    }
    return hostStopAll(...args)
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window.parent || !parentOrigins.includes(event.origin)) return
    parentOrigin = event.origin
    const request = event.data
    if (request?.protocol !== protocol || request.version !== 1 ||
        typeof request.requestId !== 'string' || !request.requestId || request.requestId.length > 128) return
    const { type, requestId, payload } = request
    if (type === 'get-readiness') {
      const guiMounted = Boolean(root.querySelector('canvas'))
      const vmReady = guiMounted && Boolean(vm.renderer && vm.runtime.getTargetForStage())
      const phase = vmReady ? 'vm-ready' : guiMounted ? 'gui-ready' : 'mounting'
      reply('readiness', requestId, { phase })
      return
    }
    if (type !== 'get-project' && type !== 'load-project' && type !== 'key') return
    // OPS-060：宿主转发的按键。焦点落在宿主文档时，真实按键到不了这个
    // 跨域 iframe；这里按原样在 GUI 自己的 document 上补发一个 KeyboardEvent，
    // GUI 自带的键盘监听（document，capture）随即把它交给 VM 的键盘设备，
    // 舞台上的按键脚本随即触发。合成事件只走监听器，不伪造用户手势。
    // 校验与 get/load 同一标准：来源、协议、版本、requestId 已在上方验过；
    // 这里只验载荷（kind/key/code），不合规就丢弃。按键不走 loading 守卫：
    // 载入期间按下的键也应送达，不应被 busy 吞掉。
    if (type === 'key') {
      const keyPayload = payload ?? {}
      const kind = keyPayload.kind
      const key = keyPayload.key
      const code = keyPayload.code
      if (
        (kind === 'keydown' || kind === 'keyup') &&
        typeof key === 'string' && key.length > 0 && key.length <= 32 &&
        (code === undefined || (typeof code === 'string' && code.length <= 32))
      ) {
        // 必须发在 document 上：GUI 的键盘监听挂在 document（capture），
        // 且只处理 target 是 document/body/SVG 元素的按键；发在 window 上
        // 时 target 是 window，会被 GUI 的 target 检查直接丢弃。
        // keyCode 也要带上：GUI 靠它判断空格/方向键并阻止页面滚动。
        const keyCode =
          key === ' ' ? 32 :
          key === 'ArrowLeft' ? 37 :
          key === 'ArrowUp' ? 38 :
          key === 'ArrowRight' ? 39 :
          key === 'ArrowDown' ? 40 :
          key === 'Enter' ? 13 :
          key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0
        document.dispatchEvent(new KeyboardEvent(kind, {
          key,
          code: typeof code === 'string' ? code : '',
          keyCode,
          bubbles: true,
          cancelable: true,
        }))
      }
      return
    }
    if (loading || (type === 'get-project' && !vm.runtime.getTargetForStage())) {
      reply('error', requestId, { code: 'busy', detail: 'Scratch 正在载入，请稍候。' })
      return
    }

    try {
      if (type === 'get-project') {
        // OPS-090 HOLD 整改 2：导出必须是一致性快照——作品字节与运行身份
        // 取自同一时刻。toJSON() 与 saveProjectSb3() 之间隔着 await，
        // 期间若编辑（editSeq 变）或绿旗重启（runSeq 变），旧作品内容
        // 不得与新计数器拼接。先记下导出开始时的计数器，await 之后再验：
        // 变了就丢弃本次导出（回 stale，调用方重新检查），不变才回包。
        const snapEditSeq = editSeq
        const snapRunId = runSeq
        const projectJson = vm.toJSON()
        const binary = await vm.saveProjectSb3()
        if (binary.size > max || projectJson.length > max) throw new Error('作品超过桥接大小限制。')
        const data = await binary.arrayBuffer()
        if (editSeq !== snapEditSeq || runSeq !== snapRunId) {
          reply('error', requestId, { code: 'stale', detail: '检查期间作品或运行状态变了，请重新检查。' })
          return
        }
        reply('project', requestId, { format: 'sb3', projectJson, byteLength: data.byteLength, data, editSeq: snapEditSeq, runId: snapRunId, sessionId }, [data])
        return
      }
      if (payload?.format !== 'sb3' || typeof payload.data !== 'string' || payload.data.length > max) {
        throw new Error('请选择支持大小以内的 Scratch .sb3 文件。')
      }
      const buffer = Uint8Array.from(atob(payload.data), (char) => char.charCodeAt(0)).buffer
      loading = true
      try {
        // 首次载入先等默认作品载入静止（见上），再执行课节载入。
        if (!initialLoadSettled) {
          await waitForProjectSettled()
          initialLoadSettled = true
        }
        vm.stopAll()
        await vm.loadProject(buffer)
        const stage = vm.runtime.getTargetForStage()
        if (!stage) throw new Error('文件中没有 Scratch 舞台。')
        // G2-U2-L02 v2.1：载入换了一个作品，版本计数必须变——否则按停止前
        // 的旧证据可能与新作品的计数器重合（载入期间 PROJECT_CHANGED 被
        // loading 守卫拦住，不递增 editSeq）。
        editSeq += 1
        // OPS-090 HOLD 整改 1：载入换了一个作品，本轮现场证据同时失效——
        // 即使旧切换记录还在，也不得再用于新作品（须重新点绿旗）。
        // 审计结论：loadProject 本身会触发 stopAll 清理，但清理只停线程，
        // 不清证据；失效必须在这里显式做（PROJECT_CHANGED 在载入期间被
        // loading 守卫拦住，不会替我们失效）。
        runValid = false
        runSwitches = []
        reply('loaded', requestId, { targets: vm.runtime.targets.map((target) => target.getName()), sessionId, capabilities })
      } finally {
        loading = false
      }
    } catch (error) {
      reply('error', requestId, { code: 'project', detail: error instanceof Error ? error.message : '处理项目失败' })
    }
  })
})()
