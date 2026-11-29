# OPS-059 真实构建音频验收证据

生成日期：2026-11-29。构建来自本 worktree `codex/ops-059-coach-audio`（基于
`origin/main ed545b55`，含 OPS-059 实现提交）。

## 环境

- Node 20.17.0（生产构建），Next.js 16.2.1，webpack 构建
  （worktree 的 `node_modules` 是本地软链，Turbopack 拒绝跨目录软链，故用
  `next build --webpack`；CI 全新检出可直接用默认构建）。
- 真实 Chrome（Playwright `channel: chrome`），三个断点：1440×900、768×1024、
  375×812。
- 生产服务：`next start --hostname 127.0.0.1 --port 3100`，`/api/health` 200。

## 命令与结果

```powershell
# 1. 全部 742 个 MP3 回查（ffprobe 解码/非空），已有文件全部跳过
node scripts/ops-059-generate-audio.mjs --concurrency=4
# -> generated=0 skipped=742 failed=0; availableClips=742 missingClips=0

# 2. 课程入口
# -> 29 / 29 条 V3 课程 URL 返回 HTTP 200

# 3. 真实 Chrome E2E
npx playwright test tests/e2e/ops-059-coach-audio.spec.ts --project=desktop
# -> 11 passed (29.4s)
```

E2E 覆盖：Grid / Event / Launch 三引擎 × 三断点；开场、任务、第 1 层提示点击后
`data-audio-source="static"` 且真实媒体请求成功；再次点击停止；隐藏提示没有音频
按钮；页面无横向溢出；拦截全部 MP3 时回退浏览器朗读且课程仍可学习；切换关卡后
旧音频停止、按钮状态复位，新关卡音频可正常播放。

## 截图

- `grid-desktop-audio.png` / `event-desktop-audio.png` / `launch-desktop-audio.png`
- `grid-tablet-audio.png` / `event-tablet-audio.png` / `launch-tablet-audio.png`
- `grid-phone-audio.png` / `event-phone-audio.png` / `launch-phone-audio.png`
- `grid-desktop-fallback.png`：MP3 被拦截后按钮显示“停一停”，回退
  `SpeechSynthesis`，教学卡片和舞台均正常。

自动化证据只证明资源、查找、播放会话、停止与回退机制；**不能代替人工听感**。
