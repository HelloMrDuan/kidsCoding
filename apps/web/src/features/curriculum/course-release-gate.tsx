import Link from 'next/link'

/**
 * OPS-100 课程发布门禁：未正式开放课程（如 G2-U2-L02，暂不开放、
 * 不计入已开放范围）的服务端访问控制。隐藏前端入口不是门禁——
 * 目录详情、课堂、练习等直接 URL 必须在服务端拦截。
 * 内部预览：部署环境显式 KC_UNRELEASED_COURSE_PREVIEW=1 时放行
 * （与舞蹈秀 KC_DANCE_SHOW_PREVIEW 同模式），默认一律未开放。
 */
export const UNRELEASED_COURSE_IDS: ReadonlySet<string> = new Set(['G2-U2-L02'])

export function unreleasedCoursePreviewEnabled(): boolean {
  return process.env.KC_UNRELEASED_COURSE_PREVIEW === '1'
}

export function isCourseReleased(lessonId: string): boolean {
  if (!UNRELEASED_COURSE_IDS.has(lessonId)) return true
  return unreleasedCoursePreviewEnabled()
}

export function CourseNotOpen({ lessonId }: { lessonId: string }) {
  return (
    <main style={{ maxWidth: 640, margin: '48px auto', padding: '0 20px' }} data-testid="course-not-open">
      <h1>这节课尚未开放</h1>
      <p>课程 {lessonId} 还在准备中，暂时不能进入。先去学习地图继续其他课程吧。</p>
      <p>
        <Link href="/learn/map">回到学习地图</Link>
        {' · '}
        <Link href="/learn/catalog">浏览课程体系</Link>
      </p>
    </main>
  )
}
