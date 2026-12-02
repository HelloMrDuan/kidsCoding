# OPS-063 G2 课后练习验收证据（G2-U1 首批）

日期：2026-12-02
分支：`codex/post-practice-g2`
基底：`codex/post-practice-g0` head `db23c984`（PR #611，练习基础设施）
课程依赖：main 上已合并的 G2-U1 六节 Scratch VM 课程（含 #596 的 G2-U4 真实 Scratch GUI 能力；本批未改课程）
环境：Windows 11、Node 20.17.0（dev/E2E）、Node 22.22.3（Vitest）、真实 Chrome（Playwright `channel=chrome`）、dev server `127.0.0.1:3502`。

## 覆盖范围

- G2-U1 六课 × 3 题 = 18 道练习
- 基础：复用课堂真实 `practiceB` 任务，换目标/参数由孩子自己估（如小鸟回窝、风车 90°、气球飘到彩带）
- 进阶：复用课堂真实 `debug` 任务，修一个由 VM 结果暴露的错误（舞台移动 no-op、声音重复、面向反了、广播名不匹配、抢话）
- 创作：复用课堂真实 `create` 任务，孩子自定台词/位置/节奏并导出 `.sb3`
- 单元项目：G2-U1「我的第一场 Scratch 小剧场」，复用 L06 真实创作任务做客观验收，审美与同伴反馈保持开放
- 复用：真实 Scratch VM（scratch-vm 5.0.300 iframe）、`ScratchG2Lab`、课程 `.sb3.b64` 样本、真实任务判定、IndexedDB `.sb3` 草稿、练习独立 localStorage 信封、作品中心
- 未重建编辑器、VM、课程数据或判定；未复制未合并课程

## 数据与隔离

- 练习草稿：`kids-post-practice-v1:<owner>:G2-U1-L01_basic|advanced|creative`
- 真实 `.sb3`：现有 `kidscoding-scratch-g2-v1` IndexedDB，键为 `G2-U1-L01-basic|advanced|creative|project`
- 课堂草稿 `kidscoding-draft:` 与本批无交集；E2E 断言只出现练习键
- 创作目标/作品名写入练习信封；作品中心卡片可重新打开对应练习并恢复目标

## 自动化测试

```bash
cd apps/web
npx vitest run src/features/practice src/features/scratch-g2/scratch-g2-draft.test.ts
# 5 files / 27 tests passed
```

覆盖：六课三题齐全；每题都指向真实存在的课堂任务；starter 不是 Blockly 答案；三层提示；项目映射；练习信封与 `.sb3` 草稿键隔离；拒绝越界 archiveKey。

```bash
cd apps/web
PRACTICE_E2E_BASE=http://127.0.0.1:3502 npx playwright test \
  tests/e2e/ops-063-post-practice-g2.spec.ts \
  --config=playwright.practice.config.ts --project=desktop --reporter=line
# 22 passed (1.1m)
```

覆盖：

- L01 基础：starter 真实未通过 → 改小鸟 x/y → 应用 → 绿旗 → VM 坐标 110/60 → 任务真实通过 → 自动保存 → 刷新恢复 → 再跑通过
- L01 进阶：舞台移动由 VM 报告 no-op → `debug` 任务真实通过 → 练习通过；三层提示逐层展开
- L01 创作：自写台词 → VM 气泡验证 → `create` 任务真实通过 → 作品名保存 → 作品中心重开 → 目标与作品名恢复 → 再跑通过
- 单元项目：真实 VM 加载、独立草稿、无横向溢出
- L02–L06 × 基础/进阶/创作：每页真实 VM 加载成功，映射任务初始为 false（不预置答案），提示默认收起，无横向溢出
- 三断点 1440×900 / 768×1024 / 375×812 无横向溢出（`scrollWidth - innerWidth <= 1`）

## 截图

| 文件 | 内容 |
| --- | --- |
| `G2-U1-L01-basic-desktop-passed.png` | 基础：小鸟真实落在鸟窝并通过 |
| `G2-U1-L01-advanced-desktop-passed.png` | 进阶：舞台 no-op 后修复通过 |
| `G2-U1-L01-creative-desktop-passed.png` | 创作：自写台词通过 |
| `G2-U1-L01-desktop.png` / `-tablet.png` / `-phone.png` | 三断点 |

## 未覆盖与后续依赖（如实记录）

- G2-U2、G2-U3：课程与实验台已在 main，同一 `ScratchG2Lab` 可继续按相同映射补齐；本批先完成 U1 全量并验证运行/保存/恢复链路，未冒充全 G2 完成
- G2-U4：真实官方 Scratch GUI 课程（#596）已有三关与真实 VM 判定；课后练习需要独立的官方 GUI 练习适配与独立草稿键，属于共享能力最小扩展，当前未在本批实现
- 本批未修改 workflow、部署或正式发布状态；未自行合并

## 说明

- 练习页顶部沿用练习中心的基础/进阶/创作切换；下方真实实验台只保留一个练习目标，课堂预测已隐藏。
- lint：本批改动/新增文件 0 错误；tsc 过滤本批改动文件 0 错误。
- 本批不把审美、同伴反馈或正式课程完成写成机器结论。
