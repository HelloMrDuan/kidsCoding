/**
 * G3 单元 2「奇幻城堡」原创 SVG 素材（RELEASE-105）。
 *
 * 所有图形都由本文件内联生成，不使用第三方图片；生成器把内容 md5
 * 写成 .sb3 内的 assetId，真实 Scratch GUI / VM 按 md5ext 读取。
 */

const svg = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`

const hallBg = svg(480, 360, `
<defs><linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d4a63"/><stop offset="1" stop-color="#22293a"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#stone)"/>
<g stroke="#55658a" stroke-width="2" opacity="0.5">
<path d="M0 60h480M0 120h480M0 180h480M0 240h480M0 300h480"/>
<path d="M60 0v60M140 60v60M220 0v60M300 60v60M380 0v60M460 60v60"/>
</g>
<rect x="20" y="300" width="440" height="60" fill="#182033"/>
<g fill="#f3c969"><circle cx="120" cy="80" r="10"/><circle cx="150" cy="80" r="10"/><circle cx="330" cy="80" r="10"/><circle cx="360" cy="80" r="10"/></g>
<rect x="225" y="190" width="30" height="110" rx="6" fill="#7a5a36"/>
`)

const towerBg = svg(480, 360, `
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a4a"/><stop offset="1" stop-color="#4b6aa6"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#sky)"/>
<g fill="#ffffff" opacity="0.8"><circle cx="60" cy="50" r="2"/><circle cx="140" cy="90" r="1.5"/><circle cx="300" cy="60" r="2.2"/><circle cx="400" cy="110" r="1.6"/></g>
<rect x="0" y="300" width="480" height="60" fill="#2c3650"/>
<rect x="180" y="120" width="120" height="180" rx="8" fill="#4a5675"/>
<path d="M170 120l70-60 70 60z" fill="#6c5b8c"/>
<rect x="225" y="200" width="30" height="60" rx="4" fill="#20263a"/>
<g fill="#f3c969" opacity="0.9"><rect x="190" y="150" width="18" height="22" rx="4"/><rect x="272" y="150" width="18" height="22" rx="4"/></g>
`)

const dungeonBg = svg(480, 360, `
<rect width="480" height="360" fill="#141824"/>
<g stroke="#303a50" stroke-width="2" opacity="0.7"><path d="M0 70h480M0 140h480M0 210h480M0 280h480"/><path d="M80 0v70M200 70v70M320 0v70M440 70v70"/></g>
<rect x="0" y="300" width="480" height="60" fill="#0b0e16"/>
<g stroke="#8090b0" stroke-width="3" fill="none"><circle cx="90" cy="90" r="16"/><path d="M90 74v32M74 90h32"/></g>
<g fill="#5a6a8a" opacity="0.6"><rect x="360" y="230" width="60" height="70"/><rect x="370" y="210" width="40" height="20"/></g>
`)

const victoryBg = svg(480, 360, `
<defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf8a"/><stop offset="1" stop-color="#ff8f6a"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#dusk)"/>
<circle cx="380" cy="80" r="40" fill="#fff3c4"/>
<rect x="0" y="290" width="480" height="70" fill="#6d4f3a"/>
<rect x="40" y="150" width="90" height="140" fill="#8a6a4a"/><path d="M30 150l55-45 55 45z" fill="#a3312d"/>
<rect x="350" y="170" width="90" height="120" fill="#8a6a4a"/><path d="M340 170l55-45 55 45z" fill="#a3312d"/>
<g stroke="#c9a26b" stroke-width="3"><path d="M85 150v140M395 170v120"/></g>
`)

const heroIdle = svg(40, 60, `
<circle cx="20" cy="12" r="10" fill="#ffd9b8"/>
<rect x="11" y="2" width="18" height="10" rx="5" fill="#5b6fd6"/>
<rect x="12" y="22" width="16" height="24" rx="6" fill="#3f7dd8"/>
<rect x="14" y="44" width="6" height="14" rx="3" fill="#2d3c63"/>
<rect x="24" y="44" width="6" height="14" rx="3" fill="#2d3c63"/>
<path d="M28 26l10-6" stroke="#ffd9b8" stroke-width="4" stroke-linecap="round"/>
`)

const heroWalk = svg(40, 60, `
<circle cx="20" cy="12" r="10" fill="#ffd9b8"/>
<rect x="11" y="2" width="18" height="10" rx="5" fill="#5b6fd6"/>
<rect x="12" y="22" width="16" height="24" rx="6" fill="#3f7dd8"/>
<path d="M14 44l-6 14M26 44l6 14" stroke="#2d3c63" stroke-width="6" stroke-linecap="round"/>
<path d="M28 26l10 2" stroke="#ffd9b8" stroke-width="4" stroke-linecap="round"/>
`)

const heroHurt = svg(40, 60, `
<circle cx="20" cy="12" r="10" fill="#f2b090"/>
<rect x="11" y="2" width="18" height="10" rx="5" fill="#8a3f3f"/>
<rect x="12" y="22" width="16" height="24" rx="6" fill="#a33f3f"/>
<path d="M14 44l-8 14M26 44l8 14" stroke="#5a2323" stroke-width="6" stroke-linecap="round"/>
<path d="M14 26l-8-6M28 26l8-6" stroke="#f2b090" stroke-width="4" stroke-linecap="round"/>
`)

const keyGold = svg(30, 30, `
<circle cx="9" cy="9" r="7" fill="none" stroke="#f3c969" stroke-width="4"/>
<path d="M14 14l12 12M22 22l5-5M19 19l4-4" stroke="#f3c969" stroke-width="4" stroke-linecap="round"/>
`)

const doorClosed = svg(80, 120, `
<rect x="4" y="4" width="72" height="112" rx="8" fill="#6b4a2f"/>
<rect x="12" y="12" width="56" height="96" rx="4" fill="#8a6238"/>
<g stroke="#5a3a22" stroke-width="3"><path d="M12 44h56M12 76h56M40 12v96"/></g>
<circle cx="60" cy="64" r="5" fill="#f3c969"/>
`)

const doorOpen = svg(80, 120, `
<rect x="4" y="4" width="72" height="112" rx="8" fill="#6b4a2f"/>
<rect x="12" y="12" width="56" height="96" rx="4" fill="#1b2333"/>
<path d="M12 12l-8 96" stroke="#8a6238" stroke-width="6"/>
<path d="M68 20v88" stroke="#f3c969" stroke-width="4" stroke-dasharray="6 6"/>
`)

const platformStone = svg(160, 30, `
<rect x="2" y="2" width="156" height="26" rx="8" fill="#7c8aa6"/>
<rect x="2" y="2" width="156" height="10" rx="5" fill="#a9b6cc"/>
<g stroke="#5d6a84" stroke-width="2"><path d="M40 12v16M80 12v16M120 12v16"/></g>
`)

const spikeTrap = svg(60, 30, `
<path d="M2 28L15 4l13 24zM32 28L45 4l13 24z" fill="#b9c3d6" stroke="#7c8aa6" stroke-width="2"/>
<rect x="0" y="26" width="60" height="4" fill="#5d6a84"/>
`)

const signBoard = svg(70, 50, `
<rect x="6" y="6" width="58" height="30" rx="6" fill="#d9b06a"/>
<path d="M35 36v12M24 48h22" stroke="#8a6238" stroke-width="4" stroke-linecap="round"/>
<g stroke="#6b4a2f" stroke-width="3"><path d="M16 16h38M16 24h26"/></g>
`)

const coin = svg(24, 24, `
<circle cx="12" cy="12" r="10" fill="#f3c969" stroke="#c99a2e" stroke-width="2"/>
<path d="M12 6v12M9 9h6M9 15h6" stroke="#8a6a1c" stroke-width="2" stroke-linecap="round"/>
`)

export const ASSETS = {
  'castle-hall': { name: '城堡大厅', svg: hallBg, cx: 240, cy: 180 },
  'castle-tower': { name: '塔楼', svg: towerBg, cx: 240, cy: 180 },
  'castle-dungeon': { name: '地牢', svg: dungeonBg, cx: 240, cy: 180 },
  'castle-victory': { name: '胜利庭院', svg: victoryBg, cx: 240, cy: 180 },
  'hero-idle': { name: '站立', svg: heroIdle, cx: 20, cy: 30 },
  'hero-walk': { name: '行走', svg: heroWalk, cx: 20, cy: 30 },
  'hero-hurt': { name: '受伤', svg: heroHurt, cx: 20, cy: 30 },
  key: { name: '钥匙', svg: keyGold, cx: 15, cy: 15 },
  'door-closed': { name: '关门', svg: doorClosed, cx: 40, cy: 60 },
  'door-open': { name: '开门', svg: doorOpen, cx: 40, cy: 60 },
  platform: { name: '石台', svg: platformStone, cx: 80, cy: 15 },
  spikes: { name: '尖刺', svg: spikeTrap, cx: 30, cy: 15 },
  sign: { name: '路牌', svg: signBoard, cx: 35, cy: 25 },
  coin: { name: '金币', svg: coin, cx: 12, cy: 12 },
}
