import { currentCreateOwner } from '@/features/create/create-owner'
import { CollectUnlockCourse } from '@/features/lessons/g3-u2/courses/l03-collect-unlock'

export const dynamic = 'force-dynamic'

export default async function GoldenPage() {
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后打开收集与解锁道具。</p></main>
  return <CollectUnlockCourse key={owner} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
