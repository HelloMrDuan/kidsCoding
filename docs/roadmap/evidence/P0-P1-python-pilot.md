# P0 和 P1 受控 Python 课堂记录

基线 `8bc56758c3a70ede461b57f1f96967a4187821df`。课程事实以正式目录、详案、项目蓝图和逐课台账为准。受控预览的功能实测与正式开放/结课分开记录。本地实现不将台账标为 completed，正式阶段仍需独立复核、PR 与 main CI、素材权利核验。

## 实施约束

- 沿用 CodeMirror、StudioShell、三级指引、按身份分键草稿和本机作品夹。真实执行是在无同源权限的 Python iframe+Worker，接收自托管 Pyodide 资产；保留原来的网络禁用、请求身份、超时及停止。
- 教学状态和判定均以实际 Python stdout／执行记录为准，输出失败不更新进度。课内沙箱的本机判定不作为服务端可信成绩。
- 多文件课只在其课内用例中把 `logic.py` 加到沙箱新进程内存盘。分别执行主程序与独立导入判定；切换文件、停止、草稿与两个 `.py` 下载使用同一编辑器。
- 按连续顺序验证 P0-U4、整条 P0、再进入 P1。复用通过且相关代码未变的 U2 和 U3 课堂证据。
- P0-U1 保留已有课堂用例与正式完成规则。单元项目是独立受控入口，已有 L06 名片课仍可访问；试看成果不得纳入现有正式课程分母。
- P1 U1 的浏览器绘图只呈现真实 Python 产生的有界图元，代码不能将任意 SVG 或 HTML 注入页面。当前 Web Worker 不含桌面 Tk turtle；已审定的 Python 几何合同与桌面像素验收分开。P1 U2 的交互 stdin，P1 U3/U4 的 SDL 显示、键盘和音频先实查和验证，再确认正式浏览器课堂。离线 SDL/CPython 证据不代替 Chrome。
- P1-U3/U4 的 Pygame 游戏保留为独立专项。现有课堂 Worker 的硬停止与隔离机制是接入约束。浏览器主线程探针已通过，安全执行学生编辑的代码仍缺可强制终止的 SDL 显示方案，见下文。
- 配音沿用 OPS-059、OPS-099、OPS-102 的原静态索引及录音。待录保持文本和静态优先，不替换旧文件或音色。范围清单、录音和播放分别维护。

## 证据索引

- U2：`KidsCoding-p0-u2-unit-final-check/browser-final-serial.json` 与 `weather-final-retest.json`。
- U3：`KidsCoding-p0-u3-evidence/browser-acceptance.json` 与借阅专项 `browser-project-final.json`。
- P1 正式目录和先修整理：`KidsCoding-P0-route-evidence/P1-progression.csv`、`P1-capstones.csv`。
- P0 静态配音追加清单：`KidsCoding-P0-静态配音交接.zip`。U1 旧课 12 条任务和提示媒体已在索引；当前已实现 P0 新项目/U2–U4 及 P1-U1/U2 共 551 条课堂文案，其中 549 条待补或待复用，27 条共享错因复用。

各路径是工作区旁的内部本机证据，不是可公开链接或线上部署。

- P1-U1 的真实 Chrome/Pyodide 聚合回执 `KidsCoding-P0-route-evidence/p1-u1-aggregate-receipt.json` 为 9/9 通过，覆盖六节课、项目及桌面/平板/手机项目场景。L05 的独立复测修正了驱动的递归错误末尾换行比较。
- P1-U2 六节课程和单元项目的真实 Chrome/Pyodide 场景已通过。课程覆盖桌面，项目覆盖桌面、平板和手机，包含错误修复、独立实践、保存、下载、作品夹重开、重新运行及下一课入口。初次项目回执的三个失败来自驱动选择了输出不变的种子和过早读取手机阶段，专项复测已更换为 seed-19 reset 案例并通过。聚合回执 `KidsCoding-P0-route-evidence/p1-u2-aggregate-browser-receipt.json`。
- P0 路线入口回执 `KidsCoding-P0-route-evidence/p0-route-entry-audit.json` 为 24 节加四项目全部可达。U4 与 U1 名片项目功能回执 `u4-u1-project-acceptance.json` 为 10/10。U1 异常与草稿复测回执 `u1-legacy-browser-6-typed-exceptions.json`。

