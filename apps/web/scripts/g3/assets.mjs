/**
 * G3 课程原创 SVG 素材（RELEASE-105）。
 *
 * 所有图形都由本文件内联生成，不使用第三方图片；生成器把内容 md5
 * 写成 .sb3 内的 assetId，真实 Scratch GUI / VM 按 md5ext 读取。
 * 造型坐标以各自 viewBox 为准，旋转中心取画布中心（或视觉中心）。
 */

const svg = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`

const spaceBg = svg(480, 360, `
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1638"/><stop offset="1" stop-color="#1f3a68"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#sky)"/>
<circle cx="392" cy="64" r="46" fill="#7aa6ff" opacity="0.18"/>
<circle cx="392" cy="64" r="30" fill="#9fc0ff" opacity="0.5"/>
<g fill="#ffffff"><circle cx="40" cy="42" r="2.2"/><circle cx="96" cy="88" r="1.6"/><circle cx="150" cy="34" r="2"/><circle cx="214" cy="96" r="1.4"/><circle cx="276" cy="48" r="2.4"/><circle cx="330" cy="120" r="1.5"/><circle cx="60" cy="150" r="1.4"/><circle cx="120" cy="196" r="1.8"/><circle cx="430" cy="170" r="1.7"/><circle cx="450" cy="40" r="1.3"/><circle cx="300" cy="160" r="1.2"/><circle cx="190" cy="140" r="1.3"/></g>
<path d="M0 306q120-24 240-10t240-4v68H0z" fill="#0a1029"/>
<path d="M0 322h480" stroke="#4169a8" stroke-width="2" opacity="0.6"/>
`)

const labBg = svg(480, 360, `
<rect width="480" height="360" fill="#e8f4ef"/>
<rect y="250" width="480" height="110" fill="#cfe6da"/>
<g stroke="#b6d5c6" stroke-width="2"><path d="M0 250h480"/><path d="M80 250v110M200 250v110M320 250v110M440 250v110"/></g>
<rect x="28" y="52" width="150" height="88" rx="8" fill="#ffffff" stroke="#9fc9b6" stroke-width="3"/>
<text x="103" y="104" text-anchor="middle" font-family="sans-serif" font-size="26" fill="#4f8a70">补给站</text>
<g fill="#f3c969"><circle cx="360" cy="70" r="24"/><circle cx="410" cy="84" r="16"/></g>
<rect x="326" y="110" width="120" height="12" rx="6" fill="#b9d8c8"/>
`)

const roomBg = svg(480, 360, `
<rect width="480" height="360" fill="#fff3e0"/>
<rect y="248" width="480" height="112" fill="#e7cfae"/>
<rect x="48" y="44" width="132" height="90" rx="10" fill="#ffe1a8" stroke="#d9b06a" stroke-width="4"/>
<path d="M114 44v90M48 89h132" stroke="#d9b06a" stroke-width="3"/>
<rect x="330" y="60" width="88" height="72" rx="8" fill="#d9ecff" stroke="#8fb3d9" stroke-width="3"/>
<circle cx="374" cy="96" r="18" fill="#f7b267"/>
<rect x="0" y="248" width="480" height="8" fill="#c99a5b"/>
<rect x="210" y="208" width="60" height="40" rx="6" fill="#b07d4c"/>
`)

function robot(color = '#5f7fd6', accent = '#ffd166') {
  return svg(80, 100, `
