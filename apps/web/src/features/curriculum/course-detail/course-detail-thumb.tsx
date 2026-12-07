import type { CourseGridThumb, CourseThumb } from './course-detail-data'
import styles from './course-detail.module.css'

/**
 * OPS-083: practice / unit-project thumbnails built from the practice data
 * itself. A grid exercise shows its real board (start, goal, water, key, door,
 * rocks); other engines show the classroom they actually open. No stock icons.
 */

const GRID_W = 68
const GRID_H = 42
const GRID_PAD = 4

function GridThumb({ thumb }: { thumb: CourseGridThumb }) {
  const cellW = (GRID_W - GRID_PAD * 2) / thumb.cols
  const cellH = (GRID_H - GRID_PAD * 2) / thumb.rows
  const cellX = (x: number) => GRID_PAD + x * cellW
  const cellY = (y: number) => GRID_PAD + y * cellH
  const cx = (x: number) => cellX(x) + cellW / 2
  const cy = (y: number) => cellY(y) + cellH / 2

  return (
    <svg className={styles.thumbArt} viewBox={`0 0 ${GRID_W} ${GRID_H}`} aria-hidden="true" focusable="false">
      <rect x="0.5" y="0.5" width={GRID_W - 1} height={GRID_H - 1} rx="6" fill="#eef4fb" stroke="#d8e3f0" />
      {Array.from({ length: thumb.cols * thumb.rows }, (_, index) => {
        const x = index % thumb.cols
        const y = Math.floor(index / thumb.cols)
        return (
          <rect
            key={index}
            x={cellX(x) + 0.6}
            y={cellY(y) + 0.6}
            width={cellW - 1.2}
            height={cellH - 1.2}
            rx="1.6"
            fill="#ffffff"
            stroke="#dbe5f1"
            strokeWidth="0.7"
          />
        )
      })}
      {thumb.water?.map((cell) => (
        <rect
          key={`water-${cell.x}-${cell.y}`}
          x={cellX(cell.x) + 0.6}
          y={cellY(cell.y) + 0.6}
          width={cellW - 1.2}
          height={cellH - 1.2}
          rx="1.6"
          fill="#9fd8f5"
          stroke="#4c9fcc"
          strokeWidth="0.7"
        />
      ))}
      {thumb.rocks?.map((cell) => (
        <circle
          key={`rock-${cell.x}-${cell.y}`}
          cx={cx(cell.x)}
          cy={cy(cell.y)}
          r={Math.min(cellW, cellH) * 0.24}
          fill="#b9c4d2"
          stroke="#8797a8"
          strokeWidth="0.8"
        />
      ))}
      {thumb.key ? (
        <circle cx={cx(thumb.key.x)} cy={cy(thumb.key.y)} r={Math.min(cellW, cellH) * 0.2} fill="#ffd23f" stroke="#c99800" strokeWidth="0.8" />
      ) : null}
      {thumb.door ? (
        <rect
          x={cx(thumb.door.x) - Math.min(cellW, cellH) * 0.16}
          y={cy(thumb.door.y) - Math.min(cellW, cellH) * 0.22}
          width={Math.min(cellW, cellH) * 0.32}
          height={Math.min(cellW, cellH) * 0.44}
          rx="1.4"
          fill="#a0704a"
        />
      ) : null}
      {/* start: the classroom's yellow start marker */}
      <circle cx={cx(thumb.start.x)} cy={cy(thumb.start.y)} r={Math.min(cellW, cellH) * 0.22} fill="#ffbf00" stroke="#ffffff" strokeWidth="1.2" />
      {/* goal: the classroom's green target marker */}
      <circle cx={cx(thumb.goal.x)} cy={cy(thumb.goal.y)} r={Math.min(cellW, cellH) * 0.24} fill="#148767" stroke="#ffffff" strokeWidth="1.2" />
      <circle cx={cx(thumb.goal.x)} cy={cy(thumb.goal.y)} r={Math.min(cellW, cellH) * 0.09} fill="#ffffff" />
    </svg>
  )
}

function EngineThumb({ kind }: { kind: 'story' | 'scratch' | 'event' | 'workspace' }) {
  if (kind === 'story') {
    return (
      <svg className={styles.thumbArt} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <rect x="4" y="6" width="32" height="22" rx="7" fill="#eaf1ff" stroke="#2463eb" strokeWidth="1.4" />
        <path d="M13 28l-1 6 7-6z" fill="#eaf1ff" stroke="#2463eb" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="14" cy="17" r="1.8" fill="#2463eb" />
        <circle cx="20" cy="17" r="1.8" fill="#2463eb" />
        <circle cx="26" cy="17" r="1.8" fill="#2463eb" />
      </svg>
    )
  }
  if (kind === 'scratch') {
    return (
      <svg className={styles.thumbArt} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <rect x="5" y="6" width="26" height="9" rx="3" fill="#ffab19" stroke="#c47d00" strokeWidth="1.1" />
        <rect x="9" y="16" width="26" height="9" rx="3" fill="#4c97ff" stroke="#2a6cc2" strokeWidth="1.1" />
        <rect x="5" y="26" width="20" height="8" rx="3" fill="#9966ff" stroke="#6c3fd6" strokeWidth="1.1" />
        <path d="M23 15v2h3v2h-7v-2h2v-2z" fill="#ffffff" opacity=".85" />
      </svg>
    )
  }
  if (kind === 'event') {
    return (
      <svg className={styles.thumbArt} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <rect x="10" y="4" width="2.6" height="32" rx="1.3" fill="#8a6a45" />
        <path d="M12.6 6h18l-4.6 6.4 4.6 6.4h-18z" fill="#ffab19" stroke="#c47d00" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="30" cy="30" r="3.4" fill="#fff6d8" stroke="#c47d00" strokeWidth="1.1" />
      </svg>
    )
  }
  return (
    <svg className={styles.thumbArt} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect x="4" y="6" width="32" height="28" rx="5" fill="#f4f8ff" stroke="#546e8f" strokeWidth="1.3" />
      <path d="M4 13h32" stroke="#546e8f" strokeWidth="1.1" />
      <circle cx="9" cy="9.5" r="1.3" fill="#e0645a" />
      <circle cx="14" cy="9.5" r="1.3" fill="#f0b429" />
      <circle cx="19" cy="9.5" r="1.3" fill="#3aa76d" />
      <rect x="9" y="18" width="12" height="2.4" rx="1.2" fill="#7f93ab" />
      <rect x="9" y="23" width="18" height="2.4" rx="1.2" fill="#a9b8c9" />
      <rect x="9" y="28" width="9" height="2.4" rx="1.2" fill="#a9b8c9" />
    </svg>
  )
}

export function CourseThumbView({ thumb }: { thumb: CourseThumb }) {
  return (
    <span className={styles.thumb} aria-hidden="true">
      {thumb.kind === 'grid' ? <GridThumb thumb={thumb} /> : <EngineThumb kind={thumb.kind} />}
    </span>
  )
}
