import { currentCreateOwner } from '@/features/create/create-owner'
import { StarFlagsCourse } from '@/features/lessons/g3/courses/l01-star-flags'

export const dynamic = 'force-dynamic'

export default async function GoldenPage() {
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后打开星星旗。</p></main>
  return <StarFlagsCourse key={owner} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
