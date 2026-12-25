# KidsCoding 接管基线与 P1 首课交接

## 2026-12-25 13:26（UTC+8）接管更新：以下原快照的执行指令已被取代

**本分支只保留历史参考，不是当前开发基线。** 以下原始快照继续保留以便审计；其中“GitHub 未连接”“Claude 分支缺失”“P1-U1-L01 唯一当前任务”等描述只适用于首次接管当时，不应再作为执行指令。

- Windows GitHub 连接已修复；Claude 原始开发分支 `codex/p0-u2-l01-classroom` 已按原 SHA 同步至 [`3c2b1507`](https://github.com/HelloMrDuan/kidsCoding/commit/3c2b1507b90adc2770200c3a863387ee3f11307e)。其 [P0/P1 受控课堂实测记录](https://github.com/HelloMrDuan/kidsCoding/blob/3c2b1507/docs/roadmap/evidence/P0-P1-python-pilot.md) 已含 P0 全路线上课入口及 P1-U1/U2 实测；不要重新实现这些已经存在的课堂，也不将试学等同正式发布。旧 Turtle 参考仅供可选教学证据，不覆盖正式 P1 实现或台账。
- 当前修复栈：[`3185adda` OPS-109](https://github.com/HelloMrDuan/kidsCoding/tree/dot/ops-109-python-cloud-draft-compat) → [`75f31633` OPS-110](https://github.com/HelloMrDuan/kidsCoding/tree/dot/ops-110-python-voice-index)，均为开发分支，未合并。[OPS-110 CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51720602016)：配置与真实 Blockly 浏览器门禁通过；4364 项单测通过、2 项预期失败，余 5 项系 SYS-105 素材授权校验；构建发布及唤醒步骤未运行。修复栈基于旧共同祖先 `8bc56758`，后续需核验最新 main，并保留 main 此后新增十笔提交、OPS-108 等台账与发布行为。不要覆盖或强推他人的分支。
- P1-U3/U4 已有 12 节课及 2 项单元项目实现和 62 条真实浏览器探针验证；待攻克的是可信图形运行器。优先验证候选在现有隔离与权限约束不变的条件下能运行并渲染，独立停止非主动让出的运行并可靠重启。验收覆盖 U3-L03 键盘释放及失焦清理、U4 的持续键状态与字体；区分游戏会话存档和课堂按所有者保存作品。不重复主线程固定探针，不用模拟输出冒充正式课堂，不因测试而扩大开放范围。
- 素材权利独立跟踪：晓晓老师 `teacher.png` 的原始母版已有内部使用许可，公开分发待真实权利确认；两段新增 MP3 的公开分发权也需分别核验。不得杜撰许可证、关闭素材校验或自动公开分发。严格遵循单 Task-ID、非作者审核、真实环境证据、原设计与账号隔离，不自动合并 main、不部署生产、不扩大正式开放。

---

## 初次接管历史快照（保留，不作为当前执行指令）

日期：2026-12-25。事实基线：main `54ca0f001cbb3bb52801d3080f86e59ecda3f956`（#681）。下列状态是原始 main 的快照，当前开发分支仅包含首课参考实现和本记录，不是已部署/已合并成果。

## 接入与分支检查
- GitHub 公共 API + Git 远端实查：没有 `codex/p0-u2-l01-classroom` 或 `develop` 分支。没有可访问的 Windows / VS Code 电脑；Claude 的本地提交、未提交改动、未推送素材均待同步。请勿根据旧 main 补写 P0-U2 或覆盖原分支。同步后先 fetch、比较 merge-base/日志/文件差异和相关 CI。
- main 最新提交 #681（OPS-108 台账关账）；此前 #680（访客身份修复）、测试提交 5a061b9e。当前 9 个开放 PR：#529（P3-U1-L04）、#462（A1-U3-L02）、#280（P3-U1-L05）、#265（CI timeout）、#260（G3-U1-L01）、#259/#258/#257（旧规范/交接）、#117（watchdog）。不得自动合并/关闭，不因旧 PR 开着而重做。
- 当前 main 台账 CI 成功；上一业务变更 cbc0a982 的[课程 CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51555868054)失败项是 ops-083-classroom-entry 的真实 Chrome 步骤，[job](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51555868054/job/159338877680)。日志未取得，不推定具体失败断言。[watchdog](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51691345217)仍失败，需独立运维任务，勿改部署。
- 远端写权限未配置；本地分支可提交，GitHub push/PR/main CI 未执行。后续仅开发分支写入；不合并、不生产部署、不扩大正式开放范围。

## 课程目录与真实状态
唯一目录 `apps/web/src/content/curriculum/full-catalog-v1.json`；正式逐课任务 `docs/roadmap/lesson-task-register.json`；产品总账 `docs/roadmap/task-register.json`；执行规范 `AGENTS.md`、`docs/engineering/CI-EXECUTION-STANDARD.md`、`docs/roadmap/AGENT-OWNERSHIP.md`、`11-TASK-EXECUTION-POLICY.md`、`09-TEACHING-QUALITY-GATE.md`。另有 12 节独立启蒙，不计入 432。
静态计算：18 路线、72 单元、432 唯一课 ID、414 逐课先修边，引用均存在，无环，课程台账 ID 与目录完全一致。路线级先修独立于逐课边（P1 先修 P0，P2 先修 P1）。课程详案按 `detailAssetPresent` 193；这是资产存在计数，不是上线或工程验收数量。72 单元 capstone 蓝图见 `unit-capstone-blueprints-v1.json`。
原始 main 课程台账：323 todo、96 in_review、13 merged_waiting_ci、0 completed；产品台账 201 条：122 completed、58 in_review、17 in_progress、2 todo、2 blocked。保留历史证据，不能将未独立教研/试学/发布的课程改为 completed。

|路线|todo|in_review|merged_waiting_ci|详案标记|
|---|---:|---:|---:|---:|
|G0|1|23|0|24|
|G1|0|24|0|24|
|G2|0|13|11|24|
|G3|0|24|0|24|
|P0|24|0|0|24|
|P1|24|0|0|24|
|P2|24|0|0|24|
|P3|20|2|2|1|
|C0|24|0|0|0|
|C1|24|0|0|0|
|W0|23|1|0|0|
|W1|24|0|0|0|
|A0|23|1|0|24|
|A1|16|8|0|0|
|R0|24|0|0|0|
|S0|24|0|0|0|
|M0|24|0|0|0|
|D0|24|0|0|0|

- P0：主线 `lesson-maturity.ts` 登记 P0-U1-L01～L06 六个 Pyodide 课堂，`/learn/python-lab/[lessonId]` 使用 PythonTrialLab/PythonMultiLab；U2～U4 无主线课堂登记。台账 24 todo 不能证明六课无代码。对未同步新版课堂保留边界。
- P1：24 课详案 `track-p1-detailed-lessons-v2.json`，四单元为图形艺术、文字冒险、游戏基础、太空游戏。没有主线 P1 网页试学入口，不能把 `examples/python/advanced/p1_projects.py` 的四个单元级示例当作 24 个课堂。P1 先修 P0；P1-U1-L01 自身无逐课先修边。
- Pygame：已有真实本机示例 `pygame_showcase.py`，2.6.1 + SDL dummy smoke 本轮通过（12 帧、16 砖块），非 Web Pygame 运行器/浏览器课堂。需先验收可信隔离的图形运行器、资源限制、交互输入、停止/重置/恢复，再走正式课堂验收。

## 已有产品设计及运行机制（源码指针）
- 视觉基线：`docs/design/kidscoding-v2/VISUAL-LOCK.md` 及原型/交接规范，V3 Blockly 工作台及 StudioShell 的已合并适配不可重写。共享工作区责任见 `docs/product/p0-kitten-workspace/OWNERSHIP.md`；本轮没有 UI 修改。
- 晓晓/小一：`apps/web/src/features/lessons/voice/coach-audio.ts`，静态语音按完整文案、说话角色与 key 匹配，缺精确录音走本地浏览器回退。当前 index 3870 条、3440 个文件、0 缺文件；P0 12 条（U1 每课 2 条），P1 0 条按课 ID 登记。OPS-093/097/098/102 仍未全部关账；旧覆盖报告 1734 条，不等于当前资产。保留原角色与配音，不生成替代音频。
- 作品与进度：`features/progress/course-completion.ts` 合并真实判定完成 ID，草稿/作品保存不等于完成；owner 分键、未知身份 fail-closed；`local-progress.ts`、`cloud-python-drafts.ts`、`lesson-draft.ts`、`guest-snapshot-queue.ts` 实现持久化/同步，OPS-108 修复新访客身份；账号云同步需真实环境复验，邮件真实投递仍待核。
- 正式开放边界：主线统计口径包含 102 个登记课位；`G2-U2-L02` 仍列入统计分母，却由 `course-release-gate.tsx` 阻断默认正式访问，不得登记完成；舞蹈秀默认预览关闭。课程成熟度、试学入口、最终发布七门禁不是同一概念。勿把新增 P1 直接加入 trialIntegrations、开放范围、进度分母。CI `deploy.yml` 区分镜像发布与真实机器部署；主线是自动部署来源，因此不推 main、不执行部署 workflow。

## 本轮实际测试（不是历史报告）
- `python scripts/check-task-ledger.py`：201 产品 / 432 课程结构通过。
- `python -m unittest discover -s examples/python/p0 -p 'test_*.py'`：16/16。
- `python -m unittest discover -s examples/python/advanced -p 'test_*.py'`：基线 21/21；加入 P1-U1-L01 本机参考实现后 27/27（新增 6 项）。
- `SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=dummy python pygame_showcase.py --smoke`（venv、pygame==2.6.1）：success, frames=12, bricks=16。
- Web：首次 npm ci 因默认缓存不可写失败；改用可写 cache 后成功，未修改 lockfile。Node v24.24.0（CI 指定 Node 20，不能冒充 CI）。针对 python-lab、full-catalog-access、lesson-maturity、release-gate、course-completion、local-progress-owner-isolation、coach-audio 的 Vitest：10 文件/77 测试全部通过。
- 真实 Chrome 三端、P1 Turtle GUI、PR/main CI、独立教研和真实儿童试学均 NOT_RUN。CI 红项未被本轮绿测试覆盖/消除。

## 当前唯一开发 Task-ID：P1-U1-L01
本轮为不触碰 P0 新课堂的可逆准备，`dot/p1-u1-l01-reference` 新增独立 Turtle 房子参考代码与六项离线判定测试（闭合矩形、连接屋顶、换坐标/填色、抬笔错误、断开屋顶错误及恢复、尺寸边界）。使用记录笔的单测能验证几何与命令逻辑，但**不等于真实 Turtle GUI 或浏览器执行**，不写正式入口，不动共享壳，不改课程目录。
状态 blocked（未推送、P0 最新成果未同步、待审课程 PR 超过仓库并发门限、可信图形适配器未完成）。先获取本地 Claude 最新成果及 GitHub 写权限，复核 P1 的实际已有文件与并发门禁；如已有 P1 实现则保留并择需迁移测试，避免重复。接续运行真实浏览器/图形引擎，做到观察/预测→实操→正反判定→作品改造→保存恢复，再交非作者审核。未通过不改 completed，不发布。
优先顺序：先同步 P0 基线并处理 CI/待审阻塞 → P1-U1-L01 正式实现 → 同单元 L02～L06（严格逐 Task-ID）→ P1-U2/U3/U4 → 依据正式先修图推进 P2 和其余路线。每单元达到真实验收标准后简报；未达标准仅报告具体进度/阻塞。
