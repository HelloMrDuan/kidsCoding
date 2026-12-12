'use client'

import { summarizeCourseCompletion } from './course-completion'
import { StatPlaceholder } from './stat-placeholder'
import { useOwnerProgress } from './use-owner-progress'

/**
 * OPS-082: 课程体系 / 家长中心与首页、学习地图同一统计口径的统一
 * 完成数（开放范围动态总数，含历史成果识别）。布局沿用所在页现有
 * chip 样式，不新增视觉分区。
 */
export function UnifiedCompletionChip({ className }: { className?: string }) {
  const { progress, ready } = useOwnerProgress()
  const { done, total } = summarizeCourseCompletion(progress)
  if (!ready) {
    return (
      <span className={className} data-testid="unified-completion" aria-busy="true">
        已完成 <StatPlaceholder /> / {total} 节
      </span>
    )
  }
  return (
    <span className={className} data-testid="unified-completion">
      已完成 {done} / {total} 节
    </span>
  )
}
