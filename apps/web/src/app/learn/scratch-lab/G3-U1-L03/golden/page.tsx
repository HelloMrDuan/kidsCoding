import { currentCreateOwner } from '@/features/create/create-owner'
import { BackpackCourse } from '@/features/lessons/g3/courses/l03-backpack'

export const dynamic = 'force-dynamic'

export default async function GoldenPage() {
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后打开背包。</p></main>
  return <BackpackCourse key={owner} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
