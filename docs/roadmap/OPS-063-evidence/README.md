# OPS-063 G0 课后练习验收证据

日期：2026-12-02（G0-U4 补齐：2026-12-03）
分支：`codex/post-practice-g0`
基底：`origin/main d44c0f8b`（含 #604 G0-U4、#530 G1-U1-L02、#605 G1 故事引擎）
环境：Windows 11、Node 20.17.0（dev/E2E）、Node 22.22.3（Vitest）、真实 Chrome（Playwright `channel=chrome`）、dev server `http://localhost:3500`、Supabase 测试模式（不连生产）。

## 覆盖范围

- G0-U1：6 节 × 3 题（Grid）
- G0-U2：6 节 × 3 题（Event）
- G0-U3：L01/L02/L03/L05 Grid，L04/L06 Event，各 3 题
- G0-U4：6 节 × 3 题（Grid 条件引擎：桥、松果、信号灯、水坑、钥匙门、重复毕业冒险）
- 合计 24 节 / 72 题（基础、进阶、创作各 24）
- 单元项目：G0-U1 森林邮局、G0-U2 森林见面会、G0-U3 花园循环、G0-U4 我的森林毕业冒险
- G0-U4 直接复用已合并课堂条件积木、`runGridProgram` 条件分支与现有 Grid 练习适配器，只换关卡参数、练习目标与提示

## 数据与真实引擎测试

```bash
cd apps/web
npx vitest run src/features/practice
```

结果：`Test Files 4 passed (4)`、`Tests 21 passed (21)`。逐条用 `runGridProgram` / `checkEventGoal` 验证所有解、反例失败码、目标选择与 starter 不含完整答案；G0-U4 的桥、松果、信号灯、水坑、钥匙门六课全部按孩子实际看到的关卡逐条运行。

## 真实浏览器测试

```bash
cd apps/web
PRACTICE_E2E_BASE=http://localhost:3500 npx playwright test \
  tests/e2e/ops-063-post-practice-g0.spec.ts \
  tests/e2e/ops-063-post-practice-g0-expanded.spec.ts \
  tests/e2e/ops-063-post-practice-g0-u4.spec.ts \
  --project=desktop --reporter=line
```

结果：`23 passed (4.7m)`。覆盖：

- 基础题真实运行通过、三层提示逐条展开、保存后刷新恢复、独立存储键
- 进阶题 starter 真实失败（如 `fell_in_water`）→ 修复后通过
- 创作题自选目标、保存作品标题、作品中心重新打开并回到创作页
- 事件练习按角色编辑脚本、切换角色、真实 `nothing_happened` 失败后修复
- 网格/事件循环（repeat 工具按钮）真实通过
- 围栏边界 `wrong_route` 失败、修复、停止隐藏通过态、重跑再通过
- 三个单元项目 starter 真实失败、完整解真实通过（G0-U1/U2/U3）
- G0-U4 基础过桥：starter 真实 `not_at_goal` → 补拉桥与移动后通过、保存刷新恢复；草稿只写 `kids-post-practice-v1:`，不写课程草稿键
- G0-U4 进阶钥匙门：starter 真实 `not_at_goal` → 捡钥匙、开门、走到小鸟后通过
- G0-U4 创作：自选「桥后第 2 格」，保存作品、作品中心重新打开并恢复
- G0-U4 单元项目：starter 真实失败 → 重复 4 次「前进、捡松果、前进两次」真实通过
- G0-U4 桌面 1440×900 / 平板 768×1024 / 手机 375×812 三断点无横向溢出
- 桌面 1440×900 / 平板 768×1024 / 手机 375×812 三断点无横向溢出（`scrollWidth - innerWidth <= 1`）

另外在新会话中复核了当前页面无 hydration 报错：全新上下文打开 G0-U2-L06 创作页，console hydration error 数量为 0。

## 截图

| 文件 | 内容 |
| --- | --- |
| `G0-U1-L01-basic-desktop-passed.png` | U1 基础：真实运行通过 |
| `G0-U1-L01-advanced-desktop-passed.png` | U1 进阶：修复后通过 |
| `G0-U1-L01-creative-desktop-passed.png` | U1 创作：自选目标后通过 |
| `G0-U1-project-desktop-passed.png` | U1 单元项目：真实通过 |
| `G0-U1-L01-desktop.png` / `-tablet.png` / `-phone.png` | U1 三断点 |
| `G0-U2-L01-basic-desktop-passed.png` | U2 事件基础：点角色唤醒 |
| `G0-U2-L06-creative-desktop-passed.png` | U2 事件创作：选嘉宾后通过 |
| `G0-U2-project-desktop-passed.png` | U2 见面会项目 |
| `G0-U2-L06-desktop.png` / `-tablet.png` / `-phone.png` | U2 三断点 |
| `G0-U3-L01-basic-desktop-passed.png` | U3 网格循环 |
| `G0-U3-L04-creative-desktop-passed.png` | U3 事件循环：双萤火虫 |
| `G0-U3-L05-advanced-desktop-passed.png` | U3 围栏边界修复后通过 |
| `G0-U3-project-desktop-passed.png` | U3 花园循环项目 |
| `G0-U4-L01-basic-desktop-passed.png` | U4 基础：真实失败后补桥通过 |
| `G0-U4-L05-advanced-desktop-passed.png` | U4 进阶：钥匙开门救小鸟 |
| `G0-U4-L01-creative-desktop-passed.png` | U4 创作：自选树屋距离后通过 |
| `G0-U4-project-desktop-passed.png` | U4 森林毕业冒险项目 |
| `G0-U4-L01-desktop.png` / `-tablet.png` / `-phone.png` | U4 三断点 |

## 说明

- 练习草稿键为 `kids-post-practice-v1:<owner>:<exerciseId>`，与课程草稿、课程进度、星星/卡片分开；测试确认未写入 `kidscoding-draft:` 课程草稿键。
- 练习完成只写练习草稿的 `passed`，不写正式课程完成，不锁下一课。
- 作品复用既有作品中心卡片与「继续编辑」入口；不同 owner 使用不同前缀。
- lint：改动/新增文件 0 错误；`local-practice-portfolio.tsx:73` 为改动前既有 `react-hooks/exhaustive-deps` 警告，本批未扩大。
- tsc：过滤本批改动文件 0 错误。
