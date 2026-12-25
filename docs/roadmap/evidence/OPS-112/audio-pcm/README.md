# OPS-112 原始 P1-U3-L05 严格 Worker 真实 PCM 专项

2026-12-25，沿用已通过真实64条课件和完整游戏640×360验证的固定静态 pygame-ce2.5.6.dev2 / SDL2.32.0 / stock CPython3.13.2 / Emscripten4.0.9 软件窗口候选。原版 P1-U3-L05 source（SHA256 7799bc8e293a4947df94ac33eca23f1e8c993ed7792b1948788a23320c2e8d98）由仓库TS直接导出后固定编入C入口，不改原课件源码；固定 scenes 共12帧（serve/hit 或 serve/miss 或组合加 idle），原 `pygame.mixer.Sound(...).play()`，实际 asyncio 时钟。无任意学生来源、无放宽安全、无新增音频文件发布。

## 真实 C/SDL_mixer 输出桥

SDL2.32.0 `src/audio/SDL_audio.c` 对没有 `ProvidesOwnCallbackThread` 的 audio driver 启动内部音频线程；普通 upstream dummy 输出丢弃，emscripten 原 audio backend 期望浏览器端 WebAudio，不能把 Sound/channel busy 当作音频。基于该版本真实 `SDL_AudioDevice.callbackspec.callback` 与官方 audio backend 的 callback 调度结构，新增我方固定单线程 `kc-worker-pcm` backend（不是上游 dummy）：在这次静态诊断链接中替换需求型 dummy bootstrap 符号，实际驱动名明确不同，`ProvidesOwnCallbackThread` 表示由 Worker 定时回调提供节奏、不创建线程。仅接收 44100Hz、S16LE、2ch、512样本帧（2048字节/块）输出；其他格式/转换、录音、第二设备拒绝。真实 SDL 初始打开/关闭与 Pygame mixer callback，JS Worker 每约11.61ms调用泵，保留真实混音 PCM、绝不从游戏事件合成替代声音。严格固定 CSP、不在 Worker 使用 DOM/联网/动态JS、不需要 SharedArrayBuffer。

音效为此前已核实的本地原创非音乐噪声滤波/包络 hit.wav（4410 samples，SHA 2103ae4fe87591b00423fe46763cfd1ad7b440551a08cbcc706840aefcc3ccfc）及 miss.wav（8820 samples，SHA a15f024a6d4b14604d53c9e0237352ca40734b61b884d3005d8cab77001f3f56）；仍不上传 WAV、二进制或额外配音。父页点击真实 WebAudio unlock 后，以 44100Hz AudioContext 接收 interleaved S16LE 实际样本，严格 seq/id/格式/长度校验，转换 Float32AudioBuffer 输出。最多3在途、父页限16节点且排队前视时间≤约132ms（实测≤57.5ms最后轮；过载丢弃而非无限排队）；固定 post-gain ScriptProcessor 实际输入并拷贝到 output 后连接 AudioContext destination，检测非零样本峰值。使用 ScriptProcessor 仅为了本次数字输出诊断，正式产品须独立评估受支持的低延迟输出节点/自动播放与可访问设置。

## 实测结果

Chrome 145.0.7632.6；末轮实际浏览器数据（[原始回执](exact-delayed-pcm-receipt.txt)）：

| 固定用例 | 原 SDL callback 非零块 | 可信宿主接收同样非零块 | WebAudio实际post-gain非零块 / 峰值 | 原课程结果 |
| --- | ---: | ---: | --- | --- |
| 命中 | 9 | 9 | 10 / 0.259979 | score10，lives3，events hit |
| 漏球 | 18 | 18 | 18 / 0.209991 | score0，lives2，events miss |
| 混合 | 20 | 20 | 20 / 0.259979 | score10，lives2，events hit,miss |
| 删除两个 WAV | 0 | 0 | 0 / 0 | 混合的完整原输出逐字一致 |
| 恢复 WAV | 20 | 20 | 20 / 0.259979 | 完整原输出逐字一致 |

每次实际 SDL audio device open1/close1，24–26真实callback块；末轮实际 hit peak 8519 / miss peak 6881，与本地原WAV峰值相同；Worker 与 host 实际块数量/峰值一致，全部正常用例无 transport drop 或 clockSkip。数字桥与原课件计分无耦合，删除 WAV 不改变游戏逻辑。WebAudio monitor 分块为实际输出音频回调，不严格与输入PCM块对齐。三轮成功；初始测试脚本曾把成功返回码1当作0，已修正；初次 Stop 时检测到1个迟到包（已拒绝但旧测试把“拒绝”误判为失败），改显式区分 rejected 与实际 schedule，追加有意发送真实迟到样本负例。

Stop 负载：播放真实非零 PCM 后，以固定诊断 fault injection 将实际第8个 PCM 包在 iframe 延迟250ms转发；Stop 13.3ms收到真实 terminate ACK，随后100ms至350ms统计24个输出回调均为0，延迟的确切旧 seq8 在 Stop 后被拒绝，总计拒绝3包、实际旧音频 Stop 后调度0、节点已清空；新 run id7 再次播放命中音效。正常首轮和延时复验亦有[第一轮](first-pass-receipt.txt)、[延迟测试回执](delayed-pcm-receipt.txt)。此处是真实数字音频链路，不是物理设备耳听或实际蓝牙、手机授权、完整课堂音频集成。

复现：先按 course-compat 的构建脚本产生本地已校验官方库和对象，然后设置 EMSDK_ROOT、CPYTHON_SOURCE、SDL_BUILD_DIR、COURSE_STATIC_DIR、OUT_DIR，运行 build-audio.sh；OUT_DIR、PYTHON_STDLIB_ZIP、SFX_DIR（使用既有 generator 本地生成 hit/miss，校验精确SHA），真实 CHROME_EXECUTABLE 可选，执行 run-audio.mjs。源码/脚本/回执入库，无发布上游二进制、WAV或任何未授权语音。

仍需：整合实际产品音频与图形运行协议、有限资源/输入/网络安全、账户作品与三端真机、独立审核、SDL内部版本兼容、静态链接许可证与可重链接材料、公开素材及构建发布门禁。OPS-112 in_progress，12节正式课 blocked，不合并、不部署、不扩大正式课程开放。
