# OPS-112 真实静态 Pygame 导入/渲染/独立停止突破

2026-12-25，单任务 OPS-112。**真实 pygame-ce 2.5.6.dev2** 的上游 C/Cython 源码（非替代图形库、非 Python 仿制 API），通过静态链接到 stock CPython 3.13.2 并在完全相同原课堂 CSP 的 opaque blob Worker 中真实成功导入 `pygame`。本次为固定开发者诊断；没有部署、未接入学生运行器、未改变 CSP/公开音频/课程开放。正式课程仍 blocked。

## 可复核来源与本地构建

- Pyodide [对应版本官方 recipe](https://github.com/pyodide/pyodide-recipes/blob/0.29-20260507/packages/pygame-ce/meta.yaml) 指定来源 `https://files.pythonhosted.org/packages/ab/98/911c3287c42a774a48271758990cd7d57cce148866f4126a41314223ab98/pygame_ce-2.5.6.dev2.tar.gz`；本地已校验 SHA-256 `a1303cd212a3e92253712293480f2b7741fd7ac6e29981c5ff1ded1d554d030c`。原官方 wheel SHA-256 `1348d8ae83ccedf47836dff3a96666262f8679df81d5d3383f353f2b6d0b172c`；只复制包内原 `.py` 和必要 `freesansbold.ttf`/`pygame_icon.bmp` 到本地 `pygame-pure.zip`，没有运行 `.so`、复制额外媒体或外部录音。
- 本地 Emscripten 4.0.9、stock CPython 3.13.2 静态库、Cython 3.1.4（上游 pyproject 上限）、SDL2 2.32.0 port，SDL_image 2.6.0、SDL_mixer 2.8.0、SDL_ttf 2.20.2 及官方 port 依赖。编译 upstream `src_c/meson.build` 单体模式的 `base.c`, bitmask, rotozoom, gfxdraw, Cython `_sdl2` 四个模块，采用 `BUILD_STATIC=1`，不使用动态 side module。`PyImport_AppendInittab("pygame.base",PyInit_base)` 注册上游真实内建模块，包原有 WASM initializer 初始化 C/Cython 子模块。这解决正式 Pyodide 动态 side module 导入失败的**技术路径**，并不宣称已将其合入原 Pyodide 产品运行器。
- 使用 [已获证据的官方 SDL dummy video 配置](../static-sdl/README.md) 和固定内存 96MiB、`DYNAMIC_EXECUTION=0`，真实 SDL dummy 显示后端。保留 `SDL_GetWindowSurface`、绘制/flip，frame 通过 `pygame.image.tobytes(...,'RGBA')` 交付真实显示。自包含 wasm 约14MB，另有 CPython stdlib zip、包纯文件。CSP 不允许 JavaScript eval；实际 `import pygame`、真实 SDL 窗口及字体运行均发生于 Worker。不是绕过 CSP 检查或让任意学生程序进入主线程。
- `build-static-pygame.sh` 记录实际构建流程：原始归档 SHA、版本、Cython 转 C、实际对象和链接器参数；第一次、第二次独立对象构建均通过真实 Chrome，最终固定无限循环验证在同一对象集上增加并重新链接。`build-receipt.txt` 为最后版本二进制/纯 Python 包 SHA，**不上传任何构建产物**（包括 Pygame、SDK、字体和录音）。复构建行为已验证，因构建路径/编译信息不同不宣称所有 wasm SHA 在不同环境下必相同。
- 许可：官方 pygame-ce 源码 `docs/LGPL.txt` 和 `docs/licenses/`，SDL、字体及其他 port 均需在形成发布包前核对相应许可；静态链接的再分发尤其须保留许可证、对应源码/可重链接对象和构建输入，按适用条款检查，未办理正式发布批准。本次仅在私有本地构建和受信任的固定探针使用上游源码，仓库仅记录我方诊断源码/脚本和证据，不扩大现有未确认配音发布。

## 真实验收回执

Chrome 145.0.7632.6，`<iframe sandbox="allow-scripts">`（无同源权限）和现有完整 CSP（`script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:`、`worker-src blob:`、`connect-src 'none'` 等），`wasmBinary`/Python stdlib/固定包字节由父页传入；无动态 JavaScript 字符串执行、无工作线程出站取包。

| 门禁 | 实际输出 |
|---|---|
| 真 `import pygame` | `pygame-ce 2.5.6.dev2 (SDL 2.32.0, Python 3.13.2)`、`PYGAME_IMPORT 2.5.6.dev2` |
| 实际 `display.init/set_mode` | `DISPLAY_DRIVER dummy` |
| 实际 `pygame.font.Font(None,12).render` | `FONT_SIZE (12, 9)`，真实字体渲染并 blit 到窗口表面 |
| 实际 `pygame.event.post/get` | `USEREVENT code=112` 匹配，`EVENT_QUEUE_OK 512`（key.get_pressed 的长度；**未验证按下后的真实 SDL key 状态**） |
| `pygame.draw.rect`、`display.flip`、真实 RGBA byte frame | `PYGAME_FRAME_OK 4096`，父页实际 Canvas 像素 x8→10→12 |
| 舞台真实键盘、失焦及恢复 | 外部焦点后 x12→12，恢复焦点仍 x12；松后新左 x10、松键 x10；此为固定程序宿主许可/步进输入，未等价于将真实硬件键完整注入 SDL pressed state |
| Pygame 已导入运行实例的非协作固定 Python 循环 | 宿主心跳在150ms继续6次；真实 Stop 由 iframe 硬终止 Worker；依次实例1/2/3，重新导入真实 Pygame 后新画面 x8 |

[实际 Pygame 像素截图](pygame-frame.png)，`final-receipt.txt` 为完整真实 exit 0。固定非协作循环仅由此可信诊断内部选择，未让学生任意代码接触生产或真实页面。此前官方动态加载分支负例保留，不降低 CSP。在产品接入之前必须对学生代码超时/内存、失焦输入、运行实例隔离与旧消息、异常和恢复进行独立审查。

## 复现与后续

先复建 `../static-sdl/` 与 `../static-cpython/`（本地已验证官方来源），使用官方提取的 pygame-ce 源、原 tar、匹配 wheel 与 Cython 3.1.4；按 `build-static-pygame.sh` 环境变量设置 SDK、CPython、SDL objects、pygame 源和本地输出目录，运行 build；`run-static-pygame.mjs` 需要 `OUT_DIR`、`PYTHON_STDLIB_ZIP`（上项原版 CPython Lib zip），可选 `CHROME_EXECUTABLE`/`PROBE_RECEIPT_DIR`。本地 loopback 只提供固定资产，临时占用浏览器，结束关闭。构建脚本已从源码生成 objects 与完整静态包并浏览器复验；最后增加固定 spin 分支后用同一对象集合重新链接并复验。

后续执行门禁仍不可省：实际课程固定 Python（U3/U4 原有 `asyncio` 顶层 await/事件循环与 62个夹具）、真正 SDL pressed state/键盘路由、字体跨设备及音频（dummy 音频不等价物理播放），真实用户代码 Worker 调度/输入、超时/资源预算及三端、账户作品保护、独立审核、许可证和发布流程。当前是**首次真实静态 Pygame 解锁导入并证明独立硬停止路线可行**，不是完成的课堂或上线。
