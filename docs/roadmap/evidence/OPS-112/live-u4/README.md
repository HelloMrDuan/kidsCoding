# OPS-112 真实 640×360 P1-U4-L06 课堂候选专项

2026-12-25，真正 upstream pygame-ce 2.5.6.dev2/SDL2.32.0/stock CPython3.13.2、Emscripten4.0.9，严格原 CSP、opaque iframe/Worker、DYNAMIC_EXECUTION=0、96MiB 固定内存。将仓库现有 P1-U4-L06 demo source **逐字**导出后编入固定 C 字节数组（源码 SHA256 1924355685601736fcaed9361fcdf9b55d0c3ff0a83e38068ee6e7558588678b）。不用场景夹具、无修改原课件、无接收宿主/学员任意代码。真实 `await play()`、原 `asyncio.sleep(1/30)` 和原游戏 `pygame.event.get()` / `pygame.key.get_pressed()`。受信固定诊断的 Worker asyncio loop 延续前一期实际64/64夹具验证；尚非正式课堂产品。

## 真实 SDL 输入

之前仅推 Pygame WINDOWFOCUSLOST 事件不能改变真实 SDL held key 状态。本次使用上游 SDL2.32.0 源码 `src/events/SDL_keyboard.c`：`SDL_SendKeyboardKey` 的 hardware path 实际更新 `keyboard->keystate[scancode]` 并生成事件；真实 C `SDL_GetKeyboardState` 回执按下1/松开0，原课件 `pygame.key.get_pressed()` 不修改，持续运动像素证明它确实读到真实状态。C 入口严格限定固定控制键，dummy window 设置真实 SDL keyboard focus，焦点退出 `SDL_ResetKeyboard` / `SDL_SetKeyboardFocus(NULL)`，宿主仅舞台焦点采集、忽略 repeat、清掉旧 held。尚需独立审核内部 SDL API 版本依赖/输入约束，并用正式产品宿主路由复验。

## 真实全尺寸帧、Stop 和负载

每个 RGBA 帧 921,600 bytes（原课程640×360，不缩减模拟分辨率）；只在 Worker 接到 parent ACK 后捕获新帧，单个在途帧，传输 ArrayBuffer ownership；不排队未发送旧帧，不更改原游戏步骤。frame id/seq/边界检查、iframe 检查 Worker 实例与 parent source，Stop 无条件硬终止；旧 ACK 带旧 id 不进新实例。捕获为 Pygame 真 display surface 的 `pygame.image.tobytes`，父页 canvas putImageData 后 getImageData 验证像素；canvas 写入读回时长不是物理屏幕显示延迟。

真实 Chrome 145.0.7632.6，最后轮三个 viewport（不是三种真实设备）均通过：

| 指标 | 960×600 | 768×1024 | 390×844 |
| --- | ---: | ---: | ---: |
| 启动至首个实际画帧（含本地 fetch/编译初始化） | 1668ms | 1546ms | 1533ms |
| 正常右键到首个画面位移（一次采样/尺寸） | 42ms | 45ms | 45ms |
| 正常 steady display fps | 28.1 | 28.3 | 28.3 |
| Frame 间隔 P95 | 37.6ms | 36.6ms | 37.8ms |
| Worker transfer 后至父页 canvas 写入前 P95 | 0.8ms | 0.4ms | 0.3ms |
| Canvas 写入与像素读回 P95 | 3.1ms | 0.8ms | 2.6ms |
| 180ms 人为延后 ACK，650ms 中帧被跳过 / tick delta | 10 / 107 | 10 / 106 | 10 / 104 |
| 同负载实际持续右移 | 368→448 | 368→448 | 368→456 |
| 同负载右键到首个画面位移（一次采样） | 229ms | 228ms | 24ms |
| Stop→实际 Worker terminate 后 ACK | 11ms | 12.8ms | 13.2ms |
| 重启至实际首帧 | 1603ms | 1516ms | 1757ms |

原游戏按键逐帧变位，松键稳定（368），舞台失焦后400，恢复/重复按下仍400，真实松开后新左键恢复移动；三次 all pass。第二轮相同门禁亦成功，第三轮新增主动 delayed ACK 期间真持续右移；上表延迟是这个云端 headless 单次样本，不代表硬件承诺。原始游戏暂停时敌人 y26→26、23→23、20→20，重新 P 继续50、43、40。传输延迟在刻意负载下可上升，原模拟 tick 仍运转。Stop 时锁定最后旧序号，重启真实飞船像素320，观察旧帧0，旧序号无增加；之前固定无限循环硬停止另有证据，此处为活跃游戏帧负载期间实际 Stop。

[首次双尺寸原始回执](first-receipt.txt)，[三尺寸复验](three-viewport-receipt.txt)，[额外负载和真实输入第三轮](loaded-receipt.txt)，[桌面、平板、手机尺寸真实截图](desktop.png) / [平板](tablet-viewport.png) / [手机尺寸](phone-viewport.png)。无触屏/真机、跨窗口真实失焦、完整60秒会话/真实产品课堂账号、资源门禁及音频 PCM、许可和独立审查仍待。未修改 UI 视觉基线或扩大开放范围。

复建：先按 `../course-compat/build-course-probe.sh` 生成校验过的本地库和对象，然后设置 EMSDK_ROOT、CPYTHON_SOURCE、SDL_BUILD_DIR、COURSE_STATIC_DIR、OUT_DIR，运行 `bash build-live.sh`。OUT_DIR、PYTHON_STDLIB_ZIP、真实 CHROME_EXECUTABLE（可选）和 PROBE_RECEIPT_DIR，执行 `node run-live.mjs`。构建只在本地，无上游二进制、字体或配音上传。固定编译诊断，不是生产或学生任意代码运行接口。
