# P1-U3-L05 积分生命值与音效：原创候选及固定浏览器证据

单任务 P1-U3-L05，开发者固定课件专项验证。该课源自 `apps/web/src/features/python-lab/p1-u3-lessons.ts`，未修改源码、正式入口、CSP 或学生课堂运行器，也未新增公开产品音频。静态晓晓/晓伊配音是独立授权事项，本证据绝不覆盖这些录音。

## 原创非音乐音效

`generate-effects.py` 从确定性随机噪声和包络生成两条无旋律的短游戏反馈，无外部音源、歌曲、声线、录音、采样或第三方模型。生成物目前是本地开发候选，不是已发布正式素材；不自动登记正式授权或上线。

| 文件 | 44.1 kHz 单声道 16-bit PCM | 峰值（相对满量程） | SHA-256 |
|---|---:|---:|---|
| `hit.wav` | 4410 帧 / 0.10s | 0.26 | `2103ae4fe87591b00423fe46763cfd1ad7b440551a08cbcc706840aefcc3ccfc` |
| `miss.wav` | 8820 帧 / 0.20s | 0.21 | `a15f024a6d4b14604d53c9e0237352ca40734b61b884d3005d8cab77001f3f56` |

短声音不做音乐编排，击中用偏高频的轻短噪声，漏球用较低频柔和噪声；均有淡入淡出、峰值低于满幅。生成结果和 SHA 在 `generated-receipt.txt`，本目录仅提交生成器和证据，不含 WAV 二进制。

## 真实执行验证

原生 pygame-ce 2.4.1 / SDL 2.28.5 dummy，mixer 44100/-16/stereo，两个 Sound 都返回真实 busy channel、持续 0.10s 和 0.20s；实际课件 4/4 固定场景通过，两个错误起点分别命中 2、1 个失败用例。dummy 不证明物理扬声器。

Chrome for Testing headless 145.0.7632.6、Pyodide 0.27.7 / pygame-ce 2.4.1 / SDL 2.28.4：通过真实按钮手势启用 mixer，系统音频输出设备可枚举；记录 SDL 经 ScriptProcessorNode 写出的 **非零 PCM** 并保留原回调，不从计分日志猜测是否播放。原始回执 `browser-receipt.txt`：

- 四条课程固定夹具 4/4；两个原故障起点分别2、1 条失败。
- 单独击砖：9 个非零 WebAudio 缓冲区，峰值 0.2599，得分10、生命3，事件 hit。
- 单独漏球：18 个非零缓冲区，峰值 0.21，得分0、生命2，等待发球，事件 miss。
- 混合用例：17 个非零缓冲区，得分10、生命2。删除两个 WAV 后输出 PCM 缓冲区数 0，但游戏规则、状态、事件完全一致；恢复文件后 17 个非零缓冲区，状态仍一致。

以上是固定源码真实 WebAudio 数字信号证据，未验证实际设备的扬声器声压或人耳试听，不将 headless 或原生 dummy 当作课堂验收。固定探针没有放宽正式课堂 CSP；没有实现允许学生任意编辑代码的独立硬停止/重启。L05 继续 blocked，后续须在已审定的隔离课堂中进行真实音频、键盘、作品保存与三端验收。不能以本证据代替人工教研或正式开放验收。

## 复现方式

1. 从可信开发 checkout 仓库根运行 `python docs/roadmap/evidence/P1-U3-L05/generate-effects.py <本地临时输出目录>`。生成器不输入外部素材；不写产品目录。Python 3.12 用于此次生成。
2. 安装仓库现有 `apps/web` Node/TypeScript/Playwright 依赖，使用本地 Chrome for Testing 与锁定 `pygame-ce==2.4.1` Pyodide wheel（SHA-256 `4ce0d35621b6a67bd66db8d3d4f3531774a8cf80edc0faecf76e33762ff71ef1`）。设置 `PYGAME_WHEEL`、`PYGAME_SFX_DIR`，可选 `CHROME_EXECUTABLE`；运行 `node docs/roadmap/evidence/P1-U3-L05/fixed-audio-probe.mjs`。只从学员代码不存在的固定可信课件读取源，浏览器临时环回服务仅提供指定资产和证据 HTML，验证后关闭。不用于任意来源的代码执行。
3. 此纯文档/专项证据归档是已有开发栈的快进，不调整产品、工作流、生产或正式开放范围；不触发镜像构建。已发表的上一代码 SHA `28ea9cbf` 的 CI 不替代本专项 probe，也不是 main CI。
