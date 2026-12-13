# OPS-093 固定教学文案静态录音覆盖清单

生成：`node scripts/ops-093-voice-coverage.mjs`（机器可读版同目录 JSON）。
音频选项 A 不变：本专项不新增静态录音，productionApproved=false；
缺失项如实列出，等待后续授权录音批次，不得归入动态 TTS 冒充已覆盖。

## 已有资源复用（reuse）
- 录音索引共 1734 条，其中 G0/G1 1418 条
  （全文+角色匹配复用，逐条见 JSON `reuseIndexG0G1`）。
- G1-U1-L01/L02 固定文案命中已有录音 0 条。

## 缺失录音（missing，固定文案、无静态录音）
G1-U1-L01/L02 共 54 条（任务/预测/三级提示/创意/复盘问题），
当前经共享播放器浏览器 TTS 朗读并如实报告失败；逐条 audioKey/角色/原文见
JSON `storyFixed.missing`。录音批次授权后按 audioKey 补录即可接线不变。

## 真正动态反馈（dynamic）
- 运行反馈三行（预想/实际/下一步，含孩子程序的实际结果与积木位置）：含运行时判定结果，无法逐字预录。
- 诊断文案与关卡/积木编号拼接（如「第 N 块积木需要调整」）：编号随孩子程序变化。
- 完成数/进度/作品名等运行时数值文案：数值随学习状态变化。

## 播放失败降级（downgrade）
- `static-failed`：静态文件打不开且浏览器不能朗读：按钮保留并显示原因，不静默。
- `no-source`：无静态录音且设备无 TTS：按钮禁用并显示原因。
- `speech-error / speech-timeout`：TTS 出错或超时：实际 cancel 会话，显示重试提示，不与下一段重叠。
- `static-playback-failed`：静态播放失败先降级浏览器 TTS 完整朗读，仍失败才报 static-failed。
