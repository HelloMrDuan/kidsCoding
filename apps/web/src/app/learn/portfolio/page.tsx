import { LocalPracticePortfolio } from '@/features/progress/local-practice-portfolio'
import { currentLessonDraftOwner } from '@/features/lessons/draft-identity'

export default async function PracticePortfolioPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const [gridOwner, { view }] = await Promise.all([currentLessonDraftOwner(), searchParams])
  return <LocalPracticePortfolio key={gridOwner} gridOwner={gridOwner} localOnly={view === 'local'} />
}
