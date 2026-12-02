import { currentCreateOwner } from '@/features/create/create-owner'
import { DiceProbabilityCourse } from '@/features/lessons/g3-u3/courses/l03-dice-probability'

export const dynamic = 'force-dynamic'

export default async function GoldenPage() {
  const owner = await currentCreateOwner()
  if (!owner) return <main className="kc-page-main"><p role="alert">无法确认账号，请重新登录后打开关卡入口。</p></main>
  return <DiceProbabilityCourse key={owner} owner={owner} host={process.env.SCRATCH_CREATE_GUI_URL} />
}
