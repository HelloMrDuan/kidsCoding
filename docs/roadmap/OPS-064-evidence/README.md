# OPS-064 G3 课后练习与单元项目证据

日期：2026-12-03
分支：`codex/post-practice-g3`
基线：`db23c984`（G0 练习基建 / PR #611 的堆叠基线）
任务：G3 真实 Scratch Golden 课程的课后基础 / 进阶 / 创作练习与单元项目

## 范围与复用

复用现有 `ScratchCourseEditor`、真实 Scratch GUI iframe、官方 `scratch-vm` 判定、
`course-project-store` 的 IndexedDB `.sb3` 草稿、练习信封与作品中心；不复制课程、
不重建编辑器 / 运行时 / 作品系统，不新增判定标准。

| 单元 | 已登记课程 | 练习 | 单元项目 |
| --- | --- | --- | --- |
| G3-U1 | L01、L03、L04、L05、L06（5 节） | 15 | 我的星际防御作品 |
| G3-U2 | L01–L06（6 节） | 18 | 我的奇幻城堡关卡 |
| G3-U3 | L01–L06（6 节） | 18 | 我的科学实验展板 |
| 合计 | 17 节 | 51 | 3 |

- 基础：复用课堂第 1 关真实 judge，换场景、独立完成。
- 进阶：复用课堂第 2 关真实 judge，叠加前一项能力并改变条件。
- 创作：复用课堂最后一关真实 judge，主题 / 角色 / 参数由孩子决定；审美与同伴反馈保持开放、不伪造。
- 单元项目：以单元末课最后一关的客观判定作为客观验收，另附主题、知识清单、建议、开放扩展与展示说明。
- 每道练习的 `.sb3` 草稿使用独立归档键（如 `G3-U3-L02-basic`），练习信封使用
  `kids-post-practice-v1:guest:G3-U3-L02_basic`；课堂草稿键 `G3-U3-L02` 不被读写。
- 练习通过只写练习信封与作品中心，不写正式课程进度、不锁下一课。

## 自动化结果（真实运行）

### Vitest

```bash
npx vitest run src/features/practice
```

结果：`4 passed (4 files)`，`24 passed (24 tests)`（G3 新增 7 条 + G0 既有 17 条回归）。覆盖 17 节 × 3 题映射、
真实关卡 / 目标 / 三层提示来源、starter 不含答案、单元项目映射、归档键隔离、
信封写入与作品收集、非法归档键拒绝。

### 真实 Chrome E2E（Playwright，channel=chrome，dev 3503 + Scratch GUI host 8610）

```bash
G3_GOLDEN_E2E=1 G3_PRACTICE_E2E_BASE=http://127.0.0.1:3503 \
  npx playwright test tests/e2e/ops-064-post-practice-g3.spec.ts \
  --config=playwright.practice-g3.config.ts
```

结果：`9 passed (1.2m)`。

1. 基础（G3-U3-L02）：初始真实判定失败“雨滴还没有落到地面”；在真实 Blockly 把
   `速度y 增加 8` 改为 `-8` 后通过；信封 `{passed:true,engine:'scratch',archiveKey:'G3-U3-L02-basic'}`；
   IndexedDB 仅有 `G3-U3-L02-basic`；localStorage 仅有练习信封；保存、刷新恢复 `-8`；
   作品中心卡片“让雨滴往下落”可重开（20.6s）。
2. 进阶（G3-U3-L04）：初始失败“小球还没有弹起来”；修复下边界 `速度y -2 → 2`，
   并把 3 处 `速度 × -1` 改为 `× -1.25`；真实 VM 判定通过“反弹后速度变快”（8.7s）。
3. 创作（G3-U3-L02）：目标“每落 5 滴说一次”；初始真实判定失败；真实 GUI 可编辑；
   保存为独立作品 `G3-U3-L02-creative`；作品中心“Scratch 课后练习 · 创作”可重开（12.7s）。
4. 单元项目（G3-U1）：项目页标题、知识清单、客观验收与开放部分、真实 GUI；
   目标含“飞船能开火”；未预置任何练习作品键；无横向溢出（3.9s）。
5. 课程登记冒烟：G3-U2-L01、G3-U1-L01 练习页加载真实 GUI，目标非空，提示默认收起（各约 4.3s）。
6. 三断点（1440×900 / 768×1024 / 375×812）：`scrollWidth - innerWidth <= 1`，无横向溢出。

### 静态检查

- `npx tsc --noEmit`：本任务改动与新增文件 0 错误；仓库既有基线错误位于
  `src/features/progress/*.test.ts`、`tests/e2e/g3-golden-backpack.spec.ts`、
  `tests/e2e/scratch-cloud-delete-restore-cloud104.spec.ts` 等与本任务无关文件，未计为通过。
- `npx eslint` 改动文件：0 error；`local-practice-portfolio.tsx` 有 1 条既有
  `react-hooks/exhaustive-deps` warning。

## 截图

- `G3-U3-L02-basic-desktop-passed.png`：基础题真实判定通过。
- `G3-U3-L04-advanced-desktop-passed.png`：进阶题真实判定通过。
- `G3-U3-L02-creative-desktop.png`：创作题已保存为独立作品。
- `G3-U3-L02-desktop.png` / `-tablet.png` / `-phone.png`：三断点对比。

## 共享能力改动（向后兼容）

- `scratch-course-editor.tsx`：新增可选 `practice`、`onSaved`、`onPassed`；
  未传时保持课堂原行为。
- `course-project-store.ts`：新增 `removeCourseProject(owner, lessonId)`。
- `local-practice-portfolio.tsx`：删除 Scratch 练习作品时同时清理归档，课堂草稿不动。
- 17 个 G3 课程文件仅把课程数据拆到同目录 `*.course.ts`（纯数据，避免 RSC
  客户端引用），judge 与组件行为不变。

## 未完成 / 限制

- G3-U4 不在本任务基线 `db23c984` 中（#603 已合并到 main，但堆叠基线尚未更新）；
  本批不复制其引擎或课程，待 #611 基线更新后补齐，属于已记录的依赖缺口。
- 独立审核未进行；PR CI 结果以创建后的真实运行记录为准，未用 queued / pending 冒充通过。
- 未修改 workflow、部署、正式发布状态；未自行合并、部署或关账。
