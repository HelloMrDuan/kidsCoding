import Link from 'next/link'

/**
 * 舞蹈秀访问控制：课程未正式开放（不在 102 节范围、无正式入口）。
 * robots noindex 不是权限控制——直接 URL 必须有服务端门禁。
 * 仅当部署环境显式设置 KC_DANCE_SHOW_PREVIEW=1（内部样板验证）时
 * 才渲染样板；默认（prerelease/生产）一律显示未开放提示。
 */
export function danceShowPreviewEnabled(): boolean {
  return process.env.KC_DANCE_SHOW_PREVIEW === '1'
}

export function DanceShowNotOpen() {
  return (
    <main style={{ maxWidth: 640, margin: '48px auto', padding: '0 20px' }}>
      <h1>《我的舞蹈秀》尚未开放</h1>
      <p>这节课还在准备中，暂时不能进入。先去学习地图继续其他课程吧。</p>
      <p>
        <Link href="/learn/map">回到学习地图</Link>
        {' · '}
        <Link href="/learn/catalog">浏览课程体系</Link>
      </p>
    </main>
  )
}
