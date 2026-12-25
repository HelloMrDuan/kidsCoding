# OPS-112 Pygame 宿主音频生命周期：产品组件阶段

- 产品分支 `dot/ops-112-pygame-protocol`，源码提交 [7307ec1d](https://github.com/HelloMrDuan/kidsCoding/commit/7307ec1dfd2341ead6951f6122f0e9780196e36b)，tree `e5de1241095c3f8a8dec4d0cf4afb28c64d28295`。父提交 f765888c 的 [CI 51777763623](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51777763623) config/test/e2e/build success，421 files/4373 passed/2 expected fail，Scratch 13/13，Blockly 83 passed/7 skipped，wake-machine skipped。镜像构建不是部署。新提交的 CI 待独立确认。
- 独立新增 `pygame-audio-sink.ts` 与 `.test.ts`；真正的 WebAudio AudioBufferSourceNode、独立 run gain、44100Hz stereo S16LE/512 sample frame，最多8个 source / 120ms 超前；受信任 Run 点击同步开始 create/resume（沿用 EventRunAdapter 顺序，不等待任何资源），可显式手势重试。非运行态/静音/不可用即丢弃，**无论是否播放均需 ACK 已接纳的 PCM**，游戏判定继续。Stop/终态/重启/离开清理；陈旧 run 不得关停新 run。
- 单测此次 3 files/15 passed（新组件6、协议6、既有 runtime asset3），独立 TS strict 源码及测试通过。产品尚未接正式路由。
- Chrome145 headless，实际 Pygame-ce/SDL2 隔离 Worker 同 [PCM 原固定课程](../audio-pcm/README.md)。初次真实点击 Run 在 assets await 前创建 AudioContext（实际 gesture true），没有先点解锁、未改浏览器 autoplay flags。实际默认设备采样率44100，不冒充48000；首个错误假定记录在 default-rate-negative.txt。另用明确请求48000的真实 context 恢复运行确认44100→48000重采样得到数字输出。
- 最终 [receipt](receipt.txt)：SDL非零9/18/20块，测得 host 数字非零10/19/20；删本地 WAV 为0，恢复运行正常，原课程完整 score/lives/bricks/vx/vy/events 相同。模拟音频设备不可用的诊断 factory 返回 null，所有23块仍 ACK/游戏完成，同一输出；下一次可信 Run 启用真实48000 context 后恢复非零。测试还模拟 resume 拒绝；未声称真实浏览器系统级拒绝或 iOS 已验证。
- Stop 实测 13.6ms，100ms后25块零音频；故意真实延迟 seq7 在 Stop 后拒绝，旧 run 后续调度0，新run恢复10非零 monitor块。无真实物理听感/屏幕/移动硬件证明。ScriptProcessor 仅隔离测试中数字监视，不是产品节点。

## 可重复验证

在有上述真实固定 `audio-pcm` 构建产物、原非音乐效果 WAV 及 Chrome 的环境中，另 checkout 上述产品提交、安装锁定依赖。编译实际产品文件至临时目录：

```sh
export CODE_REPO=/absolute/path/to/clean-code-checkout
export CHECK_DIR=/absolute/path/to/this/evidence/audio-sink-stage
export AUDIO_EVIDENCE=/absolute/path/to/OPS-112/audio-pcm
export OUT_DIR=/absolute/path/to/fixed-audio-compiled-artifacts
export PYTHON_STDLIB_ZIP=/absolute/path/to/python313.zip
export SFX_DIR=/absolute/path/to/local-original-sfx
export CHROME_EXECUTABLE=/absolute/path/to/chrome
tmp="$(mktemp -d)"
cp "$CHECK_DIR"/{parent.html,run-audio.mjs} "$tmp/"
cp "$AUDIO_EVIDENCE/frame.html" "$tmp/"
cd "$CODE_REPO/apps/web"
./node_modules/.bin/tsc --strict --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --lib es2022,dom --outDir "$tmp" src/features/python-lab/pygame-audio-sink.ts
# browser ESM specifier only, no product behavior change
sed -i "s|'./pygame-runtime-protocol'|'./pygame-runtime-protocol.js'|" "$tmp/pygame-audio-sink.js"
node "$tmp/run-audio.mjs"
```

如果 frame.html 位于 PCM 的生成输出目录，使用 [PCM README](../audio-pcm/README.md) 所指定的确切 frame.html。固定诊断继续使用已证明的 strict iframe/Worker，不接任意学生源码，不上传 WASM/WAV，不扩大许可/课程开放。下一步统一运行器生命周期与真实课堂门禁；静态链接许可、资源预算、owner隔离和真实三端独立审查仍待。
