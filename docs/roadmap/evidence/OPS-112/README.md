# OPS-112 P1 Pygame 课堂隔离执行路线：候选导入门禁与帧协议实测

2026-12-25。基于 P0/P1 已同步分支，单 Task-ID OPS-112。此处仅可信固定程序诊断、证据和工程验收协议；不改产品运行器、不接受任意学生代码、不改变浏览器 CSP/sandbox，不部署/发布。

## 1. 旧版、新版与根因门禁

旧版 0.27.7 + pygame-ce 2.4.1 的原有严格沙箱引入已失败，独立 DOM 主线程固定课件探针不能代替课堂。在现有 `python-lab-sandbox.html` **完全相同的 CSP**（`default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`）和 `<iframe sandbox="allow-scripts">` 不授同源权限下，试用官方 Pyodide 0.29.4 发行包，Python 3.13.2、Emscripten 4.0.9，ABI `2025_0`，锁定自带 pygame-ce 2.5.6.dev2 wheel `pygame_ce-2.5.6.dev2-cp313-cp313-pyemscripten_2025_0_wasm32.whl`。

准确 wheel SHA-256：`1348d8ae83ccedf47836dff3a96666262f8679df81d5d3383f353f2b6d0b172c`（原始官方 lock 完全吻合；并非 Docker 镜像 digest）。官方独立本地资产由受信任父页读取并传给 opaque iframe 的 blob Worker；固定 bootstrap 仅能读取白名单的资产副本，不出站网络。

真实 Chrome 145.0.7632.6 结果：
- 普通 Python `sum([2,3,4])` 输出 `9`，证明候选 bootstrap 真实可运行。
- `loadPackage('pygame-ce')` 返回，但控制台明确报动态库 `pygame/base...so` 加载失败，JavaScript 动态求值违反脚本 CSP；实际 `import pygame` 返回 `ImportError: dynamic module does not define module export function (PyInit_base)`。必须以 import/功能执行而非 `loadPackage` 返回为准。未到 Surface、SDL display 门禁，不能断言新版 Worker SDL 可用。
- 原版 wheel 40 个 `.so`（包含很小的 base 转发模块），新版仅一个约4.24MB的合并 `base` side module，仍含 `dylink.0`；合并扩展并不等于把 Pygame 静态链接入主解释器或解决动态执行权限。

