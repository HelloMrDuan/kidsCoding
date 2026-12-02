/**
 * G3 单元 3「科学实验室」原创 SVG 素材（RELEASE-105）。
 *
 * 所有图形都由本文件内联生成，不使用第三方图片；生成器把内容 md5
 * 写成 .sb3 内的 assetId，真实 Scratch GUI / VM 按 md5ext 读取。
 */

const svg = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`

const skyDay = svg(480, 360, `
<defs><linearGradient id="day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ec8f2"/><stop offset="1" stop-color="#d8f0ff"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#day)"/>
<circle cx="90" cy="70" r="34" fill="#ffe58a" opacity="0.6"/>
<g fill="#3f8a4f"><path d="M0 300q70-50 140 0t140 0 140 0 80 0v60H0z"/></g>
<rect x="0" y="330" width="480" height="30" fill="#2f6b3c"/>
<g stroke="#ffffff" stroke-width="2" opacity="0.4"><path d="M60 40h30M150 60h24M300 40h30M380 80h24"/></g>
`)

const skyNight = svg(480, 360, `
<defs><linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1630"/><stop offset="1" stop-color="#25325c"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#night)"/>
<g fill="#ffffff" opacity="0.85"><circle cx="50" cy="60" r="2"/><circle cx="120" cy="110" r="1.6"/><circle cx="200" cy="50" r="2.2"/><circle cx="320" cy="90" r="1.8"/><circle cx="410" cy="50" r="2"/><circle cx="440" cy="140" r="1.5"/></g>
<g fill="#22304f"><path d="M0 300q70-50 140 0t140 0 140 0 80 0v60H0z"/></g>
<rect x="0" y="330" width="480" height="30" fill="#101a30"/>
`)

const rainySky = svg(480, 360, `
<defs><linearGradient id="rain" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6d86"/><stop offset="1" stop-color="#9fb4c8"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#rain)"/>
<g fill="#465a72" opacity="0.8"><ellipse cx="90" cy="60" rx="80" ry="34"/><ellipse cx="250" cy="40" rx="96" ry="38"/><ellipse cx="410" cy="70" rx="76" ry="32"/></g>
<rect x="0" y="320" width="480" height="40" fill="#3d5a43"/>
<g stroke="#6d8f74" stroke-width="2"><path d="M20 326v26M80 326v26M140 326v26M200 326v26M260 326v26M320 326v26M380 326v26M440 326v26"/></g>
`)

const labBg = svg(480, 360, `
<defs><linearGradient id="lab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#243352"/><stop offset="1" stop-color="#16203a"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#lab)"/>
<g stroke="#3c5480" stroke-width="2" opacity="0.6"><path d="M0 60h480M0 120h480M0 180h480"/><path d="M80 0v60M240 60v60M400 0v60"/></g>
<rect x="0" y="320" width="480" height="40" fill="#101828"/>
<g fill="#e8f1ff" opacity="0.85"><circle cx="60" cy="40" r="10"/><rect x="54" y="46" width="12" height="20" rx="3"/></g>
`)

const meadow = svg(480, 360, `
<defs><linearGradient id="meadowSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#f6e7b8"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#meadowSky)"/>
<circle cx="400" cy="60" r="28" fill="#ffe08a"/>
<path d="M0 240q120-60 240-10t240-10v140H0z" fill="#6fbf73"/>
<path d="M0 290q120-40 240 0t240 0v70H0z" fill="#4e9e57"/>
<g stroke="#3f8a4f" stroke-width="3"><path d="M40 300v-24M90 310v-22M150 300v-24M210 312v-22M270 300v-24M330 310v-22M390 302v-24M450 312v-22"/></g>
`)

const tableBg = svg(480, 360, `
<defs><linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6238"/><stop offset="1" stop-color="#5a3a22"/></linearGradient></defs>
<rect width="480" height="360" fill="#2a3550"/>
<rect x="0" y="180" width="480" height="180" fill="url(#wood)"/>
<g stroke="#6b4a2f" stroke-width="2" opacity="0.7"><path d="M0 220h480M0 270h480M0 320h480"/></g>
<rect x="330" y="120" width="110" height="70" rx="8" fill="#e8f1ff"/>
<g fill="#3c5480"><rect x="340" y="132" width="24" height="46"/><rect x="372" y="132" width="24" height="46"/><rect x="404" y="132" width="24" height="46"/></g>
`)

const sunSprite = svg(70, 70, `
<circle cx="35" cy="35" r="22" fill="#ffd447" stroke="#f2a71b" stroke-width="3"/>
<g stroke="#f2a71b" stroke-width="4" stroke-linecap="round">
<path d="M35 6v10M35 54v10M6 35h10M54 35h10M14 14l7 7M49 49l7 7M56 14l-7 7M21 49l-7 7"/>
</g>
`)

const moonSprite = svg(54, 54, `
<path d="M36 6a24 24 0 1 0 0 42 20 20 0 1 1 0-42z" fill="#f4f6ff" stroke="#c9d2ea" stroke-width="2"/>
<g fill="#dfe5f5"><circle cx="34" cy="20" r="3"/><circle cx="40" cy="30" r="2"/></g>
`)

const thermometer = svg(34, 130, `
<rect x="11" y="8" width="12" height="92" rx="6" fill="#ffffff" stroke="#7c8aa6" stroke-width="2"/>
<circle cx="17" cy="106" r="12" fill="#ffffff" stroke="#7c8aa6" stroke-width="2"/>
<rect x="14" y="40" width="6" height="72" rx="3" fill="#e05252"/>
<circle cx="17" cy="106" r="7" fill="#e05252"/>
<g stroke="#7c8aa6" stroke-width="2"><path d="M24 24h8M24 44h8M24 64h8M24 84h8"/></g>
`)

const cloud = svg(130, 56, `
<g fill="#e6eef7" stroke="#b8c7d9" stroke-width="2">
<ellipse cx="38" cy="34" rx="30" ry="18"/><ellipse cx="72" cy="24" rx="30" ry="20"/><ellipse cx="100" cy="36" rx="24" ry="16"/>
</g>
`)

const raindrop = svg(18, 28, `
<path d="M9 2C9 2 17 14 17 19a8 8 0 0 1-16 0C1 14 9 2 9 2z" fill="#5fb0e8" stroke="#2f7fb8" stroke-width="2"/>
`)

const diceFace = (n) => {
  const dots = {
    1: [[24, 24]],
    2: [[15, 15], [33, 33]],
    3: [[14, 14], [24, 24], [34, 34]],
    4: [[15, 15], [33, 15], [15, 33], [33, 33]],
    5: [[14, 14], [34, 14], [24, 24], [14, 34], [34, 34]],
    6: [[15, 13], [33, 13], [15, 24], [33, 24], [15, 35], [33, 35]],
  }[n]
  return svg(48, 48, `
