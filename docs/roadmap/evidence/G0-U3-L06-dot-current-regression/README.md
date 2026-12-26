# G0-U3-L06 真实历史课堂复验与逐课台账纠正
2026-12-26；当前开发基线 remote 36980ffed052bc24ca13fa841a25f0ce742ca3c2。原 #580 / #589 均真实 merged=true；实现 merge a58b15b82d2f414de1ae3087bde04d086237198a，关账 2e4859377d8b1d9b52e2929e68bfc40bf3b93e09。历史主CI run 46112663073（读取 jobs：30 success）及 46112663023（task-ledger success）。旧产品 OPS-055 已completed，逐课遗漏为todo；实际源码、历史证据均存在，不重复开发。只改逐课为 in_review 并补证，保留 lessonReview=null、catalogStatus 和 release-evidence-v1.json，绝不扩大正式102节。

实际复验：
- 原 6 单测文件 74/74，含现有 event-v3 原创基础鼓点、run adapter、event engine、课程与练习及契约。
- 原 grid-lab.spec.ts 中完整五关浏览器用例首次 desktop 到 Practice B 首次运行反馈 idle 断言失败；其后同会话本地服务断连，三断点和mobile未实际完成；初次本地省略 predev 复制Blockly媒体导致404/解码错误。保留初次日志。
- 已从锁定本地依赖执行原 copy-blockly-media 脚本，独立本地服务重跑同一 desktop 原测试；前四关、创意、原WebAudio节点/鼓点/停止重跑、完成作品回放和保存芯片断言已执行至 page.reload；刷新页面崩溃，完整用例仍未通过、无最终作品刷新与完整移动回归结论。没有改原断言；静音输出、不录音、不下载或合成新音乐，不代表人工耳听。
- 独立服务原三断点测试成功：1440×900、768×1024、375×812实际进入、空循环错误判定与无横向溢出。
- 独立短用例首关错误→修正→8鼓→保存、A/B/A新页面：首次断言 B 键必须null 不成立，B自动保存的是空初始题卡而不是A的作品；随后新增用例更正为若存在B草稿则检查零passed/空循环，实际运行B为空程序0鼓、A原保存程序不变，恢复A程序实际8鼓，全部断言通过。明确只是本机虚构访客，不是真实注册账号，不是完整五关成品重开验收。两个追加测试文件和日志保留。
- 本地 Next dev、禁用真实Supabase/AI，Playwright route 仅localhost，后续批次拦截外部路径；无外部请求记录（首次 guard 抛错阻止外部请求），无真实学生数据。真实设备、人工耳听、独立教研、试学和完整五关长流程依旧门禁。

复验路径：原测试 `apps/web/tests/e2e/grid-lab.spec.ts` 以临时副本追加 guard + draft-retry.addition.ts.txt；配置项目 desktop Chrome（必要时指定本地 Chrome headless shell），--mute-audio，baseURL 改为追加guard一致的本地端口、KC_UNRELEASED_COURSE_PREVIEW=1、NEXT_PUBLIC_SUPABASE_TEST_MODE=true、真实连接变量全部为空；运行原 predev 的本地Blockly media copy，避免第一次漏复制。在新临时服务分别跑原G0-U3-L06节奏演出、原三断点和新增短用例。各次失败日志已保存并清除本地绝对路径/ANSI颜色；不以修订新增短用例替代完整原流程。禁止正式发布、生产部署、外部配音。
