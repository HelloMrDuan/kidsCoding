# OPS-063 G2 课后练习验收证据（G2-U1～U4 全量）

日期：2026-12-03（首批 2026-12-02；G2-U3-L02–L06 与 G2-U4 六课于 2026-12-03 补齐）
分支：`codex/post-practice-g2`
基底：origin/main `1b0e1553`（含 #596 G2-U4、#601–#603 G3 课程、#604/#605）；练习基础设施 PR #611
课程依赖：main 上已合并的 G2-U1 / G2-U2 真实 Scratch VM 课程、G2-U3-L02–L06 的 `LessonWorkspace` 课程、G2-U4 的官方 Scratch GUI 课程
环境：Windows 11、Node 20.17.0（dev/E2E）、Node 22.22.3（Vitest/tsc）、真实 Chrome（Playwright `channel=chrome`）、dev server `localhost:3502`、Scratch GUI host `127.0.0.1:8610`。

## 覆盖范围

- G2-U1 六课 × 3 题 = 18 道练习（已完成质量整改）
- G2-U2 六课 × 3 题 = 18 道练习
- G2-U3 六课 × 3 题 = 18 道练习（L01 复用 scratch-g2；L02–L06 使用 LessonWorkspace 练习模式）
- G2-U4 六课 × 3 题 = 18 道练习（官方 Scratch GUI 练习模式）
- 单元项目：G2-U1「我的第一场 Scratch 小剧场」、G2-U2「我的动画音乐短片」、G2-U3「水果接力挑战赛」、G2-U4「我的第一款可重玩游戏」
- 合计：**24 课 / 72 题 / 4 个单元项目**

复用：真实 Scratch VM、`ScratchG2Lab`、`LessonWorkspace`、官方 Scratch GUI（`@scratch/scratch-gui` 15.3.0 钉住版本）、课程 `.sb3.b64` / 初始工程、IndexedDB `.sb3` 草稿、练习独立 localStorage 信封、作品中心。未重建编辑器、VM、课程数据或判定；未复制未合并课程。

## G2-U3-L02–L06：LessonWorkspace 练习模式

五节课原本是独立的 `LessonWorkspace`（契约 + session + 真实 VM + 三个槽位）。本批新增共享练习桥 `workspace-practice.ts`，只扩展一层练习语义，不新建编辑器或运行时：

- `withWorkspacePractice(inner, config)`：包装课堂适配器，启动时切到指定课堂关卡，运行结束后读取同一会话的真实 `RunTrace`，调用该课自己的 `judgeRun`，把结论作为练习判定交给共享壳。
- `practiceContract(...)`：从课堂契约派生练习契约（独立标题、目标、提示、`scopeLabel`、草稿键）；课堂契约与课程进度不被改写。
- `practiceDraftStore(...)`：练习草稿写入独立键 `kidscoding-draft:<lessonId>-practice-<kind>`；保存成功后同步练习信封。
- `WorkspacePracticeRunner`：只渲染练习头部、目标、作品名与保存状态，下方复用该课自己的 `PracticePage`（同一个 VM、编辑器、舞台、角色槽位）。
- 练习进度写入 `kids-post-practice-v1:<owner>:<exerciseId>`，与课堂草稿、课程进度完全分开；作品中心可按练习记录重新打开。

练习判定不是课堂任务的复述：基础/进阶换到课堂没有作为当前任务的关卡与条件组合，创作只在真实结果之上加必要的客观约束（例如 L02 进阶要求全部位移来自循环且至少 3 次；L03 基础要求只出现在右半边 0～180；L04 创作允许自定 1～9 分但必须一球一次；L05 创作允许自定时长与写法；L06 创作只要求真实结束）。

## G2-U4：官方 Scratch GUI 练习模式

六节课共用 `g2-u4/shared/scratch-course-page.tsx`（官方 Scratch GUI + StudioShell + 隐藏 iframe 真实 VM judge）。本批只给该共享页面增加可选的 `practice` 配置，不新建第二套编辑器或运行时：

- `U4PracticeRunner` 用 `u4PracticeLesson(exercise)` 生成一关练习规格：复用对应课堂关卡的 starter、事件注入、seed、记录表门禁与真实 `judge`，只替换孩子看到的目标、步骤、思考问题和三级提示。
- 练习存储使用独立 IndexedDB 行：`g2-u4-practice.ts` 为每题固定 `draftId`（如 `G2-U4-L01-basic`、`G2-U4-project`），课堂行 `G2-U4-L01` 不被读写；练习信封 `engine:'scratch'`、`archiveKey:draftId`。
- 真实通过后才写练习信封与作品中心；未通过只显示真实检查结果，不把“保存”冒充“完成”。
- 三关映射：基础 = 第一关能力，进阶 = 第二关独立完成，创作 = 第三关修复/验收；场景、目标与提示由练习规格给出，不复制课堂任务文案。

