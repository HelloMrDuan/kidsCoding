# S0-U1 六旧数字素养固定模拟器恢复与复验（2026-12-26）

所有原PR关闭、未合并，准确取回4个文件/课，不覆盖现行台账。
| 旧 PR | 原 head |
|---|---|
| #309 | `21f76a681d5a54d73ffe14e7886c551bca145410` |
| #384 | `2f5321eb37d12c9b9d36dde4fcee598120740e55` |
| #385 | `a7550a6547a5d82225d87ee18fa23c214d5d09df` |
| #386 | `66f6b3982fe044d0eeb22cf4d01498adf8570cd0` |
| #387 | `93aacbc8b8be6265805de4b4203c7bd0c8946928` |
| #388 | `e29490c59c8788356a2e1bf72ed5f7c53f1b1798` |

原57/57测试实际通过。新增5项测试先红（4失败3异常，子测试保留），修复后62/62。修复：网址判断仅预标注固定题卡，取消错误的“HTTPS/特定域名后缀即可证明可靠”泛化，未知全部未验证；返回 fixture_only、非文本领域错误；虚拟文件夹名称拒绝特殊目录名称/非文本；复查必须最后。调整L05原教学设计与README，旧源历史仍可从原head读取。所有网址均仅文字，未访问或真实验证实际网站。

实际本地Chromium Pyodide 0.27.7 62/62相同测试及三视口36固定模型正反例均通过，0外部请求。没有文件系统操作、网址访问、真实网络通信或真实安全判定、账号或个人数据；不是实际课堂/真实独立教研或发布。仍todo与outline_not_playable，正式102不变。

复验：根目录 `python -m unittest discover -s examples/blockly/s0 -v`；锁定依赖及本地Chrome：`KC_REPO="$PWD" KC_CHROME=/path/to/chrome-headless-shell node docs/roadmap/evidence/S0-U1-inherited-fixture-regression/run-browser.mjs`。
