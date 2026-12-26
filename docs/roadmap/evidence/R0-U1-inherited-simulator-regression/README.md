# R0-U1 第一阶段旧源码继承与复验（2026-12-26）
 
原六个 PR 已关闭、未合并。以下原始提交完整恢复各自 executor、unittest、README、LESSON-DESIGN；未覆盖新主线或现行总账。原说明文件仅作为历史出处，其中“5V”、引脚、读数和检查项都是虚构模拟参数，并非实际设备接线、用电安全标准或硬件建议。

|课|旧 PR|原 head|
|---|---|---|
|L01|#311|5fd3d87039b047f1bbaee1f128459aa5df4e024e|
|L02|#407|6cffd30513754ef0596e52a4413391dd6ab11fd2|
|L03|#408|fc49cb89178223a8c0c7a17353fc139f41fec83e|
|L04|#409|c98f634878abbf3873e00bd0f16c7a598f22b54c|
|L05|#410|b89f288603e70e9c4b66323147183cb298176c7a|
|L06|#411|3e07e68a97e58b427a5d19f528b976ece347dfea|

原 62/62 unittest 重新运行通过（kc-r0-u1-original.log）。新增七测试先红（九个断言失败、两个异常），保留原日志。修复：不允许虚拟未通电读取、非整型读数；安全模拟必须在记录前完成检查且禁止事后补；欢迎牌所有虚拟组件先于按下、按下只能展示；虚拟拍数必须有限。修复后 69/69 通过。测试均针对离线抽象状态，不证明真实电路安全。

实际 Chromium 本地 Pyodide 0.27.7 再运行全部 69 测试通过并在 375/768/1280 三视口验证六个固定模型共36项成功/缺少开始事件反例、无外部请求；详见 browser-receipt.json 和 browser.log。仅视觉化结果及原示例的静态音符数据，没有产生音频、接触硬件、模拟真实安全认证或注册课堂。

复验：仓库根目录 `python -m unittest discover -s examples/blockly/r0 -v`；安装原项目锁定依赖以后 `KC_REPO="$PWD" KC_CHROME=/path/to/chrome-headless-shell node docs/roadmap/evidence/R0-U1-inherited-simulator-regression/run-browser.mjs`。锁定 Pyodide 本地资源，无真实账号、无任意学员程序执行。

六课仍为 todo/outline_not_playable。所缺为正式详细教案/虚拟 V2 课堂集成、独立安全与教研审核、真实受控浏览器/保存流程、课程 CI、儿童试学。没有新配音授权、不录音；不更改102正式课程，不合并部署。
