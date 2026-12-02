/**
 * G3 单元 4「我的第一款游戏」原创 SVG 素材（RELEASE-105）。
 *
 * 所有图形都由本文件内联生成，不使用第三方图片；生成器把内容 md5
 * 写成 .sb3 内的 assetId，真实 Scratch GUI / VM 按 md5ext 读取。
 */

const svg = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`

const studio = svg(480, 360, `
<rect width="480" height="360" fill="#f5efe2"/>
<rect x="0" y="250" width="480" height="110" fill="#d9b98c"/>
<g fill="#c9a878"><rect x="30" y="270" width="70" height="8" rx="4"/><rect x="150" y="292" width="90" height="8" rx="4"/><rect x="320" y="268" width="80" height="8" rx="4"/></g>
<rect x="40" y="60" width="150" height="110" rx="8" fill="#ffffff" stroke="#8aa4c0" stroke-width="4"/>
<path d="M115 170v40M80 210h70" stroke="#8aa4c0" stroke-width="6" stroke-linecap="round"/>
<g fill="#e6b85c"><circle cx="330" cy="90" r="26"/><path d="M330 64v52M304 90h52" stroke="#f5efe2" stroke-width="6"/></g>
`)

const forestWorld = svg(480, 360, `
<defs><linearGradient id="forest" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe8c2"/><stop offset="1" stop-color="#e9f7e2"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#forest)"/>
<g fill="#3f8a4f"><path d="M60 250l40-90 40 90z"/><path d="M200 250l34-76 34 76z"/><path d="M350 250l42-96 42 96z"/></g>
<g fill="#6b4a2b"><rect x="90" y="240" width="18" height="50"/><rect x="226" y="240" width="16" height="50"/><rect x="384" y="240" width="18" height="50"/></g>
<rect x="0" y="288" width="480" height="72" fill="#7cc47f"/>
<g fill="#ffffff" opacity="0.8"><ellipse cx="140" cy="60" rx="40" ry="16"/><ellipse cx="360" cy="46" rx="34" ry="14"/></g>
`)

const spaceWorld = svg(480, 360, `
<defs><linearGradient id="space" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101a3d"/><stop offset="1" stop-color="#2a3a6e"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#space)"/>
<g fill="#ffffff" opacity="0.9">
<circle cx="40" cy="50" r="2"/><circle cx="120" cy="90" r="1.6"/><circle cx="210" cy="40" r="2.2"/><circle cx="300" cy="80" r="1.8"/>
<circle cx="400" cy="50" r="2"/><circle cx="440" cy="140" r="1.5"/><circle cx="80" cy="160" r="1.6"/><circle cx="360" cy="180" r="1.9"/>
</g>
<circle cx="380" cy="90" r="42" fill="#c9a0ff" opacity="0.85"/>
<ellipse cx="380" cy="90" rx="64" ry="12" fill="none" stroke="#e4d2ff" stroke-width="5" transform="rotate(-18 380 90)"/>
<g fill="#7f8fc4"><path d="M0 300q80-46 160 0t160 0 160 0v60H0z"/></g>
`)

const ideaSprite = svg(56, 64, `
<path d="M28 6c-12 0-20 9-20 20 0 8 4 13 9 17v7h22v-7c5-4 9-9 9-17 0-11-8-20-20-20z" fill="#ffe58a" stroke="#c9a53c" stroke-width="3"/>
<ellipse cx="28" cy="52" rx="9" ry="3" fill="#c9a53c"/>
<path d="M24 24l4 8 4-8" stroke="#9a7a1e" stroke-width="3" fill="none" stroke-linecap="round"/>
<g fill="#f2c94c"><path d="M2 30l6 2-6 2zM54 30l-6 2 6 2z"/></g>
`)

const heroCat = svg(52, 52, `
<circle cx="26" cy="30" r="17" fill="#f2c48a" stroke="#b9864a" stroke-width="3"/>
<path d="M11 18l3-13 10 8zM41 18l-3-13-10 8z" fill="#f2c48a" stroke="#b9864a" stroke-width="3"/>
<g fill="#403021"><circle cx="20" cy="28" r="2"/><circle cx="32" cy="28" r="2"/></g>
<path d="M26 34l-3 4h6z" fill="#d9776a"/>
<g stroke="#b9864a" stroke-width="2"><path d="M8 30h-6M8 34h-6M44 30h6M44 34h6"/></g>
`)

const heroRobot = svg(52, 56, `
<rect x="10" y="10" width="32" height="26" rx="8" fill="#a9c7e8" stroke="#5c7fa3" stroke-width="3"/>
<rect x="18" y="38" width="16" height="14" rx="4" fill="#8fb3d9" stroke="#5c7fa3" stroke-width="3"/>
<g fill="#23364a"><circle cx="20" cy="22" r="3"/><circle cx="32" cy="22" r="3"/></g>
<path d="M26 6V1" stroke="#5c7fa3" stroke-width="3" stroke-linecap="round"/><circle cx="26" cy="1" r="2.4" fill="#ff8a7a"/>
<path d="M18 30h16" stroke="#5c7fa3" stroke-width="2.4" stroke-linecap="round"/>
`)

const starSprite = svg(44, 44, `
<path d="M22 2l6 13 14 2-10 10 3 14-13-7-13 7 3-14L2 17l14-2z" fill="#ffd75e" stroke="#d9a92c" stroke-width="3" stroke-linejoin="round"/>
<g fill="#fff6c8"><circle cx="17" cy="17" r="2"/><circle cx="28" cy="20" r="1.6"/></g>
`)

const meteor = (hot) => svg(48, 48, `
<circle cx="24" cy="24" r="17" fill="${hot ? '#ff8a5c' : '#8d93a8'}" stroke="${hot ? '#c94a1e' : '#4d5266'}" stroke-width="3"/>
<g fill="${hot ? '#ffd0a8' : '#c3c8d8'}"><circle cx="18" cy="18" r="4"/><circle cx="30" cy="27" r="3"/><circle cx="20" cy="31" r="2.2"/></g>
<g stroke="${hot ? '#ffb27a' : '#6d7488'}" stroke-width="3" stroke-linecap="round"><path d="M6 10l-5-5M42 10l5-5M24 3V-2"/></g>
`)

const tester = svg(46, 52, `
<rect x="8" y="14" width="30" height="24" rx="7" fill="#f0b7a0" stroke="#b47a5e" stroke-width="3"/>
<circle cx="23" cy="9" r="7" fill="#f5d3c2" stroke="#b47a5e" stroke-width="3"/>
<g fill="#4a2f22"><circle cx="20" cy="8" r="1.5"/><circle cx="26" cy="8" r="1.5"/></g>
<rect x="14" y="38" width="18" height="12" rx="4" fill="#7fb3d5" stroke="#4a7a9a" stroke-width="3"/>
<path d="M8 24l-6 8M38 24l6 8" stroke="#b47a5e" stroke-width="3" stroke-linecap="round"/>
`)

const speaker = svg(44, 58, `
<circle cx="22" cy="12" r="9" fill="#ffd9b8" stroke="#c98f5e" stroke-width="3"/>
<rect x="12" y="24" width="20" height="24" rx="6" fill="#6f7fd0" stroke="#454f9a" stroke-width="3"/>
<path d="M12 50l-2 7M32 50l2 7" stroke="#454f9a" stroke-width="4" stroke-linecap="round"/>
<path d="M34 30l8-5" stroke="#ffd9b8" stroke-width="4" stroke-linecap="round"/>
<path d="M38 22l6-3M40 27l7-1" stroke="#454f9a" stroke-width="2.4" stroke-linecap="round"/>
`)

const confetti = svg(18, 28, `
<rect x="2" y="2" width="14" height="24" rx="4" fill="#ff7a9c" transform="rotate(18 9 14)"/>
<rect x="4" y="6" width="10" height="16" rx="3" fill="#ffd75e" transform="rotate(-14 9 14)"/>
`)

export const ASSETS = {
  studio: { name: '创作工作室', svg: studio, cx: 240, cy: 180 },
  'forest-world': { name: '森林营地', svg: forestWorld, cx: 240, cy: 180 },
  'space-world': { name: '太空基地', svg: spaceWorld, cx: 240, cy: 180 },
  idea: { name: '点子灯', svg: ideaSprite, cx: 28, cy: 32 },
  'hero-cat': { name: '探险小猫', svg: heroCat, cx: 26, cy: 26 },
  'hero-robot': { name: '探险机器人', svg: heroRobot, cx: 26, cy: 28 },
  star: { name: '星星', svg: starSprite, cx: 22, cy: 22 },
  meteor: { name: '陨石', svg: meteor(false), cx: 24, cy: 24 },
  'meteor-hot': { name: '炽热陨石', svg: meteor(true), cx: 24, cy: 24 },
  tester: { name: '测试员', svg: tester, cx: 23, cy: 26 },
  speaker: { name: '主持人', svg: speaker, cx: 22, cy: 29 },
  confetti: { name: '彩带', svg: confetti, cx: 9, cy: 14 },
}
