import Link from 'next/link'
import { isP1Pilot, P1_PILOT_IDS, isPythonUnitPilot, isPythonU3Pilot, isPythonU4Pilot, PYTHON_UNIT_PILOT_IDS, PYTHON_U3_PILOT_IDS, PYTHON_U4_PILOT_IDS } from '@/features/python-lab/p0-u2-unit-model'
import { P0_U3_L01_ID } from '@/features/python-lab/p0-u3-l01-lesson'
import { P0_U4_L01_ID } from '@/features/python-lab/p0-u4-l01-lesson'
import { U1_PROJECT_ID } from '@/features/python-lab/p0-u1-project'

/**
 * OPS-100 课程发布门禁：未正式开放课程（如 G2-U2-L02，暂不开放、
 * 不计入已开放范围）的服务端访问控制。隐藏前端入口不是门禁——
 * 目录详情、课堂、练习等直接 URL 必须在服务端拦截。
 * 内部预览：部署环境显式 KC_UNRELEASED_COURSE_PREVIEW=1 时放行
 * （与舞蹈秀 KC_DANCE_SHOW_PREVIEW 同模式），默认一律未开放。
 */
export const UNRELEASED_COURSE_IDS: ReadonlySet<string> = new Set(['G2-U2-L02', 'P0-U2-L01', ...PYTHON_UNIT_PILOT_IDS, ...PYTHON_U3_PILOT_IDS, P0_U4_L01_ID, ...PYTHON_U4_PILOT_IDS, U1_PROJECT_ID, ...P1_PILOT_IDS])

export function p0U2L01PreviewEnabled(): boolean {
  return process.env.KC_P0_U2_L01_PREVIEW === '1'
}

export function unreleasedCoursePreviewEnabled(): boolean {
  return process.env.KC_UNRELEASED_COURSE_PREVIEW === '1'
}

export function isCourseReleased(lessonId: string): boolean {
  // The P0 pilot has a separate review switch so reviewing it never opens G2.
  if (lessonId === 'P0-U2-L01') return p0U2L01PreviewEnabled()
  if (isPythonUnitPilot(lessonId)) return process.env.KC_P0_U2_UNIT_PREVIEW === '1'
  if (isPythonU3Pilot(lessonId)) return process.env.KC_P0_U3_UNIT_PREVIEW === '1' ||
    (lessonId === P0_U3_L01_ID && process.env.KC_P0_U3_L01_PREVIEW === '1')
  if (lessonId === U1_PROJECT_ID) return process.env.KC_P0_U1_PROJECT_PREVIEW === '1'
  if (isPythonU4Pilot(lessonId) || lessonId === P0_U4_L01_ID) return process.env.KC_P0_U4_UNIT_PREVIEW === '1' ||
    (lessonId === P0_U4_L01_ID && process.env.KC_P0_U4_L01_PREVIEW === '1')
  if (isP1Pilot(lessonId)) return process.env.KC_P1_STUDIO_PREVIEW === '1'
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