<rect x="14" y="10" width="52" height="44" rx="12" fill="${color}"/>
<rect x="22" y="22" width="36" height="20" rx="8" fill="#eaf2ff"/>
<circle cx="33" cy="32" r="4" fill="#22335c"/><circle cx="47" cy="32" r="4" fill="#22335c"/>
<rect x="5" y="18" width="7" height="18" rx="3" fill="${accent}"/><rect x="68" y="18" width="7" height="18" rx="3" fill="${accent}"/>
<rect x="22" y="58" width="36" height="30" rx="8" fill="#4a66b0"/>
<rect x="30" y="66" width="20" height="12" rx="3" fill="${accent}"/>
<rect x="24" y="88" width="10" height="10" rx="3" fill="#33436e"/><rect x="46" y="88" width="10" height="10" rx="3" fill="#33436e"/>
`)
}

function hero(pose) {
  const legs = pose === 'run'
    ? '<rect x="18" y="78" width="9" height="20" rx="4" fill="#2f3f66" transform="rotate(-18 22 78)"/><rect x="38" y="78" width="9" height="20" rx="4" fill="#2f3f66" transform="rotate(18 42 78)"/>'
    : pose === 'hurt'
      ? '<rect x="20" y="78" width="9" height="16" rx="4" fill="#2f3f66" transform="rotate(24 24 78)"/><rect x="36" y="78" width="9" height="16" rx="4" fill="#2f3f66" transform="rotate(-24 40 78)"/>'
      : '<rect x="21" y="78" width="9" height="18" rx="4" fill="#2f3f66"/><rect x="36" y="78" width="9" height="18" rx="4" fill="#2f3f66"/>'
  const face = pose === 'hurt'
    ? '<path d="M24 34q4-4 8 0M40 34q4-4 8 0" stroke="#22335c" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M30 46q6 4 12 0" stroke="#22335c" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
    : '<circle cx="28" cy="36" r="3.2" fill="#22335c"/><circle cx="44" cy="36" r="3.2" fill="#22335c"/><path d="M32 46q4 3 8 0" stroke="#22335c" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
  const body = pose === 'hurt' ? '#f4a3a3' : pose === 'run' ? '#7fd1b9' : '#8fc7ff'
  return svg(64, 100, `
<rect x="18" y="14" width="28" height="26" rx="10" fill="${body}"/>
${face}
<rect x="12" y="42" width="40" height="34" rx="10" fill="${body}"/>
<rect x="26" y="52" width="12" height="12" rx="3" fill="#ffffff" opacity="0.6"/>
<rect x="6" y="46" width="8" height="20" rx="4" fill="#6fa8d8"/><rect x="50" y="46" width="8" height="20" rx="4" fill="#6fa8d8"/>
${legs}
`)
}

function saucer() {
  return svg(72, 44, `
<ellipse cx="36" cy="26" rx="32" ry="12" fill="#8c6bd8"/>
<ellipse cx="36" cy="22" rx="32" ry="11" fill="#a98bf0"/>
<ellipse cx="36" cy="18" rx="14" ry="10" fill="#d7f6ff"/>
<circle cx="36" cy="18" r="6" fill="#5fd0e6"/>
<g fill="#ffe066"><circle cx="12" cy="28" r="2.6"/><circle cx="26" cy="32" r="2.6"/><circle cx="46" cy="32" r="2.6"/><circle cx="60" cy="28" r="2.6"/></g>
`)
}

function ship() {
  return svg(64, 56, `
<path d="M32 4l18 30-18 18-18-18z" fill="#7ea8ff"/>
<path d="M32 10l12 24-12 12-12-12z" fill="#cfe0ff"/>
<circle cx="32" cy="30" r="6" fill="#3b6fd4"/>
<path d="M14 38l-8 12 14-4zM50 38l8 12-14-4z" fill="#5b8def"/>
`)
}

function bolt() {
  return svg(16, 28, `<rect x="4" y="0" width="8" height="20" rx="4" fill="#ffe066"/><path d="M2 18h12l-6 10z" fill="#ffb703"/>`)
}

function net() {
  return svg(400, 18, `
