import Link from 'next/link'

import { searchCatalogLessons } from '@/features/curriculum/catalog-search'
import { getCatalogStatistics } from '@/features/curriculum/full-catalog-access'
import { getLessonMaturity, maturityLevels } from '@/features/curriculum/lesson-maturity'

/**
 * 顶部「查找课程和知识点」的真实搜索页：与课程体系同一数据源
 * （full-catalog），按课号 / 课程名 / 知识点检索，结果直达课程详情
 * /learn/catalog/[lessonId]。服务端渲染，查询走 ?q=，无客户端状态。
 */

const EXAMPLES = ['G1-U1-L01', '循环', '小狐狸', '变量']

function lessonStatus(id: string): { label: string; tone: 'green' | 'amber' | 'gray' } {
  const level = getLessonMaturity(id)?.level ?? 0
  return {
    label: `L${level} ${maturityLevels[level].label}`,
    tone: level >= 3 ? 'green' : level >= 1 ? 'amber' : 'gray',
  }
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>
}) {
  const rawQ = (await searchParams).q
  // 重复 q 参数（?q=a&q=b）Next 传数组：取第一个非空值；空白视为无查询，永不 500。
  const query = (Array.isArray(rawQ) ? rawQ.find((v) => typeof v === 'string' && v.trim()) ?? '' : rawQ ?? '').trim()
  const stats = getCatalogStatistics()
  const { total, results } = query ? searchCatalogLessons(query) : { total: 0, results: [] }

  return (
    <div className="kc-v2h kc-v2c">
      <div className="kc-v2h-title-row">
        <div>
          <div className="kc-v2h-eyebrow">SEARCH</div>
          <h1>查找课程和知识点</h1>
          <p className="kc-v2h-subtitle">
            在 {stats.tracks} 条路线、{stats.lessons} 节课里，按课号、课程名或知识点查找。
          </p>
        </div>
      </div>

      <form
        method="get"
        action="/learn/search"
        role="search"
        style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '14px 0' }}
      >
        <label htmlFor="kc-course-search" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          课号、课程名或知识点
        </label>
        <input
          id="kc-course-search"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="例如 G1-U1-L01、循环、小狐狸"
          autoFocus={!query}
          style={{
            flex: '1 1 280px',
            height: 42,
            border: '1px solid #dfe7f2',
            borderRadius: 9,
            padding: '0 14px',
            fontSize: 14,
            color: '#22344f',
            background: '#fff',
          }}
        />
        <button type="submit" className="kc-v2h-btn">搜索</button>
      </form>

      {!query ? (
        <p className="kc-v2h-subtitle" data-testid="search-hint">
          试试：
          {EXAMPLES.map((example) => (
            <span key={example}>
              {' '}
              <Link href={`/learn/search?q=${encodeURIComponent(example)}`}>{example}</Link>
            </span>
          ))}
          ，也可以去 <Link href="/learn/catalog">课程体系</Link> 按路线浏览。
        </p>
      ) : total === 0 ? (
        <p className="kc-v2h-subtitle" data-testid="search-empty">
          没有找到和「{query}」有关的课程。换个课号、课程名或知识点再试，或去{' '}
          <Link href="/learn/catalog">课程体系</Link> 按路线浏览。
        </p>
      ) : (
        <>
          <p className="kc-v2h-subtitle" data-testid="search-summary">
            找到 {total} 节课{results.length < total ? `，先显示前 ${results.length} 节，缩小关键词可以看得更准` : ''}。
          </p>
          <div className="kc-v2c-lesson-grid" aria-label="搜索结果">
            {results.map(({ lesson, track, unit }) => {
              const status = lessonStatus(lesson.id)
              return (
                <Link
                  key={lesson.id}
                  href={`/learn/catalog/${lesson.id}`}
                  className="kc-v2c-lesson"
                  data-testid={`search-result-${lesson.id}`}
                >
                  <small>{lesson.id} · {track.title} · {unit.title}</small>
                  <h3>{lesson.title}</h3>
                  <p>知识点：{lesson.focusConcept}。{lesson.learningOutcome}</p>
                  <span className={`kc-v2c-chip kc-v2c-chip-${status.tone}`}>{status.label}</span>
                </Link>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
