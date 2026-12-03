/* global GUI, KC_SCRATCH_PARENT */
(() => {
  'use strict'

  const root = document.getElementById('scratch-root')
  const parentOrigin = KC_SCRATCH_PARENT
  if (window.parent === window || !parentOrigin || parentOrigin === location.origin) {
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
    if (!loading) reply('project-changed', 'editor', {})
  })

  window.addEventListener('message', async (event) => {
    if (event.source !== window.parent || event.origin !== parentOrigin) return
    const request = event.data
    if (request?.protocol !== protocol || request.version !== 1 ||
        typeof request.requestId !== 'string' || !request.requestId || request.requestId.length > 128) return
    const { type, requestId, payload } = request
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
        const projectJson = vm.toJSON()
        const binary = await vm.saveProjectSb3()
        if (binary.size > max || projectJson.length > max) throw new Error('作品超过桥接大小限制。')
        const data = await binary.arrayBuffer()
        reply('project', requestId, { format: 'sb3', projectJson, byteLength: data.byteLength, data }, [data])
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
        reply('loaded', requestId, { targets: vm.runtime.targets.map((target) => target.getName()) })
      } finally {
        loading = false
      }
    } catch (error) {
      reply('error', requestId, { code: 'project', detail: error instanceof Error ? error.message : '处理项目失败' })
    }
  })
})()