<rect width="400" height="18" rx="9" fill="#6fe3c1" opacity="0.55"/>
<path d="M0 9h400" stroke="#2ec4a0" stroke-width="3" stroke-dasharray="14 8"/>
`)
}

function spike() {
  return svg(44, 36, `<path d="M22 2L42 34H2z" fill="#e76f51"/><path d="M22 12l12 20H10z" fill="#f4a261"/>`)
}

function key() {
  return svg(52, 26, `<circle cx="14" cy="13" r="9" fill="none" stroke="#f2b134" stroke-width="6"/><path d="M23 13h24M38 13v8M45 13v6" stroke="#f2b134" stroke-width="6" stroke-linecap="round"/>`)
}

function gem() {
  return svg(36, 36, `<path d="M18 3l14 11-14 19L4 14z" fill="#59c3c3"/><path d="M18 3v30L4 14z" fill="#8fe0df"/>`)
}

function door() {
  return svg(56, 92, `<rect x="3" y="3" width="50" height="86" rx="24 24 3 3" fill="#8d5b3c"/><rect x="12" y="14" width="32" height="70" rx="16 16 2 2" fill="#b97a4e"/><circle cx="40" cy="52" r="4" fill="#ffe066"/>`)
}

function platform() {
  return svg(120, 28, `<rect x="2" y="4" width="116" height="20" rx="8" fill="#7ab8a1"/><rect x="8" y="8" width="104" height="6" rx="3" fill="#b6e3d2"/>`)
}

function dice() {
  return svg(48, 48, `<rect x="3" y="3" width="42" height="42" rx="9" fill="#ffffff" stroke="#33436e" stroke-width="3"/><g fill="#33436e"><circle cx="16" cy="16" r="4"/><circle cx="32" cy="16" r="4"/><circle cx="24" cy="24" r="4"/><circle cx="16" cy="32" r="4"/><circle cx="32" cy="32" r="4"/></g>`)
}

function ball() {
  return svg(40, 40, `<circle cx="20" cy="20" r="17" fill="#e63946"/><path d="M5 16q15 8 30 0" stroke="#fff" stroke-width="3" fill="none"/><ellipse cx="13" cy="12" rx="3" ry="5" fill="#ffffff" opacity="0.5" transform="rotate(-20 13 12)"/>`)
}

function drop() {
  return svg(18, 26, `<path d="M9 2C13 9 16 13 16 17a7 7 0 0 1-14 0C2 13 5 9 9 2z" fill="#7cc4ff"/>`)
}

function sun() {
  return svg(64, 64, `<circle cx="32" cy="32" r="16" fill="#ffd43b"/><g stroke="#ffb703" stroke-width="4" stroke-linecap="round"><path d="M32 4v8M32 52v8M4 32h8M52 32h8M12 12l6 6M46 46l6 6M52 12l-6 6M18 46l-6 6"/></g>`)
}

function moon() {
  return svg(56, 56, `<path d="M38 6a22 22 0 1 0 12 38A24 24 0 0 1 38 6z" fill="#dfe8ff"/><circle cx="20" cy="24" r="4" fill="#c3d2f7"/><circle cx="30" cy="40" r="3" fill="#c3d2f7"/>`)
}

function rabbit() {
  return svg(46, 56, `<ellipse cx="23" cy="38" rx="15" ry="16" fill="#f5f1e8"/><circle cx="23" cy="20" r="12" fill="#f5f1e8"/><ellipse cx="16" cy="6" rx="4" ry="12" fill="#f5f1e8"/><ellipse cx="30" cy="6" rx="4" ry="12" fill="#f5f1e8"/><circle cx="19" cy="20" r="2.4" fill="#33436e"/><circle cx="27" cy="20" r="2.4" fill="#33436e"/><path d="M21 26q2 2 4 0" stroke="#c98b8b" stroke-width="2" fill="none"/>`)
}

function fox() {
  return svg(52, 50, `<path d="M8 18L4 4l14 8h16l14-8-4 14 4 6c0 12-10 22-22 22S6 36 8 24z" fill="#f08a4b"/><path d="M20 44q6 4 12 0" fill="#fff3e0"/><circle cx="19" cy="22" r="2.6" fill="#33436e"/><circle cx="33" cy="22" r="2.6" fill="#33436e"/><circle cx="26" cy="32" r="3" fill="#3c2a21"/>`)
}

function grass() {
  return svg(40, 40, `<path d="M20 38C8 32 6 18 12 6c2 8 6 10 8 16 2-8 7-10 8-16 6 12 4 26-8 32z" fill="#6cc26c"/>`)
}

function badge() {
  return svg(48, 56, `<path d="M24 2l20 8v16c0 14-9 23-20 28C13 49 4 40 4 26V10z" fill="#ffd166"/><path d="M16 26l6 6 12-12" stroke="#7a4a1c" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`)
}

function studioBg() {
  return svg(480, 360, `
