# OPS-112 课程源码兼容性验收（第一阶段）

仅针对仓库已提交的 P1 U3/U4 12 个正式课件 + 2 个单元项目固定参考程序及原错误起点，不接收任意学员程序、不修改产品代码。

从实际 `p1-u3-lessons.ts` / `p1-u4-lessons.ts` 读取现有 gates，包含此前新增的 2 个失焦固定用例，共 64 条。Node 24+ 执行 `node export-fixed-cases.mjs > cases.json`，Python runner 每条单独命名空间，保留完整原源，通过 `compile(..., flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)` 和原版 `asyncio.run` 支持顶层 await；参考输出严格精确比较，每组教学错误起点至少一条不匹配。所有实际原生输出见 `native-receipt.jsonl`：Python 3.12.16 / pygame-ce 2.4.1 / SDL dummy，64/64 参考通过、28/28 错误起点组检出。原生不代表浏览器兼容。

`build-course-probe.sh` 在上轮已验证静态 Pygame probe 上增加固定 C 入口，并在编译阶段把从 Git 仓库导出的固定用例与 runner 编入 C 静态字节数组，**不接收宿主传入任意 Python**。沿用完全相同 CSP、opaque iframe/Worker 与 96MiB 内存；运行 `run-course-probe.mjs`，需要前轮 `static-pygame` 构建环境及 `PYTHON_STDLIB_ZIP`。当前仅完成新增夹具工具和原生验收，浏览器结果待实测，不能外推 stock CPython 的 asyncio 兼容性。执行器真实 SDL 输入/音频/实时可让出、账户及三端、许可和全部正式课程验收仍待。

云端工作目录重建后，已从远端 cbb52c0a89fb292c0df048202473c91a3755c695 恢复精确 Git 树 5190bc7ccbca8754ab5897c14f80ee7e25571865，官方 CPython 和 pygame-ce 源 tar SHA 与此前已记录值一致；重新安装 exact emsdk 4.0.9。重建本地工具链不是发布，第三方二进制不入库。

## 第二阶段真实浏览器突破

原版 stock CPython asyncio 64/64 报 Errno 138，0/64通过；[异步 Worker 候选](worker-async/README.md)保持原课件源码和原严格 CSP，使用真实 asyncio timer/Task 与 JS 分轮调度后，两轮 64/64 及28/28 教学错误起点组通过，第二轮执行未结束前宿主 PING 403/5/5ms 实际得到响应。仍非完整课堂。