<rect x="2" y="2" width="44" height="44" rx="10" fill="#ffffff" stroke="#5a6a8a" stroke-width="3"/>
${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#2f3a52"/>`).join('')}
`)
}

const ballSprite = svg(34, 34, `
<circle cx="17" cy="17" r="14" fill="#ff9f43" stroke="#d97a1e" stroke-width="3"/>
<path d="M17 3v28M3 17h28" stroke="#d97a1e" stroke-width="2" opacity="0.7"/>
`)

const grassSprite = svg(44, 42, `
<g stroke="#3f8a4f" stroke-width="4" stroke-linecap="round">
<path d="M22 40V14M14 40l-6-18M30 40l6-18M22 40l-12-8M22 40l12-8"/>
</g>
<circle cx="22" cy="30" r="8" fill="#6fbf73"/>
`)

const rabbitSprite = svg(48, 44, `
<ellipse cx="24" cy="28" rx="16" ry="13" fill="#f2f2f2" stroke="#b9b9c9" stroke-width="2"/>
<circle cx="24" cy="14" r="10" fill="#f7f7f7" stroke="#b9b9c9" stroke-width="2"/>
<path d="M18 8L16 -2M30 8l2-10" stroke="#d9d9e6" stroke-width="4" stroke-linecap="round"/>
<g fill="#5a5a6a"><circle cx="20" cy="13" r="1.6"/><circle cx="28" cy="13" r="1.6"/></g>
`)

const foxSprite = svg(54, 42, `
<path d="M8 16L6 2l12 7zM46 16l2-14-12 7z" fill="#e28a3f" stroke="#b8662a" stroke-width="2"/>
<ellipse cx="27" cy="26" rx="18" ry="12" fill="#e28a3f" stroke="#b8662a" stroke-width="2"/>
<circle cx="27" cy="16" r="9" fill="#f0a35c"/>
<path d="M20 18l7 5 7-5" stroke="#7a3f1e" stroke-width="2" fill="none"/>
<circle cx="22" cy="14" r="1.5" fill="#3d2412"/><circle cx="32" cy="14" r="1.5" fill="#3d2412"/>
`)

const panel = (label, color) => svg(110, 80, `
<rect x="3" y="3" width="104" height="74" rx="10" fill="${color}" stroke="#5a6a8a" stroke-width="3"/>
<text x="55" y="48" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#16203a">${label}</text>
`)

const guide = svg(40, 62, `
<circle cx="20" cy="13" r="10" fill="#ffd9b8"/>
<rect x="10" y="24" width="20" height="26" rx="6" fill="#5fb0e8"/>
<path d="M12 50l-4 10M28 50l4 10" stroke="#2f5a7a" stroke-width="5" stroke-linecap="round"/>
<path d="M30 30l8-6" stroke="#ffd9b8" stroke-width="4" stroke-linecap="round"/>
`)

export const ASSETS = {
  'sky-day': { name: '白天', svg: skyDay, cx: 240, cy: 180 },
  'sky-night': { name: '夜晚', svg: skyNight, cx: 240, cy: 180 },
  'rainy-sky': { name: '雨天', svg: rainySky, cx: 240, cy: 180 },
  'science-lab': { name: '科学展厅', svg: labBg, cx: 240, cy: 180 },
  meadow: { name: '草地', svg: meadow, cx: 240, cy: 180 },
  table: { name: '实验桌', svg: tableBg, cx: 240, cy: 180 },
  sun: { name: '太阳', svg: sunSprite, cx: 35, cy: 35 },
  moon: { name: '月亮', svg: moonSprite, cx: 27, cy: 27 },
  thermometer: { name: '温度计', svg: thermometer, cx: 17, cy: 65 },
  cloud: { name: '云', svg: cloud, cx: 65, cy: 28 },
  raindrop: { name: '雨滴', svg: raindrop, cx: 9, cy: 14 },
  'dice-1': { name: '骰子1', svg: diceFace(1), cx: 24, cy: 24 },
  'dice-2': { name: '骰子2', svg: diceFace(2), cx: 24, cy: 24 },
  'dice-3': { name: '骰子3', svg: diceFace(3), cx: 24, cy: 24 },
  'dice-4': { name: '骰子4', svg: diceFace(4), cx: 24, cy: 24 },
  'dice-5': { name: '骰子5', svg: diceFace(5), cx: 24, cy: 24 },
  'dice-6': { name: '骰子6', svg: diceFace(6), cx: 24, cy: 24 },
  ball: { name: '小球', svg: ballSprite, cx: 17, cy: 17 },
  grass: { name: '草', svg: grassSprite, cx: 22, cy: 21 },
  rabbit: { name: '兔子', svg: rabbitSprite, cx: 24, cy: 22 },
  fox: { name: '狐狸', svg: foxSprite, cx: 27, cy: 21 },
  'panel-sun': { name: '太阳展板', svg: panel('太阳', '#ffe58a'), cx: 55, cy: 40 },
  'panel-rain': { name: '雨滴展板', svg: panel('雨滴', '#9fd0f0'), cx: 55, cy: 40 },
  'panel-dice': { name: '骰子展板', svg: panel('骰子', '#f6d0a8'), cx: 55, cy: 40 },
  guide: { name: '讲解员', svg: guide, cx: 20, cy: 31 },
}
