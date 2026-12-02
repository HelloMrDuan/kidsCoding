import { currentCreateOwner } from '@/features/create/create-owner'
import { MovingPlatformCourse } from '@/features/lessons/g3-u2/courses/l04-moving-platform'

export const dynamic = 'force-dynamic'

export default async function GoldenPage() {
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后打开制作移动平台。</p></main>
  return <MovingPlatformCourse key={owner} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
