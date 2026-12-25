# OPS-112 Pygame 可信父页运行控制器（组件阶段）

产品分支 `dot/ops-112-pygame-protocol`，[c9e7acf0](https://github.com/HelloMrDuan/kidsCoding/commit/c9e7acf03ec6e4a828aff1c451f92e6c843daea8)，tree `4e98922ac4cb81e7a29821a5e556ad55bfd702c3`。仅新增 `pygame-run-controller.ts` 和 `.test.ts`；未改课堂入口、开放范围或发布资源。前一音频组件 [CI 51781116898](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51781116898)：config/test/e2e/build 成功，422 文件、4379 passed/2 expected fail，Scratch 13/13、Blockly 83 passed/7 skipped，wake-machine skipped，构建开发镜像不等于部署。

## 产品约束

- 可信 Run 点击同步创建音频、分配单调 run ID 与全新 opaque iframe（`sandbox="allow-scripts"`，同源应用可信 URL，隐藏/无 referrer），只有该窗口来源且 opaque origin 的 READY 后才可发 INIT。源码5000字符；待发资产类型/大小固定，传副本不 detach 缓存。30s 加载/120s运行预算，Stop ACK 最长250ms；未发送 INIT 则直接取消，已发送则立刻禁媒体/清音频、终止请求，缺 ACK 必须销毁 iframe，不能伪造 ACK。
- 中途替换、超时、加载失败、Done/Error、dispose 均先失效 run 身份再 abort/清理；晚到的旧异步资源、旧窗/ID/帧/PCM/ACK 不触碰新实例。真实帧同步绘制后才还 credit；静音/设备异常 PCM 仍 ACK。SDL allowlist 覆盖 P1 U3/U4 实际键（方向、数字0-5、控制、B/C/E/L/N/P/R/S），真实失焦清 held，重复键不能复活。
- 真实控制器目前使用依赖注入的可信本地资产 loader；还**没有**正式课堂 UI、真实统一可接学生源码的 runtime build、许可重链接与真实三端/账户进度门禁。不要将组件等同于正式课验收；12课仍 blocked，OPS-112 in_progress。

## 实测及边界

- 4 files 27 passed（控制器新增12、协议6、音频6、既有资产3），独立 TS strict 源+测试成功；新提交 CI 待核实。
- [真实浏览器回执](receipt.txt) Chrome145，真实固定 P1-U4-L06 640×360 RGBA 与 P1-U3-L05 SDL PCM 原源码不改，旧严格 CSP 保留。第一次 Run 手势先于 loader；主动取消与快速替换期间故意 loader 忽略 AbortSignal 仍真实取回旧资产，两个旧 INIT 0，新1，iframe仅1；冷加载 Stop0.9ms。
- 真非协作 Worker 已导入真实 Pygame，固定诊断不断调用原 `_live_tick()`（并非任意学生源码），主页面180ms内 heartbeat +7；正常 Stop ACK 18.2ms。另一固定诊断 iframe 故意不处理 STOP，251.2ms 后控制器强制移除 iframe；两次均通过真实 Chrome DevTools Protocol worker target 1→0 证明 Worker 实际销毁，而非只有 UI 变化。
- 三 viewports 960×600、768×1024、390×844 真实 Canvas 320→328→持续360、松键稳定、失焦稳定、重复键不恢复、新左可动、真实暂停恢复；Stop15.1/14.9/14.6ms，重启首帧x320，重放真实旧frame事件拒绝、旧帧seq不再增长。首次测试在点击 Stop **前**取 seq，实际正常多出1帧导致断言失败（[负例记录](pre-stop-snapshot-negative.txt)），修正为 Stop 真正结束后取 seq，再通过；产品未改。
- 真实音频课程 score10 lives2 bricks2 vx3 vy-4 events hit,miss、真实 nonzero20块/25 ACK；中断 Stop14.8ms，100ms后22数字输出块全0，重放真实旧PCM拒绝。ScriptProcessor 仅诊断数字监视；无真实声卡、人耳试听、iOS实机之证据。
- 这些是固定源的真实运行证明，不发布 runtime WASM/WAV，也不新增语音发布；未正式集成任意学生源码。下一步把经过验证的静态链接输入、固定真实包、WebWorker 启动与实际受控学生入口统一为可复建运行器；先做生产隔离与许可审查、不扩大开放。

## 复验方法

本地复建父目录 live-u4 与 audio-pcm 两个确切候选和 python313.zip、本地原创非音乐 WAV，使用该产品提交的 clean checkout + lockfile 安装依赖：

```sh
export CODE_REPO=/absolute/path/to/clean-code-checkout
export EVIDENCE=/absolute/path/to/OPS-112
export LIVE_OUT=/absolute/path/to/live-u4-build
export AUDIO_OUT=/absolute/path/to/audio-pcm-build
export PYTHON_STDLIB_ZIP=/absolute/path/to/python313.zip
export SFX_DIR=/absolute/path/to/local-original-sfx
export CHROME_EXECUTABLE=/absolute/path/to/chrome
tmp="$(mktemp -d)"
cp "$EVIDENCE/controller-stage"/{parent.html,run-controller.mjs,prepare-fixtures.py} "$tmp/"
python "$tmp/prepare-fixtures.py" "$EVIDENCE" "$tmp"
cd "$CODE_REPO/apps/web"
./node_modules/.bin/tsc --strict --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --lib es2022,dom --outDir "$tmp" src/features/python-lab/pygame-run-controller.ts
sed -i -e "s|'./pygame-runtime-protocol'|'./pygame-runtime-protocol.js'|" -e "s|'./pygame-audio-sink'|'./pygame-audio-sink.js'|" "$tmp"/*.js
node "$tmp/run-controller.mjs"
```

prepare-fixtures 仅将既有两份固定诊断桥调整至正式组件协议，新增固定非协作与拒绝 Stop 的诊断变体；不改课程代码，不松 CSP，不接收任意源码，不添加学生可选 URL。运行脚本使用 loopback、真实 Chrome，测试结束关闭浏览器和本地服务。
