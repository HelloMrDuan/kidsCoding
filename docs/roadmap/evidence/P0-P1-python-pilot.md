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

## 2026-12-25 Dot 接续复核（OPS-111）

- Claude 原始提交 `deee572f472c1617bc2d1ed0d42cccb1a2f80c82`、`3c2b1507b90adc2770200c3a863387ee3f11307e` 已同步至 `codex/p0-u2-l01-classroom`，保留原提交。修复依次为 OPS-109 `3185adda978e8813390afce376af6d130faf49ff`（云草稿类型/边界）、OPS-110 `75f316339e5b5176dda226586c891931edfe044b`（历史音频索引一致性）、OPS-111 `d56e8a8daa284d003a4b22b9bc81f8fa4eaad6ef`（老师图的精确公开分发授权）。
- [OPS-111 分支完整 CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51733983641)：config-check、test、e2e-blockly、build 全部 success；Vitest 420/420 文件，4369 passed、2 expected fail，Scratch 13/13，Blockly 两设备 43+40 passed、2+5 skipped；wake-machine skipped。构建镜像不等同部署；未合并 main、未部署生产、未扩大正式开放范围。此结果不替代 Pygame 课堂实测，也不代表独立复核或 main CI。
- 13:58 UTC+8 复核主线 `54ca0f001cbb3bb52801d3080f86e59ecda3f956`，共同祖先 `8bc56758c3a70ede461b57f1f96967a4187821df`；main 独有 10 提交，修复栈独有 5 提交，两边变更路径分别 10、75，交集仅 `docs/roadmap/task-register.json` 和 `docs/roadmap/TASK-CHANGELOG.md`。主线另含 OPS-108 guest/owner route、guest-cookie、Supabase proxy 及相关测试共8个文件。后续独立审核整合必须保留已生效的 OPS-108 业务和台账，不可覆盖 main 或把分支 CI 当主线 CI。
- 公开发行权：本次授权仅覆盖精确 teacher.png；两个既有 MP3 未获额外确认，不新增、不外推。微软 [Azure Product Terms](https://www.microsoft.com/licensing/terms/en-US/product/MicrosoftAzure/MCA) 的 TTS 输出商业使用条款针对付费服务客户，并非 Edge Read Aloud 输出授权。若有正式付费 Speech 资源及适用条款，可另行评估保留晓晓/晓伊声线的方案；已有 Edge 录音不自动获得该许可。当前没有新增合成或购买。
- Pygame 技术复核（上游资料，不是新增运行结果）：[SDL worker 支持 #11264](https://github.com/libsdl-org/SDL/issues/11264) 与 [pygame-ce #3187](https://github.com/pygame-community/pygame-ce/issues/3187) 仍显示 open；[Pyodide stable SDL 文档](https://pyodide.org/en/stable/usage/sdl.html) 仍要求 HTMLCanvasElement/协作式让出浏览器事件循环。尚未找到可在当前课堂隔离约束下直接采用的已验证 Worker 发行包。下一候选只有同时通过真实导入、可见像素、真实按键按下/松开与失焦清理、独立硬停止、干净重启，才可接入；不放宽 CSP，不以固定探针通过代替学生代码执行，不以其他图形库伪称 Pygame。`p1-u3-lessons.ts`、`p1-u4-lessons.ts` 仍未登记到课堂/项目路由，P1-U3/U4 保持 blocked，已有 62 个真实夹具证据保留，不重复开发。

## 2026-12-25 P1-U3-L03 键盘失焦回归（单课 Task-ID）

`p1-u3-lessons.ts` 已有 `WINDOWFOCUSLOST` 时清空 held 的逻辑，本轮不重复实现；补两个固定夹具，分别覆盖单键失焦后重按、双键失焦后迟到松键与重按。`apps/web/scripts/p1-u3-l03-focus-fixtures.mjs` 从这一节实际源码读取固定课程夹具，用 Python 3.12、pygame-ce 2.4.1、SDL 2.28.5 dummy 原生真实事件/绘图运行，7/7 修复夹具成功，原两个错误起点分别4、2条失败；移除 `held.clear()` 的两个变异输出分别 `x 345 | steps 325,330,335,340,340,345` 和 `x 310 | steps 325,325,325,320,315,315,310`，恢复原代码后均回到正确轨迹。独立开发环境安装 `pygame-ce==2.4.1` 后，在仓库根目录运行 `node apps/web/scripts/p1-u3-l03-focus-fixtures.mjs`；仅执行本仓库固定夹具，不接受学生程序。原浏览器 wheel 重新下载后 SHA-256 与已锁定 4ce0d356... 一致；本次云端 Chrome 可执行文件缺失，Playwright 下载 HTTP 403，尚未进行新增夹具的 browser E2E。真实学生课堂硬停止、浏览器实际失焦、作品保存和三端门禁仍未验收，因此本课保持 blocked，不扩正式开放，不改音频和视觉。相邻 Python 判定、课程发布门禁、课程 schema 三个 Vitest 文件 28/28；task-ledger 校验通过。

### L03 后续 Chrome 真按键复验

官方 Chrome for Testing 145.0.7632.6 可用于本地固定程序回归，新增[实际浏览器证据与可复查诊断脚本](P1-U3-L03/README.md)：7/7 浏览器固定夹具通过、两个变异失败与恢复均通过。真实元素焦点移出时原程序飞船 x=420→475 仍继续移动；明确由受信任的固定探针宿主通知 focus-lost 后两次分别 x=370→370、375→375，回舞台仍保持静止，鲜明的新左键恢复移动，然后 Escape 退出。真实窗口切换与非协作硬停止仍未验证，不把固定主线程探针等同隔离课堂。CI 51739052779 通过。归档本次是纯证据/台账，不更改产品/发布门禁，不产生需要新增发布的业务变更。

### P1-U3-L05 真实音效专项（2026-12-25）

[原创非音乐两种本地 WAV 候选、生成器及真实 Chrome WebAudio PCM 回执](P1-U3-L05/README.md)。无外部素材、第三方录音或人声；未扩大产品音频发布。原生 SDL mixer 真实 busy、4/4 课件夹具；Chrome 145 命中 9 个、漏球 18 个非零 PCM 缓冲；混合 17、缺文件 0（状态一致）、恢复 17；两个原错误起点被检出。仅固定程序数字音频图证据，物理试听、课堂隔离和三端尚未验收，L05 仍 blocked。

### P1-U4-L04 真按键及存档边界专项（2026-12-25）

[Chrome 145 实际 Canvas 状态区域哈希、脚本与截图](P1-U4-L04/README.md)：6/6 固定夹具、8/8 新增边界、两错误起点检出；S 保存3/120/2，N 重开1/0/3，B坏档不改变状态，L恢复3/120/2，同程序重启及关页新开旧档均不存在；刻意破坏异常处理时像素证明生命被错误更改，恢复源后再次保持。仅当前游戏会话内存存档，不是账号作品/云端进度隔离。真实课堂硬停止等仍待验收，L04 blocked；纯诊断证据归档，不触发新镜像。

### P1-U4-L06 真实综合游戏按键和暂停专项（2026-12-25）

[实时按键、暂停、失焦变体、脚本回执截图](P1-U4-L06/README.md)：原5/5固定夹具；Chrome 真按键320→360→416、松开424稳定；暂停敌人 y7→7 且全画面哈希完全一致，恢复 y33，R清当局、L恢复会话快照。元素失焦原392→432；仅通知 WINDOWFOCUSLOST 对真实 get_pressed 不足，回焦仍472→504。固定诊断保留 get_pressed 加允许键状态清理，两次失焦/回焦/重复344→344、松后新键320。未执行正式课堂硬停、真实跨窗口焦点/三端或学生代码；L06 blocked，独立集成待审。纯证据台账不触发镜像。

### OPS-112 隔离执行候选实测（2026-12-25）

[候选升级门禁、真实帧协议和硬停止回执](OPS-112/README.md)。官方 Pyodide 0.29.4 / pygame-ce 2.5.6.dev2 在相同 opaque Worker CSP 中普通 Python 9 通过，动态 .so 仍因 JavaScript eval 被拒导致 import 失败；升级不是解法。现有 0.27.7 在相同 CSP 下固定普通 Python 实际帧 x8→10→12，失焦/回焦不动、重新按键恢复，执行非协作固定 Python 循环时宿主心跳继续，Stop 硬终止并启动新 Worker x8 通过。此处不是 Pygame，真实 Pygame 自包含构建、SDL Worker显示/键盘/音频与完整隔离课堂仍待验证。新增 OPS-112 台账 blocked，12节课程保持 blocked；不放宽安全策略、不触发公开产品镜像。

### OPS-112 静态候选课程兼容性基线

[课程固定源码兼容验收](OPS-112/course-compat/README.md)：实际 12 课 + 2 项目 64/64 原生参考输出通过，28/28 错误起点组检出。固定编译入口和同严格 CSP 浏览器诊断已准备，静态浏览器待实测，不能将原生当成浏览器验收。OPS-112 保持 in_progress；12 节正式课堂保持 blocked，不改产品开放、生产和素材。

### OPS-112 真实静态浏览器课程兼容解锁

[真实 Worker asyncio 调度回执](OPS-112/course-compat/worker-async/README.md)：原 CPython asyncio socketpair Errno138导致64条参考全失败；固定无FD I/O且 JS 分轮调度的真实 asyncio timer/Task loop 下，原课件未改、相同严格CSP，Chrome两次64/64、28/28教学错误组，真实 Worker PING 活跃响应。阶段性兼容通过，仍须实际 SDL 持续键、音频、课堂帧和账户三端/许可/独立审核。

### OPS-112 原综合游戏真实 640×360 运行及输入

[真实全尺寸 P1-U4-L06 隔离 Worker 回执](OPS-112/live-u4/README.md)，原课程源码不改，真实 SDL hardware key state down1/up0、失焦真实清除，持续移动与暂停恢复、单在途921600字节帧、刻意慢ACK仍继续原模拟与真实移动、按键42–45ms/正常28fps/Stop11–13ms/重启x320及旧帧0。三尺寸 Chrome viewport，不等同真实移动设备或产品课堂验收；仍待 PCM、课堂集成/账户、许可证据与独立审查。

### OPS-112 真 SDL_mixer PCM 至 WebAudio

[隔离 Worker 原 P1-U3-L05 音频链路三轮实测](OPS-112/audio-pcm/README.md)：原课程不改、真实 SDL_mixer callback 命中9/漏球18/混合20非零 S16LE stereo PCM，可信宿主块/峰值一致，WebAudio post-gain非零；删WAV0且逻辑相同、恢复20。真实 Stop 后输出归零，故意延迟原PCM序号被拒绝，旧run实际调度0、新run恢复。固定候选验证非物理试听或正式产品集成，不增音频发布。

### OPS-112 真实产品源码协议第一步

[干净开发分支 f765888c](https://github.com/HelloMrDuan/kidsCoding/commit/f765888c26eac42d618fa7fa36515d19b6429ceb)，仅新增两个独立 TS 文件，实际产品可信父页帧/PCM/Stop验证边界，Vitest 9/9；原 stack 上真实 Chrome 640×360/音频诊断使用这次编译 TS 模块重复通过，见 [真实证据](OPS-112/protocol-stage/README.md)。为避免额外发布未确认语音，干净组件基于最新 main 且无对应两 MP3，保留原 stack 及其全部成果、无公开运行二进制。正式集成尚待。

### OPS-112 产品 WebAudio 生命周期第二步

[源码提交 7307ec1d](https://github.com/HelloMrDuan/kidsCoding/commit/7307ec1dfd2341ead6951f6122f0e9780196e36b) 延续干净组件分支，新增真实宿主 AudioSink 与6项测试；合计15/15并独立严格 TS 成功。[协议上一提交 CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51777763623) 421文件4373通过、2预期失败，Scratch13/13，Blockly83通过7跳过、build success、wake-machine skipped。[固定真实浏览器音频生命周期](OPS-112/audio-sink-stage/README.md)：首次Run手势先于资源await、默认44100和请求48000、真实数字音频、设备不可用同得分状态、Stop后零/迟到包拒绝/新run恢复均通过。尚不代表正式课堂产品路由、真实手机或独立验收；不部署、不发布运行二进制、不新增开放。

### OPS-112 产品可信父页运行控制器第三步

[源码 c9e7acf0](https://github.com/HelloMrDuan/kidsCoding/commit/c9e7acf03ec6e4a828aff1c451f92e6c843daea8) 组合协议与音频，fresh opaque iframe、取消/替换/过期回调隔离、硬Stop、资源与输入界限；本地27/27通过。[音频组件 CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51781116898) 422文件4379通过2预期失败、Scratch13、Blockly83/7跳过、构建成功未部署。[实测回执](OPS-112/controller-stage/README.md)：旧INIT0、非协作实际Worker消亡、拒绝STOP强制销毁、三viewport真实640×360画面键盘与音频停止无残留，重启旧包拒绝。仍为固定课程验证，不等同统一学生执行器、正式课堂路由/真实移动硬件/账户独立验收。

### OPS-112 P1-U3-L06 原 Retry 鼠标路径补齐

[产品提交 b1a411a2](https://github.com/HelloMrDuan/kidsCoding/commit/b1a411a2b84dccd5d27c3175ac2c5f4d5ae79239) 修改控制器与测试，真实 primary pointer 内容坐标映射、28/28本地，通过[真实原课鼠标验证](OPS-112/retry-pointer-stage/README.md)。两实际 CSS 尺寸原 win/lose 按钮外不重置，内真实恢复8砖/0分/3命，play 不变、letterbox转发0，鼠标 KEY0，R对照仍通过。原源码/严格CSP不变；实际项目、移动触控和正式课堂仍待。

### OPS-112 同一静态运行候选跨四项原课真实验证

[实际源码与回执](OPS-112/unified-fixed/README.md)：同一JS/WASM同一严格Worker、实际控制器，真实U3-L05同时9帧9ACK与27PCM ACK/20真非零，去音效0且计分相同；U4-L06真实移动/暂停与原U3-L06、U3项目胜败/Retry鼠标恢复。一组非协作实际Worker Stop ACK14.5ms、CDP target消失约2036ms，区别UI ACK与资源清理；固定课程证明非通用学员执行器，实际教室路由、许可与资源门禁仍待。

### OPS-112 真实可编辑学生源码隔离候选

[源码、构建及实测回执](OPS-112/learner-source/README.md)：真实产品父页将实际编辑器文本作为数据传入原严格Opaque Worker，真实静态CPython compile/eval在隔离WASM内，源不再固定；原P1-U4-L06真画面/键、两份修改源码真像素变化、语法错误/文件写拒绝/输出16000截断/固定内存OOM/本地网络拒绝/无限循环硬停重启均实测。该独立候选尚未完成通用输入、全部课程/资源与许可独立审核、正式课堂与账户隔离；不开放、不发布WASM，不修改原教学配音。

### OPS-112 P1 全64项真实通用源码课程回归

[真实回执与复建](OPS-112/learner-inputs/README.md)，产品[输入组件747cd9ad](https://github.com/HelloMrDuan/kidsCoding/commit/747cd9ade7e412e0600f0a70a4fa9c2929ca29a5)，32/32本地、输入数据独立有界且不拼注源码。真正学生可编辑代码路径完成原P1 U3/U4 12课+2项目64/64正确、28/28教学错误组、128实际隔离执行，教师预期留在父端测试。参考实际117RGBA帧、25host非零PCM；尚未集成正式课堂、保存/账号、资源/许可与独立验收，保持12课 blocked。

### OPS-112 可信资源验证及正式进度边界

[源码 3eaf45e1](https://github.com/HelloMrDuan/kidsCoding/commit/3eaf45e17f6a6c403279a9def1b448daa53b8106) 真实同源资源loader，篡改拒绝、取消真实网络、恢复真画面及cache复用；[证据](OPS-112/asset-loader-stage/README.md) 钉住原102开放ID及两owner的拒绝预览完成。原输入组件CI 4396通过/2预期失败、Scratch13、Blockly83/7跳过、build通过。下一步private preview实际课堂/作品往返及真实两账号/三端，不加入trialIntegrations计数、不改变V2、未发布二进制。

### OPS-112 本地原课堂接续（2026-12-26 00:22 CST）

- 干净产品组件 [95333184](https://github.com/HelloMrDuan/kidsCoding/commit/953331847f4a1c256eed112db6388ee192a2a1fa)，确切 CI 51798735943 成功：428文件、4410通过/2预期失败；Scratch13、Blockly83通过/7跳过、build success、wake skipped。仍与原 Claude 栈的本机课堂候选分开。
- [原V2课堂真实本机证据与复建](OPS-112/full-classroom-local/README.md)：L01原两关、真实改色及本机预览作品往返，两独立本机访客分离；U4-L06原两关及交互自然60秒结束复测。追加真实运行中身份切换：旧画面77/88/99和非协作运行退役，B清空舞台/无A作品，A回开原作品98/76/54；两个预置正式进度信封逐字节一致。绝非已签入用户或跨设备验收，首次等待失败保留。
- 维持正式开放102个ID、P1-U3/U4 12课 blocked、OPS-112 in_progress。不自动合并或部署；未许可配音及静态链接资源未公开。后续分课独立练习、真实用户账户、物理终端、资源/许可证及独立评审见证据目录。对于非确定性原创教学作品，不以任意源码或输出变化冒充教研验收。
- L02 已接原4项有界实验输入；实测一次减速/四墙反弹/草稿保存回开均正确。重复实测发现末帧间歇性落后：真实输出(280,340)，画面(275,345)；保留失败，仍本地候选。下一优先修复最后实际呈现帧与 DONE 顺序，保持单帧credit及其余隔离，不将文本当图像证据。
- 随后[末帧候选](OPS-112/final-present-candidate/README.md) 静态SDL dummy呈现保存实际RGBA、终态单帧ACK等待后DONE，真实L02正例、两负例与恢复都通过；须继续完整回归、延迟/缺ACK和部分更新语义，不发布候选资产。
- 01:22：新[局部呈现和终态门禁候选](OPS-112/rect-present-candidate/README.md) 捕获实际SDL指定区域、严格末帧ACK、transport故障不计错题，干净修复aa451ffb和28本地测试，CI51821094869；真实新64/64、28/28，4倍CPU模拟窄屏自然60秒1465帧，L05真实数字PCM有声/无声对照、L06鼠标诊断和非协作停止恢复。仍需完整原V2回归/真实登录实机与独立许可，未扩大正式开放。
- 01:26：真实原V2最新候选 L02 全正反恢复及运行中双访客身份切换回归均通过。L03 暴露原有界练习输入并实际执行自定义速度/发射/上移/失焦/草稿重开、两负例和恢复；严格图像区分相同stdout的静止/不发射错误，原课仍人工review。见[真实课堂证据](OPS-112/full-classroom-local/README.md)。
- 02:24：clean aa451ffb CI51821094869 全部成功（4412 passed/2 expected fail，Blockly83/7 skipped，build success、wake skipped）。实际原V2 L04–L06有界独立实践正反恢复、草稿重开均通过；真实碰撞角度与砖阵像素、积分连击与数字音效、两图胜败及重玩见[课堂证据](OPS-112/full-classroom-local/README.md)。保留原开放102，尚不是正式单元完成。
- 02:30：U3六课+项目本机实际样例均已证据覆盖：项目自定义砖阵与64/48挡板真实边界差异、草稿复跑；L03真实浏览器Space发射及Stop重开、L01完整圆/背景/实际Esc/作品中心重开；U4-L01实际菜单/演练/结束说明、状态键和错误恢复通过。仍待同伴项目试玩、正式独立验收、真实登录实机/许可，不标官方单元完成。见[原V2课堂](OPS-112/full-classroom-local/README.md)。
- 02:31：U4-L02原课堂实际三色飞船、空格切换方/圆推进器、移动透明角/背景线、草稿重开与无alpha/未重画负例恢复均通过；4/4正式开放/作品隔离回归。仅本机候选。
- 03:20：U4-L03 原课堂实际两种敌人、1/2/5难度速度比较与短间隔5对象上限、两负例与草稿恢复；L04 真实D不生效暴露三层漏映射，已修 [120cc750](https://github.com/HelloMrDuan/kidsCoding/commit/120cc750287af5ce81e29aa4e49ee517bb76ac0d)，28/28本机、CI51835505917进行中，私有新WASM复建一致；真实删除后空存档且HUD三值不变、两负例恢复。L05 两种匿名试玩序列真实HUD与汇总、C清空/未知键/草稿/负例恢复通过。见[真实课堂](OPS-112/full-classroom-local/README.md)和[D键候选](OPS-112/delete-key-candidate/README.md)。正式开放102不变、未发布候选资源或自动合并部署。
- 03:24：U4-L06原两gate、原创标题与真实键盘自然WIN（20分/3命）和重试后3次碰撞自然LOSE（5分/0命），真实暂停冻结、重试空对象、60s自然输出/真实iframe退役（采样61912ms含加载），草稿重开、暂停/重试两个负例与恢复通过。非预设fixture结局，原本机V2、未正式开放，测试首两次 harness 失败亦保留。
- 03:25：U4-PROJECT实际原2gate，4999字符原创一局一次护盾，菜单无操作/Space禁用、实际Space金环552，首撞保命（life3/hit1），第二撞扣命（life2/hit2），不可反复充能，暂停/会话S/R/L/C/草稿重开、无限盾及扣命负例与恢复均通过；设计选择及后续改进见[原课堂证据](OPS-112/full-classroom-local/README.md)。U3/U4 12课+2项目本机练习样例全部覆盖，正式同伴/作品提交、真实登录实机、独立许可评审未完；4/4正式开放/作品边界回归通过，D候选终态和局部呈现复验通过。不自动合并、部署或扩展102正式范围。
- 03:27：D键新候选完整实际运行器回归：64/64正确、28/28错误组、真实画面/终态/局部呈现/作用域退役和恢复均通过，刻意缺最终ACK时真实批次中止（仅1 iframe），不计学生错题。4/4原102正式开放及预览作品隔离通过，未发布资源。
- 03:30：[发布依赖审计](OPS-112/dependency-audit/README.md)：精确D候选链接map复建逐字一致、真实27+档案成员/源包及重链接对象SHA、GPL说明的FreeSans 0.4字体来源/例外仍需核；独立WAV-only候选两次复建一致，去mpg123/modplug/vorbis/ogg实际档案，WASM少649679B（4.76%），真实P1 64/28与原hit/miss数字信号正反通过。仅P1当前课格式实验，需完整原V2与独立许可审核，未替换主候选、未发布。
- 04:23：[精简候选原V2复验](OPS-112/wav-v2-regression/README.md)：真实U3-L05数字音效/连击正反及草稿、运行中双本机访客退役隔离/A→B→A和两正式进度信封逐字一致、U4-L04 D会话删除、L06自然WIN/LOSE+60s、项目一次盾正反与草稿均通过。真实终态/局部帧/停止重开、模拟375px CPU4 60秒1449帧、实际64/28前轮证据，4/4正式102/作品测试。非真实登录设备/正式同伴验收。clean 120cc750 CI全成功。
- 04:27：[真实重链接及许可核对](OPS-112/relink-review/README.md)：29个独立对象/档案90MiB在私有本机，固定原port顺序从对象精确重链接相同JS/WASM；替换真实pygame base.o一个对象加入无害marker，实际隔离浏览器原-1/改42和真红帧/终态通过。纯pygame ZIP28条目及CPython ZIP695条从原厂fresh source逐字一致，源包/许可证输入索引。定位GNU官方历史[FreeSansBold 0.4 SVN142](https://svn.savannah.gnu.org/svn/freefont/!svn/rvr/142/trunk/freefont/sfd/FreeSansBold.sfd)，与既有TTF 641编码/宽度全同、复合轮廓边界max0.859369单位；原目录COPYING404、GPL字样，需独立精确许可证审核，不替换/发布字体。
- **P1-U3/U4 静态配音补录计划**：原课堂 helper/原文/角色查核共210待录键、208去重计划作业，全部原Python晓晓，原晓伊及3872条索引不动，0新录音、Edge provider productionApproved仍false。计划和可复查脚本见[relink-review](OPS-112/relink-review/README.md)，共享错因不重复生成、原P0/P1-U1/U2待补另计，不视为授权或上线。
- 04:30：私有原pygame-ce C/Cython8个对象、SDL dummy4个对象用实际上游源码复建逐字节一致；已组115MiB私有源审阅包79文件SHA清单（含GNU旧字体对应源、确切依赖源码/运行时工具源/生成C/构建与notice），90MiB独立重链接对象包另存；仍须完整独立许可证与发行审核，不公开资产或声称完成。见[relink-review](OPS-112/relink-review/README.md)。
- 05:18：[CPython源码重建差异定位与复建](OPS-112/cpython-repro/README.md)：4个原archive首次fresh SHA不同，真实成员与strip-debug对比定位调试/内嵌绝对路径、getpath VPATH，原构建时间+路径映射复建CPython4个archive逐字节相同，换入fresh CPython/Pygame/SDL对象后真实完整重链接精简JS/WASM全同。原platform unsupported configure警告保留，不声称上游支持/独立许可已完成。
- 05:27：[完整精简WAV原课堂复验](OPS-112/wav-v2-complete/README.md)：原P1-U3/U4 12课+2项目全部实际原V2两gate、独立练习真实正反恢复、草稿或预览作品重开在精简候选通过。首次并发本机整合测试时U4-L01后段超时、后续服务器连接拒绝，第二次GPU exit9，中断保留；最终独立串行U4-L01/02/03/05全0。精确12课台账已各自填入本机真实E2E回执与blocked新原因；非真人/正式grade或许可。102开放不改。
- [本机纯源码整合技术评审](OPS-112/local-integration-review/README.md)：clean120cc750+原栈62明确路径、保持OPS108八文件与主线音频索引3870，排除两未确认MP3及相关索引/录音batch测试，授权老师PNG确切SHA，未复制运行二进制/私有路由；84 focused+2 boundary通过，全量首次430/431文件、4416通过2预期失败、单worker异常未全通过；无main合并、无发布、真实设备/登录权限验收仍待。
- 05:29：本机整合全量首次唯一worker异常文件G3-U3隔离重跑18/18通过，仍注明原一次全量失败，不冒称单次完整CI。隔离真实Chrome旧试听开关开启时P1-U3/U4 12课/2项目/私有预览15路由均HTTP404无课堂，原P1-U1-L01试听200有原课堂。见local-integration-review/。

- 06:31：[本机纯源码整合复验](OPS-112/local-integration-review/README.md)：精确原双树重建后隔离单worker一次全量430/430文件、4424通过/2预期失败、exit0；独立评审专用boundary另2/2。完整本机Next.js生产模式构建（编译、TypeScript、页面生成）exit0；无生产服务、无部署、无发布资源或登记私有路由。前次失败仍保存。正式102范围与12课blocked保持，仍需独立教研/账号实机/许可验收。

- 07:28：[整合候选实机前验收清单](OPS-112/local-integration-review/independent-acceptance-checklist.md)：精确双树加私有资源原L01两独立服务端签发测试访客，A→B退役并隔离作品/A恢复，2虚构进度信封逐字节不变；原L03 375x812 hasTouch实际tap聚焦但船不动无发射、无触屏移动/发射控件，模拟外接键盘真实x360及Space光点，触摸Stop退役。确认纯触屏键盘交互缺口，建议最小V2舞台触屏按键，待负责人批准、不改UI。云机无Docker/CLI/psql，未执行数据库reset、不接生产。正式范围不变，账号、实机、独立教研和许可仍待。

- 08:17：[配音来源与发行输入盘点](OPS-112/relink-review/README.md)：确切main旧目录3440个音频逐一Git SHA/内容SHA256，137590416字节，3870索引/manifest全对应，0缺失/孤立/大小差异；Edge Read Aloud目录标为internal-only且未批准生产。真实Docker续阶段复制全public，不只开放课程；正式发行审查须覆盖旧录音。Azure原晓晓/晓伊四同文对比SSML私有计划0合成，实际授权资源待核，未改音频/部署/扩大范围。

- 09:04：[原免费配音真实补录](OPS-112/relink-review/edge-internal-acceptance/README.md)：用户纠正从未付费，停止Azure开户，未创建收费资源。原edge-tts7.3.1首次TLS失败保留，加载运行环境已配置可信CA仍强制证书/域名验证后原课文真实生成。首批51条真MP3（P1前三课各15/15，第四课6/15），全部实际内容SHA/24kHz单声道/解码非零PCM。原V2首课真实静态6播放/自然结束/切换退役/停止全部通过，临时本机索引恢复，MP3不公开，原声线/正式开放不变。

- 09:13：原免费配音第二批100/100成功，累计151个校验MP3/152位置，P1-U1 105/105（104文件）已交用户私有内部录音包，U2 47/105。实际原resolver105/105、六原课浏览器静态播放停止通过；项目浏览器并发时两次Page crashed保留，需独立复验，不能宣称项目播放通过。第三批继续；未发布音频、不改正式范围。见edge-internal-acceptance/。

- 09:22：第三批100/100，累计251个真实MP3/253位置。P1-U1/U2每单元105/105、各104去重文件，第2单元私有包已交用户；U3 43/105，第四批正在继续。全部实际SHA及非零PCM复查。原音色、不收费、不发布录音或扩大范围，证据edge-internal-acceptance/。

- 09:30：第四批100/100成功，累积351个真实MP3/354位置、20,886,768 bytes；P1-U1/U2/U3各105/105，U4 39/105。第3单元104实际文件/105位置私有包已交用户；原Vite U2/U3各105/105精确键、文字、音色、内容SHA通过。最后65个P1任务继续补录。配音仍私有，生产许可未批准、原正式范围不变。

- 09:37：第5批65/65 exit0，P1四单元24课+4项目共420/420缺失配音位置、416实际去重MP3（23,260,896 bytes/3,876.816秒），原声线/配方与真实文件SHA/非零PCM回执核验；第4单元私有ZIP已交用户，四包齐全。原App Vite resolver420/420精确键、文字、音色、实际文件校验。继续P0缺失341，不改39个旧匹配位置、不公开新MP3、不扩大正式开放；独立验收与发行仍待。

- 09:37：隔离真实原P1-U1项目课堂静态录音HTTP206、播放进度真实推进、停止成功，先前两次浏览器崩溃保留；P1-U2-L01仅临时移开私有复制MP3→HTTP404、静态失败且无浏览器TTS回退→恢复后HTTP206真实播放停止通过，exit0。原index逐字恢复，私有复制移出public。U3/U4运行器实际录音UI及真人听审尚待独立复验。

- 09:40：P0-U1缺15个项目录音真实全部补齐，私有ZIP已交用户，原App resolver15/15 exact key/text/speaker/asset SHA通过；39个既有参考（P0-U1旧课12、共享错因27）独立原App resolver39/39 exact key/文件/文本/音色，和原盘点无偏差，不重复补录，老音频发行许可仍需独立审查。P0-U2首100/116继续。

- 09:50：P0-U2第7/8批100+16 exit0，116/116缺失录音全部补齐，私有完整ZIP已交用户，原App resolver116/116 exact key/text/speaker/file SHA通过。累计新547文件/551位置，P1全线、P0-U1/U2齐全；P0-U3/U4各105剩余。保留老39匹配、不公开录音、不改正式开放。

- 09:51：Claude原特殊P0-U2-L01真实课堂回顾、开场、目标、知识、演示、关卡任务与提示7个原按钮各精确静态MP3 HTTP206且媒体时间推进；切换、停止、阶段退役通过，0浏览器TTS，exit0。原索引逐字恢复、私有复制移出public，未提交录音。

- 10:01：第9/10批100+5 exit0，P0-U3缺失105/105完整，私有ZIP已交用户、原App resolver105/105 exact key/text/speaker/实际文件SHA；累计652真实文件/656位置，最后P0-U4 105待补，原39旧匹配不动。09:52实际GitHub main 54ca0f00、Claude 3c2b1507、9开放PR未变。

- 10:02：原P0-U3-L01课堂、P0-U3-PROJECT项目各回顾/开场真实HTTP206录音播放推进、切换退役/停止通过、无浏览器TTS，exit0；原index恢复、私有复制移出public。最后P0-U4首100继续。

- 10:12：第11/12批100+5 exit0，P0-U4 105/105；P0/P1共48节课+8项目配音缺失761/761、757实际去重MP3（44,716,464 bytes/7452.744秒），八单元私有包全交，私有完整交接ZIP已交用户。实际组合原App resolver761/761新键+39/39旧完全匹配=800/800。原P0-U4-L01及PROJECT各2按钮实际HTTP206播放进度、切换、停止成功、零TTS回退。原index恢复，私有复制移出public。未付费、不公开MP3、不部署、不扩大102正式开放；独立听审、发行许可及Pygame私有集成录音UI等门禁未通过，不宣布课程正式验收。

- 10:17：精确clean120cc750+restored42b1749纯源码整合及原预验WAV-only Pygame候选，私有P1录音overlay原resolver420/420（416实际文件）；原V2 P1-U3/U4 12课+2项目全部14课堂，回顾/开场/演示/第一关任务/第一层提示70次真实HTTP206，媒体推进/切换/停止/阶段退役通过，0浏览器TTS。U3-L01/U4-L01真实语音播放中点击原运行，Pygame实际canvas像素[16,32,64,255]/[13,23,47,255]、运行退役通过，exit0。main原3870音频索引逐字恢复、私有复制移出public；无公开音频或运行器，不改102开放。独立真人/设备/许可/触屏裁定仍待。
