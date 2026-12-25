# P1-U4-L06 发布迷你太空游戏：真实浏览器键盘 / 暂停 / 失焦诊断

2026-12-25，单课专项；可信固定课程源 `apps/web/src/features/python-lab/p1-u4-lessons.ts`，Chrome for Testing headless 145.0.7632.6、Pyodide 0.27.7、pygame-ce 2.4.1；wheel SHA-256 `4ce0d35621b6a67bd66db8d3d4f3531774a8cf80edc0faecf76e33762ff71ef1`。固定诊断，不执行学生任意代码，不接入课堂主线程、不改 CSP、正式入口或产品素材。

## 原课程与实时按键

原5/5固定夹具通过（包括 win/lose 固定场景），两个现有错误起点分别检测出1项失败。真实页面另使用 Playwright 按键、Canvas 青色飞船及粉色敌人的实际渲染像素统计、全画面 SHA-256 证明行为，而不是把 `check_game` 直接调用误报为实时游戏测试。截图为真实固定源码画面。

| 场景 | 回执实测 | 结论 |
|---|---|---|
| [菜单](menu.png) 未开始时按右 | x320、无敌人、全画面哈希相同 | 不提前开始或累计状态 |
| [Enter 后持续按右](held-right-2.png) | x320→360→416 | 实际 `pygame.key.get_pressed()` 连续移动 |
| 松开右键 | x424→424 | 停止移动 |
| [P 暂停](paused-1.png) 后仍试按左 | x424→424，敌人重心 y7→7，粉色250像素；全画面 SHA 相同 `b727d468...` | 敌人、分数和画面确实冻结 |
| [第二次 P](resumed.png) | 敌人 y7→33、308像素 | 恢复运行 |
| [S 后 R 重试](retry-menu.png) | 菜单、x320、无敌人、Level 1 / Score 0 / Life 3，retry 计数1 | 重置当前一局 |
| [再按 L](restored-session-snapshot.png) | 菜单、Score 1、无敌人、Restored | 仅恢复会话保存的关卡/分数/生命，不保存/恢复活动对象 |

R 本来就保留会话存档及累计匿名计数，不视为错误。60 秒外层会话是墙钟，不是暂停时的游戏计时；本次短序列以 Escape 协作结束，不重复 Claude 已有60秒证据，不宣称本次走完两条实时胜负路径。固定 win/lose 仍只是夹具；不替代真实学员试玩。

## 失焦负例与候选修正

原代码 `pygame.key.get_pressed()` 在焦点离开 Canvas 元素且方向键未松时仍生成移动（x392→432）。L03 已有 held 集合直接清理；而 L06 只由受信任固定探针宿主明确发出 `pygame.WINDOWFOCUSLOST` 的负例仍失败：外部焦点 x392→432，回焦仍按住 x472→504（[画面](event-only-refocus-2.png)），清理事件计数1。这证明不能把发出事件等同于清除 SDL 的实际持续状态。

固定诊断变体保留 `pygame.key.get_pressed()`，方向必须同时为本轮 `KEYDOWN` 已接受的允许键；`KEYUP` 清除相应键，`WINDOWFOCUSLOST` 清空允许集合，重复事件不重新许可。仅在固定可信主线程探针中由宿主 Canvas blur 通知清理。不将变体误报为产品实现或安全课堂接入。

| 测试 | 外部焦点 x1→x2 | 返回舞台仍按住 x1→x2 | 浏览器重复 keydown | 松开后新左键 |
|---|---|---|---|---|
| guard-1 | 344→344 | 344→344 | 344→344 | 320 |
| guard-2 | 344→344 | 344→344 | 344→344 | 320 |

[第二轮回焦](guard-2-refocus-2.png) 与 [新左键恢复](guard-2-fresh-left.png)；两次清理事件各1。重复测试是 Playwright 已按住键的第二次 down；不宣称所有 OS/browser 的 key-repeat 与实际窗口切换均已通过。主课堂受信任宿主还需明确输入/焦点许可、会话及旧实例事件清除；`get_pressed` 不能直接映射成无限信任的学生代码能力。

## 复现及剩余门禁

`fixed-live-game-probe.mjs` 仅读取本仓库固定 L06 程序、既有夹具与明确诊断变体；设置 `PYGAME_WHEEL` 至匹配 SHA 本地 wheel，可选 `CHROME_EXECUTABLE`/`PROBE_RECEIPT_DIR`，仓库已有依赖后运行 `node docs/roadmap/evidence/P1-U4-L06/fixed-live-game-probe.mjs`。临时环回白名单服务、真实浏览器工作完成后关闭。`receipt.txt` 为实际 exit 0 输出。

L06 状态仍 blocked：正式课堂在现有 CSP 下独立 Worker 真 Pygame 导入、可强制停止/重启、真实窗口失焦/移动端、账户作品隔离、独立教研/发布门禁均未满足。纯诊断证据/截图/台账更新，不修改产品代码、公开音频、工作流或生产，不新增镜像。
