import { currentCreateOwner } from '@/features/create/create-owner'
import { DefenseCourse } from '@/features/lessons/g3/courses/l06-defense'

export const dynamic = 'force-dynamic'

export default async function GoldenPage() {
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后打开星际防御。</p></main>
  return <DefenseCourse key={owner} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
