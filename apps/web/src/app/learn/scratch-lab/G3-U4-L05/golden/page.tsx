import { currentCreateOwner } from '@/features/create/create-owner'
import { DifficultyCurveCourse } from '@/features/lessons/g3-u4/courses/l05-difficulty'

export const dynamic = 'force-dynamic'

export default async function GoldenPage() {
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后打开关卡入口。</p></main>
  return <DifficultyCurveCourse key={owner} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