## 质量整改：练习判定不再直接等于课堂任务

原首批 G2-U1 练习只改标题/故事/提示，实际仍用课堂 `practiceB` / `debug` / `create` 判定，属于“同一个课堂任务”。本批新增 `g2-practice-checks.ts`，为每道练习提供独立判定函数（`G2PracticeBinding.evaluate`），只读同一个真实 VM 的观察值，但要求课堂没有要求的组合：

- 基础：把两个角色的结果放进同一次运行（如小鸟回窝 + 点击小橘猫说话；猫跳舞 + 小鸟换装）；或一次运行同时满足帧数与可见时长。
- 进阶：先制造/看到课堂错误，再在同一次练习里完成修复并达到目标（如舞台 no-op 后修好小鸟；舞台换装失败后修好小橘猫；抢话后修复并改写台词）。
- 创作：在课堂单一目标上再提高一档，或要求连续两次复现（如风车 90° + 360° 两次、完整开场连续两次、节奏表演连续两遍、两版同步/晚 1 秒开场）。

U2 的六课同样如此：例如 L01 要求“完整一圈 + 每帧 ≥150ms”同一次运行；L02 要求“每段 ≥3 秒 + 猫头鹰只在夜晚 + 按停止”；L03 要求“4 小节 + 每小节 4 拍 + 节奏稳”；L04 要求“闭合路线 + ≥10 帧（创作 ≥20 帧）”；L05 要求“同时登场/晚 1 秒 + 两句新台词”；L06 要求“三幕 + 踩点 + 30–60 秒 + 全部停止”。
U3-L01 要求“出去再回来”“两段往返”“左右都改成非默认步数后仍精确回到原点”。

课堂任务仍被复用为积木/编辑器入口与技能标签（`taskId`、`requiredCapabilities`），但通过条件只来自练习自己的判定函数；单元测试断言每题都有练习判定，且初始观察值一律不通过。

## 数据与隔离

- 练习草稿（localStorage）：`kids-post-practice-v1:<owner>:G2-U1-L01_basic`、`G2-U4-L01_basic`、`G2-U4_project` 等
- 真实 `.sb3`：
  - G2-U1/U2/U3-L01：现有 `kidscoding-scratch-g2-v1` IndexedDB
  - G2-U3-L02–L06：独立 `kidscoding-draft:<lessonId>-practice-<kind>`
  - G2-U4：现有 `kidscoding-g2-u4-course` IndexedDB，键为 `G2-U4-L01-basic` 等；课堂键 `G2-U4-L01` 不被写入
- 课堂草稿 `kidscoding-draft:` 与练习无交集；E2E 断言只出现练习键/练习行
- 创作目标/作品名写入练习信封；作品中心卡片可重新打开对应练习并恢复目标

## 自动化测试

```bash
cd apps/web
npx vitest run src/features/practice/g2-u1-practice.test.ts \
  src/features/practice/g2-u2-practice.test.ts \
  src/features/practice/g2-u3-practice.test.ts \
  src/features/practice/g2-u3-workspace-practice.test.ts \
  src/features/practice/g2-u4-practice.test.ts
# 5 files / 35 tests passed
```

覆盖：24 课三题齐全；每题有独立练习判定或复用课堂真实 judge；练习目标文本不复制课堂目标；空观察值不通过；U1/U2/U3-L01 代表题正反例；U3-L02–L06 的练习契约校验、独立草稿键、各课 judge 组合正反例；U4 六课的来源关卡 starter/events/seed/judge/form 严格复用、独立一关规格与独立草稿键、单元项目映射、信封键解析（含 `G2-U4-project`）；练习信封与 `.sb3` / LessonWorkspace / U4 草稿键隔离。

```bash
cd apps/web
PRACTICE_E2E_BASE=http://localhost:3502 npx playwright test \
  --config=playwright.practice-g2.config.ts
# 54 passed (6.4m)，真实 Chrome channel=chrome
```

其中 G2-U4 共 9 条（`ops-063-g2-u4-gui-practice.spec.ts`）：