## Pygame 浏览器探针

使用 Pyodide 0.27.7、Python 3.12.7 和 `pygame-ce 2.4.1`，SDL 2.28.4。锁定 wheel 为 `pygame_ce-2.4.1-cp312-cp312-pyodide_2024_0_wasm32.whl`，SHA-256 `4ce0d35621b6a67bd66db8d3d4f3531774a8cf80edc0faecf76e33762ff71ef1`。来源是 [Pyodide 0.27.7 发布目录](https://cdn.jsdelivr.net/pyodide/v0.27.7/full/)。wheel 和解释器放在独立临时目录，未纳入产品依赖。

[固定源码探针](../../../examples/python/advanced/pygame-browser-probe.html) 在本地 Chrome 159.0.8154.110 真实运行。`pygame.display.set_mode` 创建 320×180 Emscripten 窗口，`pygame.draw.rect` 绘制像素 `[255,180,40,255]`。两个完整运行均收到 ArrowRight 的 KEYDOWN 和 KEYUP，图形从 x=40 移至 x=64，旧位置恢复背景 `[16,32,64,255]`。两次 Escape 都令 `pygame.quit()` 关闭显示，同页再次运行回到 x=40。自动探针分别观察到 12 帧和 6 帧，帧数由测试输入时机决定。复现时把探针与已有 Pyodide 的五个基础文件及校验过的 wheel 放在本地临时 HTTP 目录，从 loopback 打开后用 Run、方向右键和 Escape 操作。

使用同一 wheel 在 Worker 验证了三种路径。SDL dummy 返回 `pygame.error: dummy not available`。默认显示驱动引用不存在的 `screen`。提供 `OffscreenCanvas` 和最小样式对象后仍引用不存在的 `document`。另以两个 loopback 站点验证不带同源权限的 iframe。在现有 `wasm-unsafe-eval`、`connect-src 'none'` 策略下，Pyodide 能接收资产，但动态链接 wheel 时因 JavaScript 字符串求值被 CSP 拒绝，随后 `import pygame` 抛出 `ImportError`。自动权限检查拦截了放宽本地实验 iframe CSP 的编辑。本轮保留此限制。固定程序的退出与重启已经验证，学生代码不让出事件循环时从父页强制停止仍需验证。P1-U3/U4 保持未接入和未发布。后续可核对独立进程的浏览器隔离或具有 Worker 支持的运行构建。pygbag 可在浏览器运行 Pygame，拥有独立的 CPython/WASM 发行版，不能直接沿用本次验证的 Pyodide wheel；本轮只对照上游说明。 [Pyodide SDL 文档](https://pyodide.org/en/0.27.2/usage/sdl.html) [pygbag](https://pypi.org/project/pygbag/)

## P1-U3/U4 待接入内容

两组课程已储存在 `p1-u3-lessons.ts`、`p1-u4-lessons.ts`，覆盖 12 节课和两项单元项目。使用同一固定版本 Pygame 在独立 Chrome 页运行了全部 62 条修复后夹具并核对输出；U3 32 条、U4 30 条。28 个错误起点都出现至少一条失败。此证据是课程代码在真实浏览器引擎中的夹具运行，尚缺受控课堂的路由、学生代码停止与恢复、作品及三端验收。U3-L05 的击中奖励和失误音效还需要获授权的两个 WAV 并实际验证播放。正式课程和项目入口保持原有目录状态。U4 项目另在真实 Chrome 从菜单进入游戏，发送暂停、继续与重试键，最终在 60,177 ms 输出 `60-second session complete`。对应截图、停止重启与逐用例原始回执位于同级 `KidsCoding-P0-route-evidence`，分别为 `pygame-u4-project-duration.png`、`pygame-stop-restart.json`、`pygame-draft-fixtures.json`、`pygame-u4-project-duration.json`。

## 静态配音待补

549 个待补或待复用键经过历史索引中的角色及完整文案精确匹配和生成哈希去重。本批有 547 个实际合成作业，P0 为 339，P1-U1/U2 为 208。两条 P1 下一课提示复用同批新增文件，另有 27 条共享错因沿用历史文件。549 个键都沿用当前课堂的晓晓配置，原有晓伊配置仍保留。现有 OPS-059 批量计划干跑通过。运行 Edge TTS 的出站调用被自动权限检查拦截，新增 MP3 为零。
