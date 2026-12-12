# 插画资产台账（UX-004）

`apps/web/public/kc-scenes/` 下的四世界插画资产登记。政策与
`apps/web/src/content/curriculum/asset-licenses-v1.json` 一致：每个素材文件都必须
登记来源和授权，只允许 original（本项目原创）或 authorized（有书面授权）。

## 资产表

| 文件 | 主体 | 来源 | 授权 | 大小（字节） |
| --- | --- | --- | --- | --- |
| apps/web/public/kc-scenes/fox.svg | 小狐狸 | 本项目手绘，逐路径提取自 `apps/web/src/features/lessons/playable-stage/character-art.tsx` 的 Fox（V2 冻结风格） | original | 1945 |
| apps/web/public/kc-scenes/bear.svg | 小熊 | 本项目手绘，逐路径提取自 `character-art.tsx` 的 Bear（V2 冻结风格） | original | 1667 |
| apps/web/public/kc-scenes/butterfly.svg | 小蝴蝶 | 本项目手绘，逐路径提取自 `character-art.tsx` 的 Butterfly（V2 冻结风格） | original | 1822 |
| apps/web/public/kc-scenes/forest.svg | 森林 | 本项目手绘，逐路径提取自 `character-art.tsx` 的 SceneBackdrop（forest 配色） | original | 1344 |
| apps/web/public/kc-scenes/meadow.svg | 草地 | 本项目手绘，逐路径提取自 `character-art.tsx` 的 MeadowBackdrop | original | 6651 |
| apps/web/public/kc-scenes/garden.svg | 花园 | 本项目手绘，逐路径提取自 `character-art.tsx` 的 SceneBackdrop（garden 配色 + 花） | original | 3066 |
| apps/web/public/kc-scenes/graduation-island.svg | 毕业岛 | 本项目新绘，与上述资产同一扁平柔和风格；对应课堂 `forest-stage`（毕业舞台）概念，文件名为毕业岛 | original | 3343 |
| apps/web/public/kc-scenes/treehouse.svg | 小狐狸的树屋（含“开始时”与箭头两块指令牌） | 本项目新绘（Hark A，G0-U1-L01），与上述资产同一扁平柔和风格；课堂 `grid-stage.tsx` 的内联 `Treehouse` 与本文件几何一致 | original | 1444 |
| apps/web/public/kc-scenes/post-signpost.svg | 森林邮局与四向路牌（上、下、左、右四只箭头） | 本项目新绘（Hark A，G0-U1-L02），与上述资产同一扁平柔和风格；课堂 `grid-stage.tsx` 的内联 `Signpost` 与本文件几何一致 | original | 1469 |
| apps/web/public/kc-scenes/counting-board.svg | 松鼠的数数牌（三颗橡果，标 1、2、3） | 本项目新绘（Hark A，G0-U1-L03），与上述资产同一扁平柔和风格；课堂 `grid-stage.tsx` 的内联 `CountingBoard` 与本文件几何一致 | original | 1392 |
| apps/web/public/kc-scenes/turn-sign.svg | 路口转弯牌（向左转、向右转两只弯箭头）与小石头 | 本项目新绘（Hark A，G0-U1-L04），与上述资产同一扁平柔和风格；课堂 `grid-stage.tsx` 的内联 `TurnSign` 与本文件几何一致 | original | 1172 |
| apps/web/public/kc-scenes/key-hook.svg | 钥匙挂钩牌（钥匙 → 箭头 → 小锁） | 本项目新绘（Hark A，G0-U1-L05），与上述资产同一扁平柔和风格；课堂 `grid-stage.tsx` 的内联 `KeyHook` 与本文件几何一致 | original | 1225 |
| apps/web/public/kc-scenes/guide-map.svg | 森林向导的手绘地图（虚线路线、起点、终点叉号） | 本项目新绘（Hark A，G0-U1-L06），与上述资产同一扁平柔和风格；课堂 `grid-stage.tsx` 的内联 `GuideMap` 与本文件几何一致 | original | 1064 |
| apps/web/public/kc-scenes/morning-glade.svg | 清晨的林间空地（太阳、草坡、小树），G0-U2 事件舞台背景 | 本项目新绘（Hark A，G0-U2-L01），与上述资产同一扁平柔和风格；课堂 `event-stage.tsx` 的内联 `MorningGlade` 与本文件几何一致 | original | 864 |
| apps/web/public/kc-scenes/stage-flags.svg | 森林开幕舞台（木头舞台、彩旗串、旗杆），G0-U2-L02 事件舞台背景 | 本项目新绘（Hark A，G0-U2-L02），与上述资产同一扁平柔和风格；课堂 `event-stage.tsx` 的内联 `StageFlags` 与本文件几何一致（课堂内彩旗随“升起彩旗”积木升起） | original | 1294 |
| apps/web/public/kc-scenes/bell-tree.svg | 铃铛树（老橡树、树枝上挂着森林铃铛），G0-U2-L03 事件舞台背景 | 本项目新绘（Hark A，G0-U2-L03），与上述资产同一扁平柔和风格；课堂 `event-stage.tsx` 的内联 `BellTree` 与本文件几何一致（铃铛摇响时摆动）；同课松鼠为内联原创 `SquirrelArt` | original | 983 |
| apps/web/public/kc-scenes/two-doors.svg | 森林小剧场（红色幕帘、两扇后台门、木头舞台），G0-U2-L04 事件舞台背景 | 本项目新绘（Hark A，G0-U2-L04），与上述资产同一扁平柔和风格；课堂 `event-stage.tsx` 的内联 `TwoDoors` 与本文件几何一致 | original | 1095 |
| apps/web/public/kc-scenes/apple-tree.svg | 苹果园（天空、草坡、苹果树与红苹果），G0-U2-L05 事件舞台背景 | 本项目新绘（Hark A，G0-U2-L05），与上述资产同一扁平柔和风格；课堂 `event-stage.tsx` 中苹果树、苹果为可点击的内联原创角色（TreeArt、AppleArt），背景为内联 `AppleOrchard` | original | 963 |
| apps/web/public/kc-scenes/meeting-stage.svg | 森林见面会舞台（彩旗、聚光灯、圆形木舞台、观众树桩），G0-U2-L06 单元作品舞台背景 | 本项目新绘（Hark A，G0-U2-L06），与上述资产同一扁平柔和风格；课堂 `event-stage.tsx` 的内联 `MeetingStage` 与本文件几何一致 | original | 1293 |
| apps/web/public/kc-scenes/mushroom-path.svg | 小熊的蘑菇路牌（红蓝红蓝四个脚印），G0-U3-L01 故事场景 | 本项目新绘（Hark A，G0-U3-L01），与上述资产同一扁平柔和风格；课堂 `grid-stage.tsx` 的内联 `MushroomPath` 与本文件几何一致 | original | 1731 |
| apps/web/public/kc-scenes/mushroom-house.svg | 红顶蘑菇屋（G0 方格课堂的目标），G0-U1-L01 课程详情页场景 | 本项目原创（OPS-083），由课堂 `grid-stage.tsx` 的内联 `Goal` 几何原样提取，未另绘 | original | 735 |
| apps/web/public/kc-scenes/puddle-sign.svg | 小兔子的水坑路牌（两下跳跃越过两个水坑），G0-U3-L02 故事场景 | 本项目新绘（Hark A，G0-U3-L02），与上述资产同一扁平柔和风格；课堂 `grid-stage.tsx` 的内联 `PuddleSign` 与本文件几何一致 | original | 1031 |
| apps/web/public/kc-scenes/watering-plan.svg | 浇水机器人的巡回计划（四盆花各一份水），G0-U3-L03 故事场景 | 本项目新绘（Hark A，G0-U3-L03），同一扁平柔和风格；课堂 `grid-stage.tsx` 的内联 `WateringPlan` 与本文件几何一致；浇水机器人角色为 `character-art.tsx` 新增 `Robot`（项目自绘） | original | 1226 |
| apps/web/public/kc-scenes/firefly-night.svg | 池塘边的萤火虫夜晚（月亮、星星、芦苇），G0-U3-L04 故事场景 | 本项目新绘（Hark A，G0-U3-L04），同一扁平柔和风格；课堂 `event-stage.tsx` 的内联 `FireflyNight` 与本文件几何一致；萤火虫角色为 `event-stage.tsx` 内联 `FireflyArt`（项目自绘，亮时尾灯变黄并有光晕） | original | 947 |

