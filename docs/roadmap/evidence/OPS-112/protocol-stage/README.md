# OPS-112 正式产品源码第一步：可信父页媒体协议

新产品 TS 文件与 Vitest 已在**独立干净开发分支** [dot/ops-112-pygame-protocol](https://github.com/HelloMrDuan/kidsCoding/commit/f765888c26eac42d618fa7fa36515d19b6429ceb)（父提交为当日最新 main 54ca0f001cbb3bb52801d3080f86e59ecda3f956，tree 2a4baa5ebabc3ad67f5d4fe54d0631c4471471a5）入库。该可独立接续的两个源码文件最初在最新 Claude/OPS证据栈上实现，针对其真实640×360与PCM协议，不重做课程；干净分支不包含 Claude 两个公开分发权未确认的新增 MP3，因此其普通 CI 构建不扩大这两个录音的分发。没有移除原栈有效文件，不改 main、不合并、不部署、无新增二进制和媒体、无正式课程开放。后续整合时按实际源文件 SHA 或 cherry-pick 精确引入该两文件，保留 main/Claude 对应有效成果和最新证据，不直接替换另一栈。

实际新增 `apps/web/src/features/python-lab/pygame-runtime-protocol.ts`，精确 opaque event.origin/iframe Window 身份、当前正整数 run id、loading/running/stopping/finished生命周期、真实640×360 RGBA准确921600字节、PCM44100/2ch/512准确2048字节、一帧三PCM信用、严格序号与ACK、源5000字符、stdout累计16384字符和256消息、error2048字符。Stop立即作废在途媒体与ACK，只接受同ID STOPPED；新run不接收旧包。模块只管理可信父页消息准入与credit；不接收/执行学员代码、不添加课程或产品路由、不建立音频节点。这是实际产品源码，而不是已接入的产品课堂。

## 实际测试

- Vitest 4.1.2：新增协议测试6组及原 P0/P1 Python assets 3组，共9/9通过（两文件），原自托管 Pyodide 资源路径不变。
- TypeScript 5.9.3（与项目 lock 完全同 SHA512）独立严格类型检查新源码通过。全仓 tsc baseline 和改后均117条相同现有诊断、无新文件问题（如旧脚本 mjs 声明不全/Playwright测试），不把全仓 tsc 假报绿。
- 使用 TS 实际编译产物挂接前面已验证的严格 iframe live-u4 和音频 fixed dev harness，不变更其原 Python 源。通过 `prepare-real-browser-check.py`、`prepare-real-audio-check.py` 实际注入父页导入与事件验证；此前两项诊断的 READY 消息映射到统一 LOADED，credit ACK 映射回固定探针 ACK，原探针仍采用自己的受信分帧。没有新学员任意源接入。真实 Chrome145：
  - [真实640×360三viewport回执](real-frame-receipt.txt)：原 P1-U4-L06 真持续键、松键、失焦重复恢复、暂停、慢ACK下真实运动、Stop10.6/10.6/12.4ms、重启x320，旧帧0；正常27.9/27.9/27.5fps，首次键至像素51/31/62ms，非真机承诺。
  - [真实混音器/WebAudio回执](real-pcm-receipt.txt)：原 P1-U3-L05 命中9/漏球18/混合20，删文件0且游戏输出不变，恢复20；故意真实迟到PCM seq7由境界拒绝，Stop3.3ms、输出归零、旧run调度0、新run正常播放。真实数字PCM，非物理设备试听。
  - 以上真实 browser 测试使用产品 TS 模块而非重新手写验证器；固定测试页不是真实 owner课堂路由，仍待整合。

复现：从干净源码分支取出两个 TS 文件至最新本地 Claude/OPS栈相同位置；应用仓库已有依赖锁。生成到本目录下临时子目录（不要提交生成产物）：`python prepare-real-browser-check.py ../live-u4 generated`，`python prepare-real-audio-check.py ../audio-pcm generated-audio`；用锁定 TypeScript 5.9.3 将 `apps/web/src/features/python-lab/pygame-runtime-protocol.ts`（--strict --target es2017 --module esnext --lib DOM,ESNext）编译到两个 generated 子目录，按对应原证据运行脚本配置本地 runtime 的 OUT_DIR、PYTHON_STDLIB_ZIP、CHROME_EXECUTABLE 及音频 SFX_DIR。真实浏览器输出见上述收据。

下一步：本地开发统一图形/音频 runtime C入口与 Python运行生命周期（实际用户代码仅 opaque Worker、固定内存并独立Stop），真正产品hook+舞台组件依现有设计和 owner草稿机制、完整课程 fixtures case判定/隔离与UI验收。通用运行安全门禁与独立审核未完成，不得公开运行二进制/正式课程。当前 OPS-112 in_progress，12正式课 blocked。
