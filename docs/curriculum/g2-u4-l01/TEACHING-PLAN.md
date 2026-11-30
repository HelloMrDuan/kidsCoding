# G2-U4-L01《游戏规则说明书》教学方案（提议，待首席裁定）

状态：**提议**。本文件记录设计依据，不构成教研批准；
课程不得标 `completed`，不得声称已发布或儿童试学通过。目录仍为 `detailed_not_published`。

## 一、契约来源（不自行编造）

- 台账 `docs/roadmap/lesson-task-register.json` 中 G2-U4-L01：title 游戏规则说明书，
  focusConcept = **变量**，前置课程 G2-U3-L06，plannedLearningOutcome =
  「能使用变量解释并完成『游戏规则说明书』中的关键操作，并展示可运行的结果或设计证据」。
- 详细目录 `apps/web/src/content/curriculum/track-g2-detailed-lessons-v1.json` 中 G2-U4-L01：
  concepts = 变量；prerequisites = G2-U3-L06；environment = Scratch 3 兼容舞台；
  requiredCapabilities = scratch3_runtime / sprite_controls / event_or_loop / state_inspection；
  学习步骤 = 观察与预测 → 拆解与设计 → 编码与搭建 → 运行与验收 → 边界与修复；
  常见错误包括「只写了得分、没写失败条件」「规则没说完就开局」。
- 台账 acceptance：真实执行器完成「变量」、至少两种目标不同的亲手练习与一条错误/边界测试、
  分层纠错、可修改作品、关闭重开验证、课程与页面分开验收。
- 结构复用：真实 Scratch GUI 课堂页（`shared/scratch-course-page.tsx`）+ 官方 GUI 宿主
  （`apps/scratch-host`）+ StudioShell 唯一外壳 + StepCoachCard 当前步骤引导与三级提示，
  不新造工作台、编辑器或第二套运行机制。课堂入口为 `/learn/g2-u4-l01`（`force-dynamic`），
  GUI 地址取服务端环境变量 `SCRATCH_CREATE_GUI_URL`，未配置时不显示编辑器。

## 二、舞台与学生脚本

实现位置：`apps/web/src/features/lessons/g2-u4/lessons/l01.ts`、`shared/games.ts`。

- 角色：「说明书」（学生脚本）、「篮子」（课程预置：一直重复「将 x 设为 鼠标的 x」，y = −130）、
  「水果」（课程预置：开跑后从 y = 170、x 随机 −50..50 出生，按「速度」变量下落）。
- 变量：得分、时间、生命、开始、速度。L01 倒计时上限 TIME_LIMIT = 8。
- 四条规则固定为「游戏规则说明书」，顺序就是教学顺序：
  1. 移动篮子接水果
  2. 接到水果得 1 分
  3. 漏接扣 1 条命
  4. 生命到 0 就结束
- 学生脚本（「说明书」绿旗脚本）：四个「将变量设为」复位（得分 0、时间 8、生命 3、开始 0）
  → 按顺序说四句规则 → 等待〈鼠标被按下〉→ 将「开始」设为 1。
- 开跑条件（`games.ts` 的 `running()`）：「开始」= 1 **且**「时间」> 0。
  只用「开始」= 1 会有竞态：重新点绿旗时上一轮遗留的「开始」= 1 可能先被引擎读到，
  水果会带着「时间」= 0 的旧状态立刻判定游戏结束，第二轮永远跑不起来。
  时间被学生脚本正确复位后，这个条件才成立；复位缺了时间，引擎就不会动，
  和“游戏没有重新开始”的真实体验一致。
- 水果引擎（学生不能改）：等待开跑 → 重复直到〈时间 < 1 或 生命 < 1〉{
  随机出生 → 下落直到碰到篮子或 y < −170 → 碰到篮子则得分 +1，否则生命 −1 → 隐藏 }。
  结束条件是倒计时归零或生命归零，都由真实 VM 变量触发。
- 篮子移动是玩家操作（指针），不进判定对错；判定核对的是规则与开局变量，不是玩家手速。

## 三、三关活动（对应学习步骤）

`l01.ts` 的三关共用同一 judge，只换初始脚本（starter）：

