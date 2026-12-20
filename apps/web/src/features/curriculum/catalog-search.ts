import { isCourseReleased } from './course-release-gate'
import {
  curriculumTracks,
  type CatalogLesson,
  type CatalogTrack,
  type CatalogUnit,
} from './full-catalog-access'

/**
 * 顶部「查找课程和知识点」的检索逻辑：与课程体系页同一数据源
 * （full-catalog），按课号 / 课程名 / 知识点 / 学习成果检索全部路线。
 * 纯函数、无副作用，搜索页只负责渲染。
 *
 * OPS-105 搜索门禁：未正式开放课程（如 G2-U2-L02）不得作为正式
 * 可学习结果返回——与目录/地图隐藏、详情/课堂服务端拦截统一，复用
 * course-release-gate 的 isCourseReleased（含内部预览开关
 * KC_UNRELEASED_COURSE_PREVIEW=1 时才放行）。只过滤未开放集合，
 * 已开放课与 432 规划目录的其余课程照常可搜，统计口径不变。
 */

export type CatalogSearchResult = {
  lesson: CatalogLesson
  track: CatalogTrack
  unit: CatalogUnit
}

export type CatalogSearchOutcome = {
  /** 命中总数（截断前），页面据此提示「共 N 节」。 */
  total: number
  results: CatalogSearchResult[]
}

const DEFAULT_LIMIT = 60

/** 小写并去掉空白与连字符，让「g1u1l01」「G1-U1-L01」「G1 U1 L01」等价。 */
function compact(value: string): string {
  return value.toLowerCase().replace(/[\s\-_]+/g, '')
}

function haystacks(result: CatalogSearchResult): string[] {
  const { lesson, track, unit } = result
  return [
    lesson.id,
    lesson.title,
    lesson.focusConcept,
    ...(lesson.concepts ?? []),
    lesson.learningOutcome,
    lesson.phase,
    unit.id,
    unit.title,
    ...unit.concepts,
    track.id,
    track.title,
  ].map(compact)
}

/** 命中越靠课号/标题越靠前；同分保持目录原顺序。 */
function score(result: CatalogSearchResult, query: string): number {
  const { lesson } = result
  const id = compact(lesson.id)
  if (id === query) return 0
  if (id.startsWith(query)) return 1
  if (id.includes(query)) return 2
  if (compact(lesson.title).includes(query)) return 3
  const concepts = [lesson.focusConcept, ...(lesson.concepts ?? [])].map(compact)
  if (concepts.some((concept) => concept.includes(query))) return 4
  return 5
}

export function searchCatalogLessons(
  rawQuery: string,
  limit: number = DEFAULT_LIMIT,
): CatalogSearchOutcome {
  const tokens = rawQuery.trim().split(/\s+/).map(compact).filter(Boolean)
  if (tokens.length === 0) return { total: 0, results: [] }

  const matched: { result: CatalogSearchResult; order: number }[] = []
  let order = 0
  for (const track of curriculumTracks) {
    for (const unit of track.units) {
      for (const lesson of unit.lessons) {
        // 未开放课不进搜索结果（课号/课名/知识点三路都拦），total 也不计。
        if (!isCourseReleased(lesson.id)) {
          order += 1
          continue
        }
        const result = { lesson, track, unit }
        const fields = haystacks(result)
        // 多个词须全部命中（可分别命中课号、标题、知识点等不同字段）。
        if (tokens.every((token) => fields.some((field) => field.includes(token)))) {
          matched.push({ result, order })
        }
        order += 1
      }
    }
  }

  const joined = tokens.join('')
  matched.sort(
    (a, b) => score(a.result, joined) - score(b.result, joined) || a.order - b.order,
  )
  return {
    total: matched.length,
    results: matched.slice(0, Math.max(0, limit)).map((entry) => entry.result),
  }
}
