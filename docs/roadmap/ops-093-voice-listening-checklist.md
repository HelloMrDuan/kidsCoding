# OPS-093 晓晓/晓伊试听样本与核对清单（prerelease 统一验收用）

规范参数（OPS-059/OPS-019 既有，本专项未改录音资产）：
- 晓晓 `zh-CN-XiaoxiaoNeural`：rate +2%、pitch +2Hz（opening/task/hint/error）。
- 晓伊 `zh-CN-XiaoyiNeural`：rate +6%、pitch +5Hz（question/completion/creative）。

## 可试听样本（prerelease 部署后按路径直接播放核对）
| 角色 | 类别 | audioKey | 样本路径 | 原文 |
|---|---|---|---|---|
| 晓晓 | opening | G0-U1-L01/opening | /audio/coach/v1/b17f05695bcc958ef56c610e.mp3 | 欢迎来到《小狐狸认识按钮》。小狐狸住在树屋里，门口挂着两块指令牌：一块是黄色的“开始时”，一块画着向右的箭头。只有先有“开始时”，箭头才会动起来。 |
| 晓晓 | task | G0-U1-L01/fix-loose-block/task | /audio/coach/v1/67791ad027400106a27ffb7c.mp3 | 先按原样运行，看看每个动作是在什么时候出现的；先不要改积木。 |
| 晓晓 | hint | G0-U1-L01/fix-loose-block/hint-1 | /audio/coach/v1/97a41bc7bbdbac36a5090e33.mp3 | 运行时提示有积木没接上，那块箭头离开了队伍。 |
| 晓伊 | question | G0-U1-L01/fix-loose-block/question | /audio/coach/v1/20a80f56254728ae17399bc6.mp3 | 先猜一猜：按原样运行后，小狐狸会动吗？哪些动作会出现？ |
| 晓伊 | completion | G0-U1-L01/completion | /audio/coach/v1/db3870598c859473b436a5a9.mp3 | 小狐狸认识按钮：5 关全部真的跑通了！ |
| 晓伊 | creative | G0-U1-L01/my-start-card/creative-prompt | /audio/coach/v1/4549f041092fb7a3e4e7278e.mp3 | 把蘑菇屋搬到第几格？ |

另：G1-U1-L01/L02 固定文案无静态录音（见覆盖清单 missing 54 条），
prerelease 上经浏览器 TTS 朗读，试听时单独核对设备音色，不与静态样本混判。

## 核对清单（逐项勾选，记录设备/浏览器/日期/试听人）
- [ ] 晓晓音色：温暖、清晰，儿童可辨；无机械断句、无吞字。
- [ ] 晓伊音色：活泼、与晓晓可区分；提问语调上扬自然。
- [ ] 语速：晓晓 +2% / 晓伊 +6% 下儿童跟读不吃力，长句有停顿。
- [ ] 情感：opening 欢迎感、completion 鼓励感、hint 不带责备感。
- [ ] 全文一致：样本播放与上表原文逐字一致，无截断、无多读。
- [ ] 播放状态：点击后先「加载中…」，实际出声才「停一停」；
      停止/结束/失败三态可区分，失败有儿童可读提示。
- [ ] 三端：桌面/平板/手机各至少一样本实际出声。
- [ ] TTS 降级：L01/L02 听任务实际出声，音色记录设备差异。

未完成声明：本清单为验收工具，真实试听结论待 prerelease 集中验收填写，
不得以规范参数代替试听通过。商业授权未核实，productionApproved=false。