- 三端 × L01 基础：练习目标来自练习规格、`data-engine="u4"`、面板自动展开、无横向溢出。
- L01 基础：初始未通过 → 导入完整开局 → 真实通过；信封 `archiveKey:'G2-U4-L01-basic'`、`passed:true`；独立草稿行存在、课堂行 `G2-U4-L01` 不存在；刷新后恢复练习标题与作品。
- L02 进阶：三种障碍真实碰撞判定通过（`three-broadcasts` 等真实检查）。
- L04 基础：初始被挡住，导入升级后 `real-fast` 通过。
- L05 基础：未填试玩记录被门禁挡住；填写后真实复现检查通过；保存到独立练习行。
- L06 进阶：发布信息门禁 → 导入修复后真实两轮验收通过。
- G2-U4 单元项目：复用 L06 终关真实判定；发布信息门禁；信封 `archiveKey:'G2-U4-project'`；草稿行 `G2-U4-project` 存在、`G2-U4-L06` 不存在。

G2-U3-L02–L06 共 22 条（`ops-063-g2-u3-workspace-practice.spec.ts`）：三断点 × 7 条 + 单元项目，覆盖 L02 基础/进阶正反、L03 真实随机范围、L04 慢球计分、L05 倒计时、L06 接力真实运行、信封与独立草稿键、课堂键不写入、刷新恢复。

G2-U1/U2/L01 既有验收（`ops-063-post-practice-g2.spec.ts`）：23 passed，覆盖 U1-L01 基础/进阶/创作真实正反与恢复、作品中心重开、U2-L01 完整一圈 + 每帧可见、单元项目独立草稿、U1-L02–L06 三题真实 VM 加载且初始不通过。

课堂回归：`g2-u4-course.spec.ts` 的 L01 正反例在改动后仍通过（`1 passed`），课堂草稿、关卡切换与判定未受影响。

## 截图

| 文件 | 内容 |
| --- | --- |
| `G2-U1-L01-basic-desktop-passed.png` | 基础：小鸟回窝 + 点击小橘猫两拍通过 |
| `G2-U1-L01-advanced-desktop-passed.png` | 进阶：舞台 no-op 后修复小鸟并通过 |
| `G2-U1-L01-creative-desktop-passed.png` | 创作：自写台词 + 小鸟回窝 |
| `G2-U2-L01-basic-desktop-passed.png` | U2 基础：完整一圈 + 每帧可见 |
| `G2-U3-L02-basic-{desktop,tablet,phone}-passed.png` | U3-L02 基础：左半边接住 + 三断点 |
| `G2-U3-L03-basic-desktop-passed.png` | U3-L03 基础：右半边随机 10 次 |
| `G2-U3-L04-basic-desktop-passed.png` | U3-L04 基础：慢球 + 判断 + 隐藏 |
| `G2-U3-L05-basic-desktop-passed.png` | U3-L05 基础：10 秒倒计时 + 广播 |
| `G2-U3-L06-basic-desktop-passed.png` | U3-L06 基础：完整接力一局 |
| `G2-U3-project-desktop.png` | U3 单元项目：真实 VM + 独立项目草稿 |
| `G2-U4-L01-basic-{desktop,tablet,phone}.png` | U4 练习三端：官方 GUI + 练习目标面板 |
| `G2-U4-L01-basic-passed.png` | U4-L01 基础：导入完整开局后真实通过并恢复 |
| `G2-U4-project-desktop.png` | U4 单元项目：真实 GUI + 独立项目草稿 |
| `G2-U1-L01-desktop.png` / `-tablet.png` / `-phone.png` | 三断点 |

## 未覆盖与后续依赖（如实记录）

- G2 练习 24/24 课、72/72 题、4/4 项目已实现；G2-U4 的真实浏览器正例覆盖 L01/L02/L04/L05/L06，L03 只做了初始不通过与真实门禁路径，未逐题做“通过”截图，但仍由同一真实 judge 执行，未伪造结论。
- G1 剩余 23 课依赖 #605–#608（main Muse 集成中）；本批未复制、未实现，待其合并后复用共享故事引擎继续。
- G0 已在 #611 分支完成（G0 24/72/4），不在本 PR 重复。
- 本批未修改 workflow、部署或正式发布状态；未自行合并、部署或关账。

## 说明

- 练习页顶部沿用练习中心的基础/进阶/创作切换；下方复用课堂运行时，只保留一个练习目标，课堂预测与后续关卡入口被收起。
- lint：本批改动/新增文件 0 错误；tsc 过滤本批改动文件 0 错误（仓库另有既有 `scripts/*.mjs` 与旧测试声明错误，不在本批范围）。
- 本批不把审美、同伴反馈或正式课程完成写成机器结论。
