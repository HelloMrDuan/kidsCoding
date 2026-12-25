# OPS-112 真实静态 Pygame + Worker 让出式 asyncio 固定课件门禁

第一轮（原版 CPython3.13.2 / asyncio.run）真正导入 Pygame 后，64条正式课件全因 `OSError: [Errno 138] Not supported` 失败（[负例](../stock-browser-negative.txt)）；28组 starter 同时出错不构成有效教学错误检出。CPython `BaseSelectorEventLoop._make_self_pipe` 要创建 `socket.socketpair()`；在相同 CSP opaque Worker 中独立 socketpair 探针复现 Errno 138。

第二轮仍使用真实 upstream Pygame、原课件逐字不变及 `PyCF_ALLOW_TOP_LEVEL_AWAIT`，用单线程、无文件描述符的 fixed developer `asyncio.BaseEventLoop` 子类，让原版 Task、Future、`asyncio.sleep`、单调时钟和 `_run_once` 处理实际定时器。非阻塞的空 selector 不提供网络/文件描述符 I/O 或线程唤醒；Worker JS `setTimeout` 每轮重新进入 C tick，真实时钟驱动而非模拟时间，不改变该 CSP；固定 C 入口仍在编译时嵌入仓库程序，不接受任意源。注意使用 CPython 私有 `_run_once` / `_set_running_loop`，为固定候选，正式平台接口和版本策略待审。不是 Pyodide 的 webloop，也不是通用 asyncio I/O 支持。

真实 Chrome 145.0.7632.6，静态 Pygame 2.5.6.dev2 / SDL 2.32.0 / CPython 3.13.2：
- 原 12 课 + 2 项目：64/64 参考输出精确一致；28/28 原教学错误起点组在参考通过前提下至少一条正确检出。第一轮 1894 次 Worker tick；第二轮 1864 次，均 exit 0。
- 第二轮实际宿主发送三次固定 PING 并于套件仍运行时收到 PONG（403/5/5ms；首次较慢），证明 Worker 执行过程可以处理消息，而非仅宿主自身心跳。该结果不是每帧延迟保证，也不证明实际 SDL 持续按键/音频已接好。
- [第一轮完整回执](first-receipt.txt)、[第二轮含三次 PING 的完整回执](ping-receipt.txt)、[构建产物 SHA](build-receipt.txt)。同一 WASM 两次使用，不发布二进制或新增第三方媒体。

复现：先按上一层 `build-course-probe.sh` 产生本地已校验的静态对象；再设置 `EMSDK_ROOT`、`CPYTHON_SOURCE`、`SDL_BUILD_DIR`、`COURSE_STATIC_DIR`、`OUT_DIR`，执行 `bash build-worker-async.sh`。同一 `OUT_DIR`、`PYTHON_STDLIB_ZIP` 及真实 Chrome 可选路径，执行 `node run-course-probe.mjs`。固定源、官方源码和工具链复建，无用户输入。

真实持续键状态、音频 PCM、实时完整课程输出帧和旧运行消息、超时资源限额、三端产品课堂和账户作品、LGPL/重链接及独立审核仍需验证。OPS-112 in_progress，12 正式课 blocked，不部署、不改课程开放。

归档脚本本身也已独立重新链接并复验第三次：64/64、28/28、1884 ticks，见 rebuild-receipt.txt/rebuild-sha.txt。不同本地编译路径的哈希不强制相同。
