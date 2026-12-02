import { currentCreateOwner } from '@/features/create/create-owner'
import { ScienceBoardCourse } from '@/features/lessons/g3-u3/courses/l06-science-board'

export const dynamic = 'force-dynamic'

export default async function GoldenPage() {
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后打开关卡入口。</p></main>
  return <ScienceBoardCourse key={owner} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
