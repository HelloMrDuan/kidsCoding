# OPS-063 G2 课后练习验收证据（G2-U1/U2 全量 + G2-U3 全量 L01–L06）

日期：2026-12-03（首批 2026-12-02；G2-U3-L02–L06 于 2026-12-03 补齐）
分支：`codex/post-practice-g2`
基底：main `b478c661`（含 #596 G2-U4、#601–#603 G3 课程）；练习基础设施 PR #611
课程依赖：main 上已合并的 G2-U1 / G2-U2 真实 Scratch VM 课程，以及 G2-U3-L02–L06 的 `LessonWorkspace` 课程
环境：Windows 11、Node 20.17.0（dev/E2E）、Node 22.22.3（Vitest/tsc）、真实 Chrome（Playwright `channel=chrome`）、dev server `localhost:3502`。

## 覆盖范围

- G2-U1 六课 × 3 题 = 18 道练习（已完成质量整改）
- G2-U2 六课 × 3 题 = 18 道练习
- G2-U3 六课 × 3 题 = 18 道练习（L01 复用 scratch-g2；L02–L06 使用 LessonWorkspace 练习模式）
- 单元项目：G2-U1「我的第一场 Scratch 小剧场」、G2-U2「我的动画音乐短片」、G2-U3「水果接力挑战赛」
- 合计：18 课 / 54 题 / 3 个单元项目

复用：真实 Scratch VM（scratch-vm 5.0.300 iframe）、`ScratchG2Lab`、课程 `.sb3.b64` 样本、IndexedDB `.sb3` 草稿、练习独立 localStorage 信封、作品中心。未重建编辑器、VM、课程数据或判定；未复制未合并课程。

## G2-U3-L02–L06：LessonWorkspace 练习模式

五节课原本是独立的 `LessonWorkspace`（契约 + session + 真实 VM + 三个槽位）。本批新增共享练习桥 `workspace-practice.ts`，只扩展一层练习语义，不新建编辑器或运行时：

- `withWorkspacePractice(inner, config)`：包装课堂适配器，启动时切到指定课堂关卡，运行结束后读取同一会话的真实 `RunTrace`，调用该课自己的 `judgeRun`，把结论作为练习判定交给共享壳。
- `practiceContract(...)`：从课堂契约派生练习契约（独立标题、目标、提示、`scopeLabel`、草稿键）；课堂契约与课程进度不被改写。
- `practiceDraftStore(...)`：练习草稿写入独立键 `kidscoding-draft:<lessonId>-practice-<kind>`；保存成功后同步练习信封。
- `WorkspacePracticeRunner`：只渲染练习头部、目标、作品名与保存状态，下方复用该课自己的 `PracticePage`（同一个 VM、编辑器、舞台、角色槽位）。
- 练习进度写入 `kids-post-practice-v1:<owner>:<exerciseId>`，与课堂草稿、课程进度、星星/卡片完全分开；作品中心可按练习记录重新打开。

练习判定不是课堂任务的复述：基础/进阶换到课堂没有作为当前任务的关卡与条件组合，创作只在真实结果之上加必要的客观约束（例如 L02 进阶要求全部位移来自循环且至少 3 次；L03 基础要求只出现在右半边 0～180；L04 创作允许自定 1～9 分但必须一球一次；L05 创作允许自定时长与写法；L06 创作只要求真实结束）。

复用：真实 Scratch VM（scratch-vm 5.0.300 iframe）、`ScratchG2Lab`、课程 `.sb3.b64` 样本、IndexedDB `.sb3` 草稿、练习独立 localStorage 信封、作品中心。未重建编辑器、VM、课程数据或判定；未复制未合并课程。

## 质量整改：练习判定不再直接等于课堂任务

原首批 G2-U1 练习只改标题/故事/提示，实际仍用课堂 `practiceB` / `debug` / `create` 判定，属于“同一个课堂任务”。本批新增 `g2-practice-checks.ts`，为每道练习提供独立判定函数（`G2PracticeBinding.evaluate`），只读同一个真实 VM 的观察值，但要求课堂没有要求的组合：

- 基础：把两个角色的结果放进同一次运行（如小鸟回窝 + 点击小橘猫说话；猫跳舞 + 小鸟换装）；或一次运行同时满足帧数与可见时长。
- 进阶：先制造/看到课堂错误，再在同一次练习里完成修复并达到目标（如舞台 no-op 后修好小鸟；舞台换装失败后修好小橘猫；抢话后修复并改写台词）。
- 创作：在课堂单一目标上再提高一档，或要求连续两次复现（如风车 90° + 360° 两次、完整开场连续两次、节奏表演连续两遍、两版同步/晚 1 秒开场）。

U2 的六课同样如此：例如 L01 要求“完整一圈 + 每帧 ≥150ms”同一次运行；L02 要求“每段 ≥3 秒 + 猫头鹰只在夜晚 + 按停止”；L03 要求“4 小节 + 每小节 4 拍 + 节奏稳”；L04 要求“闭合路线 + ≥10 帧（创作 ≥20 帧）”；L05 要求“同时登场/晚 1 秒 + 两句新台词”；L06 要求“三幕 + 踩点 + 30–60 秒 + 全部停止”。
U3-L01 要求“出去再回来”“两段往返”“左右都改成非默认步数后仍精确回到原点”。

课堂任务仍被复用为积木/编辑器入口与技能标签（`taskId`、`requiredCapabilities`），但通过条件只来自练习自己的判定函数；单元测试断言每题都有练习判定，且初始观察值一律不通过。

## 数据与隔离