上游原始资料：[Emscripten Dynamic Linking](https://emscripten.org/docs/compiling/Dynamic-Linking.html) 说明含 side-module EM_JS/EM_ASM 的动态模块依赖 eval；[Pyodide 0.27.7 ABI](https://pyodide.org/en/0.27.7/development/abi.html) 说明解释器/依赖编译 ABI、静态库入口；[SDL Worker 支持 issue](https://github.com/libsdl-org/SDL/issues/11264) 与 [pygame-ce browser loop issue](https://github.com/pygame-community/pygame-ce/issues/3187) 仍是已知上游技术问题。新版升级不是解锁路径，本轮不改变 CSP，也不把学生代码迁到浏览器主线程。

## 2. 现有严格 Worker 帧传输与独立停止（真实浏览器子能力）

采用既有 Pyodide 0.27.7、同一安全 CSP 与 opaque sandbox，Worker 运行固定的普通 Python bytearray 画图程序，生成 32×32 RGBA 原始像素；可信宿主仅接受当前运行 ID、单调序号、固定尺寸及严格字节长度的帧，在 Canvas 绘制，而不是由页面模拟 Pygame。按键宿主绑定舞台焦点、只接受真实新 down，up/blur 清空；每次固定步进读取 Python 实际颜色像素重心。

- 实际 Canvas：初始 x8，右键持续两帧 x10→12，网页元素失焦和回焦时仍 x12→12，松开旧键再按左 x10，松左后稳定 x10。
- 新建运行 ID2，在 **Worker 内部** 执行固定不主动退出的 Python 循环，宿主独立心跳 150ms 内前进6次；点击真实 Stop 由 iframe terminate Worker，随后 ID3 新 Worker 可生成初始 x8 的真实图形帧，停止重启通过。无实际网络、音频、Pygame 或学生任意代码；此子能力证明了可硬停止的架构通道，不是 Pygame 课堂验收。

## 3. 下一门禁及决定

- 候选 A：考虑按已确认 ABI 从源码构建自包含/静态链接的 Python/Pygame/SDL 运行产物，预编译所需 JavaScript 绑定而非运行时动态字符串求值；SDL 侧需要真正 worker-capable 软件帧缓冲、字体、输入和音频，不能仅调用 DOM `set_mode()` 假定适配。当前环境 `emcc`、`clang`、`wasm-ld` 未发现，尚未完成静态构建。必须先核实官方构建工具链版本、源码许可证（pygame-ce LGPL 2.1；静态链接的交付/relink 权利及其他库许可须核验，不能只凭 OSS 标签）、构建资源成本和可重复调用。若可行，首先在**未放宽现有 CSP**和 opaque Worker 中验证 Pygame import，接着真实 2D 像素、字体、按键下/松/失焦与音频，最后非协作程序硬停止/重启和旧运行实例清理。在这些门禁通过前，不能把普通 Python 帧诊断冒充 Pygame 课程。
- 候选 B：若进行独立原生进程架构评估，必须另有项目架构设计裁定、严格沙箱及权限隔离、资源/网络/作品所属者约束；不在主机直接运行未信任的学员代码、不新增远端执行服务或部署。当前没有批准架构变更。
- 教学路线 U3/U4 全部仍 blocked。课堂真实渲染、教师验收/三端、账户作品和进度均需继续验收；源码和固定课件探针不是线上完成。音频、公开镜像与课程发布权限保持既有边界。

## 复现

可信本地 checkout 和现有 `apps/web` Node/Playwright 依赖、Chrome。使用官方 Pyodide 0.29.4 完整发布目录所含 `pyodide.js`、`pyodide.asm.js`、`pyodide.asm.wasm`、`python_stdlib.zip`、`pyodide-lock.json`、上述精确 wheel；官方来源 https://cdn.jsdelivr.net/pyodide/v0.29.4/full/ 。本目录不分发运行二进制。设置 `PYODIDE_CANDIDATE_DIR` 为本地目录，可选 `CHROME_EXECUTABLE`，运行 `node docs/roadmap/evidence/OPS-112/run-probes.mjs`。脚本复用本仓库原 0.27.7 运行资产。只在 127.0.0.1 提供白名单静态资产，结束关闭。`receipt.txt` 是真实 exit 0 输出；升级候选失败是预期负例，普通 Python 帧/停止/重启为正例。

## 4. 延续专项：静态 SDL 真窗口表面

[静态 SDL 源码构建、实际 dummy 窗口 framebuffer 及浏览器回执](static-sdl/README.md)。官方 Emscripten 4.0.9 已安装并实际编译 SDL2 2.32.0，`DYNAMIC_EXECUTION=0` 同一 CSP 的 blob Worker 中，软件 RGBA surface 真实像素 x8→10→12；原默认 EM video driver `screen is not defined`。启用上游 dummy backend 后实际 `SDL_Init(SDL_INIT_VIDEO)`、`SDL_CreateWindow`、`SDL_GetWindowSurface`、`SDL_UpdateWindowSurface` 与帧呈现成功，真实按键/失焦/新键恢复通过。两次构建 SHA 完全一致。尚非 CPython/Pygame 导入，未将固定 C 诊断冒充学生课堂。后续 CPython 3.13.2 与 Pyodide 0.29.4 静态初始化路线已准备原始源码和工具链，继续实测。

## 5. 真实静态 Pygame 技术路线突破（2026-12-25）

[独立 stock CPython + SDL 内建模块](static-cpython/README.md) 与 [实际 pygame-ce 2.5.6.dev2 单体静态链接、浏览器真实导入/图形/字体/事件及非协作硬停止重启](static-pygame/README.md) 均验证成功。完全相同 opaque Worker CSP、Emscripten 4.0.9 `DYNAMIC_EXECUTION=0`，无需运行时字符串求值；Pygame 实际显示为 SDL dummy 软件窗口，RGBA4096真实绘图、字体 (12,9)、事件队列、宿主按键/失焦、非协作固定 Python Stop/重新导入首帧x8 通过。OPS-112 由 blocked 转为 in_progress（关键候选导入门禁有真实可行路线；课程仍blocked）。下一步验证实际课程 `asyncio` /顶层 await、真实 SDL held-key 输入、音频 PCM、资源与错误恢复，始终保留权限安全；产品接入、三端/账户隔离及独立审查和静态链接发布许可仍待完成。无产品二进制、录音、公开镜像或生产变更。
