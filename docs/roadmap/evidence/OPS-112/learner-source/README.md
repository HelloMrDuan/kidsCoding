# OPS-112 真实可编辑源码运行候选（不开放）

把 [统一固定候选](../unified-fixed/README.md) 的固定源码白名单改为真实受控 Worker 内 Python 源码数据：可信父页沿用当前产品 c9e7acf→b1a411a2 控制器，编辑器文本通过原 INIT.source 字段传入严格 opaque iframe/Worker，UTF-8 私有 MEMFS 文件、Python compile+eval（仅在固定静态 CPython/WASM 内，**没有在父页/主机执行学员源码或 JS 动态求值**）。原静态 SDL/Pygame 异步循环、帧、键盘、鼠标、PCM 复用；不注册正式课程或发布运行器。

## 尚未完整安全批准的当前防线

- 父页和 Worker 双重 5000 UTF-16 字符/20000 UTF-8 字节限制，受控资产大小、固定96MiB WASM不增长、原CSP connect-src none、opaque iframe、独立Worker和新私有运行实例。JS byte stdout/stderr 汇流在 Worker 先限16000字节/128消息，父页继续原16384字符/256消息门禁。真实超限停止而非假绿；加载30秒、运行120秒、Stop硬终止由原父页控制器管理。
- 引擎初始化和资产安装后只读 MEMFS（现有游戏课程短期会话状态不需要写真实磁盘）；文件系统写、创建与其他数据修改通过封闭的 runtime FS 入口拒绝，文件描述符上限64。进度/草稿/所有者数据不在解释器内，不注入 host 数据。C link wrapper 明确拒绝底层 POSIX socket/socketpair/connect；仍以原浏览器 CSP/opaque origin 为真正外层隔离，**不能声称完整安全审计或覆盖所有 syscall/文件路径/DOM 和资源滥用**。学生输出/内存数据不是真实成绩。
- 不能部署、不能发布静态运行二进制：静态 LGPL/可重链接义务、第三方依赖/素材授权、独立审查、全部64原课夹具和真实通用输入字段、三端/账号作品及资源/重复实例完整验收待完成。晓晓/晓伊教学音频保持原静态体系，本任务不新增任何公开录音。

## 实际结果

[最终真实 Chrome145 回执](receipt.txt)（真实产品父页 controller，真实 Pygame + stock CPython 3.13.2、SDL2.32、96MiB fixed Emscripten 4.0.9）：

- 未改原 P1-U4-L06 source 4973字符从实际 textarea传入，真实画面x320→336，松键稳定336，Stop14.8ms。
- 两份真实编辑后的 Python source 产生不同实际 Canvas 首像素 [12,34,56,255] 与 [98,76,54,255]，各正常输出并结束；普通同步 Python print通过，语法错误有真 CPython SyntaxError；最初 CPython buffered stdout导致无输出，见[负例](buffered-output-negative.txt)，改 `buffered_stdio=0` 后通过。
- 只读文件写入拒绝，输出20K实际截断16000字节且状态error，150MiB尝试分配触发真实 WASM OOM并清理，后续恢复可运行。最初 socket API 表象检查失败、未达门禁，见[socket初始负例](socket-api-negative.txt)；加明确 C link wrapper 后，该本地测试网络 API 报 unavailable，loopback测试服务实际 WebSocket upgrade 0。只测本地受控服务，不外推全部漏洞。
- 真实 learner Python 无限循环的独立Worker期间父页heartbeat+7；STOP ACK13.7ms，真实CDP相同worker target约204ms后消失；新实例普通源码正常输出 fresh session。与前一统一固定候选约2秒资源退役不同，实际 teardown 时延并非固定。未验证复杂多实例内存峰值/所有边界。首次基础通过[回执](first-pass-receipt.txt)；最终测试含追加OOM/仅本地网络负例。
- 最终本地 WASM SHA256 `b2bba6c432647d1186bdc51e37c835c0dbd6d1f2b1532490c057ea745210b0fd`、JS `2ec51218fb86e888726369642def9ed4083ea2f3ece3b525a576f62533a96612`；[构建回执](build-receipt.txt) 与 [独立复建回执](rebuild-receipt.txt)（JS/WASM逐字节一致）。此处已是真编辑器源码可运行，不再是固定源白名单，但只是非发布的初步隔离候选。保留12课blocked、OPS112 in_progress。

## 复验

按上一统一静态候选的工具链及真实原课源码复建，设置同样 EMSDK_ROOT、CPYTHON_SOURCE、SDL_BUILD_DIR、COURSE_STATIC_DIR、OUT_DIR、CODE_REPO、PYTHON_STDLIB_ZIP、SFX_DIR、CHROME_EXECUTABLE 和 COURSE_DIR（上一 unified-fixed 构建输出，含原课源码）：

```sh
bash "$EVIDENCE/build-learner.sh"
cp "$EVIDENCE"/{frame.html,parent.html,run-learner.mjs} "$OUT_DIR/"
cd "$CODE_REPO/apps/web"
./node_modules/.bin/tsc --strict --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --lib es2022,dom --outDir "$OUT_DIR" src/features/python-lab/pygame-run-controller.ts
sed -i -e "s|'./pygame-runtime-protocol'|'./pygame-runtime-protocol.js'|" -e "s|'./pygame-audio-sink'|'./pygame-audio-sink.js'|" "$OUT_DIR"/pygame-run-controller.js "$OUT_DIR"/pygame-audio-sink.js
node "$OUT_DIR/run-learner.mjs"
```

只对本地可信测试的自有 loopback 服务、真实 Chrome 和本地运行资源；开发证据不授权任何生产部署/发布。下一步确立学生运行与教师固定判定的独立参数/输入边界及资源退役审查，在真实通用 Worker走全部原课程数据（不执行于宿主），并维护原评分/作品隔离。