- 练习草稿：`kids-post-practice-v1:<owner>:G2-U1-L01_basic|advanced|creative`、`G2-U2-L01_basic` 等
- 真实 `.sb3`：现有 `kidscoding-scratch-g2-v1` IndexedDB，键为 `G2-U1-L01-basic`、`G2-U2-L01-basic|advanced|creative` 等
- 课堂草稿 `kidscoding-draft:` 与练习无交集；E2E 断言只出现练习键
- 创作目标/作品名写入练习信封；作品中心卡片可重新打开对应练习并恢复目标

## 自动化测试

```bash
cd apps/web
npx vitest run src/features/practice/g2-u1-practice.test.ts \
  src/features/practice/g2-u2-practice.test.ts \
  src/features/practice/g2-u3-practice.test.ts \
  src/features/practice/g2-u3-workspace-practice.test.ts
# 4 files / 29 tests passed
```

覆盖：18 课三题齐全；每题有独立练习判定；练习目标文本不复制课堂目标；空观察值不通过；U1/U2/U3-L01 代表题的正反例（帧速阈值、昼夜 + 停止、4 小节稳定、720° + 帧数、同步 + 新台词、踩点 + 30–60 秒、三段往返、非默认步数回车原点）；U3-L02–L06 的练习契约校验、独立草稿键、各课 judge 组合的正反例（2 次 × 75 不满足 L02 进阶、右半边范围、2 分 + 隐藏、6 秒起点、接力规则与创作结束条件）；项目映射；练习信封与 `.sb3` / LessonWorkspace 草稿键隔离。

```bash
cd apps/web
PRACTICE_E2E_BASE=http://localhost:3502 npx playwright test \
  --config=playwright.practice-g2.config.ts ops-063-g2-u3-workspace-practice.spec.ts
# 22 passed (3.6m)
```

G2-U3-L02–L06 共 22 条真实 Chrome 用例（三断点 × 7 条 + 单元项目），覆盖：

- L02 基础：左半边水果，循环 2 次 × -50 接住；练习信封 `passed:true`、独立草稿键存在、课堂键不存在；刷新后恢复程序与完成状态；三端均通过。
- L02 进阶：2 次 × 75 课堂可接住但违反“至少 3 次循环移动”的练习条件 → 不通过；3 次 × 50 全部由循环完成 → 通过；三端均验证。
- L03 基础：真实随机 0～180 取值 10 次 → 任务达标；课堂键不写入；三端均通过。
- L04 基础：慢球重复 50 次 + 如果 + 1 分 + 隐藏 → 红球一次、蓝球零次 → 通过；三端均通过。
- L05 基础：10 秒倒计时 + 重复直到 + 广播 → 真实虚拟时钟数到 0 → 通过；三端均通过。
- L06 基础：点按搭出完整接力程序并真实运行到结束条件 → 规则与随机都达标；三端均通过。
- G2-U3 单元项目：复用 L06 真实 VM，练习信封 `engine:'workspace'`、`archiveKey:'G2-U3-project'`、独立草稿键 `kidscoding-draft:G2-U3-project`。

G2-U1/U2/L01 既有验收（`ops-063-post-practice-g2.spec.ts`）：

```bash
cd apps/web
PRACTICE_E2E_BASE=http://127.0.0.1:3502 npx playwright test \
  --config=playwright.practice-g2.config.ts ops-063-post-practice-g2.spec.ts
# 23 passed (1.6m)
```

覆盖：

- L01 基础：starter 真实未通过（鸟不在窝）→ 点击小橘猫仍不通过（缺第一拍）→ 改小鸟 x/y → 绿旗 → 两拍都成立才通过 → 自动保存 → 刷新后重做两拍再次通过
- L01 进阶：舞台移动由 VM 报告 no-op，仅此不通过 → 再修好小鸟到窝 → 两段都成立才通过
- L01 创作：自写台词 + 小鸟回窝 → 真实通过 → 作品名保存 → 作品中心重开 → 恢复后绿旗 + 点击两拍再次通过
- G2-U2-L01 基础：starter 未通过 → 改重复 8 次、等待 0.3 秒 → 真实 VM 记录完整一圈且每帧可见 → 通过 → 保存 → 刷新后重跑通过
- 单元项目：真实 VM 加载、独立草稿、无横向溢出
- U1-L02–L06 × 三题：每页真实 VM 加载成功，练习任务初始为 false（不预置答案），提示默认收起，无横向溢出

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
| `G2-U1-L01-desktop.png` / `-tablet.png` / `-phone.png` | 三断点 |

## 未覆盖与后续依赖（如实记录）

- G2-U4：真实官方 Scratch GUI 课程（#596）已有三关与真实 VM 判定；练习需要独立的课程规格（不同 starter/判定）与官方 GUI 练习适配、独立草稿键，本批未实现。
- 因此 G2 本批实际交付 18/24 课、54/72 题、3/4 个项目；未达到 G2 全量 24/72/4。
- G0-U4 依赖 #604，G1 剩余 23 课依赖 #605–#608；两处均未合并，本批未复制、未实现。
- 本批未修改 workflow、部署或正式发布状态；未自行合并、部署或关账。

## 说明

- 练习页顶部沿用练习中心的基础/进阶/创作切换；下方真实实验台只保留一个练习目标，课堂预测已隐藏。
- lint：本批改动/新增文件 0 错误；tsc 过滤本批改动文件 0 错误（仓库另有既有 `scripts/*.mjs` 与旧测试声明错误，不在本批范围）。
- 本批不把审美、同伴反馈或正式课程完成写成机器结论。
