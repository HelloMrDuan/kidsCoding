import type { CSSProperties } from 'react'

import { CharacterArt } from '@/features/lessons/playable-stage/character-art'

import type { CourseDetailScene } from './course-detail-data'
import styles from './course-detail.module.css'

/**
 * OPS-083: preview composed from real classroom art.
 *
 * The backdrop and CharacterArt actors are real classroom art. The speech
 * bubble and command chips are generic per-variant illustrations, rendered
 * with a visible 示意 note so they never pose as this lesson's real dialogue
 * or block sequence. The composition frames the real art so the child can
 * see what the lesson's stage looks like.
 */

/** Six flags of different sizes — the G3 G3-U1-L01 outcome ("尺寸按输入参数变化"). */
const FLAG_SIZES = [20, 27, 23, 31, 25, 29]

function Star() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 2.4l2.9 6.1 6.7.9-4.9 4.6 1.2 6.6-5.9-3.2-5.9 3.2 1.2-6.6-4.9-4.6 6.7-.9z"
        fill="#ffbf00"
        stroke="#c98a00"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function CourseSceneCard({ scene }: { scene: CourseDetailScene }) {
  if (scene.variant === 'image' && scene.src) {
    return (
      <figure className={styles.scene} data-testid="course-detail-scene" data-variant="image">
        {/* eslint-disable-next-line @next/next/no-img-element -- licensed in-repo scene SVGs; next/image adds no value for vector art */}
        <img className={styles.sceneArt} src={scene.src} alt={scene.alt} />
        <figcaption className={styles.sceneLabel}>课堂场景 · {scene.label}</figcaption>
      </figure>
    )
  }

  return (
    <figure
      className={`${styles.scene} ${styles.sceneStage}`}
      data-testid="course-detail-scene"
      data-variant={scene.variant}
      role="img"
      aria-label={scene.alt}
    >
      <div className={styles.sceneBody}>
        {scene.backdrop ? (
          // eslint-disable-next-line @next/next/no-img-element -- licensed in-repo backdrop SVGs; an img keeps the server component dependency-free
          <img className={styles.backdrop} src={scene.backdrop} alt="" aria-hidden="true" />
        ) : null}

        <span className={styles.ground} aria-hidden="true" />

        {scene.variant === 'grid' ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- original classroom art, extracted verbatim */}
            <img className={styles.propTreehouse} src="/kc-scenes/treehouse.svg" alt="" aria-hidden="true" />
            {/* eslint-disable-next-line @next/next/no-img-element -- original classroom art, extracted verbatim */}
            <img className={styles.propMushroom} src="/kc-scenes/mushroom-house.svg" alt="" aria-hidden="true" />
          </>
        ) : null}

        {scene.variant === 'scratch' ? (
          <svg className={styles.scratchFlag} viewBox="0 0 40 56" aria-hidden="true" focusable="false">
            <rect x="6" y="4" width="3" height="48" rx="1.5" fill="#8a6a45" />
            <path
              d="M9 6h24l-6 8 6 8H9Z"
              fill="#4cbf56"
              stroke="#2f9a44"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}

        {scene.variant === 'flags' ? (
          <div className={styles.flags} aria-hidden="true">
            {FLAG_SIZES.slice(0, scene.flagCount ?? 6).map((size, index) => (
              <span
                key={index}
                className={styles.flag}
                style={{ '--flag': `${size}px`, '--stick': `${size + 22}px` } as CSSProperties}
              >
                <span className={styles.flagCloth}>
                  <Star />
                </span>
                <span className={styles.flagStick} />
              </span>
            ))}
          </div>
        ) : null}

        {scene.characters.map((character) => (
          <span
            key={`${character.id}-${character.slot}`}
            className={styles.actor}
            data-slot={character.slot}
          >
            <CharacterArt id={character.id} />
          </span>
        ))}

        {scene.bubble ? <p className={styles.bubble}>{scene.bubble}</p> : null}

        <figcaption className={styles.sceneLabel}>课堂预览 · {scene.label}</figcaption>
      </div>

      {scene.illustrativeNote ? (
        <p className={styles.illustrativeNote} data-testid="course-detail-scene-illustrative">
          示意：{scene.illustrativeNote}
        </p>
      ) : null}

      {scene.chips.length ? (
        <div className={styles.chipStrip}>
          {scene.chips.map((chip) => (
            <span
              key={chip.label}
              className={styles.commandChip}
              style={{ '--chip': chip.color } as CSSProperties}
            >
              {chip.label}
            </span>
          ))}
        </div>
      ) : null}
    </figure>
  )
}
