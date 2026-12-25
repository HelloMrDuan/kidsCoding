# OPS-112 / P1-U3-L06 Retry 原教案鼠标输入真实验收（组件阶段）

原课明确要求 R 和舞台 Retry 两种路径，旧固定 `retry` scene 只发 K_r，不能证明鼠标命中。产品 clean 分支 [b1a411a2](https://github.com/HelloMrDuan/kidsCoding/commit/b1a411a2b84dccd5d27c3175ac2c5f4d5ae79239)，tree `72ba99f65162c75d6becf3dc48aefb77e17a367e`，仅修改原控制器和测试。可信主指针按下（button0、primary、当前run与焦点）把**实际显示内容矩形**内坐标映射640×360，拒绝外部/无效坐标、非主指针等，不合成 R；Worker 需发送真实 SDL left button down/up。产品仍未接真实统一课堂运行器/路由，不开放/发布。

## 实际证据

- 4 files / 28 passed（控制器13、协议6、音频6、既有资产3），独立 strict TS 源与测试通过。
- 原 P1-U3-L06 `.demo.source` SHA256 `6a7f98ea1b9f9b3a893c2d06319a914245067247cd4a01971ccc6efeb5a93352` 未改。使用课程自己的 win/lose/play scenes 设置状态，**无修改任何原变量或重试分支**；读-only 观察原 play coroutine locals，并读取真实 Canvas pixel/砖块数。固定诊断只在完整帧之间停住调度等待浏览器点击；实际原课处理真实 `MOUSEBUTTONDOWN`，并通过 SDL2.32 `SDL_SetMouseFocus`、`SDL_SendMouseMotion`、`SDL_SendMouseButton` 硬件输入路径，真正 pos/button 及事件队列。
- [实测回执](receipt.txt)：Chrome145 原严格 opaque Worker，真实鼠标点、640×360 CSS 以及缩放至351×197.4375 CSS 两尺寸（非物理触控）。胜利80分0砖/3命、失败0命两终态，点击按钮外逻辑(240,255)均保持原终态；内(320,255)实际恢复 ready/8砖/0分/3命，同时 Retry 按钮真实颜色像素由(81,208,186)变为背景(16,32,64)。游戏中同位置仍 play 不重置；在 letterbox/边界外点击转发0；6组鼠标路径中 KEY消息0。两尺寸真实 R 键对照也均重置。
- 独立源码重建回执 [build-receipt](build-receipt.txt)；SDL/C/Python 固定运行器、WebAssembly 和原非音乐音频仍未发布。不宣称 U3 项目/真实手机/实际课堂已验收；项目相同 Retry 分支需在统一运行器及实际课堂后复核。

## 复验

按上一 [live-u4](../live-u4/README.md) 复建静态 CPython/Pygame/SDL 工具链及 objects，设置原始官方 SDK/源码与本地输出：

```sh
export EMSDK_ROOT=/absolute/path/to/emsdk
export CPYTHON_SOURCE=/absolute/path/to/Python-3.13.2
export SDL_BUILD_DIR=/absolute/path/to/static-sdl
export COURSE_STATIC_DIR=/absolute/path/to/course-candidate
export OUT_DIR=/absolute/path/to/local-retry-build
export CODE_REPO=/absolute/path/to/clean-code-checkout
export PYTHON_STDLIB_ZIP=/absolute/path/to/python313.zip
export CHROME_EXECUTABLE=/absolute/path/to/chrome
export EVIDENCE=/absolute/path/to/retry-pointer-stage
bash "$EVIDENCE/build-retry.sh"
cp "$EVIDENCE"/{frame.html,parent.html,run-retry.mjs} "$OUT_DIR/"
cd "$CODE_REPO/apps/web"
./node_modules/.bin/tsc --strict --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --lib es2022,dom --outDir "$OUT_DIR" src/features/python-lab/pygame-run-controller.ts
sed -i -e "s|'./pygame-runtime-protocol'|'./pygame-runtime-protocol.js'|" -e "s|'./pygame-audio-sink'|'./pygame-audio-sink.js'|" "$OUT_DIR"/pygame-run-controller.js "$OUT_DIR"/pygame-audio-sink.js
node "$OUT_DIR/run-retry.mjs"
```

仅可信固定原课程、loopback真实Chrome、严格原CSP；鼠标 API 后续须保留到统一 runtime，勿以 R 或 HTML 重写按钮替代。
