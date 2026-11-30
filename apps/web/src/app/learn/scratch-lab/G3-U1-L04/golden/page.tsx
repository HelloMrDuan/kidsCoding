import { currentCreateOwner } from '@/features/create/create-owner'
import { StatesCourse } from '@/features/lessons/g3/courses/l04-states'

export const dynamic = 'force-dynamic'

export default async function GoldenPage() {
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后打开状态训练。</p></main>
  return <StatesCourse key={owner} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
