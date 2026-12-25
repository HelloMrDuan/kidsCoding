# OPS-112 真实可信静态资源 loader 与原开放范围保护

clean 源码 [3eaf45e1](https://github.com/HelloMrDuan/kidsCoding/commit/3eaf45e17f6a6c403279a9def1b448daa53b8106)，tree `206d271a5f3516d50c01895764eb92a990a17329`。新增独立 `pygame-runtime-assets.ts` 及测试、`pygame-preview-progress.test.ts`，**不修改正式课程登记、开放规则、正式路由、进度逻辑、任何产品音频或二进制**。前一输入组件 [CI 51791494380](https://github.com/HelloMrDuan/kidsCoding/actions/runs/51791494380) success config/test/e2e/build，424 files/4396 passed/2 expected fail，Scratch13/13、Blockly83/7 skipped、wake-machine skipped；当前新提交待CI，开发镜像并非部署。

## 资源加载

可信应用代码以后提供**经授权的固定 manifest**（当前源码不包含默认发布 manifest、没有公开运行文件）。仅固定同源 /pygame-classroom-runtime/v1/ 文件名，omit credentials、redirect error；固定大小上限，响应流按精确 manifest 长度有界读取、逐项SHA256校验。真实失败/AbortSignal取消/超时不得INIT、不缓存失败；全部成功后本机内存cache并返回副本，原 controller 继续转移独立 copy。缓存与转移峰值成本需后续真实内存审查。不能从学生源、任意 URL、远程可改 manifest、Worker消息提供资产配置。

实际 [Chrome145 回执](receipt.txt)：使用真实 P1 通用候选 WASM 13644176、JS423927、stdlib3118975、pygame纯包114082 bytes，对正确SHA清单故意翻转1字节，真实拒绝、INIT0；中途取消实际请求，服务端看到连接关闭、INIT0；恢复真 Pygame Worker 实际编辑源码画面像素20/50/90与正确stdout，重启第二次 cache，12次累计请求不再增加。仅loopback本地真实二进制，不登记或上传任何运行资源。

## Preview / 作品隔离

旧真实 openCourseIds() 直接 union launchLessons+trialIntegrations keys，recordCourseCompletion 使用这个集合。故未发布的 P1 预览**不能**加入该 registry。新增测试钉住 [实际102个完整开放ID](open-course-ids.json)（非仅数量），14个P1 U3/U4课/项目ID不在正式集合，两独立 user owner 尝试登记结果全部拒绝、已存完成ID/总数保持。clean和Claude证据栈三关键源码 blob完全相同：launch-lessons d5200b51…、lesson-maturity af7d87e7…、course-completion 763f3f93…。这只是正式范围基线，不是假称已经实际课堂/作品验收。

实际 restored 原 local-practice.ts 只枚举现有 Python pilotWorks，P1-U3/U4不在列表；必须实际验证通过适配后的 owner-scoped 作品保存→portfolio→可达原 private preview → 重开→再运行，不仅检查写入成功。原保存源码 exportUnitSource(inputs,source) 加文本前缀可能令4973字符P1-U4源码超过旧5000保存/解析限制；不要默默加大代码上限，未来保存**源与已验证输入分别作为数据**，兼容现有作品/下载真正行为，私有预览不上传到正式作品注册或账号云同步范围，不混淆 U4-L04 游戏临时 S/L 内存存档。两个账号同一实际浏览器隔离、身份切换停止旧run与字节效果复验，再独立签审。正式 registry 增加必须独立明确批准。

## 复验

本地 426 files/4402 passed/2 expected fail 全仓 Vitest（其中新增6），相关7文件38/38；资产模块独立TS strict源码+测试也通过。注意全仓并不代表浏览器实测，这次另外跑了实际 Chrome。

复建 [learner-inputs](../learner-inputs/README.md) 的 exact candidate、使用本地已生成 frame.html（含编译输入 validator）、checkout 上述 clean source：
```sh
export CODE_REPO=/absolute/path/to/clean-checkout
export RUNTIME_OUT=/absolute/path/to/learner-inputs-build
export PYTHON_STDLIB_ZIP=/absolute/path/to/python313.zip
export CHROME_EXECUTABLE=/absolute/path/to/chrome
export EVIDENCE=/absolute/path/to/asset-loader-stage
tmp="$(mktemp -d)"
cp "$EVIDENCE"/{parent.html,run-assets.mjs} "$tmp/"
cp "$RUNTIME_OUT/frame.html" "$tmp/"
cd "$CODE_REPO/apps/web"
./node_modules/.bin/tsc --strict --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --lib es2022,dom --outDir "$tmp" src/features/python-lab/pygame-runtime-assets.ts src/features/python-lab/pygame-run-controller.ts
sed -i -e "s|'./pygame-runtime-protocol'|'./pygame-runtime-protocol.js'|" -e "s|'./pygame-audio-sink'|'./pygame-audio-sink.js'|" -e "s|'./pygame-runtime-inputs'|'./pygame-runtime-inputs.js'|" "$tmp"/pygame-run-controller.js "$tmp"/pygame-audio-sink.js
node "$tmp/run-assets.mjs"
```

正式12课仍 blocked、OPS112 in_progress；下步实际课堂hook/真实owner作品链及三断点，不修改V2布局、不扩大开放、不发布未经许可素材。
