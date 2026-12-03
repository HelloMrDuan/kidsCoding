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
