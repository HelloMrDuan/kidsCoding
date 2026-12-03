# G1-U1《会说话的故事》L03–L06 交付证据

RELEASE-105 / G1 批次 U1，对应课程：

| 课程 | 标题 | 本课重点 | 关卡 |
| --- | --- | --- | --- |
| G1-U1-L03 | 设置故事背景 | 场景顺序：开场森林 → 走动 → 夜晚转场 | 错误实验 / 引导 / 独立练习 / 创意 / 复盘 |
| G1-U1-L04 | 角色出场退场 | 上场 → 说话 → 退场的时间顺序 | 同上 |
| G1-U1-L05 | 字幕与旁白 | 片头字幕先于对白，旁白补充画面外信息 | 同上 |
| G1-U1-L06 | 完整森林童话 | 开场 → 相遇 → 冲突 → 结尾四部分 | 同上 |

## 实现方式

- 新增一套**可配置故事课堂**共享能力，不为每节课复制页面：
  - `story-model.ts`：课程/角色/道具/关卡/目标/状态/事件/帧/判定类型。
  - `story-runtime.ts`：纯函数模拟器。场景、角色进出、坐标、朝向、速度、移动、等待、
    对白、字幕、旁白、播报、变量、拾取、钥匙/门、宝箱、碰撞、`如果/否则`、双角色并行
    都从学生真实搭出的积木产生事件与帧，没有预制动效或标准答案播放。
  - `story-goals.ts`：声明式判定（场景顺序、开场背景、进出场顺序、字幕/旁白顺序、
    四段故事、播报、位置、路径、朝向、速度差、点击、变量、分数、分支、碰撞、宝箱等）。
  - `story-draft.ts`：每课独立草稿键、严格校验、非法/异课草稿拒绝；`programForStep`
    保证“编辑器显示什么，运行就跑什么”（未改过程序时运行初始程序）。
  - `story-contract.ts` / `story-run-adapter.ts` / `story-lesson-slot.tsx` /
    `story-lesson-stage.tsx`：挂到现有 `LessonWorkspace`（engine='slot'）的课程契约、
    运行适配器、编辑器与舞台。保存、恢复、文件菜单、提示、反馈、三端布局全部复用外壳。
  - `g1-u1-story-lessons-rest.ts`：L03–L06 的真实课程数据。
- 公共 Blockly 能力只做增量扩展：新增 `story_*` 积木类型与字段序列化/恢复，旧课程
  积木视觉与序列化路径不变；`if/else`、并行分支、循环体递归到草稿/快照/恢复。
- 编辑器新增“调整积木顺序和选项”列表：真实修改当前关卡程序里的场景、方向、步数、
  坐标、速度、条件、变量等字段，并重建画布；不是静态展示。
- L01 保留原课堂（`g1-u1-l01-*` 文件未改），L02 未在本分支实现（依赖未合并 PR #530）。

## 真实测试

### 单元 / 组件（Vitest 4.1.2，Node 22.22.3）

```text
npx vitest run src/features/lessons/blockly src/features/lessons/story \
  src/features/lessons/workspace src/features/lessons/grid-v3 \
  src/features/lessons/event-v3 src/features/lessons/launch-v3
Test Files  58 passed (58)
Tests       657 passed (657)
```

`story-runtime.test.ts` 覆盖：L03 反序诊断与正确场景顺序、L04 进出场顺序、L05 字幕
先于对白、L06 四段故事、双角色并行时间线、草稿往返与异课拒绝、编辑器/运行共用
初始程序、外壳分离调用时 `validateDraft` 仍绑定实例。

### 真实 Chrome（Playwright 1.58 + 本机 Chrome）

规格：`apps/web/tests/e2e/release-105-g1-u1-story.spec.ts`（开发服务 3200，构建服务由
主 Muse 集成 CI 时接线）。

```text
npx playwright test tests/e2e/release-105-g1-u1-story.spec.ts --project=desktop
6 passed
```

逐课路径：

1. 打开真实课程路由，运行**原样初始程序**，断言本课自己的失败诊断。
2. 用积木面板真实补块、用程序列表真实改场景/顺序（不是预制答案）。
3. 再次运行，断言 `通过：`、舞台真实场景/角色/可见性。
4. L03 额外验证：运行中真实停止、停止后状态、同一程序重新运行通过；进入第二关；
   菜单保存 → `已保存到本机` → 刷新页面恢复第二关与程序。
5. 768×1024 / 375×812：同一套真实编辑、运行、通过、保存、刷新恢复流程。

### L01 回归

```text
npx playwright test tests/e2e/g1-golden-story.spec.ts -g "1440" → 1 passed
npx playwright test tests/e2e/g1-u1-l01-workspace.spec.ts → 9 passed / 2 skipped
```

L01 原路由、Golden 布局、错误实验、保存恢复、E7 画布门禁均未回归。

## 截图

`docs/product/g1-u1-story/evidence/`：

- `L03-desktop.png`、`L04-desktop.png`、`L05-desktop.png`、`L06-desktop.png`（1440×900，真实通过后）
- `L03-768x1024.png`
- `L03-375x812.png`

## 未完成 / 依赖

- 本 PR 未合并、未部署，课程台账 L03–L06 置 `in_review`，未标 `completed`。
- L02《与兔子轮流说话》在未合并 PR #530；L03 的目录前置仍指向 L02，课程数据本身
  不依赖 L02 代码。
- 教学配音：G0-U4 音频收口在未合并 PR #604（动态计划/断言、增量生成）。本 PR 不复制
  其 manifest/测试改造，也不重复生成 742 条既有片段；待 #604 合并后按同一计划为
  L03–L06 增量生成并接入，避免两套音频计划并行。
- 未修改 GitHub Actions workflow；E2E 接线与最终集成由主 Muse 按 RELEASE-105 统一处理。
- 全量目录中四课仍为 `outline_not_playable`，不代表已发布；未做真实儿童试学与教研签字。
