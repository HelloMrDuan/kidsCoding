# KidsCoding 逐任务交付记录（追加式日志）

> 每次**完成一个**任务就增加一条，旧记录不可悄悄改写。此文件与 JSON 任务状态互相印证；PR/CI 链接、真实代码与审核结果才是完成证据。
>
> 本次新增追踪制度对应 `OPS-001`，PR #25 已合并 main 且原7项课程CI和新增task-ledger均成功，**本文件已追加 completed 记录**。该记录更新本身属于 OPS-001 的完工收尾，而不是开始新的功能任务。

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-11 | OPS-001 | 建立产品任务和432逐课总账、单任务制度、GitHub校验（待PR验收） | [#25](https://github.com/HelloMrDuan/kidsCoding/pull/25) | 待填 | 待填 | in_review；PR CI与合并后main CI待验收 |
| 2026-10-11 | OPS-001 | **交付完成**：61条产品任务、432条逐课任务、一次一任务规则；PR CI 8/8、main CI 8/8 通过（其中课程7项+追踪1项） | [#25](https://github.com/HelloMrDuan/kidsCoding/pull/25) | `1dd292d9d0abe780ffdf8e12ff6b798fd110a133` | [课程主CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38101243423) / [追踪主CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38101243415) | **completed**；下一项 OPS-002，432课仍全部todo |

## 每次完成后的记录模板
```markdown
| YYYY-MM-DD | TASK-ID | 真正实现的功能/课程/页面与正反验收摘要 | https://github.com/.../pull/N | full SHA | https://github.com/.../actions/runs/N | completed；剩余缺口/下一个Task-ID |
```
- 若验收不通过：状态改为 blocked/in_review，写出原因、需要的权限或日志、下次复验标准，不填写不存在的SHA或假CI。

## Hark A 图形化启蒙与故事编程课程记录（G0 / G1 / M0 / D0 / S0 / R0）

> 逐课追加；放在独立小节，避免与文件末尾其他代理的并行追加冲突。

| 日期 | Task-ID | 工作范围 | PR | 证据与剩余边界 | 状态 |
|---|---|---|---|---|---|
| 2026-10-27 | G0-U1-L01 | 小狐狸认识按钮正式候选课程 5 关：错误实验（缺“开始时”须先真跑故障，预测/预期 vs 实际）、引导、练习A边界、练习B调试、创意改造（自选目标、换目标旧完成失效）；三层提示、复盘卡、作品“我的出发卡”保存/刷新恢复/回放、草稿防伪过滤；原创树屋 SVG 已登记授权 | [#161](https://github.com/HelloMrDuan/kidsCoding/pull/161) | PR CI 16 success + 2 skipped（首轮 scratch-touch-browser 被取消，重新触发后通过）；合并 ddb9bc7；main CI：curriculum 40481206300、task-ledger 40481206295、deploy 40481206343 全 success（27 个作业）；grid-lab E2E 在 CI 真浏览器分片通过；三断点截图见 docs/roadmap/evidence/G0-U1-L01/；AI 参考教研 85/100（实现者自评，非独立）；关账 PR 先后因 main 上并行台账/日志追加冲突重开（#164、#166、#171），内容不变；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-27 | G0-U1-L02 | 给森林邮差指路正式候选课程 5 关：错误实验（蘑菇屋在上却用“向下×2”，须先真跑出走出地图，预想 vs 实际）、引导拐弯（3 种正解）、练习A绕开小河、练习B修掉河路线、创意改造“信送给谁”（4 位小伙伴位置，BFS 证明干地可达、换人旧通过作废）；复盘卡、作品“我的送信路线卡”保存/恢复/回放；原创邮局四向路牌 SVG 已登记授权 | [#172](https://github.com/HelloMrDuan/kidsCoding/pull/172) | PR CI 16 success + 2 skipped；合并 9f62a8a；main CI：curriculum 40490711889（15 作业）、task-ledger 40490711911 全 success；deploy 40490711890 的 test 作业失败于既有用例 playable-stage-feedback.test.tsx:67（say-too-early 回调断言竞态，非本课代码；同树 PR CI 通过，本地 3/3 通过），未重跑（无 Actions 写权限），建议另立任务修该竞态；grid-lab E2E 在 CI 真浏览器分片通过；三断点截图 docs/roadmap/evidence/G0-U1-L02/；AI 参考教研 85/100（实现者自评，非独立）；关账 PR #177 首轮 scratch-touch-browser 被取消（docs-only，无关），重推触发；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-27 | G0-U1-L03 | 数一数刚好走三步正式候选课程 5 关：错误实验（只接 2 块停在蘑菇屋前一格，须先真跑，预想 vs 实际，补 1 块即过）、引导五步、练习A脸朝左反方向数格子、练习B撤回多走的一块、创意改造（小狐狸站中间，蘑菇屋放左边或右边 4 个位置，单元测试证明正好步数通过、少一块多一块都失败）；复盘卡、作品“我的数数卡”保存/恢复/回放；原创松鼠数数牌 SVG 已登记授权 | [#178](https://github.com/HelloMrDuan/kidsCoding/pull/178) | PR CI 16 success + 2 skipped；合并 8d174d5；main CI：deploy 40497113970（8 作业）、task-ledger 40497114057 全 success；8d174d5 的 curriculum 40497114016 在 11 个作业成功后被下一次 main 推送取消（4 个作业 cancelled），紧接的 99f1aab（含本课代码）curriculum 40497398300 的 15 个作业全 success；grid-lab E2E 在 CI 真浏览器分片通过；三断点截图 docs/roadmap/evidence/G0-U1-L03/；AI 参考教研 85/100（实现者自评，非独立）；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-27 | G0-U1-L04 | 转个弯绕开大石头正式候选课程 5 关（只用向前走/向左转/向右转）：错误实验（只有“向左转”，须先真跑看到原地转身没走，预想 vs 实际）、引导绕石头、练习A从小桥过河、练习B修转反的两次弯、创意改造“绕到哪位朋友家”（单元测试在格子+朝向上 BFS 证明 4 个目标可达、每条路线至少转一次、只到自己的目标）；复盘卡、作品“我的转弯路线卡”保存/恢复/回放；原创转弯牌 SVG 已登记授权；EDU-105 朗读用例改用 L05 | [#179](https://github.com/HelloMrDuan/kidsCoding/pull/179) | PR CI 16 success + 2 skipped；合并 1e26cfc；main CI：curriculum 40501306032（15 作业）、deploy 40501306055（8 作业）、task-ledger 40501306191 全 success；三断点截图 docs/roadmap/evidence/G0-U1-L04/；AI 参考教研 85/100（实现者自评，非独立）；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-27 | G0-U1-L05 | 先拿钥匙再开门正式候选课程 5 关：错误实验（一直向右冲向锁着的门，须先真跑，预想 vs 实际）、引导钥匙不在路上、练习A绕远路拿钥匙、练习B修忘捡钥匙、创意改造“门后住着谁”（单元测试在格子+钥匙+门状态上 BFS：去掉捡钥匙或对调顺序都失败）；复盘卡、作品“我的开门卡”；原创钥匙挂钩牌 SVG 已登记授权；顺带修复故事化创意选项在 768 宽被截断（改一行 2 个）；EDU-105 朗读用例改为从 L05 第 2 关验证 | [#182](https://github.com/HelloMrDuan/kidsCoding/pull/182) | PR CI 16 success + 2 skipped（中途 e2e-blockly 移动端一次偶发失败、两次 GitHub 取消，均重推后通过；本地同名单移动端 38 项通过）；合并 cdc7fe2；main CI：cdc7fe2 的 deploy 40510122851 失败于既有偶发用例 playable-stage-feedback.test.tsx:67（say-too-early，非本课代码），curriculum 40510122718 在 scratch-touch-browser 超过 10 分钟（安装 Chrome 依赖）后 4 个作业被取消；紧接的 ccd17f3（含本课代码）deploy 40515497609（8 作业）与 task-ledger 40515497659 全 success，curriculum 40515497729 同样因 scratch-touch-browser 超时 4 个作业被取消；无 Actions 写权限无法重跑，建议另立任务处理这两个 CI 稳定性问题；三断点截图 docs/roadmap/evidence/G0-U1-L05/；AI 参考教研 85/100（实现者自评，非独立）；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-27 | G0-U1-L06 | 做一张森林寻路卡（单元作品）正式候选课程 5 关：错误实验（积木都对、顺序错一块，须先真跑，预想 vs 实际）、热身石头和小河、练习A大地图、练习B修少了捡钥匙的寻路卡、单元作品“给门后新伙伴做寻路卡”（从练习 A 移到创意关，须自选目标；单元测试 BFS：去掉捡钥匙失败、任一路线只到自己的目标）；复盘卡；原创向导地图 SVG 已登记授权；G0-U1 六课全部完成同一正式课程结构 | [#183](https://github.com/HelloMrDuan/kidsCoding/pull/183) | PR CI 13 项全绿（无取消）；合并 ccd17f3；main CI：ccd17f3 的 deploy 40515497609（8 作业）与 task-ledger 40515497659 全 success，curriculum 40515497729 因 scratch-touch-browser 超过 10 分钟 4 个作业被取消；紧接的 6e0eab9（含本课代码）curriculum 40519905608 的 15 个作业全 success（含跑 grid-lab 的真浏览器分片）；三断点截图 docs/roadmap/evidence/G0-U1-L06/；AI 参考教研 85/100（实现者自评，非独立）；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-28 | G0-U2-L01 | 点击叫醒小狐狸正式候选课程 5 关，并带来 G0-U2 共用事件舞台引擎（when_start / when_clicked / when_bell，每个角色一段脚本，铃铛广播，13 类真实判定；登记 message_event）：错误实验（“开始时”放在动作下面，须先真跑，预想 vs 实际）、引导先醒再打招呼、练习A点一下才醒、练习B修好被开始旗吵醒的小兔子、创意改造自选叫醒朋友；复盘卡、作品“我的叫醒卡”本机保存与真实回放、原创林间空地场景 SVG 已登记授权；修复 375 截图发现的舞台坐标缺陷（角色被画到舞台外压住按钮）并加单测与 E2E 边界断言 | [#190](https://github.com/HelloMrDuan/kidsCoding/pull/190) | 合并 23b72fb；PR CI 16 项成功；main deploy 40634562214、curriculum 40634562184、task-tracking 40634562181 全绿；本地 Vitest 145 files / 896 tests、grid-lab 桌面 8/8；三断点截图 docs/roadmap/evidence/G0-U2-L01/；AI 参考教研 83/100（实现者自评，非独立）；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-28 | G0-U2-L02 | 开始旗帜响起正式候选课程 5 关（开始事件与表演顺序），复用 G0-U2-L01 事件舞台引擎：错误实验（“升起彩旗”排在开幕词上面，须先真跑看到彩旗先升起，预想 vs 实际）、引导按开始旗开幕（点角色舞台不变）、练习A主持人开始旗+小鸟被点击才上台、练习B修好两个“开始时”在抢、创意改造自选主持人；复盘卡、作品“我的开幕式节目单”本机保存与真实回放、原创开幕舞台 SVG（彩旗随积木升起）已登记授权；截图发现创意关气泡压住小鸟，改为三位站一排 | [#192](https://github.com/HelloMrDuan/kidsCoding/pull/192) | 合并 7bc5167；PR CI 16 项成功；main deploy 40639465094、curriculum 40639465046、task-tracking 40639465110 全绿；本地 Vitest 145 files / 907 tests、grid-lab 桌面 9/9；三断点截图 docs/roadmap/evidence/G0-U2-L02/；AI 参考教研 83/100（实现者自评，非独立）；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-28 | G0-U2-L03 | 兔子收到消息正式候选课程 5 关（消息触发与角色响应），首次在课堂使用事件引擎铃铛广播：错误实验（发送者/接收者事件弄反，须先真跑看到点松鼠什么都没发生）、引导松鼠摇铃小兔子惊喜、练习A一个铃铛两位朋友（听的人再摇铃判 loop）、练习B还没摇铃就惊喜、创意改造自选收信朋友；复盘卡、作品“我的铃铛传话卡”本机保存与真实回放、原创铃铛树 SVG 与内联松鼠角色已登记授权；作品卡“听到铃铛时”补事件色 | [#200](https://github.com/HelloMrDuan/kidsCoding/pull/200)（替代冲突的 #197） | 合并 c52671a；合并时 PR CI 15 成功/2 跳过/1 仍在运行（轮询脚本缺陷，已修复），该作业所在 run 40646190992 随后全部成功；main deploy 40648231924、curriculum 40648232001、task-tracking 40648231926 全绿；本地 Vitest 145 files / 914 tests、grid-lab 桌面 10/10；三断点截图 docs/roadmap/evidence/G0-U2-L03/；AI 参考教研 83/100（实现者自评，非独立）；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-28 | G0-U2-L04 | 切换两位朋友正式候选课程 5 关（角色身份与多事件）：错误实验（没切换角色，积木拼到小鸟名下，须先真跑看到小鸟抢先上台）、引导小狐狸先登台、练习A两次登台（开始旗+点小鸟）、练习B两段积木都没触发（缺事件+等没人摇的铃铛）、创意改造自选第二个节目；复盘卡、作品“我的小剧场节目单”本机保存与真实回放、原创森林小剧场 SVG 已登记授权；事件引擎新增角色 id frog | [#206](https://github.com/HelloMrDuan/kidsCoding/pull/206) | 合并 cd1cdd8；PR CI 首轮 deploy 的 bind-account-form.test.tsx:53、二轮 scratch-real-vm-browser-part2 失败（与本课无关），内容不变重跑后 16 成功/2 跳过；main deploy 40656279623、task-tracking 40656279577 全绿，curriculum 40656279390 的 scratch-real-vm-browser-part2 失败（第 2 分片不含 grid-lab；main 29d09d9、5bf36cd 已先出现同样失败）；本地 Vitest 145 files / 925 tests、grid-lab 桌面 11/11；三断点截图 docs/roadmap/evidence/G0-U2-L04/；AI 参考教研 83/100（实现者自评，非独立）；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-28 | G0-U2-L05 | 点击苹果让它落下正式候选课程 5 关（点击事件与对象识别）：错误实验（“被点击时 → 掉到地上”拼在苹果树名下，须先真跑看到点苹果不动）、引导只有点苹果才落（点树/点小狐狸/开始旗都不落）、练习A苹果落下摇铃小兔子惊喜、练习B点小狐狸苹果也掉（两处都修）、创意改造自选惊喜的朋友；复盘卡、作品“我的苹果惊喜卡”本机保存与真实回放、原创苹果园 SVG 与可点击苹果树/苹果已登记授权；事件引擎新增角色 id tree 与绘图字段 size/fallY | [#212](https://github.com/HelloMrDuan/kidsCoding/pull/212) | 合并 968043e；PR CI 首轮 16 成功/2 跳过；main curriculum 40665883146（15 作业，含 grid-lab）与 task-tracking 40665883098 全绿，deploy 40665883099 的 test 作业失败于既有偶发 bind-account-form.test.tsx:53（非本课文件）；本地 Vitest 145 files / 936 tests、rebase 后 grid-lab 桌面 12/12；三断点截图 docs/roadmap/evidence/G0-U2-L05/；AI 参考教研 83/100（实现者自评，非独立）；无独立人工复核、无儿童试学 | in_review（待独立人工教研） |
| 2026-10-28 | G0-U2-L06 | 森林伙伴见面会单元作品正式候选课程 5 关（事件、角色配合与作品编排），一个作品综合开始旗、点角色、铃铛消息：错误实验（三位都接“开始时”，须先真跑看到一起乱动）、引导开场与观众互动、练习A铃声请来小鸟（听铃又摇铃判 loop）、练习B只测了开始旗漏掉摇铃、单元作品自选嘉宾；复盘卡、作品“我的森林见面会”本机保存与真实回放、原创见面会舞台 SVG 已登记授权；修复舞台气泡重叠（惊喜+摇铃合并、铃声提示上移） | [#215](https://github.com/HelloMrDuan/kidsCoding/pull/215) | 合并 943cb73；PR CI 首轮 16 成功/2 跳过；main curriculum 40673883043（15 作业，含 grid-lab）与 task-tracking 40673882967 全绿，deploy 40673882990 的 e2e-blockly (mobile gate) 失败（不含本课页面，PR 上同作业通过）；本地 Vitest 144 files / 943 tests、grid-lab 桌面 13/13；三断点截图 docs/roadmap/evidence/G0-U2-L06/；AI 参考教研 83/100（实现者自评，非独立）；无独立人工复核、无儿童试学。G0-U2 六课至此全部合并 | in_review（待独立人工教研） |
| 2026-10-29 | AUD-101 | Hark A 负责 6 条路线 144 节全量审定（G0/G1/M0/D0/S0/R0）：docs/curriculum-audit/hark-a/ 逐课 12 项检查 JSON + 报告（覆盖矩阵、24 单元递进图、144 节清单、24 处焦点错配、重复清单、八大领域专项、扩展建议、对标来源、整改 PR 计划）+ 一致性单测。结论：144/144 学习成果为模板句；M0/D0/S0/R0 96 节无运行器无详案（P0）；G1 详案能力声明 24 节相同；G0-U1/U2 12 节 AI 参考分 83–85 须整改；P0 65、P1 79。实现者 AI 自审，非独立教研；未改任何课程状态 | [#230](https://github.com/HelloMrDuan/kidsCoding/pull/230) | 合并 `7de41689fe5bb1caea1016061ad5685a41f41a55`；[课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40843974694) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40843974675)；独立人工教研、学习成果写回（按单元 PR）、视觉差异报告仍未完成 | completed |
| 2026-10-29 | SYS-107 | 真循环引擎：program-tree.ts（程序树、展开执行带顶层序号与 rounds、两层嵌套上限、空循环与 80 步上限、草稿防伪解析）；新积木 repeat_times（C 形，TIMES 2/3/4/5/6/8 + DO 口）；快照递归收集 times/body、恢复递归重建；restore-block-sequence 递归过滤；网格引擎展开执行与 empty_repeat / too_deep。不改课程内容与旧 repeat_twice；事件引擎循环随 G0-U3-L04 另做 | [#237](https://github.com/HelloMrDuan/kidsCoding/pull/237) | 合并 `6897f5145507bb2b3e5c8d199e264d8e44f61714`；[课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40846202124) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40846202117)；点按钮把积木放进重复口的交互随 G0-U3-L01 交付 | completed |
| 2026-10-30 | G0-U3-L01 | 蘑菇小路的规律正式候选课程 5 关（G0-U3 首课，SYS-107 真循环）：错误实验（重复 2 次只印 4 个脚印，只改次数修好）→ 找最小单元 → 重复四对 → 修颜色颠倒的循环体 → 自选节奏作品“我的节奏小路”；网格引擎新增 stamp_red/stamp_blue 与 footprints 规律判定（wrong_pattern/pattern_short/stamp_twice），登记 finite_repeat、pattern_stamp；积木区“重复几次？/放到重复里面·后面”；原创场景 mushroom-path.svg。AI 参考分 85（非独立） | [#246](https://github.com/HelloMrDuan/kidsCoding/pull/246) | 合并 `464d5b4677b6679eb63ade71217a1508c47de562`；[课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40858603060) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40858603240)（部署工作流被后续提交并发取消）；独立教研与儿童试学未完成 | in_review |

## EDU-101 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-11 | EDU-101 | 本地实施第10课双角色独立坐标/动作、真Blockly目标验证、漏切换错误练习与修复、预测复盘、可修改本机作品；集中验收证据见 evidence/EDU-101 | 待正式PR创建后回填 | 待合并 | 待main验收 | in_progress；仅本任务，第11/12课仍todo；不宣称人工教研或生产发布完成 |
| 2026-10-11 | EDU-101 | 功能集中提交，121单测与30条Chrome、生产构建/lint/台账通过；功能head `af62e13c84888353c816fba104f9e1b4c1d0998a` | [#27](https://github.com/HelloMrDuan/kidsCoding/pull/27) | 待合并 | 待main验收 | in_review；真实PR URL本机记录，CI通过后随同一任务收尾记录PR回填，避免重复功能推送 |
| 2026-10-11 | EDU-101 | PR #27 CI 8/8全绿且mergeable clean，已合并功能 | [#27](https://github.com/HelloMrDuan/kidsCoding/pull/27) | `25e41b482ef33bf53bc4c040cc8a1b5be5e9a5d7` | [课程main检查中](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38104195809) / [台账main通过](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38104195800) | merged_waiting_ci；记录本机待同任务收尾PR回填 |
| 2026-10-11 | EDU-101 | **工程交付完成**：双角色独立坐标/动作、真Blockly结果核验、观察预测/两目标练习/漏切换纠错/分层提示/反思、可修改本机作品；121单测、Chrome30条、PR/main各8/8通过 | [#27](https://github.com/HelloMrDuan/kidsCoding/pull/27) | `25e41b482ef33bf53bc4c040cc8a1b5be5e9a5d7` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38104195809) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38104195800) | **completed**；下项EDU-102小熊对白。人类教研/儿童试学/真实硬件/生产部署未验收；11/12课及432课状态未提前完成 |

## EDU-102 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-11 | EDU-102 | 基于已验收main `c6d893f90c00a8d5939bd7aeb23c9bf7f18d7bd9`领取第11课独立对白、错角色教学、可修改作品与三屏Chrome验收 | 待正式PR | 待合并 | 待main验收 | in_progress；仅本任务，EDU-103保持todo |
| 2026-10-11 | EDU-102 | 本地集中验收：135单测、38实际Chrome、最终生产构建/lint/单任务台账通过；第11课独立对白/错角色修复/可改作品/三屏截图 | 待创建真实PR | 待合并 | 待main验收 | in_progress；人类评分/儿童试学/生产发布未验收，EDU-103未实施 |
| 2026-10-11 | EDU-102 | 一次集中功能提交，135单测/38真实Chrome/生产构建/lint/台账通过，head `a7cde9e456b3cb73cc371e3457328a29703196d0` | [#29](https://github.com/HelloMrDuan/kidsCoding/pull/29) | 待合并 | 待main验收 | in_review；真实URL本机记录，CI通过后随同任务收尾PR回填 |
| 2026-10-11 | EDU-102 | PR #29 CI 8/8全绿、mergeable clean，功能已合并 | [#29](https://github.com/HelloMrDuan/kidsCoding/pull/29) | `1f4b55fa3ec7a87243e954c3bafdccc504fddf24` | [课程main检查中](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38107147501) / [台账main检查](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38107147455) | merged_waiting_ci；记录本机，待同任务收尾PR回填 |
| 2026-10-11 | EDU-102 | **工程交付完成**：小熊独立对白/角色状态、真Blockly结果判定、预测/两目标实操/错角色修复/三层提示/复盘、可改本机作品；135单测、38真实Chrome、PR/main各8/8通过 | [#29](https://github.com/HelloMrDuan/kidsCoding/pull/29) | `1f4b55fa3ec7a87243e954c3bafdccc504fddf24` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38107147501) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38107147455) | **completed**；下项EDU-103毕业作品。人类教研/UX评分、儿童试学/真实硬件/生产发布未验收；432课及EDU-103未提前完成 |
| 2026-10-11 | EDU-103 | 领取第12课真实毕业寻宝：独立100/200步、错误实验、两种方案与作品重开/重复领奖 | 待提交 | 待合并 | 待验收 | in_progress；仅此任务 |
| 2026-10-11 | EDU-103 | 本地集中验收：154单测、48真实Chrome、生产构建/TypeScript、lint及单任务台账通过；12张三屏前后/错误/重开作品证据 | 待创建PR | 待合并 | 待main验收 | in_progress；人类评分/试学/生产发布未验收 |
| 2026-10-11 | EDU-103 | 真实功能PR创建，154单测/48 Chrome/12截图；功能分支一次集中推送 | [#31](https://github.com/HelloMrDuan/kidsCoding/pull/31) | 待合并 | 待验收 | in_review；PR URL本地回填，收尾记录提交 |
| 2026-10-11 | EDU-103 | 功能PR CI 8/8且无阻塞后合并，等待main复核 | [#31](https://github.com/HelloMrDuan/kidsCoding/pull/31) | `a43043b95706f002dc7bb304be72aac6c933d3c7` | 待main验收 | merged_waiting_ci |
| 2026-10-11 | EDU-103 | **工程交付完成**：真实fox100/bear200毕业礼物、重复隔离/两方案/错误修复/可改本机作品/重复领奖；154单测、48 Chrome、12截图、PR/main各8/8全绿 | [#31](https://github.com/HelloMrDuan/kidsCoding/pull/31) | `a43043b95706f002dc7bb304be72aac6c933d3c7` | [课程main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38112165402) / [台账main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38112165401) | **completed**；下项SYS-101。人类质量/试学/实体手机/生产发布未验收 |

## UX-001 设计基线冻结（本任务开发尚未完成）

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-11 | UX-001 | 项目方认可 V2 视觉方向；归档10页可交互HTML、可离线单文件原型、10项原创演示素材及Codex实施规范。没有改动任何业务界面或课程状态 | 本次设计归档PR，创建后见GitHub | 待本次设计归档合并 | 待本次设计归档主CI | in_progress；UX-001 设计tokens代码、对比度测试、三端真实业务截图均未实施，不得标 completed |

| 2026-10-11 | UX-001 | 确认设计 PR #33 合并与 main CI 8/8；开始冻结规则、V2 真实 tokens 和基础 CSS 实施，负责人裁定保留原型文字颜色并记录 AA 缺口 | [设计 #33](https://github.com/HelloMrDuan/kidsCoding/pull/33) | 2ab0687a908af41891794aa45d83d41fea7b434a | [基线 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38129176212) / [台账](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38129176215) | in_progress；全 AA 未满足，不标 completed，不领取 UX-002 |
| 2026-10-11 | UX-001 | 本地真实 V2 tokens/基础 CSS/冻结规则实施；160 单测、52 真 Chrome、33 三屏对照图、生产构建/TypeScript/lint/单任务台账通过 | 待正式 PR | 待合并 | 待 main | in_progress；严格保留冻结色，完整 AA 缺口未关闭，不标 completed，不领取其他任务 |
| 2026-10-11 | UX-001 | 冻结 V2 基础正式 PR；160 单测、52 真 Chrome、33 截图，功能分支一次推送 | [#34](https://github.com/HelloMrDuan/kidsCoding/pull/34) | 待合并 | 待验收 | in_review；完整 AA 未达，不标 completed |
| 2026-10-11 | UX-001 | 功能 PR 8/8 全绿、无阻塞后合并，等待 main 复核 | [#34](https://github.com/HelloMrDuan/kidsCoding/pull/34) | `ee1cddaa63f8baf3db57b873930a3f25461a83ec` | 待 main | merged_waiting_ci；AA 验收缺口仍未关闭 |
| 2026-10-11 | UX-001 | V2 真实 tokens/基础 CSS/永久冻结规则完成；160 单测、52 Chrome、33 截图；PR/main 各8/8成功 | [#34](https://github.com/HelloMrDuan/kidsCoding/pull/34) | `ee1cddaa63f8baf3db57b873930a3f25461a83ec` | [课程 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38132983377) / [台账 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38132982986) | **completed（基础工程）**；按负责人裁定保留原型色并记录 AA 缺口，不宣称全 AA、十页迁移或生产发布；下一项 UX-002 未领取 |

## UX-002 统一按钮状态与错误反馈组件

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-14 | UX-002 | 已领取并开始实现：Button/StatusTag/FeedbackPanel 三组件 + 单元测试 + 真实 Chrome E2E；视觉严格取自原型 .button/.chip/.stage-feedback，未改布局与色板 | 待正式 PR | 待合并 | 待验收 | in_progress；仅此任务，UX-003 保持 todo；PR 创建后回填 in_review |
| 2026-10-14 | UX-002 | 功能 PR 创建：Button/StatusTag/FeedbackPanel 三组件 + 单元测试 + 真实 Chrome E2E；20 单元测试、8 真实 Chrome（UX-002 4 条 + v2-tokens 4 条）、生产构建/lint 通过 | [#36](https://github.com/HelloMrDuan/kidsCoding/pull/36) | 待合并 | 待验收 | in_review；workflow 文件因 App 无 Workflows 权限由负责人网页编辑补齐，内容已验对；未合并，未标 completed |
| 2026-10-14 | UX-002 | **工程交付完成**：Button/StatusTag/FeedbackPanel 三组件 + 单元测试 + 真实 Chrome E2E；20 单测、8 真 Chrome、PR/main 各 8/8 通过；错误 chip 按 chip 模式从冻结 danger 色推导已在 PR 明示 | [#36](https://github.com/HelloMrDuan/kidsCoding/pull/36) | `132aa4f099905c719c88251e15b80a543fdf8909` | [课程 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38533655342) / [台账 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38533659641) | **completed**；业务页面未改接，AA 缺口仍未关闭，不宣称全 AA；下一项 UX-003 未领取 |

## UX-003 统一任务卡、进度与故事组件

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-14 | UX-003 | 已领取并开始实现：StoryDialog 内联故事引导 + LessonCard 地图 .step 节点 + ProgressTrack 课堂进度 + 单元测试 + 真实 Chrome E2E；视觉严格取自 V2 课堂面板，未改布局与色板，未改解锁规则 | 待正式 PR | 待合并 | 待验收 | in_progress；仅此任务；PR 创建后回填 in_review |
| 2026-10-14 | UX-003 | 功能 PR 创建：三个真实 React 组件 + 单元测试 + 真实 Chrome E2E；29 单元测试、11 真实 Chrome（三视口）、生产构建/lint 通过；三张三端截图已入库（提交 8dccede） | [#38](https://github.com/HelloMrDuan/kidsCoding/pull/38) | 待合并 | 待验收 | in_review；PR CI 8/8 全绿、无冲突；未合并，未标 completed |
| 2026-10-15 | UX-003 | **工程交付完成**：StoryDialog 内联故事引导、LessonCard 地图 .step 节点、ProgressTrack 课堂进度（位置与完成数区分）；29 单测、11 真 Chrome、PR/main 各 8/8 通过；三张三端截图已入库并 SHA-256 核对 | [#38](https://github.com/HelloMrDuan/kidsCoding/pull/38) | `d6624b4de3f940fa57d44641661616aea0bb735a` | [课程 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38659599006) / [台账 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38659599021) | **completed**；解锁业务未改，留给 UX-102；5 项 supabase Windows 路径失败为既有遗留，不属本轮修复 |

## UX-101 学习地图四单元分区

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-15 | UX-101 | 已领取并开始实现：左侧四单元列表 + 右侧章节地形图 + 当前单元三节课时节点；复用 map-terrain.svg 与 UX-003 LessonCard；真实课程数据驱动切换 | 待正式 PR | 待合并 | 待验收 | in_progress；仅此任务；PR 创建后回填 in_review |
| 2026-10-15 | UX-101 | 功能 PR 创建：AdventureMap + MapView 真实数据适配 + kc-map-* 样式；15 单测、6 真实 Chrome E2E；workflow 接线与证据图提交由后续提交补齐 | [#40](https://github.com/HelloMrDuan/kidsCoding/pull/40) | 待合并 | 待验收 | in_review；PR CI 8/8 全绿、无冲突；未合并，未标 completed |
| 2026-10-15 | UX-101 | **工程交付完成**：四单元切换、12 节真实链接、真实进度状态、不自动锁定；15 单测、6 真 Chrome、PR/main 各 8/8 通过；六张证据图已入库并逐个 blob SHA 核对；V2 视觉对比已按持续开发授权完成；E2E 抓出的 useState 默认值冻结 bug 已修 | [#40](https://github.com/HelloMrDuan/kidsCoding/pull/40) | `153b22453b20af368ffe2e22153c02395399bfc1` | [课程 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38673730227) / [台账 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38673730285) | **completed**；解锁业务未改，留给 UX-102；5 项 supabase Windows 路径失败为既有遗留，不属本轮修复 |

## UX-102 地图节点与真实进度解锁

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-15 | UX-102 | 已领取并开始实现：真实访问规则 + 权益查询 + locked 优先状态 + 锁关拦截复用 + 权益变化重拉；先核实真实数据来源（12 节全 trial，无锁定节点；无未发布数据来源） | 待正式 PR | 待合并 | 待验收 | in_progress；仅此任务；PR 创建后回填 in_review |
| 2026-10-15 | UX-102 | 功能 PR 创建：useCourseAccess + MapView locked 优先 + AdventureMap/页头 CTA 跳过 locked；7 新增单测、7 真实 Chrome E2E；workflow 接线由负责人在网页编辑器补齐（提交 e7b15fa） | [#42](https://github.com/HelloMrDuan/kidsCoding/pull/42) | 待合并 | 待验收 | in_review；PR CI 8/8 全绿、无冲突；未合并，未标 completed |
| 2026-10-15 | UX-102 | **工程交付完成**：真实规则驱动的 locked/completed/current/available；7 新增单测、22 相关单测、7 真 Chrome、PR/main 各 8/8 通过；CI 产物三张截图已下载核对；真实数据截图与 UX-101 证据图字节相同，零视觉回归 | [#42](https://github.com/HelloMrDuan/kidsCoding/pull/42) | `61ea5c06cce6c60441c9be14b8379d2ad0f4e124` | [课程 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38692383919) / [台账 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38692384158) | **completed**；学员侧无未发布数据来源，地图不伪造未发布节点；锁屏既有文案未改；5 项 supabase Windows 路径失败为既有遗留，不属本轮修复 |

## UX-103 地图曲线连线与重点关卡（方案 A）

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-15 | UX-103 | 已领取并核对 V2 基线：原型连线为直线（非曲线），当前实现已逐字抄入；冻结设计冲突（任务要曲线 vs 原型直线）已提交差异与两方案，等待负责人裁决，未擅自写实现代码 | 待裁决 | 待定 | 待验收 | blocked；等裁决 |
| 2026-10-15 | UX-103 | 负责人裁决：方案 A——按冻结 V2，保留直线连线 + 补回归测试；“曲线连线”不实施，“重点关卡”即原型已有 current 突出，不新发明标记 | 待正式 PR | 待定 | 待验收 | in_progress；零视觉改动 |
| 2026-10-15 | UX-103 | 功能 PR 创建：新增 ux-103.spec.ts（6 E2E：直线几何、12 节点路径、重点突出不遮挡触控）；workflow 接线由负责人在网页编辑器补齐（提交 41a41f1，差异仅 2 行） | [#44](https://github.com/HelloMrDuan/kidsCoding/pull/44) | 待合并 | 待验收 | in_review；等 PR CI |
| 2026-10-15 | UX-103 | **工程交付完成**：PR CI 8/8，真实 Chrome Frozen V2 步骤 30 通过（含新增 6 项）；桌面截图与 UX-101/102 证据图字节相同，零视觉变化 | [#44](https://github.com/HelloMrDuan/kidsCoding/pull/44) | `86dede064902210a91c60d5e66dd5336e08d137c` | [课程 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38700761845) / [台账 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38700761829) | **completed**；曲线连线按裁决不实施，如未来要曲线需另行 V2 设计变更裁决 |

## UX-104 地图桌面平板手机适配（方案 A）

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-15 | UX-104 | 已领取并核对 V2 基线与实测：三端无溢出、返回滚动保持已生效；冻结设计冲突（任务要手机单列 vs 原型手机 3 列）已提交差异与两方案，等待负责人裁决，未擅自写实现代码 | 待裁决 | 待定 | 待验收 | blocked；等裁决 |
| 2026-10-15 | UX-104 | 负责人裁决：方案 A——按冻结 V2，手机保留 3 列 + 补三项回归证明；“手机单列地图”不实施 | 待正式 PR | 待定 | 待验收 | in_progress；零视觉改动 |
| 2026-10-15 | UX-104 | 功能 PR 创建：新增 ux-104.spec.ts（7 E2E：三端无溢出、三端滚动恢复、手机 3 列锁定）；workflow 接线由负责人在网页编辑器补齐（提交 42261d3，差异仅 2 行） | [#46](https://github.com/HelloMrDuan/kidsCoding/pull/46) | 待合并 | 待验收 | in_review；等 PR CI |
| 2026-10-15 | UX-104 | **工程交付完成**：PR CI 8/8，真实 Chrome Frozen V2 步骤 37 通过（含新增 7 项）；三端 main CI 截图已独立复核；CI 中 UX-104 与 UX-101 桌面截图字节不相同（抓取状态不同），不以字节一致作为证据；PR #46 零业务/CSS 改动 | [#46](https://github.com/HelloMrDuan/kidsCoding/pull/46) | `eeab8f99209da2b10f999d7bba7bfd489f34b50d` | [课程 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38709033183) / [台账 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38709033210) | **completed**；手机单列按裁决不实施，如未来要单列需另行 V2 设计变更裁决 |

## UX-105 学习地图真实浏览器视觉回归

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-15 | UX-105 | 已领取并做覆盖审计：空/部分/完成、锁定、奖励幂等、键盘切单元/CTA、手机触控三端均已有真实 spec 覆盖；确认真实缺口为键盘节点激活、Tab 顺序、平板触控、空进度截图，不重复造 spec | 待正式 PR | 待定 | 待验收 | in_progress；零视觉改动 |
| 2026-10-15 | UX-105 | 功能 PR 创建：新增 ux-105.spec.ts（5 E2E：键盘节点激活×2、Tab 顺序、平板触控、空进度截图）；workflow 接线由 ChatGPT 用 GitHub 工具完成（提交 056ca16，差异仅 2 行），无需负责人手动编辑 | [#48](https://github.com/HelloMrDuan/kidsCoding/pull/48) | 待合并 | 待验收 | in_review；等 PR CI |
| 2026-10-15 | UX-105 | **工程交付完成**：PR CI 8/8，真实 Chrome Frozen V2 步骤 42 通过（含新增 5 项）；PR CI 产物空进度截图已下载逐项核对（CI 来源哈希 f3aaf921…，与本地哈希分开记录，不混用）；零业务/CSS 改动 | [#48](https://github.com/HelloMrDuan/kidsCoding/pull/48) | `aa6393ba1c92692bb93cf848f13341c1e402d9cb` | [课程 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38718520283) / [台账 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38718520176) | **completed**；未引入快照基线比对（仓库无已提交基线机制）；台账 scope 旧文件名 learning-map-visual.spec.ts 与实际 ux-105.spec.ts 的差异已在 PR 中说明 |

## UX-201 课堂顶部任务进度与保存状态

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-16 | UX-201 | 已领取并实现：课堂顶部真实状态条（步骤 X / Y + 130px×5px 真实进度条 + 本机/云端保存状态区分）+ 重进恢复上次步骤 + 保存失败真实重试 + 云端失败重试/仅用本机继续；saveLessonDraft 返回 boolean，失败不显示成功；严格保持 V2 冻结课堂布局 | 待正式 PR | 待合并 | 待验收 | in_progress；仅此任务；PR 创建后回填 in_review |
| 2026-10-16 | UX-201 | 功能 PR 创建：状态条 + 保存状态 + 恢复逻辑 + ux-201.spec.ts（5 E2E）；Workflow 接线由 ChatGPT 用 GitHub 工具完成（提交 4832343，差异仅路径触发 + Frozen V2 命令 2 行），此前 403 为 Muse GitHub App 无 Workflows 权限 | [#50](https://github.com/HelloMrDuan/kidsCoding/pull/50) | 待合并 | 待验收 | in_review；首轮 PR CI 7/8，scratch-real-vm-browser duo 失败并含 React #418，未合并，未标 completed |
| 2026-10-16 | UX-201 | **React #418 修复**：根因为 useState 初始化器渲染时读 sessionStorage（恢复步骤 + 保存状态），SSR 渲染第 1 步/未保存，客户端水合渲染不同文本；duo 测试保存后 reload() 触发。修复（远程 a088a4d）：首渲染不读存储，水合后 microtask 恢复，功能未回退；本地 A/B：原始代码有 #418，修复后无 #418；修复后 PR CI 8/8 | [#50](https://github.com/HelloMrDuan/kidsCoding/pull/50) | 待合并 | 待验收 | in_review；PR CI 8/8 全绿、无冲突 |
| 2026-10-16 | UX-201 | **工程交付完成**：PR CI 8/8，真实 Chrome Frozen V2 步骤 47 通过（含新增 5 项）；duo 桌面 34 通过 + 手机端 13 通过；main CI 产物三张 UX-201 三端截图已下载逐张核对（步骤 1/5、20% 蓝条、绿色“已保存到本机”，无溢出；CI 哈希桌面 747233d6…、平板 499a65d6…、手机 ac3f8ecf…，与本地哈希分开记录，不混用） | [#50](https://github.com/HelloMrDuan/kidsCoding/pull/50) | `3ed6fd084d7d27b1c0261c36584156e95c877da4` | [课程 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38863681676) / [台账 main](https://github.com/HelloMrDuan/kidsCoding/actions/runs/38863681655) | **completed**；`Failed to fetch` 已定位为 Blockly 音效 mp3 外部请求在沙箱代理失败（装饰性，不影响保存/同步，CI 无此问题）；5 项 Supabase CLI 单测失败为沙箱既存环境问题，与本任务无关；草稿仍为 sessionStorage，只声称“本机” |

## UX-202 课堂任务舞台积木三域布局

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-17 | UX-202 | **交付完成**：三域布局首版（PR #52）+ 冻结 V2 视觉对齐（紧凑标题行、课时条内进度/保存、扁平任务栏、舞台底部运行/重置）；舞台改用真实卡通插画角色与 SVG 场景（无圆形占位）；Blockly 改为 zelos 圆润卡通积木、分类亮色+图标；vitest 124/124；三尺寸截图经负责人确认 | [#53](https://github.com/HelloMrDuan/kidsCoding/pull/53) | `698a3c8ea144f710b822697190f73fab140cb5f6` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39027595967) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39027595976) | **completed**；首页与全站 V2 外壳另行登记新任务 |

## UX-005 全站冻结V2外壳（左侧导航+顶栏）

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-17 | UX-005 | **交付完成**：全站冻结 V2 外壳（222px 深蓝侧栏 + 76px 顶栏 + 1180/860/600 响应式 + 手机抽屉/底部导航），学习/创作/家长页面共用；首页不在范围；app-shell 单测 3/3、UI+lessons 182/182；三端截图经负责人确认 | [#55](https://github.com/HelloMrDuan/kidsCoding/pull/55) | `ac1d6b0103669fdaab3d8b1e4f87780647528ec7` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39036102104) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39036102073) | **completed**；首页属 UX-601；地图儿童卡通化由 UX-106 完成，课程体系/作品中心等内页样式后续任务 |

## UX-106 学习地图儿童卡通化

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-17 | UX-106 | **交付完成**：学习地图儿童卡通化（卡通头图与小狐狸、单元吉祥物、按单元卡通世界封面、彩色圆形关卡节点+黄色小路）；状态与 testid 不回归；三端截图经负责人确认；儿童受众原则写入 VISUAL-LOCK.md | [#56](https://github.com/HelloMrDuan/kidsCoding/pull/56) | `77a52a649080d9859498de9e7237f9ed1cb4f014` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39037075751) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39037075778) | **completed**；课程体系、作品中心、卡册等内页的儿童卡通化后续逐页登记 |

## UX-601 首页成熟产品级真实体验入口

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | UX-601 | **交付完成**：首页按冻结 V2 学习中心原型逐区实现（标题行、深色主卡+V2 插画、进度环+周打卡、三条插画路径卡、示例作品），纳入全站外壳；CTA 新用户→/onboarding/age、已开始→下一课；数字来自真实进度；三端截图经负责人确认 | [#59](https://github.com/HelloMrDuan/kidsCoding/pull/59) | `fbc8b681450ba477511611aacc61210ff2c5dd03` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39049278801) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39049278748) | **completed**；课程体系、作品中心、卡册等内页后续逐页对齐 V2 |

## UX-501 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | UX-501 | 课程体系页对齐冻结 V2 #page-catalog 并分页分层：路线列表每页 6 张插画路线卡+分页+方向筛选；路线详情页单元标签切换、每次只显示一个单元；手机端一行一条紧凑列表；如实标注 可体验/教案已备/规划中；三端截图无横向溢出，owner 确认 | [#61](https://github.com/HelloMrDuan/kidsCoding/pull/61) | `67fb94042de1354858cb565b5db9fe0b20101f93` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39084344835) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39084344848) | **in_progress**（页面部分已交付）；统一 L0–L5 成熟度数据源未建立（02-PHASED-DELIVERY P1.2） |

## OPS-003 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | OPS-003 | **交付完成**：比对遗留 PR #1 与 main，其舞台/执行器/运行门禁已由 #16 及 EDU-101~103、UX-202 更完整交付；旧分叉直接合并会删约 5.6 万行；决定关闭不移植，证据 evidence/OPS-003/pr1-closure.md；PR #1 已关闭留言，分支保留；owner 确认 | [#63](https://github.com/HelloMrDuan/kidsCoding/pull/63) | `0847cde2598c31ced1366939be95b7b03899822e` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39090066911) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39090066873) | **completed**；下一项 SYS-101 |

## SYS-101 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | SYS-101 | **交付完成**：12 节启蒙课 ↔ G0/G1 目录映射（launch-catalog-mapping.ts + evidence/SYS-101 映射表），逐课标注关系/目录课/共同概念/理由；评审全部为衔接、无替代；保留原 ID 与进度，432 不变，启蒙进度不自动完成目录课；22 项单测通过；owner 确认 | [#65](https://github.com/HelloMrDuan/kidsCoding/pull/65) | `3fc426881e7818be5af22b9d13ad62563d21345d` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39095422817) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39095422805) | **completed**；下一项 SYS-102（L0–L5 统一状态） |

## SYS-102 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | SYS-102 | **交付完成**：`lesson-maturity.ts` 为唯一 L0–L5 成熟度来源（大纲/详案/引擎/实验可试玩/验收/正式发布，逐级 fail-closed）；目录、详情、后台、`/api/curriculum/catalog` 统一读取，`playable` 仅 L5；L3=7 门目录实验课+12 节启蒙课，L4/L5=0；修正目录与详情试玩入口不一致；6 项新测试；三端截图 owner 确认 | [#67](https://github.com/HelloMrDuan/kidsCoding/pull/67) | `05ff515cee53281f1ca465cf90bf9c042f80401c` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39107647945) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39107647931) | **completed**；UX-501 的 L0–L5 依赖已满足 |

## UX-501 完成记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | UX-501 | **交付完成**：V2 #page-catalog 分页分层（#61）+ 真实 L0–L5 状态（SYS-102 #67）：18 路线和每课显示统一成熟度，大纲课无可运行入口，三端无横向溢出 | [#61](https://github.com/HelloMrDuan/kidsCoding/pull/61) / [#67](https://github.com/HelloMrDuan/kidsCoding/pull/67) | `67fb94042de1354858cb565b5db9fe0b20101f93` / `05ff515cee53281f1ca465cf90bf9c042f80401c` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39084344848) / [L0–L5 main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39107647945) | **completed**；课程详情页 V2 改版另排期 |

## UX-301 完成记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | UX-301 | **交付完成**：作品中心按冻结 V2 #page-portfolio 重做；`portfolio-works.ts` 只从真实存档生成作品卡（积木快照 + Python 本机/云端草稿），显示真实课程名、更新时间、积木数、来源（本机/本机+云端/仅云端）；封面为本课场景角色插画或孩子自己的代码，无示例图；无作品显示小狐狸空状态；每页 8 件分页、手机紧凑行；三端截图 owner 确认 | [#70](https://github.com/HelloMrDuan/kidsCoding/pull/70) | `7fb164cb4248c1fbccedea913d7215dd48e49ebd` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39113860472) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39113860452) | **completed**；账号云端暂只覆盖 Python 草稿，积木作品云端同步随账号绑定流程另行处理 |

## SYS-103 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | SYS-103 | 第1～9课 Blockly 关卡按可观察结果评测（触发、步数、场景及切换位置、对白及时机）；参考程序结果即目标，等价解通过、反例失败并给出原因、无法执行不授予完成；130 vitest 通过 | [#72](https://github.com/HelloMrDuan/kidsCoding/pull/72) | `1586e277a56c4523ac52335e2f7a0af7978e7a84` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39117380477) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39117380520) | **completed**；第10～12课沿用双角色坐标判定；下一项 TQ-001 |

## TQ-001 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | TQ-001 | 逐课教学审核表与评分工具：6维度100分（给分必附证据）、9条硬否决（fail/未核即不可候选）、运行证据模板、AI/非独立审核不能认定优质、最多支持 L4；空白模板与填写说明在 docs/roadmap/teaching-reviews/，CI 逐份复查 | [#74](https://github.com/HelloMrDuan/kidsCoding/pull/74) | `e2468f910e8441568f9edcc21f765e8cd8204b8e` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39121854087) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39121854090) | **completed**；未给任何真实课程打分；下一项 TQ-003 |

## TQ-003 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | TQ-003 | 用 TQ-001 审核表复核第10～12课：AI 参考分 79/78/85，九条硬否决均通过；修正第11课错误提示，10～12课提示合并为单一来源并加测试入 CI | [#76](https://github.com/HelloMrDuan/kidsCoding/pull/76) | `95af5b8cdc311d2ccf2b1f8f457efc96650833ee` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39126276497) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39126276515) | **completed**；分数仅 AI 参考，未经人工认证、无儿童试学；三课仍 L3。遗留：双角色补救、自述反思、开放创作、第11课练习A去重 |

## TQ-004 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-18 | TQ-004 | 用 TQ-001 审核表复核 G0-U1-L01～L06：六节都是 L1 详案、不可玩，AI 参考分 33～35，触发两条硬否决；逐课缺陷与恢复计划见 evidence/TQ-004 | [#78](https://github.com/HelloMrDuan/kidsCoding/pull/78) | `f94809318b921d709cb7cba881c40deb52d8f403` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39130429176) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39130429095) | **blocked**；验收不通过。待引擎网格/方向/障碍/开门能力 → 教案重写 → 可玩课堂与单元作品后重新复核 |

## SYS-106 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-19 | SYS-106 | G0 网格寻路引擎：网格移动、四方向与转向、石头/小河/边界碰撞、捡钥匙开门；卡通森林网格舞台；引擎能力登记（direction、path_obstacles 已实现） | [#80](https://github.com/HelloMrDuan/kidsCoding/pull/80) | `928aaba4d90fcd6a1d9d7acc1bd067515b13f7e2` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39176017943) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39176018058) | completed；G0-U1 仍不可玩，下一步按 TQ-001 重写六节教案并接入课堂，再重新复核 TQ-004 |

## EDU-104 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-19 | EDU-104 | G0-U1-L01～L06 按 TQ-001 重写并接入网格引擎：每课 4 关（两关带着做、自己搭、修别人程序），专属诊断、三层提示、正反例；V2 三区课堂、本机保存与刷新重开；L06 单元作品“森林寻路卡”可保存、重开、真实回放；43 项教案测试 + 4 个真实浏览器 E2E | [#82](https://github.com/HelloMrDuan/kidsCoding/pull/82) | `32c86eafaf283db95961c168965ae4922c3c18a5` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39185196960) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39185196982) | completed；成熟度 L3 实验可试玩，不是正式发布；下一步重新执行 TQ-004 |

## TQ-004 重新复核记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-19 | TQ-004 | EDU-104 合并后重新复核 G0-U1-L01～L06：九条硬否决全部 pass；知识递进、两种练习、反例/分层提示、单元作品均有证据；AI 参考分 76～86 | [#84](https://github.com/HelloMrDuan/kidsCoding/pull/84) | `4c17c2fe8b2a9dc30f31a9127dc83f566c4ec391` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39188727805) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39188727586) | completed；仍是 L3 实验可试玩；打磨另立任务：语音朗读、反思收集、L01～L03 提到 80 分以上、儿童试学 |

## EDU-105 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-19 | EDU-105 | G0-U1 打磨：说明/预测/诊断/提示/反思可中文语音朗读；失败时指出第几块积木；每课点选式反思判对错并保存；AI 参考再评 L01 82 / L02 82 / L03 80 / L04 85 / L05 85 / L06 89 | [#86](https://github.com/HelloMrDuan/kidsCoding/pull/86) | `26e4fcd56a0dfbc8ccf97eda4a7f57221bd90135` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39193424664) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39193424454) | completed；仍是 L3 实验可试玩；儿童试学计划待另立任务 |

## SYS-105 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-19 | SYS-105 | 课程内容 schema 门禁：重复 ID、可玩课无运行器/路由/E2E/引擎能力、public 素材无原创或授权登记、关卡缺正反例均让 CI 失败；新增 asset-licenses-v1.json；19 节历史试玩课列为只减不增的正反例欠账 | [#88](https://github.com/HelloMrDuan/kidsCoding/pull/88) | `c6c092a195d7d4c1b26c28df23cc0eefe452fda0` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39197933515) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39197933462) | completed；解除 RELEASE-102、RELEASE-105 阻塞 |

## RELEASE-102 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-19 | RELEASE-102 | 发布七门禁可追溯：每门须证据（仓库文件/本仓库 CI/PR）+审阅人+日期；仓库事实（运行器、E2E、正反例欠账、素材授权）不可被台账覆盖；拒绝 AI/实现者审阅；人审仅负责人且排最后；release-evidence-v1.json 覆盖 25 节试玩课，全部 0/7，L4/L5=0；后台逐课分页门禁卡，三端截图 owner 确认 | [#90](https://github.com/HelloMrDuan/kidsCoding/pull/90) | `15565b8c69c1d0eba118009e014e63ed11b3a9fa` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39210798648) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39210798588) | completed；解除 RELEASE-103 阻塞 |

## TQ-002 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-19 | TQ-002 | 前 9 节 Blockly 课逐课审计（只审计不修复）：9 份审核记录 + 汇总/报告；AI 参考分 27～43 全部退回重做、保持 L3；均无两次不同动手、课内纠错、开放创作，作品仅 3/6/9 课弱；L02、L09 硬否决 rigid-answer；7 组修复建议 | [#93](https://github.com/HelloMrDuan/kidsCoding/pull/93) | `dd7521a777f7626b67335764c220b5796ae5f169` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39221458292) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39221458283) | completed |

## TQ-008 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-19 | TQ-008 | 前 9 课课堂反馈：具体错因、提示 1→2→3、第三层补救按单元路由（含可操作练习）；L02 四句预设对白真实可选、L09 指令与判定一致；窄屏积木自适应缩放、第 4/5 课舞台角色名；正反例单测与 E2E。课程仍 L3 | [#95](https://github.com/HelloMrDuan/kidsCoding/pull/95) | `4f68b1b36936d5a39db70461d6c05aadd64e58cf` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39238711505) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39238711513) | completed |

## TQ-009 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-20 | TQ-009 | 前 9 课积木语义与文案对齐：block-labels 单一来源（“向右走/飞 100 步”“重复：再走/飞 100 步”），第 1～12 课文案引用真实积木名、角色名一致，第 5 课去掉无用“说一句话”，课堂进度改称“关”，舞台显示已走步数、终点角色不重叠；地图返回滚动恢复（ux-104）。课程仍 L3 | [#97](https://github.com/HelloMrDuan/kidsCoding/pull/97) | `96bf91cb93881bfaa6261ebf6f658908e98815fb` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39405396354) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39405396336) | completed |

## TQ-010 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-20 | TQ-010 | 前 9 课每课一个纠错关（TQ-002d）：mistake-steps 单一来源，第 1～9 课各替换一个重复关为“真实错误 → 观察 → 回答 → 修复”关（课程仍 5 关），积木区自动摆好错误程序、可“再摆一次错误程序”；设计内错误运行不显示“哎呀”框、不计入提示升级；重置类按钮（重置、再摆一次错误程序、补救页再排一次/再试一次、格子课回到起点）改用 aria-hidden SVG 图标替换“↺”；正反例单测、组件测试与 L01/L05/L07 纠错关 E2E。课程仍 L3 | [#99](https://github.com/HelloMrDuan/kidsCoding/pull/99) | `3b2dee21a032b69199e1156b31e729d410b7a632` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39429034193) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39429034297) | completed |

## TQ-011 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-21 | TQ-011 | 前 9 课第二项不同练习与去重（TQ-002e）：practice-steps 单一来源，前 9 课每课 4 关：热身、主任务、不同目标的新练习（预测距离/比较顺序/比较开始时与被点击时）、纠错；删除重复关；积木区从顶部完整显示与手机宽度适配；L06 切换场景清气泡、草地独立背景；花园小花可见；正反例单测、组件测试与第二项练习 E2E。课程仍 L3，未经儿童试学 | [#101](https://github.com/HelloMrDuan/kidsCoding/pull/101) | `0e76f5456dca0cb4861cb4a0290e168395a0af62` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39571407684) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39571407732) | completed |

## OPS-006 执行记录

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-10-21 | OPS-006 | 本地 Supabase CLI 路径助手改按目标平台拼路径（win32/posix），三个脚本测试的跨平台期望修正（精确相等断言未放宽）；Linux 受影响文件 13/13、全量 Vitest 661/661（修复前 656/661） | [#102](https://github.com/HelloMrDuan/kidsCoding/pull/102) | `2f26130b0a4b32d6b650fdabb756df3b07a847e1` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39571489646) / [台账main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39571489645) | **completed**；Windows 主机行为不变（宿主恒等于目标）；无遗留 |

## TQ-012 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-21 | TQ-012 | 前 9 课单元作品（TQ-002f）：unit-projects 单一来源，第 1～9 课完成页作品可运行、可本机保存、可重开修改，替换静态预览；第 3/6/9 课孩子可选对白/在哪里说/先后顺序，两种不同方案都判为正确；改动后须重新运行通过才能保存，存储写满如实报错，未完成课堂不能打开作品；快照带所选对白并兼容旧快照；1440 保存区首屏、375 分页且无横向滚动；完成页/完成卡 V2 视觉；单测、组件测试与 unit-project E2E。课程仍 L3，未经儿童试学 | [#108](https://github.com/HelloMrDuan/kidsCoding/pull/108) | `768f29720cef4ae5bf4ac9f01f27dc1e4c53e37a` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39608931445) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39608931176) | completed |

## TQ-013 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-22 | TQ-013 | 儿童隐私与云同步审查（TQ-002g 前半）：privacy-review 数据清单与 PIPL/《儿童个人信息网络保护规定》差距表（AI 整理，非法律意见）；/api/guest 字段白名单、类型校验 400、64 KB 上限 413、写库失败 502，客户端不再上传测评答案；迁移 202610220011 早期表全部启用 RLS、儿童数据本人只读、guest_snapshots 仅 service role、清除历史答案、30 天清理函数（有 pg_cron 时每日调度）；CI 真实 PostgreSQL 16 RLS 脚本；课堂/测评同步处如实告知（--kc-text，对比度 ≥4.5:1）。真实 Supabase 验证留 CLOUD-103，监护人同意/删除留 CLOUD-105；课程仍 L3 | [#110](https://github.com/HelloMrDuan/kidsCoding/pull/110) | `fe79d575a58e9c6f1b660f97bc7853c5b7f34c77` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39723835621) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39723835636) | completed |

## TQ-015 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-22 | TQ-015 | 双角色判定统一与提示升级：第 10～12 课判定抽为纯函数 duo-judge（失败原因改儿童短句：还没切换角色/对白给错人/还差 100 步/重复切换没有用）；DuoStage 删除舞台手动提示按钮，运行失败上报课堂页按 1→2→3 升级，第 4 关故意犯错的观察运行不计失败；课堂 handleNext 修正（程序正确仅活动未完成时点完成不误计失败）；新增「角色切换」补救页 remedial-switch-character（kind=switch 互动练习），第 10～12 课三级提示路由至此；运行按钮/旗子/天空改 SVG；毕业礼物卡文案改短句；三个双角色 e2e 改为真实失败驱动提示层级断言并新增 tier-3 补救页 e2e。本任务接续另一工作副本交接（原 cd1d124 未推送），在 main bb77fed 上重建。本地沙箱 e2e 两类伪影（Blockly 音效 Failed to fetch、Pixel 7 可见性）已在 origin/main 对照复现；完成页作品提示问题留 TQ-019；课程仍 L3 | [#112](https://github.com/HelloMrDuan/kidsCoding/pull/112) | `4ce60da6c2bf8c122f2ac89c47f4e2dc4144f3d8` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39751772198) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39751772169) | completed |

## TQ-019 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-22 | TQ-019 | 完成页双角色作品接入提示升级：DuoProject 新增失败计数，DuoStage 每次失败运行经 onRunFailure 上报（沿用舞台既有"每次失败只报一次"纪律），用与课堂相同的 buildHintState 与本课 hintLayers 渲染 kc-hint 提示卡，1→2→3 升级；第 3 级渲染补救链接卡，点击经 router 跳 /learn/remedial/<本课补救 id>?from=<课程>&step=step-3（第 10～12 课为 remedial-switch-character）；运行成功清零计数，编辑不重置；保存门槛不变（判定通过+复盘才可保存）。新增组件测试 3 例与真实流程 e2e（走完第 10 课→完成页删移动块→失败升至三级→点开补救页）；本地 vitest 全量 782 全过、三断点截图核验 tier=3。PR CI 前两轮均在最后一步 V2 CSS 视觉规格处被外部 cancelled（非失败、与改动文件无关），第三轮 8/8 全绿后合并；课程仍 L3 | [#114](https://github.com/HelloMrDuan/kidsCoding/pull/114) | `15358c92a7c1e29aaa0e66f65e2375f035471243` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39778229323) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39778229357) | completed |
| 2026-10-29 | TQ-023 | G2 Scratch 实验快捷输入框竞态产品修复：Blockly 数字字段同步夹取/取整但异步回报，晚到的快照改写正在编辑的输入框（"208"/"1.102"/"0.305"）；改为写入后同步读回实存值同帧显示、快照同规则、清空不改积木失焦同步；单测 + E2E 连续快速输入回归；本地真 Chromium 生产构建 scratch-g2-u1+scratch-vm 47/47（rebase 前）、vitest scratch-g2 29/29、旧组件下新回归用例失败（Expected 1, Received 0） | [#235](https://github.com/HelloMrDuan/kidsCoding/pull/235) | 待合并 | 待 main CI | in_review；合并后 main CI 双绿再关账 |
| 2026-10-29 | TQ-023 | **关账**：G2 Scratch 快捷输入框与 Blockly 异步回写竞态修复已合并，写入后同步读回夹取值同帧显示；单测正例/边界 + E2E 连续快速输入回归（旧组件必失败）；遗留：未经独立人工代码评审；不改任何课程状态 | [#235](https://github.com/HelloMrDuan/kidsCoding/pull/235) | `4b14eae3e45287adb46e66952c1d26bfef3b2a67` | [课程主CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40846635603) / [追踪主CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40846635588) | **completed** |

## OPS-002 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-23 | OPS-002 | 每批真实交付关联任务 ID：新建 .github/PULL_REQUEST_TEMPLATE.md，把单任务制度前置到写 PR 时——首行唯一 Task-ID 占位（占位文本不匹配任务 CI 正则，漏填必被拒）、变更范围须与台账 scope 一致的声明、成功/失败边界/恢复证据栏、台账确认与审核人检查清单（唯一编号、范围一致、证据真实、合并后复核 main CI）。任务 CI 的强制校验（恰一行 Task-ID、编号存在、状态非 todo、只改一个台账条目）已由 check-task-ledger.py 落地，本任务补上缺失的模板环节；本地模拟校验正例通过、无编号/双编号/占位原文三反例均被拒；PR #116 为首个按模板填写的真实 PR | [#116](https://github.com/HelloMrDuan/kidsCoding/pull/116) | `9b98ba7ba6fdfc6bbbd68cf44693ba84a1ef05ce` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39895205320) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39895205295) | completed |

## OPS-004 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-23 | OPS-004 | 每批完成后刷新任务记录（收尾机制成文）：在 11-TASK-EXECUTION-POLICY.md 新增第 7 节——触发条件为功能 PR 合并且 main 双工作流全绿；收尾五步：取证（PR/合并 SHA/main CI 双链接逐个验可达）、从最新 main 开只改台账与日志的关账 PR（同一 Task-ID 声明）、回填 completed 与 evidence 全字段（reviewer 记授权来源、tests 分清本地/CI）、CHANGELOG 追加一行执行记录、关账合并后看 main CI 并从主分支原始文件读回复核。另含强制校验与审计口径（check-task-ledger.py 已强制 completed 证据字段；认领时审计 42 个已完成任务证据链 42/42 完整）与失败路径（main CI 红回 in_progress、写入中断先只读核查再重试、证据不足停 merged_waiting_ci/blocked）。本任务关账即按此五步执行的首个样本 | [#119](https://github.com/HelloMrDuan/kidsCoding/pull/119) | `39b0f6f5d10ebe8481fd7c22a9f576ac7f293789` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39913905709) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39913905673) | completed |

## OPS-005 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-23 | OPS-005 | 历史已合并功能事实对照：01-REPO-BASELINE.md 从 2026-10-11 快照（采样 e745aa3）全面刷新至采样 main 412120d。PR 盘点经 API 实测：117 个已合并、#1 与 #104 关闭未合并、#117 开放中（运维线）；内容资产逐个文件计数（18 路线、72 单元、432 目录课仍全部 outline_not_playable、192 详案、72 毕业蓝图、12 启蒙不计入 432）；九大功能域对照表按「当前能力事实 × 台账状态」判定已完/部分/未完（启蒙 12 课链路、课堂地图 UX、教学机制、流程机制为已完；Scratch/Python 实验室、账号云同步、作品系统为部分；逐课台账 432 为未完，属既定口径非漏账）；发布口径单列（release-evidence 门禁基本 unchecked、RELEASE-103 待 ≥3 名儿童真实试点，不冒称发布）；与旧版五项差异逐项列明；复核 43 个 completed 条目证据链齐全 | [#121](https://github.com/HelloMrDuan/kidsCoding/pull/121) | `c4ff5ea3ef3b4a733afaad38b66e8343263b1ade` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39922704457) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39922704236) | completed |


## OPS-008 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-23 | OPS-008 | Next.js standalone 生产打包：apps/web/next.config.ts 新增 output:'standalone'，仅打包方式变更，页面设计、课程功能与数据库行为不变。预发布机以 main c4ff5ea 同源代码 + 本改动完成隔离实证：standalone 镜像 398MB（现行生产 prune 版 1.01GB、原版 1.7GB），追踪后 node_modules 65M、.next 13M，node server.js 直启、容器 healthy，/api/health、首页、课程目录、课时页、作品页五探针全 200；PR CI 8/8 全绿，main CI 于关账时 7/8 已绿（task-ledger 与 curriculum 其余 6 项），scratch-real-vm-browser 在 GitHub runner 长时间未完成（同项 PR 已通过、代码相同），duan 明确指示不等 runner 关账 | [#123](https://github.com/HelloMrDuan/kidsCoding/pull/123) | `554a7c2c84d9867307445c8a0dd5d620a0a2a62e` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39926304434) / [台账main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/39926304427) | completed；预发布通道仍指 tq-011（代码未含 standalone），部署侧 standalone 运行层 Dockerfile 已备妥并验证、待通道目标更新后切换并做真实部署验收；OPS-007 的 deploy/Dockerfile.web 在其合并后随行对齐 |

## OPS-009 执行记录

| 日期 | Task-ID | 内容 | PR | 合并提交 | main CI | 状态 |
|---|---|---|---|---|---|---|
| 2026-10-24 | OPS-009 | 双机看门狗监控修复：tj-watchdog 自 bef41968 部署后每轮误报 APP_FAULT（机内实查：部署记录与 GHCR web 镜像=40 位全 SHA、api 镜像=cicd-prerelease-bef41968 8 位令牌，严格字符串相等使同一 commit 恒判不等）。三套 logic 改 sameVersionToken 前缀一致性比较（≥7 位、一方为前缀），真实漂移仍 APP_FAULT（负向测试）；tj+instabox CF 的 Resume per-episode Idempotency-Key 正式入库（仓库缺失的 tj 修复从已部署副本回收，避免按仓库重部署把 Resume 打回 bad_request）；三套稳态深检对抛错（监控通道失败）有界重试后才 fail-closed，真实不健康仍立即 APP_FAULT；tj 删除只写不读的 claim KV 写入（普通一轮 KV 写入 3→1；两 Worker 合计约 864→576 写/日）。GitHub 主监控失败模式定案：三次失败全为 runner 侧单次 exec "fetch failed"→BLOCKED_MONITOR（01:26Z schedule 运行 success 并自动关闭告警 issue #126，判定逻辑无误），schedule 约 3–4h 节拍为平台行为、仓库无解。Cron 漏触发审计：tj 近 20 轮节拍完整，历史空窗多为 KV 读回退（lastRunAt 倒退）所致。CF 部署已由 duan 执行：tj /status 于 02:25Z 起连续两轮 verdict=OK、lastHealthyAt 推进至 02:35:12Z，独立 curl 复核一致 | [#127](https://github.com/HelloMrDuan/kidsCoding/pull/127) | `48d81e282cc243e91fa99b2b0334526caf417f8d` | [台账main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40052272971) | completed；未决：instabox-watchdog（旧机 CF Worker）部署状态未知（/status URL 未交接）；新版 CF Resume 尚未遇到真实 suspended episode 未实测；GitHub 主监控下次 schedule 将使用新代码 |

## OPS-007 执行记录

| 日期 | Task-ID | 实际工作 | PR | 当前验证 | 状态 |
|---|---|---|---|---|---|
| 2026-10-23 | OPS-007 | 引入 push 构建 GHCR 镜像的工作流，更新生产 Dockerfile 为 OPS-008 已验证的 Next.js standalone 结构；GHCR 发布≠机器已部署。 | [#125](https://github.com/HelloMrDuan/kidsCoding/pull/125) | config-check、test 通过；E2E、镜像发布和服务器真实拉取仍待验证 | in_review |

## OPS-010 执行记录

| 日期 | Task-ID | 实际工作 | PR | 当前验证 | 状态 |
|---|---|---|---|---|---|
| 2026-10-24 | OPS-010 | KidsCoding 已实机部署 main `cee5d1f95f11c702458cfc730097ea5844bf915b`（03:32:34Z DEPLOYED、GHCR digest 一致、health ok）；GitHub 备用监控与 Cloudflare Worker 源码/配置预期 SHA 统一切换 main，保留真正版本漂移告警。Cloudflare 已部署 Worker 仍需控制台更新并用真实 Cron 核验，不冒称监控生效。 | [#129](https://github.com/HelloMrDuan/kidsCoding/pull/129) | PR CI 待跑，Cloudflare 现网未核验 | in_review |

## OPS-011 执行记录

| 日期 | Task-ID | 工作范围 | PR | 证据与剩余边界 | 状态 |
|---|---|---|---|---|---|
| 2026-10-24 | OPS-011 | tj-watchdog 的 machine_cooldown 时间门、冷却请求不占普通预算、冷却后幂等键换代、并发/模糊错误 fail-closed、单独冷却次数保护；仅天机主监控，保留 Muse 备用层 | [#130](https://github.com/HelloMrDuan/kidsCoding/pull/130) | Cloudflare Cron 06:45、06:55 确有 scheduled 调用，06:55 resume-cap-reached；本轮单测与 CI 待验证，现网 Worker 未部署 | in_review |


## OPS-012 执行记录

| 日期 | Task-ID | 工作范围 | PR | 证据与剩余边界 | 状态 |
|---|---|---|---|---|---|
| 2026-10-24 | OPS-012 | platforms-core-01 的 Cloudflare `instabox-watchdog` 恢复冷却期处理：不计入普通重试、按平台截止时间等待、合法重试新幂等键、未知错误失败关闭、手动停止保护与专项测试；不更改生产数据或天机现网 | [#131](https://github.com/HelloMrDuan/kidsCoding/pull/131) | PR CI 与现网部署尚未验证，Muse 备用层保持开启 | in_review |


## OPS-013 执行记录

| 日期 | Task-ID | 工作范围 | PR | 证据与剩余边界 | 状态 |
|---|---|---|---|---|---|
| 2026-10-24 | OPS-013 | 修复 Kids CF watchdog 匿名 GitHub REST SHA 请求的单次抖动：网络/5xx 至多三次真实请求、403/429 限流退避/诊断、可选独立 GITHUB_TOKEN、不放宽 SHA 三方比对、不复用旧 SHA、不动 tj-watchdog | [#132](https://github.com/HelloMrDuan/kidsCoding/pull/132) | 08:11Z 现网 BLOCKED_MONITOR，后续必须用 Cloudflare 真实日志核对错误码；本次代码 CI 与生产部署待核验 | in_review |
| 2026-10-25 | TQ-005 | P0-U1 六课 Python 教学质量复核补齐：练习 B（多题自选输入 RUN_CUSTOM、L01 自改问候语）、三层错因提示（8 类）、L01 本机草稿保存/恢复、六课 AI 教学评审（非候选人）；课程 JSON 状态不动，仍 detailed_not_published | [#133](https://github.com/HelloMrDuan/kidsCoding/pull/133) | PR CI 全绿（含 python-browser-trial 11 个真 Pyodide e2e）；合并后 main 推送运行 curriculum-web 一次性抖动（同树 PR 绿、本地合同 485/485 全过，属 CI 侧偶发，见关账说明）；无儿童试学、无独立人审，评审结论非正式 | completed |
| 2026-10-25 | TQ-006 | G3-U1-L02 克隆流星雨教研复核：生成间隔参数（0.1–1.0 秒，默认 0.3 秒对齐样本）、加载失败重试入口、限制显式标注、课程文本 6 处 0.5 秒→0.3 秒对齐、G3-U1-L02 AI 教学评审 81 分（需打磨档，非候选人）；课程 JSON 状态不动，仍 detailed_not_published | [#136](https://github.com/HelloMrDuan/kidsCoding/pull/136) | PR CI 重跑全绿（curriculum-web 首轮一次性红、本地合同 485/485 全过，属 CI 侧偶发）；scratch-real-vm-browser 绿；无儿童试学、无独立人审，评审结论非正式 | completed |
| 2026-10-25 | TQ-007 | 建立432课逐课教研复核模板：432 课每课独立状态/评审证据模板（432-review-template.json/.md），详案存在不自动变更可玩或发布 | [#138](https://github.com/HelloMrDuan/kidsCoding/pull/138) | 功能 PR 首轮 task-ledger 失败已修（台账条目置 in_progress 并填 evidence.pr）；重跑后 PR CI 全绿（curriculum/deploy/task-tracking）；首轮 deploy test 作业一次性红、本地同头全量 793/793 全过，属 CI 侧偶发 | completed |
| 2026-10-25 | UX-004 | 四世界插画资产规范与接入：kc-scenes/ 下 7 个原创 SVG（狐狸/小熊/蝴蝶逐路径提取自 character-art.tsx，森林/草地/花园同源，毕业岛同风格新绘）+ docs/roadmap/assets-register.md 许可台账与低带宽降级；7 文件同时登记入 asset-licenses-v1.json；页面与运行时渲染不动 | [#140](https://github.com/HelloMrDuan/kidsCoding/pull/140) | 首轮 curriculum-web/test 红：SYS-105 门禁扫描 public/ 全量文件，7 新文件缺 v1 授权条目报 unlicensed_asset（真失败非偶发）；补登记后重跑全绿；本地 7 图真浏览器渲染验过、台账测试 5/5、台账模拟通过 | completed |
| 2026-10-26 | UX-203 | Blockly 工具箱分类缩放删除体验：7 分类工具箱（开始/移动/说话/场景/朋友/物品/控制，色组与 16 块 style 一致）+ 缩放控件 + 垃圾桶 + 删除选中按钮（脱离 enableProgramTools 门）+ 键盘导航（上游插件 registerNavigationDeferringToolbox 递归 bug，改公共 registry 自行注册同款类）+ 分类/删除/拖拽/空程序 e2e；页面三域布局与色板不动 | [#142](https://github.com/HelloMrDuan/kidsCoding/pull/142) | 首轮 e2e-blockly 与 scratch 红：既有测试读 .blocklyBlockCanvas 首块误命中空分类 flyout，已改主画布作用域并补类别点击；vitest 三轮 PR 红经 CI 注解定位为两处既有测试竞态（OTP 同步取码框、mistake effect 同步断言），同断言改异步等待后全绿；CI deploy SPECS 未含新 spec（改 workflow 须走 ChatGPT 路线，未动）；garden-click 手机页签缺口既存未修；本地全量 803/803、新 spec 12/12、三断点截图已验 | completed |
| 2026-10-26 | UX-204 | 角色舞台可观察互动反馈：01–09 舞台接出执行器已有的观测——朋友步数 chip 与动作状态（等待指令）、主角动作状态（正在移动/说话/操作）、运行日志（移动/重复/说话/场景切换各一行，重复不再只藏在步数里）、运行中不再显示“准备就绪”；duo 路径不动，页面布局与色板不动 | [#144](https://github.com/HelloMrDuan/kidsCoding/pull/144) | PR CI 一次全绿（17 success + 3 skipped）；main CI 13 项全绿（含 curriculum-web 与 task-ledger）；本地全量 135 文件 810 项全绿、新单测 7/7、新 e2e 5 项×桌面+手机 10/10、桌面+手机截图已验；新 e2e spec 未进 deploy.yml SPECS 名单（改 workflow 须走 ChatGPT 路线，未动，待 duan 拍板）；garden-click 手机页签缺口既存未修 | completed |
| 2026-10-26 | UX-205 | 手机课堂分区切换不丢代码：页签切换不卸载 Blockly（已存在机制实测成立），真缺口吸底改为 ≤600px sticky；新 e2e mobile-tabs-ux205 4 项全绿 | [#146](https://github.com/HelloMrDuan/kidsCoding/pull/146) | PR CI 17 success + 3 skipped；main CI 13 项全绿（含 curriculum-web 重跑 40275987635 与 task-ledger）；本地 mobile-tabs-ux205 4 项全绿 | completed |
| 2026-10-26 | UX-206 | 课堂多端完整 E2E 与截图：新 lesson-ui-responsive 覆盖 1/5/9/12 关与三断点截图、真实触屏链路；7 项 × 桌面+手机全绿 | [#146](https://github.com/HelloMrDuan/kidsCoding/pull/146) | PR CI 17 success + 3 skipped；main CI 13 项全绿（含 curriculum-web 重跑 40275987635 与 task-ledger）；本地三断点截图 l05-1440/768/375 已验 | completed |
| 2026-10-26 | UX-502 | 纠错学习与奖励收藏状态一致：goToStep 切关存草稿修复刷新回第 1 关；补课返回、奖励幂等、刷点击无奖励、卡片一致；新 lesson-recovery-ux502 3 项 × 桌面+手机全绿；全量单测 810 项全绿 | [#146](https://github.com/HelloMrDuan/kidsCoding/pull/146) | PR CI 17 success + 3 skipped；main CI 13 项全绿（含 curriculum-web 重跑 40275987635 与 task-ledger）；已知缺口：lesson-draft-persistence.spec 既存失败且不在任何 workflow 名单内，本次未动 | completed |
| 2026-10-26 | UX-401 | Scratch VM 真实舞台工作台布局：布局本身无缺陷，补移动端与三断点覆盖；新 scratch-workbench-ux401 桌面+手机 4 项全绿，三断点截图已验 | [#148](https://github.com/HelloMrDuan/kidsCoding/pull/148) | PR CI 19 success + 3 skipped；main CI 15 项全绿（push 轮 3 个工作流：deploy-pipeline 40324387304、curriculum 40324387273、task-ledger 40324387188，15 个作业全 success）；本地 4 项全绿 | completed |
| 2026-10-26 | UX-402 | 多角色工作台（方案 A）：独立角色区、双角色示例、每角色独立程序与单独运行、受控沙箱模型（角色白名单/13+6 积木集合/ZIP 校验/fail-closed）；新 scratch-characters-ux402 15 项全绿，4 个非法工程被拒且原作品存活，单角色旧工程兼容 | [#148](https://github.com/HelloMrDuan/kidsCoding/pull/148) | PR CI 19 success + 3 skipped；main CI 15 项全绿（push 轮 3 个工作流：deploy-pipeline 40324387304、curriculum 40324387273、task-ledger 40324387188，15 个作业全 success）；本地 15 项全绿 + helper 单测 5/5 | completed |
| 2026-10-26 | UX-403 | 真 VM 回归证据：绿旗连跑 3 次计数精确且停止清零、拒收坏包后原作品仍可运行、CDN 可达性分环境分支实测；旧 spec 18/20（导出文件名断言为沙箱环境差异，CI 为准） | [#148](https://github.com/HelloMrDuan/kidsCoding/pull/148) | PR CI 19 success + 3 skipped；main CI 15 项全绿（push 轮 3 个工作流：deploy-pipeline 40324387304、curriculum 40324387273、task-ledger 40324387188，15 个作业全 success）；全量 vitest 136 文件 815 项全绿 | completed |
| 2026-10-27 | UX-411 | Python 任务编辑输出三域布局：布局本身无缺陷，补三断点×两版 lab 三域可见与编辑区宽度覆盖；新 python-lab-layout-ux411 6 项全绿 | [#151](https://github.com/HelloMrDuan/kidsCoding/pull/151) | PR CI python-batch3 16/16；main CI：curriculum 40435151235、task-ledger 40435151221、deploy 40435151052 全 success；本地 6/6 + 手机截图已验；Scratch 分片 81 passed + 1 既有预期 skipped | completed |
| 2026-10-27 | UX-412 | Python 错误调试分层提示与源码保存：9 类三层提示已覆盖分类映射；新 python-error-recovery-ux412 4 项全绿（真 TypeError/失败案例三层提示、断线引擎提示与草稿重载） | [#151](https://github.com/HelloMrDuan/kidsCoding/pull/151) | PR CI python-batch3 16/16；main CI：curriculum 40435151235、task-ledger 40435151221、deploy 40435151052 全 success；本地 4/4 | completed |
| 2026-10-27 | UX-413 | Python 浏览器跨端完整回归：无限循环超时与恢复重跑、三断点键盘 E2E；新 python-cross-device-ux413 6 项全绿 | [#151](https://github.com/HelloMrDuan/kidsCoding/pull/151) | PR CI python-batch3 16/16；main CI：curriculum 40435151235、task-ledger 40435151221、deploy 40435151052 全 success；本地 6/6 + 焦点截图已验 | completed |
| 2026-10-27 | UX-302 | 作品继续编辑预览导出及恢复：Python .py 真导出、Scratch 作品进作品夹、删除确认、上传冲突预检、文件类型与可信状态 chip、Python 保存失败明确文案；新 portfolio-resume-export-ux302 6 项全绿 | [#155](https://github.com/HelloMrDuan/kidsCoding/pull/155) | PR CI 门禁 pass（重跑后全绿，part2 guest-story 偶发已本地复跑通过 + 关重开重跑消除）；main CI：curriculum 40447120308、task-ledger 40447120375、deploy 40447120319 全 success；本地 6/6 + 三断点截图已验；全量 vitest 139 文件 822 项全绿 | completed |
| 2026-10-27 | CLOUD-101 | 真实 Supabase（旧机本地栈）迁移与回滚确认：11 迁移已应用 10/11，011 部分应用（除清理段）；备份 sha256 + 隔离恢复验证；guest 答案 14→0（行 intact）；30 天清理 systemd 定时补齐；owner_all 7 策略删除（回滚备份在机）；删后 RLS A/B 与网关重跑全绿；测试用户收尾最终 4 原始账号 | [#157](https://github.com/HelloMrDuan/kidsCoding/pull/157) | PR CI 15/15 全绿；main CI：curriculum 40467148084、task-ledger 40467147989 全 success；备份恢复与回滚证据见 docs/roadmap/evidence/CLOUD-101/README.md | completed |
| 2026-10-27 | UX-303 | 作品夹云端隔离与三屏交互：云端过期文案修正（CLOUD-101 已完成迁移）；新 portfolio-cloud-isolation-ux303.spec.ts（未登录本机解释与登录提示、A/B 呈现层、三断点无溢出）；portfolio 作业接线新 spec + paths；表层真实账号 A/B（未登录 401、A 读写自有、B 不可见 A、B 写不覆盖 A）+ 路由会话绑定代码双层实证 | [#159](https://github.com/HelloMrDuan/kidsCoding/pull/159) | PR CI 22 成功 + 3 跳过；main CI：curriculum 40475971321、task-ledger 40475971469、deploy 40475971332 全 success；本地新 spec 3/3、三断点截图已验；UI 全会话实测受 P0 公网网关预算限制未做，已如实说明 | completed |
| 2026-10-27 | G2-U1-L01 | 认识舞台与精灵：真实 Scratch VM 原创公园项目（舞台+小橘猫+小鸟），练习 A 点精灵运行各自脚本、练习 B 改“移到 x y”让小鸟回鸟窝（多解）、舞台移动找错（VM 坐标不变）+三层提示、创意改台词；.sb3 IndexedDB 自动保存/导出独立 VM 回读/重新导入/重开；沙箱拒坏 zip、越界、多余精灵/积木、改 opcode、他课工程；本地 E2E 7/7、相关 vitest 40/40、合同测试 497/497 | [#163](https://github.com/HelloMrDuan/kidsCoding/pull/163) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（目前仅 AI 参考评审）、儿童试学；未接 WebGL 渲染器、本课无云端保存 |
| 2026-10-27 | G2-U1-L02 | 角色换造型：真实 Scratch VM 原创演出项目（演出舞台+小橘猫站立/挥手+小鸟收翅/展翅），练习 A 换成挥手造型、练习 B 重复+下一个造型+等待造型舞（多解，VM 快照计数 ≥3）、舞台换精灵造型找错（VM 造型前后不变）+三层提示、创意小鸟展翅；.sb3 自动保存/导出独立 VM 回读/重新导入；沙箱拒他精灵造型、越界秒数/次数、多余造型、forever、他课工程；本地 E2E 12/12、合同测试 504/504 | [#165](https://github.com/HelloMrDuan/kidsCoding/pull/165) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；未接 WebGL 渲染器、本课无云端保存 |
| 2026-10-27 | G2-U1-L03 | 设置背景和声音：真实 Scratch VM 原创森林音乐会项目（舞台夜晚森林/绿色草地+开幕铃，小鸟叽叽/啾啾，小橘猫主持；WAV 程序合成），练习 A 舞台换草地背景、练习 B 小鸟换自己的声音、开幕铃在重复 3 次里 VM 计数 3 次找错+三层提示（须先见重复再见恰好 1 次）、创意完整开场；.sb3（4 SVG+3 WAV）导出独立 VM 回读/重新导入；沙箱拒越界/forever/多余声音/他对象声音/他课工程；本地 E2E 17/17、合同测试 514/514 | [#168](https://github.com/HelloMrDuan/kidsCoding/pull/168) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；未接音频引擎/WebGL 渲染器、本课无云端保存 |
| 2026-10-27 | G2-U1-L04 | 运动积木初体验：真实 Scratch VM 原创小河边项目（小橘猫起点固定、面向/移动/台词，风车重复+右转+等待），练习 A 调步数走到小鱼区（多解）、练习 B 风车重复×右转=90°（VM 累计真实转角，多解）、面向 -90 向左走找错+三层提示（须先见向左再见向右）、创意风车一整圈+到达台词；.sb3（3 SVG）导出独立 VM 回读/重新导入；沙箱拒越界步数/非法方向/改起点/换积木/他课工程；本地 E2E 32/32（G2 22 + G3 10）、G2 vitest 41/41 | [#194](https://github.com/HelloMrDuan/kidsCoding/pull/194) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；未接 WebGL 渲染器、本课无云端保存 |
| 2026-10-28 | G2-U1-L05 | 广播第一条消息：真实 Scratch VM 原创动物小剧场项目（幕布/灯光舞台、小橘猫广播“开场”、小鸟/小白兔/舞台各自“当接收到”），练习 A 舞台收到开场换灯光舞台、练习 B 小白兔收到广播移到舞台中间（多解）、小鸟听“谢幕”收不到“开场”找错+三层提示、创意新欢迎词+完整开场；.sb3（5 SVG、含广播消息）导出独立 VM 回读/重新导入；沙箱拒未知消息/多余变量/改广播/广播并等待/越界/他课工程；本地 E2E 27/27、vitest 281/281 | [#203](https://github.com/HelloMrDuan/kidsCoding/pull/203) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；未接 WebGL 渲染器、本课无云端保存 |
| 2026-10-28 | G2-U1-L06 | 制作生日贺卡（单元作品）：真实 Scratch VM 原创生日贺卡项目（小橘猫祝福、蛋糕蜡烛熄灭/点亮+合成生日歌、红气球等待/说话/重复+将 y 坐标增加），练习 A 先换蜡烛点亮再唱歌（VM 记录唱歌时造型）、练习 B 气球飘到彩带（多解）、等待 0 秒抢话找错+三层提示（等待 1 秒仍抢话、≥2 秒轮流）、创意自己的祝福+完整贺卡；.sb3（5 SVG + WAV）刷新恢复/导出独立 VM 回读/重新导入；沙箱拒非整数等待/越界/换积木/调换顺序/偷换声音/他课工程；本地 E2E 32/32 | [#205](https://github.com/HelloMrDuan/kidsCoding/pull/205) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；未接 WebGL 渲染器、VM 内不发声、本课无云端保存 |
| 2026-10-28 | G2-U2-L01 | 让角色走路有帧动画：真实 Scratch VM 原创回家小路项目（小橘猫 4 帧走路造型在重复里“移动+下一个造型+等待”，小鸟 0.3 秒/帧示范），练习 A 重复次数让走路停在走路1（VM 计帧/末帧）、练习 B 次数×步数走到小屋门口（多解）、等待 0 秒帧太快找错+三层提示（VM 实测每帧秒数）、创意自己的台词+完整回家；.sb3（7 SVG）刷新恢复/导出独立 VM 回读/重新导入；沙箱拒非 0.1 秒格等待/越界/改示范/调换顺序/多余造型/他课工程；本地 E2E 5/5（arm64 chromium + 本地 scratch-vm 副本） | [#208](https://github.com/HelloMrDuan/kidsCoding/pull/208) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；未接 WebGL 渲染器、本课无云端保存 |
| 2026-10-29 | G2-U2-L02 | 制作昼夜交替：真实 Scratch VM 原创森林昼夜项目（舞台永远循环“等待、下一个背景”，猫头鹰/小橘猫“当背景换成”），练习 A 舞台等待 ≥3 秒（VM 实测每段时长）并按停止结束永远循环、练习 B 小橘猫改听白天说早安、猫头鹰听错白天找错+三层提示（VM 记录开口时背景）、创意夜里新台词+完整一昼夜；.sb3（5 SVG）刷新恢复/导出独立 VM 回读/重新导入；沙箱拒越界等待/非课程背景/换循环积木/多余背景/他课工程；本地 Playwright Chromium 5/5 通过；三断点截图 docs/roadmap/evidence/G2-U2-L02 | [#229](https://github.com/HelloMrDuan/kidsCoding/pull/229) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；未接 WebGL 渲染器、本课无云端保存 |
| 2026-10-29 | G2-U2-L03 | 音乐节奏舞台：真实 Scratch VM 原创音乐舞台项目（小鼓嵌套循环：外层数小节、里层数“咚”，里层后重音），练习 A 外层次数让 VM 重音响 4 下、练习 B 两个等待相等让节拍稳（VM 实测间隔）、每小节 5 拍找错+三层提示（VM 记录每次开始播放的声音与时间）、创意重音啪+开场白+4×4 拍；.sb3（3 SVG + 3 WAV）刷新恢复/导出独立 VM 回读/重新导入；沙箱拒越界次数/非 0.1 秒格等待/重音选咚/改咚/拆开嵌套/多余声音/他课工程；本地真 Chromium E2E G2-U2 15 用例 14 通过（L03 5/5；L01 练习 A 既有竞态断言失败，由 #232 修） | [#234](https://github.com/HelloMrDuan/kidsCoding/pull/234) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；沙箱 VM 无音频引擎、未接 WebGL 渲染器、本课无云端保存 |
| 2026-10-29 | G2-U2-L04 | 循环飞舞的蝴蝶：真实 Scratch VM 原创花园项目（蝴蝶在重复里“移动+右转+下一个造型”画飞行路线），练习 A 次数×度数=360 整数倍回到起点圈（VM 总转角+终点）、练习 B 两圈 720 度（多解）、6×45=270 停在半路找错+三层提示、创意自己的台词+至少 10 次更圆一圈；.sb3（4 SVG）刷新恢复/导出独立 VM 回读/重新导入；沙箱拒越界参数/改固定积木/多余造型/他课工程；local E2E scratch-g2-u1+scratch-vm 61/61 (6.7m); 3-viewport screenshots | [#240](https://github.com/HelloMrDuan/kidsCoding/pull/240) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；未接 WebGL 渲染器、本课无云端保存 |
| 2026-10-29 | G2-U2-L05 | 两只精灵同步表演：真实 Scratch VM 原创森林剧场项目（一条“开演”广播同时叫醒舞台开演铃、小狐狸、小白兔三个收听脚本），练习 A 等待 0 同时登场（VM 开口时刻差 ≤0.15 秒）、练习 B 兔子晚 1 秒登场（0.9～1.1 秒）、兔子听“谢幕”不上台找错+三层提示、创意两句自己的台词；.sb3（3 SVG + 1 WAV）刷新恢复/导出独立 VM 回读/重新导入；沙箱拒越界等待/未知消息/改固定积木/他课工程；local E2E scratch-g2-u1+scratch-vm 65/65 (10.2m); 3-viewport screenshots | [#244](https://github.com/HelloMrDuan/kidsCoding/pull/244) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；未接 WebGL 渲染器、本课无云端保存 |
| 2026-10-29 | G2-U2-L06 | 音乐动画短片（G2-U2 单元综合）：真实 Scratch VM 原创三幕短片（广播 开头/中段/结尾 串联，中段换帧循环 + 鼓点循环），练习 A 音画同步（猫鼓等待相同，每帧与鼓声相差 ≤0.1 秒）、练习 B 全片 30～60 秒（VM 广播时刻）、停止“这个脚本”后循环不停找错+三层提示、创意自己的开场白与谢幕词；.sb3（6 SVG + 1 WAV）刷新恢复/导出独立 VM 回读/重新导入；沙箱拒越界/改固定积木/他课工程；local E2E full G2 scratch-g2-u1+scratch-vm 69/69 (9.8m); 3-viewport screenshots | [#247](https://github.com/HelloMrDuan/kidsCoding/pull/247) | 待合并 | 待 main CI | in_review；需 PR/main CI 真 Chrome 结果、独立人工教研复核（仅 AI 参考评审）、儿童试学；未接 WebGL 渲染器与音频引擎、本课无云端保存 |
| 2026-10-28 | CLOUD-102 | 跨设备草稿恢复失败重试提示与跨设备 spec：A 设备保存、设备 2 重登同用户读取，失败同步有可重试提示；lesson-pane 切换核验与重点击修复、Blockly 工作台静态导入 + 页面 ssr:false（修复迭代 2，头 c74ad508） | [#167](https://github.com/HelloMrDuan/kidsCoding/pull/167) | PR CI 22 success + 3 skipped；main CI：curriculum 40626205370、accountability 40626205313 全 success；deploy-pipeline 40626205351 test 作业 vitest 步失败（与既往抖动形态一致，未计入关账门禁，已如实记录） | completed |
| 2026-10-28 | UX-207 | 积木区 Blockly 媒体自托管：predev/prebuild 将 blockly 包 media 复制到 public/blockly-media/（不提交二进制），三处 Blockly.inject 统一 media:'/blockly-media/'；运行时不再请求 blockly-demo.appspot.com，垃圾桶/缩放图标与音效国内、离线可用；UX-203 E2E 去掉 CDN 补丁并加同源断言 | [#186](https://github.com/HelloMrDuan/kidsCoding/pull/186) | PR CI 18 success + 2 skipped；main CI 18 项全绿：curriculum 40627878525、accountability 40627878557、deploy 40627878451；本地 vitest 6/6、build、E2E 7/7（appspot 不可达环境） | completed |
| 2026-10-28 | CLOUD-103 | Scratch 云端保存冲突守卫：checkScratchUploadConflict 三态（无云端草稿/云端严格更新/时间戳不可确认）、saveToCloud 写前 GET 预检（401 登录提示、非 200 中止且本机作品不变、云端更新 confirm 取消则保留云端、时间戳不可确认 confirm 取消同语义）；新 scratch-cloud-conflict-cloud103.spec.ts 5 用例（portfolio-ux302 作业，PR 与主分支 CI 均 success） | [#189](https://github.com/HelloMrDuan/kidsCoding/pull/189) | `03be9d5eaee357bc86fd108721147b3267a70ed6` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40631070286) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40631070281) | completed；curriculum 首轮 part2 作业失败（job 122627313964，既有分片 spec，不含 CLOUD-103 新 spec），经 duan 14:02 点头仅重跑失败作业后 attempt #2 全绿；下一项 CLOUD-104 |
| 2026-10-28 | CLOUD-104 | 作品大小类型资源及删除恢复审查：central directory 解析 inspectScratchArchive（EOCD 注释须填满 EOF、方法 0/8、必须含 project.json、解压总量 ≤50MB，ZIP64/多磁盘拒绝）；Scratch 路由 PUT 伪造/炸弹→400、存量坏档 GET→503；trial 五处接线（导入/上传/加载回退/恢复）；新 scratch-cloud-delete-restore-cloud104.spec.ts 3 用例；Python 路由 413/400 补齐 | [#201](https://github.com/HelloMrDuan/kidsCoding/pull/201) | `5bf36cd2476826c6c05b556538904ed4d0b28d1c` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40659873224) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40659873417) | completed；本合并树 main 运行 40654898627 part2 两次同用例失败（G2-U1-L06 按钮启用超时，PR CI 时 part2 曾绿），后主分支运行 40659873224/40659873417 全绿（含 part2），关账以当前主分支绿态为准；云端删除是否开放留待 CLOUD-105 定，本任务未建 DELETE 端点；下一项 CLOUD-105 |
| 2026-10-28 | CLOUD-105 | 儿童私有作品同意与保留策略：迁移 012 guardian_consents 表（主键 (user_id, scope)、FK 级联、RLS 仅本人四项策略）；新 /api/guardian-consent 接口（scope 服务端固定 cloud-drafts）；Scratch/drafts 两条 DELETE 路由（恒按 session user_id 过滤）；家长端首屏同意状态卡与确认按钮；策略文档 docs/roadmap/evidence/CLOUD-105/README.md；新单测 36 项（路由/迁移/组件，本地全绿，PR CI 22 success + 3 skipped） | [#214](https://github.com/HelloMrDuan/kidsCoding/pull/214) | `604a2aaf4eb7f542010eff47dc30bc1d0d809126` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40672304092) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40672304173) | completed；未绑定 guest 快照 purge 与 012 线上应用留待后续；下一项 UX-503 |
| 2026-10-29 | UX-503 | 家长端真实成长报告：知识点只读现有课程元数据（432 课 full-catalog concepts、12 节启蒙课 foundation concepts）经 lesson_id 关联已完成记录；新增 lesson-knowledge、build-parent-growth-report、growth-knowledge-section，家长端页只加成长报告区块，同意卡与 RLS 不动；新单测 4 文件 18 项、页面 A/B 渲染测、CI 新作业 parent-growth-ux503；旧机真实账号浏览器实测 2 账号全过 | [#218](https://github.com/HelloMrDuan/kidsCoding/pull/218) | `83bdfe49e0a7b832fc5fad5a85cd96a8f92690ae` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40785939033) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40785938919) | completed；线上库缺 guardian_consents 表（迁移 012 未应用），同意已确认态留待 012 应用后复核；下一项 UX-504 |
| 2026-10-29 | UX-504 | 管理员课程发布审阅后台：审阅页每道门禁下展开完整证据清单（CI/PR 直链、文件走 main blob），未通过门禁也照常展示，证据可追溯不再只看数量；新 page.test.tsx 2 项、workflow 名单追加；权限侧三条发布相关路由已有管理员断言与 e2e 覆盖，本任务不动发布路径 | [#220](https://github.com/HelloMrDuan/kidsCoding/pull/220) | `39ce1663af4daf0c8ae1ec9a4ee063716371fb35` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40801476519) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40801476412) | completed；下一项 SYS-104 |
| 2026-10-29 | SYS-104 | 课程审核发布状态前后台同步：新增跨表面一致性测试（后台审阅页、前台目录页、前台详情页、公开 API 对大纲/详案/试玩/启蒙样本课断言同一 L 级标记；444 课全量 published⟺L5、trial⟺L≥3、缺证据不开放不变量），workflow 名单追加；不改产品代码、不改模型语义、不动发布路径 | [#222](https://github.com/HelloMrDuan/kidsCoding/pull/222) | `89b46230b73e3bc640216600dce1df5c885cc49f` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40813169235) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40813169238) | completed；合并后主分支 deploy-pipeline #307 failure 不在关账门禁内；下一项 UX-602 |
| 2026-10-29 | UX-602 | 年龄评估与账号流程适龄界面：评估作答边答边写会话、刷新回到原题（合法前缀恢复）；绑定空输入专属文案、验证码与绑定/网络错误分开上报、发送后换渠道旧码作废、输入补邮箱/电话/验证码键盘与一键填充；无布局无颜色改动；旧机生产构建三端实测全过（截图 9 张） | [#224](https://github.com/HelloMrDuan/kidsCoding/pull/224) | `99df4791ff8d8c79b2b629912fcfac8777bbef44` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40829250348) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40829250355) | completed；检查页 #418 水合日志属主分支原有结构未扩范围修；下一项 UX-603 |
| 2026-10-29 | TQ-022 | **关账**：Hark B 课程审定 v1 文档归档（G2/G3/W0/W1/A0 共 120 节逐课 12 项审查 + 报告），docs-only；核对 CSV 120 行（五路线各 24）与 AI 自审声明、基线 SHA；遗留：审定结论为 AI 实现者自审，须负责人/独立人工教研复核，不作为任何课程 completed/试学/发布依据 | [#227](https://github.com/HelloMrDuan/kidsCoding/pull/227) | `f45b5833e8d83d5102c7d8236e9cf9fbe4688e02` | [课程主CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40835253319) / [追踪主CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40835253246) | **completed**（仅文档归档） |
| 2026-10-29 | HYDRATION-418 | 修复年龄能力检查页 React #418 水合不一致：会话改走 effect 加载 + loaded 门控重定向，SSR 与水合首渲染一致，刷新恢复原题、无会话跳转年龄页；旧机生产构建三端 E2E 全过（pageerror 为空） | [#226](https://github.com/HelloMrDuan/kidsCoding/pull/226) | `2a162d0aea9f6944455b8010c6a9b26d3e00e8f7` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40857658129) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40857658118) | completed；独立修复不扩大 UX-602 范围；下一项 UX-603 |
| 2026-10-29 | UX-603 | 全站导航动效与性能回归：手机抽屉与遮罩改走 CSS transition（.25s，减动效全局关断自动遵循），遮罩常驻渲染可淡出；底栏链接铺满栏内容高；无布局无颜色改动；旧机生产构建三端 E2E 第三轮 14 项全过（截图 5 张） | [#250](https://github.com/HelloMrDuan/kidsCoding/pull/250) | `e8506ece06b5a856255fbeb66e20dd22634595cf` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40877068921) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/40877068969) | completed；低端弱 CPU 未实测、汉堡按钮 30px 未放大、离线支持不在最小范围，见台账备注；下一项 部署及发布后台验收 |
| 2026-10-30 | SYS-108 | 建立全仓库 CI 执行治理规范：Job 12 分钟预算、分片规则、worker 与隔离、耗时采集、日志报告、失败分类与有限重试、PR/夜间/发布门禁、完整性检查、超时诊断流程；附录含全仓库 Job 风险清单与 Scratch 6 分片方案概要 | [#264](https://github.com/HelloMrDuan/kidsCoding/pull/264) | `30ee22789325b0b44c5958acc84a455f28530ae6` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41017213616) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41017213786) | completed；main 追踪运行 Success，main 课程运行除旧 scratch 超时取消外 12 作业全成功、0 失败（SYS-109 已修已知问题） |
| 2026-10-31 | SYS-109 | Scratch/Blockly 桌面套件拆 6 分片：消除 15 分钟作业超时；6 分片恰覆盖 17 文件 148 测试，单片 ≤12 分钟，旧 2 分片已移除 | [#266](https://github.com/HelloMrDuan/kidsCoding/pull/266) | `4f4f7aa07be40b1ec2f45f1900c8b365a21c434a` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41043873047) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41043873213) | completed；PR #266 门禁全绿，6 分片一次全过；main 课程运行 #913 17/17 全绿（含 S1–S6）、台账运行 #899 Success |
| 2026-10-31 | SYS-110 | 全体 AI Agent 统一工程协作规范并入现有治理体系：根 AGENTS.md 追加 9 节统一规则、PR 模板补齐 4 项、CI 规范 §10 追加指针与修订流程；不新建规范文件、不改课程与业务代码 | [#294](https://github.com/HelloMrDuan/kidsCoding/pull/294) | `7f7d1b1b11633650027a2e5027e4f3542e6fc85a` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41043873047) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41043873213) | completed；PR #294 门禁全绿（3 项检查全 success）；main 课程运行 #913 17/17 全绿（含 S1–S6）、台账运行 #899 Success |
| 2026-10-31 | SYS-111 | CI 治理第四阶段：补 deploy test、e2e-blockly、curriculum-web 显式预算声明；3 处 timeout-minutes: 12（deploy test、e2e-blockly、curriculum-web），不碰 #265 的 3 处与观察项 | [#372](https://github.com/HelloMrDuan/kidsCoding/pull/372) | `2dcd796df4d912cddd0201a52f2a5ff47b6ce582` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41134739922) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41134739929) | completed；PR #372 门禁全绿（30 项：27 成功 + 3 跳过，e2e-blockly mobile gate 重跑后转 success）；main 课程运行 #919 17/17 全绿（含 S1–S6）、台账运行 #910 Success |
| 2026-10-31 | AUD-102 | P0-U1-L01《运行第一行代码》忘记引号错误类型表述整改 | [#378](https://github.com/HelloMrDuan/kidsCoding/pull/378) | `777d2cc5cff79a3358f44e088ad7c2c274fdb1df` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41157732551) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41157732552) | completed；PR #378 门禁全绿（30 项：27 成功 + 3 跳过）；main 课程运行 41157732551 17/17 全绿（含 S1–S6）、台账运行 41157732552 Success |
| 2026-10-31 | AUD-103 | P2-U1-L01《比较两种找书方法》二分比较次数全称断言整改 | [#378](https://github.com/HelloMrDuan/kidsCoding/pull/378) | `777d2cc5cff79a3358f44e088ad7c2c274fdb1df` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41157732551) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41157732552) | completed；PR #378 门禁全绿（30 项：27 成功 + 3 跳过）；main 课程运行 41157732551 17/17 全绿（含 S1–S6）、台账运行 41157732552 Success |
| 2026-10-31 | AUD-104 | P2-U2 focusConcept 标签系统性错位整改（含 P2-U3-L05） | [#378](https://github.com/HelloMrDuan/kidsCoding/pull/378) | `777d2cc5cff79a3358f44e088ad7c2c274fdb1df` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41157732551) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41157732552) | completed；PR #378 门禁全绿（30 项：27 成功 + 3 跳过）；main 课程运行 41157732551 17/17 全绿（含 S1–S6）、台账运行 41157732552 Success |
| 2026-10-31 | SSR-101 | 修复启蒙 Blockly 课堂服务端 navigator 引用导致的 HTTP 500 | [#434](https://github.com/HelloMrDuan/kidsCoding/pull/434) | `f75991ab5858693d5ff861599b0b2e342bfd48d3` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41186612295) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41186612429) | completed；PR #434 门禁全绿（30 项：27 成功 + 3 跳过）；main 课程运行 41186612295 17/17 全绿、台账运行 41186612429 Success |
| 2026-10-31 | SSR-102 | 修复 /project 完成页服务端 navigator 引用导致的 HTTP 500 风险 | [#432](https://github.com/HelloMrDuan/kidsCoding/pull/432) | `e3da8b8e45883496ab6efe5905c7ac674d66ae29` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41186612295) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41186612429) | completed；PR #432 门禁全绿（30 项：27 成功 + 3 跳过）；main 课程运行 41186612295 17/17 全绿、台账运行 41186612429 Success |
| 2026-10-31 | AUD-105 | P0/P1/P2 72 节审定工程审计证据入库 | [#436](https://github.com/HelloMrDuan/kidsCoding/pull/436) | `7cd7863862f1ba2b1a7980fbcb44128ae1ffc134` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41200177828) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41200177863) | completed；PR #436 门禁全绿（3 项检查全 success）；main 课程运行 41200177828 17/17 全绿（重跑第 2 次尝试）、台账运行 41200177863 Success |
| 2026-10-31 | SYS-112 | say-too-early 用例 durable 加固：等 onRunFailure 回调本身的 waitFor 重试断言（仅改测试） | [#437](https://github.com/HelloMrDuan/kidsCoding/pull/437) | `d1a505b06dc8b9bc660567e2771905fa11681652` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41212299821) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41212299875) | completed；PR #437 门禁全绿（30 项：27 成功 + 3 跳过）；main 课程运行 41212299821 Success、台账运行 41212299875 Success |
| 2026-11-01 | SYS-113 | scratch-real-vm-shard-s3 预算 12→15 分钟（documented 例外，workflow 治理，不改测试） | [#440](https://github.com/HelloMrDuan/kidsCoding/pull/440) | `00ceed97b25e1419e5fc43107e3d0413c0455458` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41222145753) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41222145801) | completed；PR #440 门禁全绿（30 项：27 成功 + 3 跳过，含 S3 success）；main 课程运行 41222145753 Success、台账运行 41222145801 Success；该提交 23 项 check-runs 全 success、0 失败 |
| 2026-11-01 | SYS-114 | bind-account-form submitOtp durable 加固：等验证码输入框本身的 waitFor（仅改测试） | [#441](https://github.com/HelloMrDuan/kidsCoding/pull/441) | `5a5fa0ef2ddf5ae89a9dfb95b013745438d6eae6` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41227043951) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41227043864) | completed；PR #441 门禁全绿（13 项：10 成功 + 3 跳过）；main 课程运行 41227043951 Success、台账运行 41227043864 Success |
| 2026-11-01 | SYS-117 | lesson-draft-persistence spec 手机端面板修复：断言与加积木前先切 code 面板（仅改测试） | [#447](https://github.com/HelloMrDuan/kidsCoding/pull/447) | `f3770a8f5c96fce4d7fc8c53c4df1b834eb5f6c2` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41241186624) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41241186641) | completed；PR #447 门禁全绿（13 项：10 成功 + 3 跳过）；main 课程运行 41241186624 Success、台账运行 41241186641 Success |
| 2026-11-01 | SYS-115 | lesson-draft-persistence spec 补运行步骤：完成前先等运行成功（仅改测试） | [#443](https://github.com/HelloMrDuan/kidsCoding/pull/443) | `270960a2678b0c01811c08a0ecb4dc7f4149b25c` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41242649304) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41242649272) | completed；PR #443 门禁全绿（13 项：10 成功 + 3 跳过）；接线 PR #446 新头 e2e-blockly 手机+桌面均绿（运行 41241747926）；main 课程运行 41242649304 Success、台账运行 41242649272 Success |
| 2026-11-01 | SYS-116 | lesson-draft-persistence spec 接线进 CI：deploy e2e-blockly SPECS（workflow-only） | [#446](https://github.com/HelloMrDuan/kidsCoding/pull/446) | `9b866acda630bac220913248da23d902d9d2a3f5` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41242649304) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41242649272) | completed；PR #446 门禁 pass、e2e-blockly 成功（含修复后 spec 手机+桌面均绿，运行 41241747926）；main 课程运行 41242649304 Success、台账运行 41242649272 Success |
| 2026-11-01 | OPS-011 | 天机 Cloudflare 主监控平台冷却处理与自动恢复验证 | [#130](https://github.com/HelloMrDuan/kidsCoding/pull/130) | `6c863e3246ba03576d5211b1aace5a1ba93a672c` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41242649304) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41242649272) | completed；生产证据：2026-10-30 20:16:04 CST CF 主监控独立恢复（tj-core-01 自然暂停后），lastResumeAt 推进，备用层该 episode 尝试 0/2 未接管；main 课程运行 41242649304 Success、台账运行 41242649272 Success |
| 2026-11-01 | SYS-118 | A1 ai-python 引擎与 U1 本地平面试点（L01→L05 水果分类器纵线） | [#453](https://github.com/HelloMrDuan/kidsCoding/pull/453) | `3bb49e67a66375f6cf60098f4da038aaa3b239af` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41296248802) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41296248844) | completed；PR #453 门禁 pass（27 项：25 成功 + 2 跳过）；main 课程运行 41296248802 Success、台账运行 41296248844 Success；含空提交 93ee8cd6（0 文件改动，为新头重算门禁） |
| 2026-11-01 | SYS-119 | A1 U3 本地层试点（L01→L06 本地判定纵线） | [#455](https://github.com/HelloMrDuan/kidsCoding/pull/455) | `1ca97ada6d2b63a1f616817b5d221e48710cb3f0` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41304103839) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41304103841) | completed；PR #455 门禁 pass（33 项：30 成功 + 3 跳过）；main 课程运行 41304103839 Success、台账运行 41304103841 Success；含 spec 断言修复（断言改实际渲染表述，引擎在门禁①拒绝行为本身正确） |
| 2026-11-02 | SYS-120 | G2-U1 六课三端真实 Chrome 验收测试与 CI 接线 | [#460](https://github.com/HelloMrDuan/kidsCoding/pull/460) | `6ee706a215b6d13d8eaffb447118f7d93b2cea95` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41407872380) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41407872439) | completed；PR #460 门禁 pass（32+3）；main 课程运行 41407872380 Success、台账运行 41407872439 Success；g2-u1-viewport-trial 在主线 success |
| 2026-11-05 | OPS-020 | P0 LessonWorkspace 共享工作区外壳与引擎适配器（演示）：契约驱动外壳、三端布局、Blockly/Scratch 适配器、规范键草稿、三层行为判定、演示路由与 E2E | [#469](https://github.com/HelloMrDuan/kidsCoding/pull/469) | `651ae7f39361484d35b88a6bcc91d3767e661ecb` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41953458185) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41953458024) | completed；首席独立复核（主聊天 2026-11-05，非 GitHub Review）：vitest 84/84、E2E 32 项、改动文件 ESLint 干净、生产构建成功；已知缺口：新 E2E spec 未接线进 CI（接线为 OPS-021 #473 在途）、次要按钮 28.6px 与运行/停止主按钮 41.7px 低于 44px 惯例（作者已披露，正式课堂接入时再按正式标准复核）、演示范围不含正式课程；下一项 OPS-021 |
| 2026-11-05 | OPS-022 | P0 共享 LessonWorkspace EditorSlot 与运行适配器兼容性修复（D1 + Gap A）：壳挂载 effect 不再遇 editorSlot 直接返回，运行按钮可读适配器；ShellControl 反向通道供槽位工具栏驱动运行/停止/保存；Summary 及现有 Blockly 课程兼容无回归，D2 不在范围 | [#480](https://github.com/HelloMrDuan/kidsCoding/pull/480) | `17229f95471ed9e2ba1d342bf9aff6444facb22c` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41998615519) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41998615548) | completed；PR #480 门禁 37 项：34 成功 + 3 跳过、0 失败；首席独立复核：壳侧 Vitest 93/93、D1 复现去标记后通过、E2E 三端本地 97 通过 / 2 跳过；main 课程运行 41998615519、追踪运行 41998615548、deploy-pipeline 41998615573 均 Success；下一项 OPS-024（同批关账） |
| 2026-11-05 | OPS-024 | Scratch VM CI 稳定性治理：scratch-vm@5.0.300 与 scratch-storage@4.0.0 精确锁定自托管，构建时拷贝到 public/scratch-vm/；两份沙箱 HTML 改同源路径，CSP 去掉 cdn.jsdelivr.net；删除各 spec 的 CDN 拦截，新增 scratch-vm-local 回归 spec 与 CI Job | [#485](https://github.com/HelloMrDuan/kidsCoding/pull/485) | `0a913c6cd70e3ba580f953bff541d7b9458de4e3` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41998615519) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41998615548) | completed；PR #485 门禁 32 项：30 成功 + 2 跳过、0 失败（含新增 scratch-vm-local Job success）；main 课程运行 41998615519、追踪运行 41998615548、deploy-pipeline 41998615573 均 Success；下一项 OPS-021（#473 已合并，关账待办） |
| 2026-11-06 | OPS-021 | P0 LessonWorkspace E2E 接入 GitHub Actions（独立接线）：专用 workflow 与 Playwright 配置，三项目（桌面/平板/手机）真实运行 lesson-workspace.spec.ts，门禁交集可视高度断言，失败 trace/截图/JUnit 上传 | [#473](https://github.com/HelloMrDuan/kidsCoding/pull/473) | `c36dd64eb060566afe24c218c28286907f00e48e` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41961351812) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/41961351800) | completed；PR #473 门禁 23 项：18 成功 + 5 跳过、0 失败；主线 push 触发 LessonWorkspace E2E 运行 41961351795 Success、课程运行 41961351812 Success、追踪运行 41961351800 Success；下一项 OPS-022（已关账） |
| 2026-11-09 | OPS-023 | P0 共享 LessonWorkspace 跨课程切换与引擎生命周期可靠性：同引擎下适配器课切 EditorSlot 课旧适配器错误复用修复；切课时旧运行彻底停止；旧课判定、运行状态、草稿隔离；页面卸载重进适配器释放与重挂载；快速连续切课异步运行结果不串课；Blockly、Scratch VM、Summary 三模式生命周期一致性 | [#483](https://github.com/HelloMrDuan/kidsCoding/pull/483) | `a018f5f72b426ff86ee2c1bf068290bfcf637d1e` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/42549647973) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/42549648009) | completed；实现 PR #483（合并 SHA 4ceb9e87）；PR #483 门禁 38 项：35 成功 + 3 跳过、0 失败；main 课程运行 42549647973（28 Job 全 success，含 scratch-touch-browser）、追踪运行 42549648009、deploy-pipeline 42549647972 均 Success；关账验证主线头 a018f5f7（#496 合并后） |

| 2026-11-11 | SPEC-003 | 四账号 432 节路线归属统一与旧身份规范纠偏：新增 docs/roadmap/AGENT-OWNERSHIP.md（主 Muse=72、2号=144、3号=120、4号=96；18 路线唯一覆盖 432 节），更新 AGENTS.md、docs/roadmap/README.md、docs/product/p0-kitten-workspace/OWNERSHIP.md 指向同一总归属规范；仅治理文档，未改课程台账与代码 | [#512](https://github.com/HelloMrDuan/kidsCoding/pull/512) | `37318a6601f9b4f650147745edcd91b6726298d7` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/43010880193) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/43010880181) | completed；PR #512 门禁 40 项全 success、0 失败；4号复核 PASS（Review 5857864511）；main 课程运行 43010880193（37 Job 全 success）、追踪运行 43010880181 均 Success |
| 2026-11-14 | G1-U1-L01 | 给狐狸一个开场：真实 LessonWorkspace 课堂（狐狸对白执行器、Kitten 工作区三端布局），E1–E10 三端 E2E 已接 CI 并全绿；4号轻量复核 PASS（Review 5889376863）+ 首席最终 V2/Kitten 视觉验收 PASS（本地 E7 数值与 CI 逐字相同）；PR #272 门禁 50 项：48 成功 + 2 跳过、0 失败 | [#272](https://github.com/HelloMrDuan/kidsCoding/pull/272) | `b2d7157fa8ac39643e97a79083ebede61a2e8791` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/43409378544) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/43409378526) | in_review；mergeCommit 与 mainCI 已回填；仍为 outline_not_playable，未独立教研、未儿童试学、未发布，不得标 completed |
| 2026-11-14 | OPS-032 | G1-U1-L01 E2E 接入 GitHub CI（三端分片，SYS-108）：curriculum-content.yml 新增 g1-u1-l01-check-desktop/tablet/mobile 三并行 Job（真实 Chrome、JUnit 数量核对、独立 artifact 上传），E7 拆为平板/手机两测，三片 --list 7+2+2=11；台账 G1-U1-L01 realE2E 已回填 | [#522](https://github.com/HelloMrDuan/kidsCoding/pull/522) | `de3268811e3631a16778c0b6487c331089767b9c` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/43412551754) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/43412551720) | completed；PR #522 门禁 60 项：57 成功 + 3 跳过、0 失败；4号轻量复核 PASS（Review 5889376863）；main 课程运行 43412551754（47 Job 全 success）、追踪运行 43412551720、deploy-pipeline 43412551810 均 Success |
| 2026-11-14 | OPS-031 | P3-U1-L01 E2E 接入 GitHub CI（三端分片，SYS-108）：curriculum-content.yml 新增 p3-u1-l01-browser-trial 三端并行 Job（phone/desktop/tablet 各 3/0/0，真实 Chrome、JUnit 数量核对），台账 P3-U1-L01 realE2E 已回填 | [#519](https://github.com/HelloMrDuan/kidsCoding/pull/519) | `62ae2b8c7426bc0dbba33047937c71e90f1a0eeb` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/43377071438) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/43377071117) | completed；PR #519 门禁 52 项：50 成功 + 2 跳过、0 失败；首席非作者审核 PASS（#519 评论 6845650451）；main 课程运行 43377071438（44 Job 全 success）、追踪运行 43377071117、deploy-pipeline 43377071127 均 Success |
| 2026-11-14 | OPS-029 | Runner 环境修复（Ubuntu 26.04 兼容）：3 个 workflow 共 19 个 Job 的 runs-on 由 ubuntu-latest 固定为 ubuntu-24.04（curriculum-content 17、deploy 1、lesson-workspace-e2e 1），根因 @playwright/test 1.58.2 在 Ubuntu 26.04 无 ffmpeg 依赖表；只改 runs-on 标签，不动步骤/命令/超时/触发/测试范围与断言 | [#505](https://github.com/HelloMrDuan/kidsCoding/pull/505) | `95df5415b9d599b84886c7a791cdb6aae2c97792` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/42765294373) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/42765294536) | completed；PR #505 门禁 43 项：40 成功 + 3 跳过、0 失败；首席非作者复核 PASS（diff 19 处 runs-on，0 处其他改动）；main 课程运行 42765294373（29 Job 全 success）、追踪运行 42765294536、deploy-pipeline 42765294403、LessonWorkspace E2E 42765294407 均 Success |

## Blockly V3 工作区

| 记录日期 | Task-ID | 实际成果 | PR | 合并 SHA | main CI | 状态及遗留 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-18 | OPS-049 | 《小狐狸出场》真实 Blockly 三栏与常驻 Zelos 素材，四关和失败恢复回归，四视口对照，第二课隔离复用 | [实现 PR](https://github.com/HelloMrDuan/kidsCoding/pull/558) | 待主号合并 | 待合并后复核 | in_review。4 号独立复核、预发布用户视觉验收待完成 |
| 2026-11-19 | OPS-049 | 平板舞台与脚本两行、手机实时状态及触控整改。第 2 关四视口实拍，43 条 Chrome 测试 | [#558](https://github.com/HelloMrDuan/kidsCoding/pull/558) | 待主号合并 | 待合并后复核 | in_review。产品 HOLD，课程 CI、4 号独立审核及预发布体验待完成 |
| 2026-11-19 | OPS-049 | 手机缩放移出画布，修复触控命中；拖拽前、松手前和连接后矩形验证通过，更新四视口截图并复跑 43 条 Chrome 测试、455 条单测 | [#558](https://github.com/HelloMrDuan/kidsCoding/pull/558) | 待主号合并 | 待合并后复核 | in_review。4 号独立复核及产品最终验收待完成，课程 CI 依赖 SYS-123 |
| 2026-11-20 | SYS-123 | 原合并 SHA 的旧 Chrome 安装超时作业定向复验，39 条单测和 13 条真实 Chrome 测试通过，主线课程 CI 47/47；#558 同步后再验 47/47。其他旧安装步骤仍有超时风险。 | [#561](https://github.com/HelloMrDuan/kidsCoding/pull/561) | `9c2d639dfad04eeb9f82f40492198442a91beb94` | [main 课程](https://github.com/HelloMrDuan/kidsCoding/actions/runs/44477711899/attempts/2) · [main 台账](https://github.com/HelloMrDuan/kidsCoding/actions/runs/44477711892) · [#558 课程](https://github.com/HelloMrDuan/kidsCoding/actions/runs/44648617820) | completed，4 号非作者复核已记录 |
| 2026-11-25 | OPS-049 | V3 工作区长脚本可用性收尾与编程课堂入口统一（#573）：13 提交，77 文件；G0 第一课 V3 样板、七关导航、运行/保存、guest 隔离、21 块长脚本回归 | [实现 PR](https://github.com/HelloMrDuan/kidsCoding/pull/573) | `ef3cd8e49d8cb0fc91596c31f5c1aa18ce9c0932` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/45543505552) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/45543505664) | completed；PR #573 门禁 58 成功 + 3 跳过；main CI 全绿；ef3cd8e4 已部署（deploys.log + 看门狗确认）；最终版 ca570cae 真实浏览器核验通过（六节 V3 课、运行与保存）；用户视觉验收通过 |
| 2026-11-25 | OPS-052 | G0-U1 六节网格寻路课迁移 V3 工作台（#574）：11 提交，25 文件；六节课复用同一 V3 外壳，旧草稿按 owner 隔离保护，面包屑与文案按授权调整 | [实现 PR](https://github.com/HelloMrDuan/kidsCoding/pull/574) | `ca570cae135369d25d3aa8f36117e8387ec1dd7a` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/45547924719) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/45547924796) | completed；PR #574 门禁 58 成功 + 3 跳过；main CI 全绿；ca570cae 已部署（deploys.log + 看门狗确认）；真实浏览器核验通过（六节 V3 课、运行与保存）；用户视觉验收通过 |
| 2026-11-26 | OPS-053 | G0-U2 六节森林事件课迁移 V3 工作台（#578）：新增 event-v3 模块与 /studio/blockly/event/[lessonId] 路由，六节课复用 OPS-052 同一套 V3 docked 编辑器；旧 /learn/event-lab/<id> 308 到 V3；真实多角色事件引擎、草稿 owner 隔离、旧草稿认领导入均保留 | [实现 PR](https://github.com/HelloMrDuan/kidsCoding/pull/578) | `d08a22ca90ad359bd6c339092e868200273322e0` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/45589634425) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/45589634397) | completed；PR #578 门禁 53 成功 + 2 跳过；main CI 全绿；d08a22ca 已部署（deploys.log 2026-11-25 18:55:50 自动 DEPLOYED + 看门狗确认）；真实浏览器核验通过（十二节入口全部可访问，G0-U2-L01 与 G0-U1-L01 抽样真实运行及保存恢复通过）；用户视觉验收通过；负责人 2026-11-26 正式裁定生产验收通过，核验第 2、3 项为验收预期文案错误、非部署故障，以线上产品文案为准，不改任何页面与课程名称；G0-U1-L01 多一块积木复现证实为旧本地草稿残留、非真实缺陷 |
| 2026-11-27 | SYS-124 | 拆分 scratch-real-vm-shard-s3 为 5 个独立并行 Job（g0u1/g0u2/g0u3/shared/garden，各 timeout-minutes 12）：保留全部测试用例、断言、重试与门禁，不删测试、不弱化断言、无 continue-on-error、不扩大 skip；CI-EXECUTION-STANDARD.md 附录 B 分配表同步更新（全量 148→178） | [实现 PR](https://github.com/HelloMrDuan/kidsCoding/pull/581) | `7c9679764508e50319e91ddc978c6e2833852d17` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/45969482140) | completed；PR #581 门禁 64 项检查 61 成功 + 3 跳过；main CI 57 项 check-runs 全部 success，五分片全部 success；ChatGPT 独立终审 PASS（#581 评论 7214035092，头 46c814bf）；duan 2026-11-27 授权合并；不重新部署生产（仅 CI 工作流与文档改动）；后续 #579/#580/#584 对齐新 main 时须用 Playwright --list 核对 S3 原始全量与新分片并集 |
| 2026-11-28 | OPS-054 | G0-U3 五节循环与规律课迁移 V3 工作台（#579）：五节课复用 OPS-052/053 同一套 V3 docked 编辑器（L01/L02/L03/L05 走 grid-v3，L04 走 event-v3）；旧 /learn/grid-lab/G0-U3-* 与 /learn/event-lab/G0-U3-L04 308 到 V3；草稿 owner 隔离、旧草稿认领导入保留；L06 归 #580，L05 收起任务已实现 | [实现 PR](https://github.com/HelloMrDuan/kidsCoding/pull/579) | `4325b2a95419da29669cdcef15efc1e7e41f23c8` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46095262405) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46095262445) | completed；PR #579 门禁 64 项检查 61 成功 + 3 跳过；main CI 57 项 check-runs 全部 success；4325b2a9 已部署（deploys.log 2026-11-28 10:04:39 自动 DEPLOYED + 健康 200）；真实浏览器核验通过（五节入口全部 PASS，仅核对加载与渲染）；用户产品验收通过（2026-11-28 duan 确认第四批十一节全部通过） |
| 2026-11-28 | OPS-055 | G0-U3-L06《森林节奏演出》：event-v3 补齐真实 sound 能力与可玩课程（#580）：Web Audio 原创合成鼓点，自由试玩逐拍出声；L06 走 event-v3，旧 /learn/event-lab/G0-U3-L06 308 到 V3；草稿 owner 隔离保留 | [实现 PR](https://github.com/HelloMrDuan/kidsCoding/pull/580) | `a58b15b82d2f414de1ae3087bde04d086237198a` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46112663073) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46112663023) | completed；PR #580 门禁 64 项检查 61 成功 + 3 跳过；main CI 全绿；a58b15b8 已部署（deploys.log 2026-11-28 13:47:51 CST DEPLOYED，/api/health 200）；真实浏览器核验通过（空程序按设计不通过、修好后 8 鼓 4 跳与程序一致；音频管线已验证，人工耳听待 duan 本人确认）；ChatGPT 最终代码终审 PASS（评论 7234721343，头 3cc41efb）；另记：AudioContext 状态及节点计数未取得（不得虚构），积木保存重开分离现象尚未定性（后续观察，不阻塞关账）；不重新部署生产（仅台账变更） |
| 2026-11-28 | OPS-056 | Blockly 全课程 V3 统一第四批：lesson-02～lesson-12 十一节迁移 V3 工作台（#584）：统一 launch-v3 路由，旧 /learn/lesson/<id> 308 到 V3；forest-greeting G1～G8 与 legacy-owner 等价测试 16 条纳入 CI；草稿 owner 隔离、旧草稿只读导入保留 | [实现 PR](https://github.com/HelloMrDuan/kidsCoding/pull/584) | `1cb89bde0c6c63408be54b3fb0d4c94701582b91` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46129980966) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46129980957) | completed；PR #584 门禁 66 项检查 63 成功 + 3 跳过；main CI 全绿；1cb89bde 已部署（deploys.log 2026-11-28 18:13:23 CST DEPLOYED，/api/health 200）；十一节入口真实浏览器核验全部 PASS，旧入口 308 正确，lesson-02 第 1 关真实运行回归通过；ChatGPT 终审 PASS（评论 7237147889，头 3f973d22）；关账 PR 仅改台账，不重新部署生产 |
| 2026-11-28 | OPS-057 | Blockly V3 作品编辑模式统一（#588）：已保存的 Blockly 作品在 V3 工作台打开、修改、运行、保存；单角色/双角色/网格作品模式、作品中心与完成页入口、owner 隔离、删除清信封与旧快照、缺失/损坏如实提示；CI 接线补入 ops-057-project-edit job 与 13 文件 Vitest 步骤 | [#588](https://github.com/HelloMrDuan/kidsCoding/pull/588) | `32de763d0c4ea9c7166c2484d60862f40b9077e1` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46142472337) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46142472284) | completed；PR #588 门禁 62 项检查 60 成功 + 2 跳过；main CI 全绿；32de763d 已部署（deploys.log 2026-11-28 20:12:05 CST DEPLOYED，/api/health 200）；生产真实浏览器核验 ①②③④⑥⑦ PASS + 访客 B 隔离 PASS（⑤ 运行/保存/重开 PASS，删除生产未证实：CI 7/7 含删除测试通过，生产界面删除因浏览器自动取消原生 confirm 未证实，3 件测试作品仍留在测试 profile）；ChatGPT 终审 PASS（评论 7238882532，头 f53024f5）；关账 PR 仅改台账，不重新部署生产 |
| 2026-11-29 | OPS-058 | Blockly V3 全课程教学质量、计算思维及知识衔接统一优化（29 节 / 137 关）（#592）：只显示当前关教学内容，三层提示手动逐层展开，六种教学类型按真实关卡映射，错误实验先观察后修复，知识衔接与计算思维矩阵逐关生成（29 节 137 关）；curriculum-content 新增 ops-058-step-coach 门禁与 OPS-058 unit tests 步 | [#592](https://github.com/HelloMrDuan/kidsCoding/pull/592) | `8112f0a7749d16180bb533c36001a47a936c1ca1` | [课程main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46228600706) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46228600697) / [部署main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46228600678) | completed；PR #592 门禁 63 项检查 61 成功 + 2 跳过；main CI 全绿；8112f0a7 已部署（deploys.log 2026-11-29 14:31:20 CST DEPLOYED，镜像 sha256:af15784f…，/api/health 200）；生产真实浏览器核验 ①②③⑤⑥⑦⑧ PASS，④切换关卡生产未验证（main CI ops-058-step-coach 切换测试覆盖，不阻塞）；用户产品验收通过（验收 HEAD 91a9fa29，八项标准全部 PASS）；ChatGPT 最终集成终审 PASS；教学规范冻结；关账 PR 仅改台账，不重新部署生产 |
| 2026-11-30 | RELEASE-105 | G2-U4 六节游戏创作课（#596）与生产配置修复（#597）：六页 SCRATCH_CREATE_GUI_URL 补入部署配置并重部署；真实浏览器重验六课 GUI 加载、L01 完整流程、L03 保存恢复及舞蹈秀/G2-U3-L02/自由创作中心回归全部 PASS | [#596](https://github.com/HelloMrDuan/kidsCoding/pull/596) / [#597](https://github.com/HelloMrDuan/kidsCoding/pull/597) | `3bf84c35d5d0251bed807cc1456d6db725eba389` | [部署main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46394222574) / [追踪main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/46394222597) | in_progress；目录保持未开放（六节无独立教研、无儿童试学，published 全 false）；L03 判定待办留课节作者；关账 PR 仅改台账，不重新部署生产 |
| 2026-12-04 | SYS-125 | Scratch GUI 宿主 CI/CD 自动化：serve.mjs 生产 opt-in（CORS *、扁平布局、bridge-host.html、/health 与 /version.json）、flatten.mjs 铺平并写 version.json、独立 Docker 镜像（多阶段、非 root、HEALTHCHECK）、contract.json v1、serve-prod/flatten 两个新 node:test、scratch-host.yml（test/build/compat/drift-check，只发布镜像、永不宣称已部署）、scripts/scratch-host-deploy/ 四个 hook 脚本 + README（只写仓库、不执行）、check-host-compat.mjs 漂移检查、Web /api/health 返回 GIT_SHA（Dockerfile.web 与 deploy.yml 传 GIT_SHA）；host.js 桥接协议不动，dance-show-starter.sb3 绝不进仓库/镜像 | [实现 PR](https://github.com/HelloMrDuan/kidsCoding/pull/633) | `74dbb46f88833c645d4693117ea09f45adef0898` | 待合并后回填 | in_review；PR #633 为 draft，本地 node --test 6 passed + settle 2 passed、prepare+flatten 端到端实测通过、生产模式 serve 实测通过、vitest 健康路由 2 passed、eslint 0 错误；本地无 docker，镜像构建与冒烟以 CI 为准；机器侧激活（Docker、deploy-agent、GHCR 凭证、starter 目录、8602 映射、备份目录）待部署方按 apps/scratch-host/README.md 核实；自动化部署后的实际验证方案（键盘转发、舞蹈秀首访/回访、自由创作中心、正式课程、课后练习）同见该 README |
| 2026-12-20 | OPS-103 | 账号退出/云进度同步/Python本地runtime/390分类栏（#672）合并 main d86a8dfd，OPS-105 重验收云同步全 PASS | [#672](https://github.com/HelloMrDuan/kidsCoding/pull/672) | `d86a8dfd2497fb7b8226086f17e0e65eeaf7eacc` | [main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/50513208384) | completed；main CI 88成功/1跳过/0失败；productionApproved=false |
| 2026-12-20 | OPS-105 | 阻断整改：promote-gate/011-012迁移/readiness/同源/搜索门禁/SYS-125宿主/提示录音（#674）合并 main 4b792986，OPS-104未通过项重验收 PASS | [#674](https://github.com/HelloMrDuan/kidsCoding/pull/674) | `4b7929868c6f5d7a1908db7b303df081195e99e2` | [main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/50606892797) | completed；main CI 88成功/1跳过/0失败；productionApproved=false，未部署生产 |
| 2026-12-21 | OPS-107 | 访客快照并发原子合并：迁移 013 merge_guest_snapshot 行锁合并（#676）合并 main 2e99b8d6，隔离 prerelease 备份后应用 013（13/13）、promote-gate READY、并发/陈旧/绑定复验四项 PASS | [#676](https://github.com/HelloMrDuan/kidsCoding/pull/676) | `2e99b8d687e8fc5b5ba6d932b621d992388706ac` | [main CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/50737594501) | completed；main CI 全绿；候选冻结 2e99b8d6；真实邮件 BLOCKED、Edge TTS 许可待核实；productionApproved=false，未部署生产 |
| 2026-12-25 | OPS-109 | 受控 Python 试学分支编译失败整改：跳过未纳云端白名单的本机试学作品后再比对云草稿更新时间；保留真实冲突及作品数据。4 个定向测试文件 21/21；原 [CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51719134838) 另有配音/授权门禁失败，未修改它们 | 未创建 PR | 未合并 | NOT_RUN | in_progress；独立堆叠分支；Next webpack 真实 build exit 0、TypeScript 完成、55/55静态页；分支CI与复审待核 |
| 2026-12-25 | OPS-110 | OPS-095 冻结测试分离 P0-U2-L01 两条已提交录音，保留历史 digest/计数，新增清单及运行时索引、文本/声线/hash、MP3 字节 SHA256 的逐条强断言；三文件25/25 | 未开 PR | 未合并 | NOT_RUN | in_progress；未增录音、不扩开放；SYS-105 teacher.png 授权来源待核 |
| 2026-12-25 | OPS-111 | P0-U2-L01 晓晓老师 PNG 精确母版裁剪与 SHA256 核验；项目权利人确认公开 GitHub 分发，登记 authorized；SYS-105、发布门禁和音频索引共5文件42/42 | 未开 PR | 未合并 | NOT_RUN | in_progress；不改变图、录音/其他权利、课程正式开放或生产部署；[开发分支 CI 51733983641](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51733983641) success：4369 单测、13 Scratch、83 Blockly 浏览器测试通过（2 expected fail、7 browser skipped）；构建成功、wake-machine skipped；独立复核和 main CI 待核 |
| 2026-12-25 | P1-U3-L03 | 增加单键和双键失焦清理／再输入两条固定课程夹具，原生 pygame-ce 2.4.1/SDL 2.28.5 7/7；两种错起点及两种失焦变异均被检出，恢复成功；相邻 Vitest 28/28，台账校验通过 | 未开 PR | 未合并 | NOT_RUN | blocked；新增 browser E2E 尚未复验，隔离课堂及独立审核未完成，正式开放不变 |
| 2026-12-25 | P1-U3-L03 | Chrome headless 145 固定夹具7/7，复现元素失焦时实际像素 x420→475；诊断桥传真实 focus-lost 后两次静止、重按恢复；记录脚本、回执与 [开发分支 CI](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51739052779) | 未开 PR | 未合并 | NOT_RUN | blocked；仅证据归档，不改产品或开放范围；独立安全硬停止、真实窗口切换与课堂三端未验收 |
| 2026-12-25 | P1-U3-L05 | 生成原创非音乐声音候选，原生 SDL busy、Chrome 实际 WebAudio 非零 PCM（命中9、漏球18、缺文件0且状态稳定、恢复17）、4/4 课件夹具；生成器与复验回执归档 | 未开 PR | 未合并 | NOT_RUN | blocked；固定探针证据，不新增公开产品音频、不改开放范围；真实隔离课堂、物理试听和独立审核未验收 |
| 2026-12-25 | P1-U4-L04 | Chrome 固定课件6/6、新增边界8/8，S/N/B/L真实按键与Canvas像素验证，坏存档不覆盖状态、重开无旧档，变异失败/恢复；脚本、回执、截图归档 | 未开 PR | 未合并 | NOT_RUN | blocked；游戏会话存档，不替代学生账号作品隔离或课堂硬停止/三端验收；未扩大开放 |
| 2026-12-25 | P1-U4-L06 | Chrome 5/5夹具、两错误起点，真实持续按键/松键/暂停冻结/恢复/重试；失焦原始负例、单纯失焦事件负例、保留轮询的允许键诊断两轮稳定与恢复，归档脚本/回执截图 | 未开 PR | 未合并 | NOT_RUN | blocked；固定主线程探针，不替代隔离课堂、真实窗口切换/三端/独立审核；产品开放不变 |
| 2026-12-25 | OPS-112 | 新版官方 Pyodide 0.29.4/Pygame dev2 严格CSP普通Python通过而真实import失败；原0.27.7严格Worker固定普通Python帧、真实按键/失焦、非协作循环独立停止及新Worker重启通过；新增回执与任务门禁 | 未开 PR | 未合并 | NOT_RUN | blocked；非Pygame课堂，待自包含SDK/ABI和显示/音频/许可证据；不放宽CSP/正式开放 |
| 2026-12-25 | OPS-112 | 官方4.0.9工具链、SDL2.32 static DYNAMIC_EXECUTION=0，两次构建SHA一致；默认video Worker负例screen未定义，启用上游dummy后真SDL窗口软件帧/输入/失焦恢复成功；源码、构建脚本、截图回执归档 | 未开 PR | 未合并 | NOT_RUN | blocked；待静态CPython/Pygame导入、输入/字体音频整合及完整隔离课堂；没有产品/公开镜像改动 |
| 2026-12-25 | OPS-112 | stock CPython3.13.2实际交叉编译，pygame-ce2.5.6.dev2原始单体C/Cython模块静态链接至严格DOM-free Worker，真 import/display/draw/font/event/实际帧/宿主焦点与非协作硬停重启成功；两级构建与复验脚本回执归档 | 未开 PR | 未合并 | NOT_RUN | in_progress；候选导入突破而非课堂验收；学生运行器、async/SDL held/audio/三端/许可仍待，不公开二进制或改变开放范围 |
| 2026-12-26 | OPS-113 | C0四单元28固定自写教学样例原生C++17 182/182、77故障检出；原生隔离探测失败，未绕。官方WASI SDK固定WASM 182/182，进一步真实Chromium独立编译Worker动态编译原28源代码并运行182/182，七个扩展验证含源码编辑、真实编译诊断、中文拆分、64位、停止重来。证据 docs/roadmap/evidence/C0-browser-compiler-private-spike/ | 未开 PR | 未合并 | NOT_RUN | blocked；只私有可信固定样例，第三方编译器独立评估、任意学习者隔离/资源、V2真实课堂和独立验收仍待；102正式开放不变 |
| 2026-12-26 | OPS-093 | P3-U1/U2/U3/U4四单元418实际原声线免费静态MP3、420引用、28私有原V2课堂140实际静态播放、四代表课声音活跃期间真实Pyodide运行；逐单元内验包交负责人，原索引恢复，详细证据 docs/roadmap/evidence/P3-private-voice-route-acceptance/ | 未开 PR | 未合并 | NOT_RUN | in_progress；仅内验，独立人工听评、教研、实物和公开分发授权待；无新开放 |
| 2026-12-26 | OPS-113 | C1-U1/U2 14原创可信固定算法参考程序，原生及真实浏览器动态编译978/978输出、479故意错误检出；见两个单元trusted-native-browser-spike证据 | 未开 PR | 未合并 | NOT_RUN | blocked；C1课堂、任意学习者隔离、教研、录音、独立验收尚未批准；目录todo不变 |
| 2026-12-26 | OPS-113 | C1-U3/U4各7参考源码399/399原生与真实浏览器动态编译；全C1四单元28参考源码，各1776/1776实际输出、896故意错误检出，原始收据与源码入库 | 未开 PR | 未合并 | NOT_RUN | blocked；未独立安全审查/原V2真实课堂/正式配音/独立教研，不开放 |

### 2026-12-26 R0-U1 待审技术接续
| 日期 | Task-ID | 工作范围 | 原 PR | 证据与剩余边界 | 状态 |
|---|---|---|---|---|---|
| 2026-12-26 | R0-U1-L01–L06 | 继承真实旧执行器、测试与历史详案；修复虚拟顺序及值边界；原62测试，新7先红后绿，本机及浏览器各69测试，三视口36模型结果 | #311/#407–#411（关闭未合并） | docs/roadmap/evidence/R0-U1-inherited-simulator-regression/；模拟器非真实器件、安全认证或正式课堂；待独立教研安全、V2接入、保存、CI；无新音频 | todo（阶段一证据，不冒充课程完成） |

| 2026-12-26 | R0-U2-L01–L06 | 原71测试+新增3，修复类型边界，本机与浏览器各74，三视口36实际模型结果 | #412–#417（关闭未合并） | R0-U2-U4-inherited-simulator-regression/；模拟、不代表真实课堂或设备 | todo |
| 2026-12-26 | R0-U3-L01–L06 | 原73测试+新增2，本机与浏览器各75，三视口36；严格虚拟输入 | #418–#423（关闭未合并） | R0-U2-U4-inherited-simulator-regression/；无真实硬件或实际交通控制 | todo |
| 2026-12-26 | R0-U4-L01–L06 | 原78测试+新增5，本机与浏览器各83，三视口36；虚拟记录/脚本/答辩边界 | #424–#429（关闭未合并） | R0-U2-U4-inherited-simulator-regression/；无真实拍摄、发布或账号；仅待审第一阶段 | todo |
| 2026-12-26 | S0-U1-L01–L06 | 继承6旧模拟器，57原测试+5新增；修复旧网址可靠性泛化、虚拟文件夹与复查边界，本机与浏览器各62、三视口36 | #309/#384–#388（关闭未合并） | S0-U1-inherited-fixture-regression/；固定题卡不是真实网站安全判定，无外部请求或真实用户 | todo |
| 2026-12-26 | S0-U2-L01–L06 | 恢复原61测试+3新增，虚构口令/消息卡边界；本机和浏览器各64、三视口36 | #389–#394（关闭未合并） | S0-U2-U4-inherited-fixture-regression/；无真实凭据或账号安全判定 | todo |
| 2026-12-26 | S0-U3-L01–L06 | 恢复原61测试+3新增，消息来源卡/协作互查；本机和浏览器各64、三视口36 | #395–#400（关闭未合并） | S0-U2-U4-inherited-fixture-regression/；无真实授权或分享 | todo |
| 2026-12-26 | S0-U4-L01–L06 | 恢复原61测试+3新增，模拟备份检查与再次恢复重验；本机和浏览器各64、三视口36 | #401–#406（关闭未合并） | S0-U2-U4-inherited-fixture-regression/；无真实文件操作、更新或网络 | todo |
| 2026-12-26 | M0-U1-L01–L06 | 继承几何模型，44原测试+3新增，修方形、退化几何与深度边界，本机及浏览器各47/47，三视口36 | #306/#312/#315/#316/#317/#319（关闭未合并） | M0-inherited-math-model-regression/；阶段一固定模型 | todo |
| 2026-12-26 | M0-U2-L01–L06 | 原48+2新增，斐波那契月份边界；本机及浏览器各50/50，三视口36 | #320/#322/#323/#324/#326/#327（关闭未合并） | M0-inherited-math-model-regression/ | todo |
| 2026-12-26 | M0-U3-L01–L06 | 原48+3新增，虚构等票与图表边界；本机及浏览器各51/51，三视口36 | #329/#330/#331/#333/#334/#336（关闭未合并） | M0-inherited-math-model-regression/；无真抽奖、钱、个人调查 | todo |
| 2026-12-26 | M0-U4-L01–L06 | 原48+2新增，虚构价格/服务时间边界；本机及浏览器各50/50，三视口36 | #337/#338/#340/#341/#343/#344（关闭未合并） | M0-inherited-math-model-regression/；无真实购买 | todo |
| 2026-12-26 | D0-U1-L01–L06 | 原48+3新增，静默节拍符号与虚拟贺卡未发布；本机及浏览器各51/51、三视口36 | #308/#345/#347/#349/#350/#351（关闭未合并） | D0-inherited-interdisciplinary-model-regression/；无真实音频发布 | todo |
| 2026-12-26 | D0-U2-L01–L06 | 原48+2新增，虚构天数与分类；本机及浏览器各50/50、三视口36 | #353/#354/#356/#357/#359/#360（关闭未合并） | D0-inherited-interdisciplinary-model-regression/；非真实环保指导 | todo |
| 2026-12-26 | D0-U3-L01–L06 | 原48+1新增，模拟工程标签；本机及浏览器各49/49、三视口36 | #361–#366（关闭未合并） | D0-inherited-interdisciplinary-model-regression/；非现实工程/安全证明 | todo |
| 2026-12-26 | D0-U4-L01–L06 | 原52+3新增，空白/未知内容和反馈拒绝；本机及浏览器各55/55、三视口36 | #367/#368/#369/#370/#382/#383（关闭未合并） | D0-inherited-interdisciplinary-model-regression/；未真实发布/无障碍合规 | todo |
| 2026-12-26 | G0-U3-L06 | 纠正逐课漏记 todo→in_review（原产品OPS-055已关账）；74原单测、原三断点与独立首关访客A/B/A实际恢复通过；全五关原用例重试到完成回放与保存、刷新崩溃 | #580、#589（均已合并） | 历史实现 a58b15b82d2f414de1ae3087bde04d086237198a；真实main CI 46112663073及46112663023成功；G0-U3-L06-dot-current-regression/保留首轮及重试失败 | in_review；全量当前E2E、真实设备/独立教研/人工耳听待完成；正式102不变 |
| 2026-12-26 | G0-U3-L06 | 独立本地正式构建exit0（55/55静态页），原完整五关桌面及Pixel7模拟各1/1，作品回放、保存重开、A/B/A隔离全部通过；原失败留档 | #580/#589 历史已合并 | G0-U3-L06-dot-current-regression/production-build-retry/；不修改原断言、0外部请求、不发布 | in_review；真实设备/注册账号、人工耳听、独立教研待验，正式102不变 |
| 2026-12-26 | G0-U1-L01–L06 | 继承原课堂，143原单测、真实本地正式构建桌面10/10（六课+入口/积木/保存隔离/三断点），Pixel7模拟6/6完整原五关 | 历史原PR/OPS-052保留 | G0-U1-dot-current-production-regression/；原断言无修改、零外部、不发布 | in_review；原真实设备/注册账号/独立教研门禁保留 |
