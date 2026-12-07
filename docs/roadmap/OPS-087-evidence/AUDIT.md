# OPS-087 G3 高阶课堂体验核查记录

- 日期：2026-12-07
- 基线：main `674bd525`（分支 `codex/ops-087-g3-audit`）
- 任务：G3 高阶课堂体验核查及定向修复

## 1. 核查范围

G3 全部 24 节 golden 课堂（G3-U1～U4 × L01～L06），只核查既有实现，不重新设计：

1. 课堂路由与课程详情入口；
2. 正式课堂在四种分辨率下的可操作性：真实 Scratch GUI 加载、真实 VM 判定、
   三关引导、无横向溢出；
3. 正式课堂与课后练习、单元项目是否共用同一套工作台；
4. 复杂交互（背包、状态、编队、敌我、防守、克隆体）在真实判定下是否可完成。

## 2. 核查方法

- 生产构建：Node 20 `next build --webpack`，`SCRATCH_CREATE_GUI_URL=http://127.0.0.1:8610/host.html`；
  `next start --hostname 127.0.0.1 --port 3100`，Scratch GUI host 8610
  （`SCRATCH_PARENT_ORIGIN=http://localhost:3100`）。
- 真实 Chrome（channel=chrome），页面内 iframe 为真实 Scratch GUI，判定来自真实
  scratch-vm 运行导出的 .sb3，不使用模拟结果。
- 四断点：1440×900、1366×768、768×1024、375×812。

## 3. 结果

### 3.1 路由与入口

- `src/features/curriculum/lesson-maturity.ts` 已登记全部 24 节 G3 课堂，
  路由统一为 `/learn/scratch-lab/<lessonId>/golden`，每节都有对应 e2e spec。
- 课程详情页对 G3 课节展示 trial 入口（指向 golden 课堂）与基础/进阶/创作三条练习入口；
  实测 `/learn/catalog/G3-U1-L01` 的链接为 `/learn/scratch-lab/G3-U1-L01/golden`
  与三条 `/learn/practice/G3-U1-L01?exercise=...`。
- 练习页回课堂指向同一 golden 路由；单元项目入口在练习页
  （`/learn/practice/unit/G3-U*`）。

### 3.2 课堂四断点真实判定

命令：

```
G3_GOLDEN_E2E=1 KC_SCRATCH_E2E_ORIGIN=http://localhost:3100 \
GOLDEN_EVIDENCE_DIR=test-results/ops087-evidence \
npx playwright test -c playwright.scratch-create.config.ts \
  tests/e2e/g3-golden-viewports.spec.ts \
  tests/e2e/g3u2-golden-viewports.spec.ts \
  tests/e2e/g3u3-golden-viewports.spec.ts \
  tests/e2e/g3u4-golden-viewports.spec.ts --workers=1 --reporter=list
```

结果：**23 passed (7.3m)**。每个用例内部依次跑四个断点，共 92 次真实加载与
92 次真实“检查任务”判定，全部命中该课节的真实失败/观察反馈；每个断点断言
`scrollWidth - innerWidth ≤ 1`。证据截图 24 张（U1～U4，L02 含于 U2）。

G3-U1-L02 不在上述 23 节清单内，其四断点真实判定由
`tests/e2e/g3-golden-meteor.spec.ts` 覆盖（`create-workspace-e2e.yml`），
因此 24 节 G3 课堂均有四断点证据。

### 3.3 工作台一致性

- G3 课后练习与正式课堂共用 `ScratchCourseEditor`、真实 GUI 与真实判定
  （`src/features/practice/g3-practice-runner.tsx`），只替换练习目标与草稿键。
- G3 练习注册表覆盖 4 个单元 × 6 节 × 3 种练习（72 条），单元项目 4 个；
  单元项目复用同一 runner（`mode="project"`）。
- 交叉复核（OPS-084 分支构建，`ops-066-post-practice-g3.spec.ts`）：
  **14 passed (2.0m)**，覆盖基础/进阶/创作真实判定、保存/刷新/作品中心重开、
  G3-U1/U4 单元项目真实 GUI、回课堂 golden 路由。

## 4. 结论与定向修复

- **未发现需要修改实现或样式的课堂缺陷**：24 节路由登记完整，23 节 × 4 断点
  真实判定全部通过，无横向溢出；练习与单元项目已复用同一工作台。按“不重新设计、
  不扩大整改范围”的要求，本次不改课程组件、不改视觉与布局。
- 发现的唯一缺口是**证据覆盖**：四个 G3 viewport spec 之前只覆盖三断点，
  缺少 AGENTS.md 要求的 1366×768。已在四个 spec 中补充该断点并同步标题文案；
  测试数量不变（U1 5 + U2 6 + U3 6 + U4 6 = 23），不影响 CI 中按数量校验的步骤，
  未改 workflow。

## 5. 改动文件

- `apps/web/tests/e2e/g3-golden-viewports.spec.ts`
- `apps/web/tests/e2e/g3u2-golden-viewports.spec.ts`
- `apps/web/tests/e2e/g3u3-golden-viewports.spec.ts`
- `apps/web/tests/e2e/g3u4-golden-viewports.spec.ts`
- `docs/roadmap/OPS-087-evidence/AUDIT.md`（本文件）
- `docs/roadmap/task-register.json`（仅 OPS-087 条目）

## 6. 范围与排除

- 未改课程实现、视觉、布局、公共平台、Scratch 宿主、workflow、发布状态。
- 不自行合并、不部署生产；等待独立审核与 main CI。
