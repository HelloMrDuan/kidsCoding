# OPS-112 静态 SDL 真窗口软件表面专项（2026-12-25）

本证据是真实 C/SDL 静态 WebAssembly 像素，不是 Pygame，不接入课堂，不接收学生程序，不改变 CSP/iframe 隔离或课程开放。

## 工具链与可复建构建

官方 [Emscripten SDK 4.0.9](https://github.com/emscripten-core/emsdk/tree/4.0.9) tag `3bcf1dcd01f040f370e10fe673a092d9ed79ebb5` 安装在独立本地构建目录（没有改用户电脑、项目包或全局 PATH）。官方二进制 SDK `cb2a69bce627bd2247624c71fc12907cb8785d2f`，`emcc 4.0.9 (bbf1caa6e24f64fca9eb6a13a9e02d3f42123e77)` 与上一轮 Pyodide 0.29.4 lock 的编译器版本匹配，但不等同已应用 Pyodide 专用 ABI patches。

SDK 自带 SDL2 port 使用官方 SDL tag `release-2.32.0`，源 ZIP 的 SHA-512 由原 port 验证；证明版本与源码来源，不上传 SDK、第三方库或二进制。`build-static-sdl.sh` 使用 `-sDYNAMIC_EXECUTION=0`、`-sENVIRONMENT=worker`、16MiB 固定内存、普通静态 SDL2 port 生成第一个 surface 构建。第二个 window 构建只对 SDK 已认证源码中 `SDL_video.c` 及三个现有 `video/dummy/SDL_null*.c` 翻译单元启用上游 `SDL_VIDEO_DRIVER_DUMMY` 宏，前置链接这些 object 与标准 SDL2 port，未修改 SDK 文件或原 SDL 源码；固定 C 程序指定 `SDL_VIDEODRIVER=dummy`，用真 SDL 窗口 framebuffer。**不是**添加模拟 Pygame 包、伪装 DOM 或放宽 CSP。两次编译的四个产物 SHA 都一致，见 `build-receipt.txt`。

## 真浏览器回执

相同严格 CSP/opaque `sandbox="allow-scripts"` iframe 内的 blob Worker，JS/WASM 由可信父页以 ArrayBuffer 提供；编译产物由 Worker 内部使用，不进行网络请求。Chrome 145.0.7632.6：

| 构建 | 实际 SDL API | 实际验证 |
|---|---|---|
| 普通 SDL 静态 surface | SDL_CreateRGBSurfaceWithFormat、SDL_FillRect | [真实画面](surface.png)，32×32 RGBA 静态图形缓冲，x8→10→12，失焦/回焦12稳定，新左10、松键10 |
| 默认 emscripten video driver | SDL_InitSubSystem(SDL_INIT_VIDEO) | 真实负例 `ReferenceError: screen is not defined`，证明仍有 DOM 依赖 |
| 显式启用 SDL upstream dummy video driver | SDL_Init(SDL_INIT_VIDEO)、SDL_CreateWindow、SDL_GetWindowSurface、SDL_FillRect、SDL_UpdateWindowSurface、SDL_ConvertSurfaceFormat | `SDL_GetCurrentVideoDriver()` = `dummy`，[真实软件窗口画面](dummy.png)；父页实际颜色像素 x8→10→12，失焦12→12，新左10、松键10 |

`receipt.txt` 为版本、驱动、原始回执（exit 0）。方向在可信固定宿主按键检查后作为步进输入，**并不证明 SDL 内部的物理 `get_pressed()` 或 Pygame 事件队列已接好**。真实独立 Stop/重启的 Worker 通道见上轮 OPS-112 普通 Python 诊断。字体、音频、CPython 静态模块初始化、Pygame API 及完整课堂仍需独立验证。

## 如何复建

可信本地目录使用官方 emsdk 4.0.9，`EMSDK_ROOT` 指向本地 SDK、`OUT_DIR` 指向独立临时构建目录，`bash docs/roadmap/evidence/OPS-112/static-sdl/build-static-sdl.sh`；首次编译官方 port 会按 SDK 锁定的来源下载源码，后续使用缓存。`OUT_DIR` 同上、可选 `CHROME_EXECUTABLE` 与 `PROBE_RECEIPT_DIR`，执行 `node docs/roadmap/evidence/OPS-112/static-sdl/run-static-sdl.mjs`。不上传二进制，原始截图是本次固定诊断，不是课堂 UI。

## 接续：独立 CPython/Pygame 静态初始化

已取得官方 [Pyodide 0.29.4](https://github.com/pyodide/pyodide/tree/0.29.4) 源码 tag `d178a7e14644eb17dfd7bd91dc21b19078868381`；该版本 `Makefile.envs` 有 `DISABLE_DYLINK=1` 官方构建条件（无 MAIN_MODULE 动态链接的分支），但仍需实际编译、验证 CSP 与静态 Python 扩展初始化，不能直接宣称可用。源码 `src/core/main.c` 使用真实 `PyImport_AppendInittab` 注册自己的 built-in；这是增加静态扩展的一个独立开发方向。CPython 3.13.2 官方源码 tar SHA-256 `b8d79530e3b7c96a5cb2d40d431ddb512af4a563e863728d8713039aa50203f9` 已校验为 Pyodide 指定版本；宿主 Python 3.13.5、GCC/Make/pkg-config 可用；上游 Pyodide patched build 与 pygame-ce 静态模块确认仍未完成。先完成 CPython 静态内建扩展导入/SDL framebuffer，再取得兼容的 Pygame 源码与 LGPL（包括静态链接可重链接权利）登记，最后真实 `import pygame`、SDL输入/字体/音频、HTTPS/课堂安全、硬停止及重启门禁。禁止因为软件表面通过就宣布学生 Pygame 课堂完成。
