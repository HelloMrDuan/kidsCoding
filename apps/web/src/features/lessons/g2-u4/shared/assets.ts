// G2-U4 六节课共用的原创 SVG 素材。素材 ID 是内容 md5（与 .sb3 内的文件名一致），
// 真实 Scratch GUI / VM 按 md5ext 从作品包里加载，不使用沙箱假 ID。

export type AssetName =
  | 'backdrop'
  | 'basket'
  | 'fruit'
  | 'cat'
  | 'stone'
  | 'bird'
  | 'fire'
  | 'sign'
  | 'star'

export type Asset = {
  md5: string
  svg: string
  /** 造型旋转中心的 x/y（舞台 240/180，角色为素材宽高的一半）。 */
  cx: number
  cy: number
}

export const ASSETS: Record<AssetName, Asset> = {
  backdrop: {
    md5: 'e47abcc15a48f062cbf867e2f0123bb8',
    cx: 240,
    cy: 180,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#bfe0f7"/><circle cx="402" cy="58" r="40" fill="#ffe066" opacity="0.45"/><circle cx="402" cy="58" r="27" fill="#ffd43b"/><path d="M0 262q120-52 240-18t240-6v122H0z" fill="#7cc47f"/><path d="M0 300q140-34 300-12t180-4v76H0z" fill="#4c9a52"/></svg>',
  },
  basket: {
    md5: '36f33ce91f1c8ec5b861aed126b5e0d9',
    cx: 40,
    cy: 20,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40" viewBox="0 0 80 40"><path d="M2 6h76l-8 30a4 4 0 0 1-4 3H14a4 4 0 0 1-4-3z" fill="#b87a3d" stroke="#7a4a1c" stroke-width="3"/><path d="M14 14h52M18 24h44" stroke="#7a4a1c" stroke-width="2"/></svg>',
  },
  fruit: {
    md5: '77b6dfc48ea3eab2efad063a6f558688',
    cx: 20,
    cy: 20,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><path d="M21 9q1-4 4-6" stroke="#8a5a2b" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M21 8q6-5 10-1-1 6-8 5z" fill="#2f9e44"/><path d="M20 13c-2-3-9-3-12 1-4 5-2 14 3 19 2 2 5 1 9 1s7 1 9-1c5-5 7-14 3-19-3-4-10-4-12-1z" fill="#e5484d"/><ellipse cx="13" cy="21" rx="2.6" ry="4.4" fill="#ffffff" opacity="0.35" transform="rotate(-14 13 21)"/></svg>',
  },
  cat: {
    md5: 'ffad265861b705031a1bd10cf3006ddb',
    cx: 32,
    cy: 32,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><path d="M12 20 8 4l16 9M52 20l4-16-16 9" fill="#f4a261" stroke="#a35f2a" stroke-width="3" stroke-linejoin="round"/><ellipse cx="32" cy="38" rx="22" ry="20" fill="#f4a261" stroke="#a35f2a" stroke-width="3"/><circle cx="24" cy="34" r="3.2" fill="#263238"/><circle cx="40" cy="34" r="3.2" fill="#263238"/><path d="M29 43h6l-3 4z" fill="#e76f51"/><path d="M18 45h10M36 45h10" stroke="#a35f2a" stroke-width="2" stroke-linecap="round"/></svg>',
  },
  stone: {
    md5: 'bc0e312ea34fb8c0ebf353ef493ee73c',
    cx: 28,
    cy: 22,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="44" viewBox="0 0 56 44"><path d="M6 40 2 24 14 8l20-4 16 14 2 18z" fill="#8d99ae" stroke="#5c677d" stroke-width="3" stroke-linejoin="round"/><path d="M16 16 24 10M34 12l8 6M14 30l10 4" stroke="#5c677d" stroke-width="2" stroke-linecap="round"/></svg>',
  },
  bird: {
    md5: 'b2ae4d9a5b12c04988001f1825479e6b',
    cx: 28,
    cy: 20,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="40" viewBox="0 0 56 40"><path d="M4 24q12-18 26-10 8-12 20-6l-6 10q8 8 2 16-12 4-22-2Q10 34 4 24z" fill="#4dabf7" stroke="#1c7ed6" stroke-width="3" stroke-linejoin="round"/><circle cx="42" cy="16" r="3" fill="#263238"/><path d="M50 20l6 3-6 3z" fill="#ffa94d"/></svg>',
  },
  fire: {
    md5: 'e9cb7754b83ec512a1095e7129682fd5',
    cx: 22,
    cy: 28,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="56" viewBox="0 0 44 56"><path d="M22 4c2 12-10 14-8 26 1 7 6 10 12 10 9 0 14-7 12-16-2-10-10-12-10-20-2 6-5 8-6 0z" fill="#ff922b" stroke="#e8590c" stroke-width="3"/><path d="M22 26c1 6-5 7-4 13 1 5 4 7 7 7 5 0 8-4 7-9-1-5-5-6-5-11-1 4-4 5-5 0z" fill="#ffd43b"/></svg>',
  },
  sign: {
    md5: '8b9745c4d2690575951341b89928f733',
    cx: 36,
    cy: 32,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="72" height="64" viewBox="0 0 72 64"><rect x="4" y="4" width="64" height="42" rx="8" fill="#fff3bf" stroke="#b08968" stroke-width="3"/><path d="M36 46v14" stroke="#8a5a2b" stroke-width="6" stroke-linecap="round"/><path d="M14 18h44M14 28h32" stroke="#b08968" stroke-width="3" stroke-linecap="round"/></svg>',
  },
  star: {
    md5: 'd4469049e85be6d44bfdae8192e8cd7d',
    cx: 24,
    cy: 24,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><path d="m24 3 6 14 15 2-11 10 3 16-13-8-13 8 3-16L3 19l15-2z" fill="#ffd43b" stroke="#f08c00" stroke-width="3" stroke-linejoin="round"/></svg>',
  },
}