<rect width="480" height="360" fill="#f6f1e7"/>
<rect y="250" width="480" height="110" fill="#e3d6c2"/>
<rect x="40" y="40" width="150" height="100" rx="10" fill="#fff" stroke="#cbbba2" stroke-width="3"/>
<rect x="300" y="52" width="120" height="80" rx="10" fill="#ffe9c7" stroke="#cbbba2" stroke-width="3"/>
<path d="M40 250h400" stroke="#c2ab8d" stroke-width="4"/>
<g fill="#d9c8ae"><circle cx="96" cy="292" r="10"/><circle cx="150" cy="292" r="10"/><circle cx="204" cy="292" r="10"/></g>
`)
}

function castleBg() {
  return svg(480, 360, `
<defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2b63"/><stop offset="1" stop-color="#7d5ba6"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#dusk)"/>
<circle cx="386" cy="62" r="30" fill="#ffe9a8" opacity="0.85"/>
<rect y="260" width="480" height="100" fill="#241b3d"/>
<g fill="#4b3a70"><rect x="30" y="120" width="54" height="140"/><rect x="396" y="100" width="54" height="160"/></g>
<g fill="#2f2350"><path d="M30 120l27-34 27 34zM396 100l27-34 27 34z"/></g>
<g fill="#ffe066"><rect x="48" y="150" width="12" height="16" rx="3"/><rect x="414" y="134" width="12" height="16" rx="3"/></g>
`)
}

function meadowBg() {
  return svg(480, 360, `
<defs><linearGradient id="day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#eaf7ff"/></linearGradient></defs>
<rect width="480" height="360" fill="url(#day)"/>
<circle cx="404" cy="58" r="30" fill="#ffd43b"/>
<path d="M0 238q120-40 240-16t240-8v146H0z" fill="#8fd18f"/>
<path d="M0 292q160-26 320-10t160-2v80H0z" fill="#5fb35f"/>
<g fill="#e0b04a"><circle cx="86" cy="286" r="5"/><circle cx="180" cy="310" r="5"/><circle cx="360" cy="300" r="5"/></g>
`)
}

export const ASSETS = {
  spaceBg: { svg: spaceBg, cx: 240, cy: 180, name: '星空基地' },
  labBg: { svg: labBg, cx: 240, cy: 180, name: '补给站' },
  roomBg: { svg: roomBg, cx: 240, cy: 180, name: '训练室' },
  studioBg: { svg: studioBg(), cx: 240, cy: 180, name: '创作室' },
  castleBg: { svg: castleBg(), cx: 240, cy: 180, name: '城堡大厅' },
  meadowBg: { svg: meadowBg(), cx: 240, cy: 180, name: '生态草地' },
  robot: { svg: robot(), cx: 40, cy: 50, name: '管理员' },
  heroIdle: { svg: hero('idle'), cx: 32, cy: 50, name: '待机' },
  heroRun: { svg: hero('run'), cx: 32, cy: 50, name: '奔跑' },
  heroHurt: { svg: hero('hurt'), cx: 32, cy: 50, name: '受伤' },
  saucer: { svg: saucer(), cx: 36, cy: 22, name: '敌机' },
  ship: { svg: ship(), cx: 32, cy: 28, name: '飞船' },
  bolt: { svg: bolt(), cx: 8, cy: 14, name: '光弹' },
  net: { svg: net(), cx: 200, cy: 9, name: '防御网' },
  spike: { svg: spike(), cx: 22, cy: 18, name: '尖刺' },
  key: { svg: key(), cx: 26, cy: 13, name: '钥匙' },
  gem: { svg: gem(), cx: 18, cy: 18, name: '宝石' },
  door: { svg: door(), cx: 28, cy: 46, name: '门' },
  platform: { svg: platform(), cx: 60, cy: 14, name: '平台' },
  dice: { svg: dice(), cx: 24, cy: 24, name: '骰子' },
  ball: { svg: ball(), cx: 20, cy: 20, name: '小球' },
  drop: { svg: drop(), cx: 9, cy: 13, name: '雨滴' },
  sun: { svg: sun(), cx: 32, cy: 32, name: '太阳' },
  moon: { svg: moon(), cx: 28, cy: 28, name: '月亮' },
  rabbit: { svg: rabbit(), cx: 23, cy: 28, name: '兔子' },
  fox: { svg: fox(), cx: 26, cy: 25, name: '狐狸' },
  grass: { svg: grass(), cx: 20, cy: 20, name: '青草' },
  badge: { svg: badge(), cx: 24, cy: 28, name: '徽章' },
}
