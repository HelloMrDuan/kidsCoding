import Link from 'next/link'

import { CourseDetailCta } from './course-detail-cta'
import type { CourseDetailView } from './course-detail-data'
import { CourseSceneCard } from './course-detail-scene'
import { CourseThumbView } from './course-detail-thumb'
import styles from './course-detail.module.css'

/**
 * OPS-083: the shared V2 course-detail page. It is one component for every
 * catalog lesson; the classroom itself (and everything after entering it) is
 * untouched and keeps its accepted V2/V3 layout.
 */
export function CourseDetailPage({ detail }: { detail: CourseDetailView }) {
  const hasRoute = detail.steps.length > 0
  const hasPractice = detail.practice.length > 0 || !!detail.unitProject

  return (
    <div className={`kc-v2h ${styles.page}`} data-testid="course-detail" data-lesson-id={detail.id}>
      <div className={styles.topline}>
        <Link className="kc-v2h-sub-action" href={`/learn/catalog?track=${detail.trackId}`}>
          ← 返回{detail.trackTitle}
        </Link>
        <span className={styles.lessonCode}>{detail.id}</span>
      </div>

      <section className={`kc-v2h-panel ${styles.hero}`} data-testid="course-detail-hero">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>
            {detail.trackTitle} · 第 {detail.unitNumber} 单元 · 第 {detail.lessonNumber} 课
          </p>
          <h1 className={styles.title}>{detail.title}</h1>

          {detail.story ? <p className={styles.story}>{detail.story}</p> : null}

          <div className={styles.tagRow} aria-label="本课知识点">
            {detail.concepts.map((concept) => (
              <span key={concept} className={styles.tag}>
                {concept}
              </span>
            ))}
            <span className={styles.phaseTag}>{detail.phase}</span>
          </div>

          {detail.concept ? (
            <p className={styles.conceptLine}>
              <span className={styles.conceptLabel}>本课重点</span>
              {detail.concept}
            </p>
          ) : null}

          <div
            className={styles.statusRow}
            data-testid="catalog-lesson-maturity"
            data-level={detail.maturityLevel}
          >
            <span className={`kc-v2c-chip kc-v2c-chip-${detail.status.tone}`}>{detail.status.label}</span>
            {detail.maturityLabel ? (
              <span className={styles.srOnly}>
                L{detail.maturityLevel} {detail.maturityLabel}
              </span>
            ) : null}
            <span className={styles.statusNote}>{detail.status.note}</span>
          </div>

          <div className={styles.actions}>
            {detail.trialRoute ? (
              <CourseDetailCta lessonId={detail.id} trialRoute={detail.trialRoute} testId={detail.entryTestId} startLabel={detail.startLabel} documentNavigation={detail.documentNavigation} />
            ) : (
              <span className={`kc-v2h-btn ${styles.cta} ${styles.ctaDisabled}`} aria-disabled="true">
                课堂准备中
              </span>
            )}
            {hasPractice ? (
              <a className={`kc-v2h-btn kc-v2h-btn-outline ${styles.secondary}`} href="#practice">
                看看课后练习
              </a>
            ) : null}
          </div>
        </div>

        <div className={styles.sceneColumn}>
          {detail.scene ? (
            <CourseSceneCard scene={detail.scene} />
          ) : (
            <div className={`${styles.scene} ${styles.sceneFallback}`} data-testid="course-detail-scene">
              <span className={styles.fallbackMark}>第 {detail.lessonNumber} 课</span>
              <b>{detail.unitTitle}</b>
              <span>{detail.focusConcept}</span>
            </div>
          )}
          {hasRoute ? (
            <div className={styles.firstStep} data-testid="course-detail-first-step">
              <small>课堂第一关</small>
              <b>{detail.steps[0].title}</b>
            </div>
          ) : null}
        </div>
      </section>

      <div className={`${styles.columns}${hasRoute ? '' : ` ${styles.columnsSingle}`}`}>
        <section className={`kc-v2h-panel ${styles.panel}`} data-testid="course-detail-goals">
          <header className={styles.panelHead}>
            <h2>这一课要学会</h2>
            <span className={styles.panelHint}>一步一步来，不用着急</span>
          </header>
          {detail.objectives.length ? (
            <ul className={styles.objectives}>
              {detail.objectives.map((objective) => (
                <li key={objective}>
                  <span className={styles.check} aria-hidden="true">
                    ✓
                  </span>
                  <span>{objective}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyNote}>进入课堂后，跟着小狐狸从第一关开始，边做边学「{detail.focusConcept}」。</p>
          )}
          {detail.projectTitle ? (
            <div className={styles.outcome}>
              <span className={styles.outcomeLabel}>学完你会做出</span>
              <b>{detail.projectTitle}</b>
            </div>
          ) : null}
          <p className={styles.truthNote}>每次都要真的运行、真的到达目标，才算过关。</p>
        </section>

        {hasRoute ? (
          <section className={`kc-v2h-panel ${styles.panel}`} data-testid="course-detail-route">
            <header className={styles.panelHead}>
              <h2>课堂闯关路线</h2>
              <span className={styles.panelHint}>{detail.steps.length} 个环节</span>
            </header>
            <ol className={styles.route}>
              {detail.steps.map((step, index) => (
                <li key={step.id} className={styles.routeItem}>
                  <span className={styles.routeIndex} aria-hidden="true">
                    {index + 1}
                  </span>
                  <div className={styles.routeText}>
                    <b>{step.title}</b>
                    <span className={styles.routeMeta}>
                      <span className={styles.kind}>{step.kindLabel}</span>
                      {step.isProject ? <span className={styles.projectBadge}>本课作品</span> : null}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>

      {hasPractice ? (
        <section className={`kc-v2h-panel ${styles.practicePanel}`} id="practice" data-testid="course-detail-practice">
          <header className={styles.practiceHead}>
            <div>
              <h2>课后练习与单元作品</h2>
              <p>学完课堂，再换三个新场景自己试一试；也可以挑战整个单元的大作品。</p>
            </div>
          </header>
          <div className={styles.practiceGrid}>
            {detail.practice.map((exercise) => (
              <Link
                key={exercise.kind}
                href={exercise.href}
                className={styles.practiceCard}
                data-testid={`course-detail-practice-${exercise.kind}`}
              >
                <CourseThumbView thumb={exercise.thumb} />
                <span className={`kc-v2c-chip ${exercise.tone}`}>{exercise.kindLabel}</span>
                <b>{exercise.title}</b>
                <span className={styles.cardArrow} aria-hidden="true">
                  →
                </span>
              </Link>
            ))}
            {detail.unitProject ? (
              <Link
                href={detail.unitProject.href}
                className={`${styles.practiceCard} ${styles.unitProjectCard}`}
                data-testid="course-detail-unit-project"
              >
                <CourseThumbView thumb={detail.unitProject.thumb} />
                <span className="kc-v2c-chip kc-v2c-chip-amber">单元作品</span>
                <b>{detail.unitProject.title}</b>
                <small>{detail.unitProject.theme}</small>
                <span className={styles.cardArrow} aria-hidden="true">
                  →
                </span>
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  )
}
