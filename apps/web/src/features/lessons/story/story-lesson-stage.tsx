/**
 * RELEASE-105 G1 configurable story stage.
 *
 * Reads the shared stageState snapshot, draws the real V2 scene/characters and
 * dispatches real clicks for click-triggered lessons. It never judges.
 */
'use client'

import { CharacterArt, SceneBackdrop } from '@/features/lessons/playable-stage/character-art'
import type { StageSlotProps } from '@/features/lessons/workspace/workspace-slots'

import { useStoryLesson } from './story-lesson-context'
import type { StoryActorState, StoryPropSpec, StorySceneId } from './story-model'

const CLICK_EVENT = 'kc-story-click'

function parseActors(raw: unknown): Record<string, StoryActorState> {
  if (typeof raw !== 'string' || !raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function parseCollected(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

const X_GRID = [-80, -60, -40, -20, 0, 20, 40, 60, 80]
const Y_GRID = [0, 20, 40, 60, 80]

/** RELEASE-105 G1-U2: optional coordinate grid drawn with the same mapping as actors. */
function CoordinateGrid() {
  return (
    <div data-testid="story-coordinate-grid" style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none' }}>
      {X_GRID.map((x) => (
        <div key={`x${x}`} style={{ position: 'absolute', left: `${50 + x * 0.45}%`, top: 0, bottom: 0, borderLeft: '1px dashed rgba(36,59,83,.22)' }}>
          <span style={{ position: 'absolute', bottom: 2, left: 2, fontSize: 10, color: 'rgba(36,59,83,.62)', fontWeight: 700 }}>{x}</span>
        </div>
      ))}
      {Y_GRID.map((y) => (
        <div key={`y${y}`} style={{ position: 'absolute', bottom: `${12 + y * 0.62}%`, left: 0, right: 0, borderTop: '1px dashed rgba(36,59,83,.22)' }}>
          <span style={{ position: 'absolute', top: -13, left: 3, fontSize: 10, color: 'rgba(36,59,83,.62)', fontWeight: 700 }}>{y}</span>
        </div>
      ))}
    </div>
  )
}

function PropArt({ kind }: { kind: StoryPropSpec['kind'] }) {
  if (kind === 'star') {
    return <svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><path d="M20 3l5 11 12 1.6-9 8.4 2.2 12L20 30l-10.2 6 2.2-12-9-8.4L15 14z" fill="#ffd64d" stroke="#c79217" strokeWidth="2" strokeLinejoin="round" /></svg>
  }
  if (kind === 'key') {
    return <svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><circle cx="13" cy="15" r="7" fill="none" stroke="#f0b429" strokeWidth="4" /><path d="M18 20l14 14M27 29l4-4M31 33l4-4" stroke="#f0b429" strokeWidth="4" strokeLinecap="round" /></svg>
  }
  if (kind === 'door') {
    return <svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><path d="M8 36V14a12 12 0 0124 0v22z" fill="#b97a3c" stroke="#7a4a20" strokeWidth="2.5" /><circle cx="27" cy="25" r="2" fill="#ffe08a" /></svg>
  }
  if (kind === 'chest') {
    return <svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><rect x="5" y="17" width="30" height="18" rx="3" fill="#c7863d" stroke="#7a4a20" strokeWidth="2.5" /><path d="M5 18a15 15 0 0130 0" fill="#e0a24f" stroke="#7a4a20" strokeWidth="2.5" /><rect x="17" y="20" width="6" height="8" rx="1.5" fill="#ffe08a" /></svg>
  }
  if (kind === 'button') {
    return <svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><circle cx="20" cy="20" r="14" fill="#ff6b6b" stroke="#b23a3a" strokeWidth="3" /><circle cx="20" cy="20" r="6" fill="#ffd2d2" /></svg>
  }
  return <svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true"><path d="M6 34L14 14l7 8 6-12 7 24z" fill="#8d99a8" stroke="#5d6670" strokeWidth="2.5" strokeLinejoin="round" /></svg>
}

export function StoryLessonStage({ lessonId, stageState, running }: StageSlotProps) {
  const lesson = useStoryLesson(lessonId)
  const scene = (stageState?.scene as StorySceneId | undefined) ?? lesson?.startScene ?? 'forest'
  const actors = parseActors(stageState?.actors)
  const collected = parseCollected(stageState?.collected)
  const speaker = String(stageState?.speaker ?? '')
  const bubble = String(stageState?.bubble ?? '')
  const subtitle = String(stageState?.subtitle ?? '')
  const narration = String(stageState?.narration ?? '')
  const announcement = String(stageState?.announcement ?? '')
  const clicked = String(stageState?.clicked ?? '')
  const elapsed = Number(stageState?.elapsed ?? 0)
  const props = (lesson?.props ?? []).filter((prop) => !prop.scene || prop.scene === scene)

  const positions = Object.values(actors)

  return (
    <div
      className="kc-story-stage"
      data-testid="story-generic-stage"
      data-scene={scene}
      data-speaker={speaker}
      data-subtitle={subtitle}
      data-announcement={announcement}
      data-clicked={clicked}
      data-collided={stageState?.collided === true ? 'true' : 'false'}
      data-running={running ? 'true' : 'false'}
      data-elapsed={elapsed}
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 18,
        minHeight: 260,
        height: '100%',
        background: '#eaf4ff',
      }}
    >
      <div style={{ position: 'absolute', inset: 0 }}>
        <SceneBackdrop scene={scene} />
      </div>

      {lesson?.showGrid ? <CoordinateGrid /> : null}

      {lesson?.showClock ? (
        <div
          data-testid="story-clock"
          style={{
            position: 'absolute', top: 12, right: 12, zIndex: 9,
            background: 'rgba(24, 40, 66, .82)', color: '#fff',
            padding: '5px 10px', borderRadius: 10, fontSize: 13, fontWeight: 800,
          }}
        >
          计时 {(elapsed / 1000).toFixed(1)} 秒
        </div>
      ) : null}

      {props.map((prop) => {
        if (collected.includes(prop.id)) return null
        const clickable = prop.kind === 'chest' || prop.kind === 'button'
        const style = {
          position: 'absolute' as const,
          left: `${50 + prop.x * 0.45}%`,
          bottom: `${12 + Math.max(0, Math.min(90, prop.y)) * 0.62}%`,
          width: prop.kind === 'obstacle' ? 58 : 44,
          height: prop.kind === 'obstacle' ? 42 : 44,
          transform: 'translate(-50%, 50%)',
          border: 0,
          background: 'transparent',
          padding: 0,
          cursor: clickable ? 'pointer' : 'default',
          zIndex: 3,
        }
        const label = prop.label ?? ({ star: '星星', key: '钥匙', door: '门', chest: '宝箱', obstacle: '障碍', button: '按钮' }[prop.kind])
        if (!clickable) {
          return (
            <div key={prop.id} data-testid={`story-prop-${prop.id}`} aria-label={label} style={style}>
              <PropArt kind={prop.kind} />
            </div>
          )
        }
        return (
          <button
            key={prop.id}
            type="button"
            data-testid={`story-prop-${prop.id}`}
            aria-label={`点击${label}`}
            style={style}
            onClick={() => window.dispatchEvent(new CustomEvent(CLICK_EVENT, { detail: { id: prop.id } }))}
          >
            <PropArt kind={prop.kind} />
          </button>
        )
      })}

      {positions.map((actor) => {
        if (!actor.visible) return null
        const isSpeaker = speaker === actor.id
        return (
          <div
            key={actor.id}
            data-testid={`story-actor-${actor.id}`}
            data-x={actor.x}
            data-y={actor.y}
            data-rotation={actor.rotation}
            style={{
              position: 'absolute',
              left: `${50 + actor.x * 0.45}%`,
              bottom: `${12 + Math.max(0, Math.min(90, actor.y)) * 0.62}%`,
              width: actor.id === 'bear' ? 120 : 92,
              transform: `translate(-50%, 50%) rotate(${actor.rotation}deg)`,
              transformOrigin: '50% 80%',
              transition: 'left 500ms ease, bottom 500ms ease, transform 400ms ease',
              zIndex: isSpeaker ? 5 : 4,
            }}
          >
            <CharacterArt id={actor.id} />
            {isSpeaker && bubble ? (
              <div
                data-testid="story-bubble"
                style={{
                  position: 'absolute', left: '50%', bottom: '102%', transform: 'translateX(-50%)',
                  minWidth: 120, maxWidth: 230, padding: '8px 12px', borderRadius: 14,
                  background: '#fff', color: '#243b53', fontWeight: 700, fontSize: 14,
                  boxShadow: '0 6px 18px rgba(27, 55, 86, .18)',
                }}
              >
                {bubble}
              </div>
            ) : null}
          </div>
        )
      })}

      {narration ? (
        <div
          data-testid="story-narration"
          style={{
            position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(24, 40, 66, .78)', color: '#fff', padding: '8px 14px',
            borderRadius: 12, fontSize: 14, fontWeight: 600, maxWidth: '86%', zIndex: 8,
          }}
        >
          旁白：{narration}
        </div>
      ) : null}

      {subtitle ? (
        <div
          data-testid="story-subtitle"
          style={{
            position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(24, 40, 66, .82)', color: '#fff', padding: '8px 16px',
            borderRadius: 10, fontSize: 15, fontWeight: 700, maxWidth: '90%', zIndex: 8,
          }}
        >
          {subtitle}
        </div>
      ) : null}

      {announcement ? (
        <div
          data-testid="story-announcement"
          style={{
            position: 'absolute', top: '38%', left: '50%', transform: 'translate(-50%, -50%)',
            background: '#fff8dc', color: '#6b4a00', border: '3px solid #ffd64d',
            padding: '12px 18px', borderRadius: 16, fontSize: 17, fontWeight: 800,
            maxWidth: '88%', zIndex: 9, boxShadow: '0 10px 26px rgba(107, 74, 0, .2)',
          }}
        >
          {announcement}
        </div>
      ) : null}
    </div>
  )
}
