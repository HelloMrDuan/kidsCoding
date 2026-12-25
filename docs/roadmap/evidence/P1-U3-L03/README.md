# P1-U3-L03 浏览器焦点诊断证据（2026-12-25）

这是单课开发者固定程序探针，不是学生代码执行器。未接入课堂、不修改 CSP、Worker、正式发布门禁或生产。源版本 `28ea9cbf1b4feaf0f5317c6b66f8869a33713354`，Chrome for Testing headless 145.0.7632.6，Pyodide 0.27.7，pygame-ce 2.4.1。wheel SHA-256 `4ce0d35621b6a67bd66db8d3d4f3531774a8cf80edc0faecf76e33762ff71ef1`，原 lock 不变。

## 复验

- 本地已安装仓库 `apps/web` 编译、Playwright 与 Sharp 依赖，使用官方 Chrome（可指定 `CHROME_EXECUTABLE`）及本地匹配 SHA 的 Pygame wheel（`PYGAME_WHEEL`）。不自动下载或增加产品依赖；脚本只在 127.0.0.1 启动临时服务，读取固定课件与自托管 Pyodide 资产，结束后关闭浏览器和服务器。
- 从仓库根目录运行 `node docs/roadmap/evidence/P1-U3-L03/fixed-browser-probe.mjs`。该脚本只运行仓库固定 L03 程序及其故障变体。`PYGAME_WHEEL` 必填；Chrome 可用 Playwright 已安装浏览器或显式 `CHROME_EXECUTABLE`。
- `receipt.txt` 是本脚本真实标准输出。7 条修复后夹具全通过；两个原错误起点分别有 4、2 条失败，移除 `held.clear()` 的两个变异与恢复矩阵全部符合预期。

## 真按键与真实画面（同一网页元素失焦）

| 场景 | 向右移动后 x | 外部按钮焦点时 x1→x2 | 松键并回舞台 x1→x2 | 新鲜左键 x | 结果 |
|---|---:|---:|---:|---:|---|
| 原始行为，无焦点桥 | 365 | 420→475 | 475→475 | 450 | 失焦仍移动，真实负例 |
| 明确清理焦点事件，运行 1 | 370 | 370→370 | 370→370 | 345 | 停住并恢复 |
| 明确清理焦点事件，运行 2 | 370 | 375→375 | 375→375 | 350 | 停住并恢复 |

检查实际 Canvas 飞船青色像素重心，不从预设输出推导；按钮成为 `document.activeElement`，右键仍按住。诊断桥仅在固定主线程探针中由受信任宿主将 canvas blur 转为真实 `pygame.WINDOWFOCUSLOST`，再由课程已有 `held.clear()` 处理。每次桥接记录一次清理，继续按新左键和 Escape 协作退出，重新开始时 x=320。最后两个正例并未覆盖后台标签页、窗口切换或强制停止；另一次 headless 标签切换尝试 `document.hasFocus()=true`、`document.hidden=false`，没有制造真实网页失焦，因此不计入通过。

## 接续条件

实际隔离运行器需在受信任宿主绑定舞台焦点、失焦、窗口失焦及页面隐藏；通过限定协议将清理通知传给对应运行实例，且不能接受旧运行实例的按键或事件。此诊断并非建议把学生代码放回主线程，亦不证明非协作程序可停止。Worker 候选仍需在现有 CSP/隔离下实现真实 Pygame 导入、显示、键盘、独立硬停止/重启；上课实际路由、作品隔离及三端验收仍待完成。L03 状态保持 blocked。无配音/其他素材修改。

[开发分支 CI 51739052779](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51739052779) 对上述代码 SHA 为成功（420文件、4369 passed、2 expected fail；Scratch 13/13；Blockly 43+40 passed、2+5 skipped；build成功，wake-machine skipped）。CI 不包含此固定探针，也不是 main CI 或部署。这个目录仅保存诊断证据；不涉及产品代码或工作流。已知 deploy.yml 对纯 `docs/**` 现有分支快进不触发镜像构建，此次只归档证据与更新台账，避免新增包含未经确认录音的公开镜像。
