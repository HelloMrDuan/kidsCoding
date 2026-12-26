# D0 跨学科24历史模型承接、修复与复验（2026-12-26）

24原PR全部关闭未合并，准确取回每课原头的源码、测试、设计及证据，旧任务总账不覆盖。

| 原 PR | 原 head | 课程 |
|---|---|---|
| #308 | `84e1f66b1324871b1049cbeabf30b7f625d8c42a` | D0-U1-L01 |
| #345 | `097be58351e3ecc20b9acb6fcf4b3aa56f39f63e` | D0-U1-L02 |
| #347 | `0af74e514f2bcb21c958c63ac52a8a773ea3d09c` | D0-U1-L03 |
| #349 | `b0177d8a27a8f0b067a3d83db2a210d03f7712a7` | D0-U1-L04 |
| #350 | `0eb0b1b6548e62a7edea3bca147484d31e39dc08` | D0-U1-L05 |
| #351 | `1d6570c9353d280e7234200828d3635ac080fad9` | D0-U1-L06 |
| #353 | `139b45fc891751c2e015e6b3a6058b74b9700b3f` | D0-U2-L01 |
| #354 | `df56d4add32cabcdebf14a1ada784585b37665f2` | D0-U2-L02 |
| #356 | `b868a1fc0f9f88096a550440fc4f25b39f9e2bc7` | D0-U2-L03 |
| #357 | `d8bf2f1ba1a0e54493c82635b5a44d2a4617d68e` | D0-U2-L04 |
| #359 | `6d4999fda2d1beeef5914f7deeb189b0af59fbe4` | D0-U2-L05 |
| #360 | `9868298be67aba278b59f9147fb9a7fb4761474c` | D0-U2-L06 |
| #361 | `1130db8aa4dc0def8ac5fbe9b45be598c03e049a` | D0-U3-L01 |
| #362 | `7e7ed626a672c3d2f2ef2e9724a677acf427dbfa` | D0-U3-L02 |
| #363 | `380003c53bae14e522c7885fa5145033a67a180b` | D0-U3-L03 |
| #364 | `6eb5a7c8e0a705d1e2dc2e6c2ead62667525dc5a` | D0-U3-L04 |
| #365 | `2cd5b8b78643bfca4baf5e8f218afce28b3bd477` | D0-U3-L05 |
| #366 | `b18c08fde342aa426f1b7ce33929fccecd0ed0fe` | D0-U3-L06 |
| #367 | `8ab8d89b98cb1b34cbb9608c1899a7b1a3e69046` | D0-U4-L01 |
| #368 | `edfef0738cc6dfaac6a7ba8b11235c23d439a03a` | D0-U4-L02 |
| #369 | `63d686c06fd78c008369d6b7b6418fb9e66ee820` | D0-U4-L03 |
| #370 | `a2083cac408553ae73ea942019931065499166e5` | D0-U4-L04 |
| #382 | `9bba731d09083d525876db03fdb4ad1b3e243edb` | D0-U4-L05 |
| #383 | `ee1a7f4ac0495c53818b068eebb094f61ec973f9` | D0-U4-L06 |

| 单元 | 原测试通过 | 新增 | 本机 | 真实 Chromium Pyodide | 三视口固定结果 |
|---|---:|---:|---:|---:|---:|
| U1 | 48 | 3 | 51 | 51 | 36 |
| U2 | 48 | 2 | 50 | 50 | 36 |
| U3 | 48 | 1 | 49 | 49 | 36 |
| U4 | 52 | 3 | 55 | 55 | 36 |
| 全路线 | 196 | 9 | 205 | 205 | 144 |

原测试全过，9新测试首次红日志完整保留，修复后全过。U1基础节拍只使用静默 hit/rest 文字标记，限制符号种类及小型循环数量、节拍/形状/贺卡返回 silent_model；贺卡旧 published 为历史模型通过标签，实际明确 actual_publication=False。没有真实声音、音乐生成、录音、发送或分享。U2虚构植物天数整数/能源分类重复拒绝，环保题卡不用于真实垃圾分类或能源管理。U3纸桥、防洪、交通信号旧抽象模型显式 simulation_only，不改变物理假设、不提供真实工程或安全设施参数、不是现实系统安全判定、不可操作真实设备。D0的工程设计/测试/展示，与R0虚拟状态逻辑教学区别保留。U4无障碍练习拒空白文本和未知内容类别，迭代反馈拒空白；固定模型不等于真实无障碍合规认证或独立评审。

真实浏览器本地Pyodide0.27.7各运行所有原测试与新增用例，三视口375/768/1280六固定模型正反例，每单元36、全144，0外部请求。无真实个人数据、设备、发布或课堂，未录任何音频。仍正式todo/outline_not_playable，102开放不变。后续依旧需正式详案、独立教研/许可和真实课堂、保存、CI、试学。 
复验：`python -m unittest discover -s examples/blockly/d0 -v`；根目录锁定依赖后 `KC_UNIT=1 KC_REPO="$PWD" KC_CHROME=/path/to/chrome-headless-shell node docs/roadmap/evidence/D0-inherited-interdisciplinary-model-regression/run-browser.mjs`，KC_UNIT=1–4。
