import { currentCreateOwner } from '@/features/create/create-owner'
import { ParkFriendsCourse } from '@/features/lessons/golden-scratch/park-friends-course'

export const dynamic = 'force-dynamic'

export default async function GoldenParkFriendsPage() {
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后再打开公园课堂。</p></main>
  return <ParkFriendsCourse key={owner} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
