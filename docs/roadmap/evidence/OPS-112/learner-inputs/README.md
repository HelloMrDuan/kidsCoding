# OPS-112 P1 U3/U4 完整真实可编辑源课程回归

产品 clean 分支 [747cd9ad](https://github.com/HelloMrDuan/kidsCoding/commit/747cd9ade7e412e0600f0a70a4fa9c2929ca29a5)，tree `1d44d52637716fcf1f1875e568be41163e2f7ea1`。新增独立 `pygame-runtime-inputs.ts` 与测试、调整原 Run Controller 与测试，5 files/32 passed，独立 TS strict 源与测试通过。分支新 CI 待核实。只扩展真实输入数据路径，不开放课堂、不推送 WASM/音频，不合并部署。

## 输入边界

基于原 UnitField / UnitCase 的既有长度/类型约束：仅现有 P1 U3/U4 八个字段，四整数 frames/start_x/speed/step_ms（−10000~10000）、command/scenario原文本≤160、keys/scenes最多12条非空文本每条≤32。保留 JSON **文本**作为普通课程场景输入，包括错误场景；不把输入拼接到程序、不任意设置 globals 名称，独立快照防异步期间变更，不传 expected/owner/账号隐私等。产品 RunFromGesture 在资源加载前验证并单独传送数据，实际 Worker 注入**编译后的同一产品验证器**再次校验，独立 JSON 文件≤8192 bytes，Python 再按类型/数量/长度校验，仅允许已知字段；原源码原封不动。课程实际 caller 仍需选择每课字段，不可跨课混用或把教师固定判定输入当服务端可信成绩。

## 真实执行证据

- 从最新原证据栈重新导出12课+2项目共64夹具，SHA256 `d353d73534ad97a8e9247936721e599aa84d19972fdc72f93e27fe2f17a3a331` 与之前一致。所有原 source/starter 作为实际编辑文本传入原产品 Controller → INIT.source + inputs → 严格 opaque Worker → 私有受控 CPython/WASM 数据文件，**不预编译固定课或嵌入答案**。expected 留在本地测试进程，永不发给 Worker。使用真实 Chrome 145，两独立页面串行逐run并行执行，fresh frame/Worker每个参考及错误起点各一次。128次原课实际执行；另真实验证拒绝含 expected 非法字段、恢复正常输入。
- [实际完整 JSONL 回执](receipt.jsonl)：64/64 原参考输出完全一致、28/28 教学错误起点分组在实际程序输出/运行错误上至少一条检出；未拿输入校验失败或测试超时算错误检出。参考实际117张RGBA帧、25个 host WebAudio 非零监测块；部分原案例只检查短时/文本逻辑，未声称每条都有画面。每个结束后 iframe 0。
- WASM `e43120c2a0322fad74f3e516ff319b4622d3f58f4acec91b854b06dfb2225ad9`、JS `8e06ba7d62184fd95e82354d48b424bcb6c2cd1e8d3398ab0e375967f018f319`，原严格CSP、96MiB固定、只读FS/64FD、POSIX socket拒绝/输出限制同 [learner-source](../learner-source/README.md)。[构建](build-receipt.txt) 和 [独立复建回执](rebuild-receipt.txt) JS/WASM 逐字节一致。所有运行资源仅本地，不发布。
- 本专项证明全部原课程固定教学夹具通过真实可编辑源路径，仍不代表真实正式页面、学生修改所有边界、实际移动硬件、作品所有者/上传云端、独立教研审查、生产部署和静态LGPL可重链接义务验收。12课仍 blocked；OPS112 in_progress。角色教学配音原晓晓/晓伊不改，无新增公开音频。

## 复现

先复建 [learner-source](../learner-source/README.md) 原依赖，设置原相同工具链环境，另外 checkout 上述 clean 产品提交、按锁定依赖安装。先通过 [原课导出器](../course-compat/export-fixed-cases.mjs) 从当前原证据栈导出64项，校验SHA：

```sh
export EVIDENCE=/absolute/path/to/OPS-112/learner-inputs
export CODE_REPO=/absolute/path/to/clean-code-checkout
export OUT_DIR=/absolute/path/to/local-build
export CASES_JSON=/absolute/path/to/cases.json
# Existing EMSDK_ROOT, CPYTHON_SOURCE, SDL_BUILD_DIR, COURSE_STATIC_DIR,
# PYTHON_STDLIB_ZIP, SFX_DIR, CHROME_EXECUTABLE.
node "$EVIDENCE/../course-compat/export-fixed-cases.mjs" > "$CASES_JSON"
sha256sum "$CASES_JSON"
bash "$EVIDENCE/build-learner.sh"
cp "$EVIDENCE"/{parent.html,run-fixtures.mjs} "$OUT_DIR/"
cd "$CODE_REPO/apps/web"
./node_modules/.bin/tsc --strict --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --lib es2022,dom --outDir "$OUT_DIR" src/features/python-lab/pygame-run-controller.ts
sed -i -e "s|'./pygame-runtime-protocol'|'./pygame-runtime-protocol.js'|" -e "s|'./pygame-audio-sink'|'./pygame-audio-sink.js'|" -e "s|'./pygame-runtime-inputs'|'./pygame-runtime-inputs.js'|" "$OUT_DIR"/pygame-run-controller.js "$OUT_DIR"/pygame-audio-sink.js
python "$EVIDENCE/prepare-frame.py" "$EVIDENCE/frame-template.html" "$OUT_DIR/pygame-runtime-inputs.js" "$OUT_DIR/frame.html"
node "$OUT_DIR/run-fixtures.mjs"
```

下一步：实际正式课堂接入的 gate-closed UI/owner 进度与保存、真实运行时资产加载及许可重链接/资源审查，原 V2 视觉及开课范围保持不动。
