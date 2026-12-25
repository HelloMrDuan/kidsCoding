# OPS-112 统一静态 Pygame 固定课程候选

此前真实键盘/绘图、音频、鼠标候选分别构建；本次**同一个静态 JS/WASM、同一个可信严格 opaque iframe Worker、同一产品父页控制器**实际运行四个未改原课程源，不用三套假运行器／替代图形。沿用 clean 产品提交 b1a411a2 [控制器/指针源码](https://github.com/HelloMrDuan/kidsCoding/commit/b1a411a2b84dccd5d27c3175ac2c5f4d5ae79239)。静态 Pygame-ce 2.5.6.dev2、CPython3.13.2、SDL2.32、Emscripten4.0.9，DYNAMIC_EXECUTION=0、96MiB固定内存、无网络 CSP、无同源权限；真实 SDL software surface、硬件键盘/鼠标、native mixer callback 同一 Worker 调度，RGBA 1在途、PCM 3在途、独立ACK。

## 真证据

- [构建 SHA](build-receipt.txt) 与 [独立复建回执](rebuild-receipt.txt)（JS/WASM逐字节一致）：WASM `f6703615a1c641950b0788c57f2539ecfc514337bf4aa56db326968dd20c9273`，JS `32240af3561c30902ec678fe79d374be83ae2a0738f34bf7fd712569b390c06e`；四个固定课程源分别为正式 P1-U3-L05、P1-U3-L06、P1-U3-PROJECT、P1-U4-L06 精确SHA，不随本次更改。所有测试重复从相同 URL 加载同一包，课程选择只在预编译白名单中，根本不接任意学生源码。
- [真实 Chrome145 回执](receipt.txt)：P1-U4-L06 真飞船320→336、松键保持336，真实敌人暂停 y5不动并恢复，停止ACK7ms。P1-U3-L05 **同一实际运行**既有9张真实640×360帧9ACK，又有27个真实PCM27ACK/20真实非零数字输出块，原计分状态 score10 lives2 bricks2 vx3 vy-4 events hit,miss；不装本地效果WAV时同输出、9帧、26PCM/0非零，旧帧/PCM拒绝。
- P1-U3-L06 胜/败与 P1-U3-PROJECT 原项目完整胜利场景：实际8次命中、真实 SDL mouse button事件，按钮外维持原终态、内返回8砖0分3命ready、真实画面按钮像素变化，每组无键消息。固定场景的暂停调度仅供诊断，未修改原课源。项目不是独立完整课程／学员验收。
- 非协作固定 Worker 已运行真实 Pygame tick 无限循环，180ms宿主 heartbeat+8，Stop ACK14.5ms，**实际 Chrome DevTools worker target 消失约2036ms后**，重启x320。首次200ms即断言target0失败，[初次回执](first-worker-retirement-negative.txt) 原样保留；第二轮按实际同一 worker ID 等待获得上述证据。不能将14.5ms UI ACK当资源释放立即完成，后续必须考察重复运行内存/CPU和真实浏览器 teardown。未测真实触控。
- 仅原创本地非音乐WAV用于固定课程，**教学配音仍沿用晓晓/晓伊，不修改静态录音体系，也不增加公开音频**。此候选未发布 WASM/WAV/第三方库；静态LGPL重链接与许可证据门禁仍需完整审查。正式课堂和12课状态保留 blocked，OPS-112 in_progress。

## 复现

原工具链/官方来源与对象库按父级 static-pygame、course-compat、audio-pcm 文档重建。不使用未知包/下载脚本替代。设置：

```sh
export EMSDK_ROOT=/absolute/path/to/emsdk
export CPYTHON_SOURCE=/absolute/path/to/Python-3.13.2
export SDL_BUILD_DIR=/absolute/path/to/static-sdl
export COURSE_STATIC_DIR=/absolute/path/to/course-candidate
export OUT_DIR=/absolute/path/to/local-unified-build
export CODE_REPO=/absolute/path/to/clean-code-checkout
export PYTHON_STDLIB_ZIP=/absolute/path/to/python313.zip
export SFX_DIR=/absolute/path/to/local-original-sfx
export CHROME_EXECUTABLE=/absolute/path/to/chrome
export EVIDENCE=/absolute/path/to/OPS-112/unified-fixed
bash "$EVIDENCE/build-unified.sh"
cp "$EVIDENCE"/{frame.html,parent.html,run-unified.mjs} "$OUT_DIR/"
cd "$CODE_REPO/apps/web"
./node_modules/.bin/tsc --strict --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --lib es2022,dom --outDir "$OUT_DIR" src/features/python-lab/pygame-run-controller.ts
sed -i -e "s|'./pygame-runtime-protocol'|'./pygame-runtime-protocol.js'|" -e "s|'./pygame-audio-sink'|'./pygame-audio-sink.js'|" "$OUT_DIR"/pygame-run-controller.js "$OUT_DIR"/pygame-audio-sink.js
node "$OUT_DIR/run-unified.mjs"
```

下一步是将统一候选的实际受控源码执行入口、严格资源预算与可信启动协议落地，并在隔离 Worker 验证全部原课程和拒绝/超限/恢复行为；不可把固定白名单诊断当产品通用学生解释器，不放宽CSP/正式开放，不先公开未合规二进制。