机器可读登记：上表 14 个文件同时登记在
`apps/web/src/content/curriculum/asset-licenses-v1.json`（SYS-105 课程 schema
门禁会扫描 `public/` 全量文件并要求每文件都有 original/authorized 授权条目；
只写本文档不够，门禁会报 `unlicensed_asset`）。

## 与运行时渲染的关系

课堂舞台当前仍由 `character-art.tsx` 的内联 SVG 渲染（V2 冻结布局与色板不动，
本任务不改任何页面）。上表 6 个提取资产在交付时与内联插画几何完全一致；
`kc-scenes/` 是可独立分发、链接与审计的资产集，`graduation-island.svg` 是新增的
毕业场景。后续页面如需改用文件资产，须另走任务并重做三断点截图验收，不得
在本任务名义下顺带改版式。

## 低带宽降级

- 尺寸预算：单个 SVG 不超过 15000 字节（本批最大 6651 字节）；SVG 为矢量，
  无需多倍图与多尺寸变体，弱网下仍可一次取完。
- 加载失败降级：任一 `kc-scenes` 文件加载失败时，页面保留已有的文字徽标与
  角色名（如 `preview-stage` 的“森林舞台/花园舞台”徽标与“小狐狸/小熊/小蝴蝶”
  名称），不得出现破图占位；降级逻辑沿用现有文本徽标，不新增占位角色
  （负责人永久原则：禁止用纯色圆形/色块加文字代替真实插画，降级只用于
  加载失败的容错，不得作为常态渲染）。
- 一致性校验：`apps/web/src/content/curriculum/kc-scenes-register.test.ts`
  断言台账与文件一一对应、SVG 可解析且含 viewBox、单文件在预算内。