1. `l1` 第一关 · 补上开局初值（apply）：starter 已有「生命 3、开始 0」，缺「得分」「时间」。
   任务是在绿旗脚本开头补上两个「将变量设为」。对应「观察与预测 → 拆解与设计」。
2. `l2` 第二关 · 自己写完整开局（solo）：starter 为空，四个变量都由学生初始化
   （得分 0、时间 8、生命 3、开始 0）。对应「编码与搭建」。
3. `l3` 第三关 · 修好写错的初值（debug）：starter 的初值得分 1、时间 0 是写错的，
   先按原样运行找问题（时间一开始就满足结束条件），再逐个改正。对应「边界与修复」，
   是台账常见错误「规则没说完就开局」的可复现路线（复位错误导致游戏无法正常开始）。

## 四、判定六项（`shared/judge-kit.ts`，只看真实 VM 轨迹）

- `student-authored`（知识）：四个初值都来自“说明书”里学生写的积木（按变量 ID 查真实写入记录）。
- `resets-round-1`（任务）：第一轮开始时四个变量复位到规则初值。
- `resets-round-2`（任务）：重新点绿旗后四个变量再次复位。
- `rules-order`（任务）：四句规则按说明书顺序说完后才开始游戏。
- `engine-ran`（舞台）：真实游戏在开始后真的运行、得分由水果脚本增加。
- `restart-runs`（舞台）：第二轮的得分从复位后的 0 重新累计。
- 固定「理解情况」说明随每次判定展示：系统只看到这一次运行的行为，看不出是否理解。

## 五、关键机制与实测依据

- 真实执行：`shared/project.ts` 的 `buildSb3` 生成真实 `.sb3`（原生 opcode），学生脚本与
  预置游戏脚本都是 Scratch 3 工程的一部分；`shared/runner.ts` 在隐藏 iframe
  （`public/scratch-g2-u4-runner.html`）里用真实 Scratch VM + scratch-render 运行任意 .sb3，
  按帧注入鼠标/绿旗事件，碰撞由渲染器按真实包围盒判定；父页面只拿轨迹（`U4Trace`：
  变量写入/变化、说、广播、碰到、移动、最终变量）做判定，不接触 VM 内部。
- Node 真实 VM 台：`shared/vm-harness.ts` 在 Node 里用 npm 版真实 scratch-vm 运行 .sb3，
  采集与浏览器运行器同构的轨迹，固定种子随机，同一程序轨迹可复现；但它只验证
  不依赖渲染器的课程运行——浏览器判定一律走带 scratch-render 的 iframe 运行器，
  「碰到」需要真实包围盒；接住/漏接的真实碰撞只认浏览器 E2E。
- 事件编排：L01 测试事件固定为点击帧 20/26、第二轮绿旗帧 330、点击帧 350/356，
  `maxFrames` 660；`vm.test.ts` 覆盖规则顺序、点击、复位与倒计时。
- 草稿保存/恢复：`shared/storage.ts`，本机 IndexedDB 库 `kidscoding-g2-u4-course`，
  按 owner + 课程 + 关卡隔离，保存 .sb3 草稿、通过时间与表单；关闭重开恢复由 L05 的
  真实浏览器 E2E 覆盖（本课同栈）。
- 课堂页检查流程（`scratch-course-page.tsx`）：桥接直读当前作品 → 保存到本机
  → 在隐藏 iframe 的真实 VM/渲染器里运行 → 本课 judge；页面只读课程配置，
  不硬编码任何一课的判定规则。

## 六、诚实边界

- 所有教学数值均为 proposed；无独立教研、无真人儿童试学与监护人授权记录；目录保持 `detailed_not_published`。
- 静态 StepCoach 朗读键使用 `g2-u4-l01/<levelId>` 前缀；音频清单由 OPS-059 架构生成，
  本课不等待配音收口，缺少静态音频时按既有架构回退浏览器语音。
- CI 接线已由主号在本 PR 集成：`g2-u4-unit`（专项单测 + 真实 VM）与
  `g2-u4-browser-trial`（功能 E2E + 三视口 E2E，Scratch GUI 宿主现场准备），
  见 `.github/workflows/curriculum-content.yml`。
