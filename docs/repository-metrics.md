# 项目数据口径 · Repository Metrics

核验日期 / Verified on: **2026-12-14 (Asia/Shanghai)**. Source revision / 数据基线: [`6534bf4f` on main](https://github.com/HelloMrDuan/kidsCoding/commit/6534bf4f2b86850df3dbad1d5e8f0c7ab1c3adcb).

| Metric / 指标 | Result / 结果 | Source and method / 来源与口径 |
| --- | --- | --- |
| Curriculum / 课程设计 | 18 tracks, 72 units, 432 lessons | Count the nested `tracks`, `units`, and `lessons` arrays in the [catalog at the source revision](https://github.com/HelloMrDuan/kidsCoding/blob/6534bf4f2b86850df3dbad1d5e8f0c7ab1c3adcb/apps/web/src/content/curriculum/full-catalog-v1.json). All 432 catalog statuses are `outline_not_playable` in the [lesson register](https://github.com/HelloMrDuan/kidsCoding/blob/6534bf4f2b86850df3dbad1d5e8f0c7ab1c3adcb/docs/roadmap/lesson-task-register.json). Individual preview routes and engineering evidence are tracked separately. |
| Vitest / 单元及组件测试 | 394 test files, 4,186 cases: 4,184 passed, 2 expected failures | Executed test summary under “Run unit tests (vitest)” in the [main test job](https://github.com/HelloMrDuan/kidsCoding/actions/runs/49064854252/job/150924762743). |
| Chrome E2E / 端到端 | Mobile: 43 passed, 2 skipped. Desktop: 40 passed, 5 skipped. | Executed Playwright totals from the [Blockly gate job](https://github.com/HelloMrDuan/kidsCoding/actions/runs/49064854252/job/150924762746). This is the Blockly gate subset, counted per browser project. |
| Pull requests / PR | 635 total, 436 merged | GitHub Search API `total_count`, with `incomplete_results: false`, using the [all PRs](https://github.com/HelloMrDuan/kidsCoding/pulls?q=is%3Apr) and [merged PRs](https://github.com/HelloMrDuan/kidsCoding/pulls?q=is%3Apr+is%3Amerged) queries. Counts are a snapshot taken before the documentation PR. |

数字仅引用一个确定的 main CI 运行，且分别列出预期失败和跳过。通过的工程测试与课程的人工教研、试学和发布各有独立记录。

The test figures describe one main CI run and keep skipped cases and expected failures visible. Teaching review, learner trials, and publication have separate evidence requirements.
