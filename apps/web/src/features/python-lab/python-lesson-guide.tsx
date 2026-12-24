'use client'

import { useId, useLayoutEffect, useRef } from 'react'
import type { CoachSpeakerId } from '../lessons/voice/coach-audio'
import { ReadAloudButton } from '../lessons/voice/read-aloud'
import styles from './python-lesson-guide.module.css'

export type PythonGuideClip = {
  text: string
  audioKey: string
  speaker?: CoachSpeakerId
  staticOnly?: boolean
}

export type PythonGuideLevel = {
  title: string
  status: 'completed' | 'current' | 'upcoming'
}

export type PythonLessonGuideProps = {
  goals: readonly string[]
  goalVoice?: PythonGuideClip
  knowledge: readonly { term: string; explanation: string }[]
  levels: readonly PythonGuideLevel[]
  hints: readonly PythonGuideClip[]
  visibleHintCount: number
  hintsOpen: boolean
  onRevealHint: () => void
  onToggleHints: () => void
  onClose: () => void
  help?: readonly string[]
}

const defaultHelp = [
  '在代码区运行程序，到结果区看程序输出了什么。',
  '遇到错误时，先改一处，再运行一次。',
  '想下次接着写，记得点「保存草稿」。',
]

const levelStatus: Record<PythonGuideLevel['status'], string> = {
  completed: '已通过',
  current: '进行中',
  upcoming: '待挑战',
}

export function PythonLessonGuide({
  goals, goalVoice, knowledge, levels, hints, visibleHintCount, hintsOpen,
  onRevealHint, onToggleHints, onClose, help = defaultHelp,
}: PythonLessonGuideProps) {
  const titleId = useId()
  const hintId = useId()
  const panel = useRef<HTMLElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const completed = levels.filter((level) => level.status === 'completed').length
  const visibleHints = hints.slice(0, Math.max(0, visibleHintCount))
  const count = visibleHints.length
  const canReveal = count < hints.length
  const revealNext = canReveal && (hintsOpen || count === 0)

  useLayoutEffect(() => {
    const previous = document.activeElement
    const element = panel.current
    close.current?.focus({ preventScroll: true })
    return () => {
      if (element?.contains(document.activeElement) && previous instanceof HTMLElement && previous.isConnected) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [])

  return (
    <aside ref={panel} className={styles.panel} aria-labelledby={titleId} data-testid="python-lesson-guide">
      <header className={styles.header}>
        <span className={styles.guideIcon} aria-hidden="true">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 6a6 6 0 0 0-5-2H3v14h4a6 6 0 0 1 5 2 6 6 0 0 1 5-2h4V4h-4a6 6 0 0 0-5 2v14M6 8h2m-2 4h2m8-4h2m-2 4h2" />
          </svg>
        </span>
        <h2 id={titleId}>课程指引</h2>
        <button ref={close} type="button" className={styles.close} aria-label="关闭指引" data-testid="studio-guide-close" onClick={onClose}>
          <span aria-hidden="true">×</span>
        </button>
      </header>

      <div className={styles.content}>
        <section className={`${styles.card} ${styles.goals}`}>
          <h3>本节学习目标</h3>
          <ul>{goals.map((goal) => <li key={goal}>{goal}</li>)}</ul>
          {goalVoice && <ReadAloudButton {...goalVoice} staticOnly label="听学习目标" testId="python-guide-goals-audio" />}
        </section>

        <section className={styles.card}>
          <h3>知识点速查</h3>
          <dl className={styles.knowledge}>
            {knowledge.map(({ term, explanation }) => (
              <div key={term}>
                <dt><code>{term}</code></dt>
                <dd>{explanation}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={styles.card}>
          <div className={styles.rowHeading}>
            <h3>关卡进度</h3>
            <span>已通过 {completed} / {levels.length} 关</span>
          </div>
          <ol className={styles.levels}>
            {levels.map(({ title, status }, index) => (
              <li key={title} data-state={status} aria-current={status === 'current' ? 'step' : undefined}>
                <span className={styles.levelNumber} aria-hidden="true">{status === 'completed' ? '✓' : index + 1}</span>
                <span>{title}</span>
                <span className={styles.levelStatus}>{levelStatus[status]}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.card}>
          <h3>当前关卡提示</h3>
          {hints.length ? (
            <>
              <div className={styles.hintActions}>
                <button type="button" className={styles.hintButton} aria-controls={hintId} aria-expanded={hintsOpen}
                  data-testid="python-guide-hint-action" onClick={revealNext ? onRevealHint : onToggleHints}>
                  {revealNext ? `查看第 ${count + 1} 层提示` : hintsOpen ? '收起提示' : '展开已看的提示'}
                </button>
                {hintsOpen && canReveal && count > 0 && (
                  <button type="button" className={styles.collapse} onClick={onToggleHints} aria-controls={hintId} aria-expanded="true">收起提示</button>
                )}
              </div>
              <div id={hintId} hidden={!hintsOpen || count === 0}>
                {hintsOpen && (
                  <ol className={styles.hints}>
                    {visibleHints.map((hint, index) => (
                      <li key={hint.audioKey}>
                        <p>{hint.text}</p>
                        <ReadAloudButton {...hint} staticOnly label={`听第 ${index + 1} 层提示`} testId={`python-guide-hint-${index + 1}-audio`} />
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>
          ) : <p>进入关卡后，可以在这里逐层查看提示。</p>}
        </section>

        <section className={styles.card}>
          <h3>操作帮助</h3>
          <ul>{help.map((line) => <li key={line}>{line}</li>)}</ul>
        </section>
      </div>
    </aside>
  )
}
