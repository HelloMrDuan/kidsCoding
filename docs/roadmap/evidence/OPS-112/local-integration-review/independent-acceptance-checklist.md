# OPS-112 独立验收清单（2026-12-26 07:28 CST；尚未批准发行）

## 钉住真实候选
- 清洁组件 120cc750287af5ce81e29aa4e49ee517bb76ac0d/tree19808e64842c1652b50b12d0965fce64c5f8dcc8 + 原课堂42b1749de12312f857029f6640e18727ca65acef/treec161c398f274611f3f7cc7cc964b4f1a0fae5c55，按同目录 reconstruct-local-integration.py 从两个确切源码树复建。原主线八个OPS108文件、3870原语音索引、授权老师PNG不变，明确排除两未确认录音。此前真正全量430文件4424通过/2预期失败，边界另2/2，生产模式本机构建完成。
- 私有复验时只把 wav-v2-regression/local-preview-route.tsx 与 assets-sha256.txt 指向的六件确切本机资产、同一候选 frame.html 放到新隔离工作树；本机回环127.0.0.1:3037 与 KC_LOCAL_PYGAME_PREVIEW=1。不得提交路由、运行二进制、未确认WAV、未确认录音，不向公网暴露。源码/工具链/源码包核对见 cpython-repro、relink-review、dependency-audit。
- 使用新建无真实个人资料的测试浏览器，运行已附脚本。每项记录实际设备/浏览器版本、候选SHA、观察结果、失败/重试，记录中不含账号、会话令牌、密钥、实际进度内容。不得模拟真实登录并声称真实账号验收。

## 最新已观察（不是主线CI或独立评审）
- 整合候选附加本机资源后的原L01：两个完全独立的浏览器上下文通过真实服务端各自获得 httpOnly 访客cookie，并验证不同的真实owner。A两gate修复、保存和重开真像素98/76/54。实际非协作程序真像素77/88/99进入循环，在同一document应用真实B测试cookie并发送focus revalidate；B舞台透明、iframe0、不见A作品，恢复A后同作品像素98/76/54，2份虚构进度信封逐字节不变。未打印真实或虚构身份值/进度内容，非登录账户或跨设备。
- 整合候选原L03：两个原gate通过；375×812 viewport + Chromium hasTouch，文档宽等于视口；真实触摸tap舞台可聚焦，但船保持x320无发射，页面按钮没有移动/发射/键盘替代。通过模拟外接键盘真实像素x320→360、松键稳定、Space实际黄点(360,148)，触摸Stop后iframe0。这**确立当前纯触屏键盘操作缺口**，不能等同手机可玩。实际物理设备尚待。本机截图 mobile-touch-result.png，保持现有V2不改；建议仅触屏舞台内使用已有V2按钮组件提供当前课程确需键，桌面不变、按住与释放及失焦/取消/Stop清理严格复用现有协议，对同时按键及切屏提供实际正反恢复。任何UI变更需负责人先明确批准，未批准不实现，先保留现有课程。移动设备若使用物理外接键盘仅是可另行实际验证的受限模式，不能宣称纯触屏可玩。

## 独立人审必须执行（待）
1. 任选两个经明确授权的测试学生账户 A/B，建议新建测试数据而非真实儿童资料；在**隔离测试数据库**中真实登录。两个真实登录会话分别保存不同练习作品、创建本机草稿、重开后运行确认源/画面；A/B切换过程中旧运行必须退役且旧结果不进入新账户。检查当前预览作品仍仅本机保存，不冒充云同步；正式云作品列表的访问边界与跨设备同步用已有正式可玩课程作为对照，不能把私有预览登记成正式进度。确认真实RLS/服务端会话隔离，不用前端mock代替。真实账号密码不进入报告。
2. 只在授权测试环境执行 Supabase 测试。当前云机无 docker、Supabase CLI、psql。仓库 apps/web/supabase/config.toml 与 local-supabase-setup-core.mjs 要求 Docker/CLI，并执行 start 与 db reset；只可在**新建专用测试项目/容器**、确认绝无生产连接或已有数据后使用，禁止重置现有数据库。当前未执行，无生产凭据访问。已有 portfolio-cloud-isolation-ux303.spec.ts 明确为mock展示层，不是实际认证/RLS证据。
3. 实际桌面/平板/手机逐项验证编辑、结果切换、输入、运行、停止、退役、恢复与作品。纯触屏需等批准的操作方式通过，不将浏览器模拟说成实物；有硬件键盘分别验证真实键盘模式。跑原U3-L03发射、L06真实Retry点击，U4-L01菜单键、L04会话保存删除、L06完整自然60秒胜负路径。真实试听 hit/miss 和晓晓/晓伊选择、音量、停播恢复；当前数字PCM不代表人耳。
4. 由非开发者教研复核12课与两综合项目各教案/分层提示/独立原创练习、两位真实同伴试玩反馈与学生讲解。不能自行给原创性和项目正式等级，独立审核记录独立于提交者。
5. 许可审核：核实老师PNG特定授权、两未确认旧MP3及新增静态配音实际提供商之授权；原WAV音效权利待独立确认；准确核查历史FreeSans0.4适用GPL及例外（不得套用新版），完整对应源码/重链接对象、全部实际链接组件的notice。私有源/对象真实性已经技术验证，不代表独立许可批准；配音未获授权不合成、不发布。
6. 所有上述证据与真实PR/CI、独立评审齐全，再由负责人决定合并/部署/正式范围。本执行端不自动合并、部署、扩大正式102个开放ID；OPS-112 in_progress，P1-U3/U4 12课 blocked。

10:29: route-specific physical touch test matrix is recorded in [physical-touch-acceptance-matrix.md](physical-touch-acceptance-matrix.md). A generic left/right/fire bar would not cover actual original held-key cancellation, save/invalid/delete, numeric difficulty and peer P/R/S/L/C exercises. The pending touch-control decision is unchanged; this is test-only evidence, no mobile UI or desktop changes.
