'use client'

// 任务内容：说明、运行前预测、三级提示、通过之后的反思与参考做法。内容全部来自本课 contract / reference。

import { useState } from 'react'
import { L01_ACTIVITY_NOTE } from '../contract'
import { StepCoachCard } from '../../workspace/step-coach-card'
import { predictionOutcome } from '../judge'
import { alternatives, describeProgram } from '../reference'
import type { L01Session } from '../session'
import styles from './classroom.module.css'
import { useSession } from './use-session'

export function TaskPanel({ session }: { session: L01Session }) {
  const { snap, view } = useSession(session)
  const { content, levelId, judgment, passed, program, predictionPoints, predictionOrder } = view
  const alts = passed && levelId !== 'explore' ? alternatives(view.level) : []
  return (
    <div data-testid="l1-task-content">
      <h2>{content.title}</h2>
      <p>{content.task}</p>
      <p><strong>现在要做：</strong>{content.step}</p>

      {content.prediction && (
        <section aria-label="运行前的预测" data-testid="l1-prediction">
          <h3>{content.prediction.question}</h3>
          <div className={styles.field}>
            <label htmlFor="l1-pred-points">{content.prediction.numberLabel}</label>
            <input id="l1-pred-points" type="number" inputMode="numeric" value={predictionPoints} data-testid="l1-pred-points"
              onChange={e => session.setPrediction({ points: e.target.value.slice(0, 3) })} />
          </div>
          <div className={styles.field} role="radiogroup" aria-label={content.prediction.choiceLabel}>
            <span>{content.prediction.choiceLabel}</span>
            <div className={styles.choices}>
              {content.prediction.choices.map(choice => (
                <label key={choice}>
                  <input type="radio" name="l1-pred-order" checked={predictionOrder === choice}
                    data-testid={`l1-pred-order-${choice === content.prediction!.choices[0] ? 'rules' : 'fruit'}`}
                    onChange={() => session.setPrediction({ order: choice })} />
                  {choice}
                </label>
              ))}
            </div>
          </div>
          {judgment?.status === 'judged' && levelId === 'explore' && snap.trace && (() => {
            const o = predictionOutcome(snap.trace)
            return (
              <p data-testid="l1-pred-compare" className={styles.hint}>
                你预测点击前得分是 {predictionPoints || '？'}，并认为{predictionOrder || '？'}；
                这一次真实运行：点击前说了 {o.saysBeforeClick} 句规则、得了 {o.catchesBeforeClick} 分，第一颗水果在第 {o.firstSpawnFrame ?? '—'} 帧出生，点击发生在第 {o.clickFrame ?? '—'} 帧。
              </p>
            )
          })()}
        </section>
      )}

      <section aria-label="本关提示">
        <StepCoachCard
          key={levelId}
          coach={{ kind: content.coach.kind, domain: content.coach.domain, question: content.coach.question, hints: content.hints }}
          testId="l1-step-coach"
          audioKeyPrefix={`g2-u4-l01/${levelId}`}
        />
      </section>

      {passed && (
        <section aria-label="想一想" data-testid="l1-after">
          <h3>想一想</h3>
          <ul>{content.reflection.map(r => <li key={r}>{r}</li>)}</ul>
          {levelId !== 'explore' && (
            <>
              <h3>你的做法</h3>
              <pre className={styles.pre} data-testid="l1-own-solution">{describeProgram(program)}</pre>
              {alts.length > 0 && (
                <>
                  <h3>别的做法也可以</h3>
                  <ul data-testid="l1-alternatives">
                    {alts.map(a => <li key={a.title}>{a.title}</li>)}
                  </ul>
                </>
              )}
            </>
          )}
        </section>
      )}
      {levelId !== 'explore' && (
        <button type="button" className={styles.btn} data-testid="l1-reset-level" onClick={() => session.resetLevel()}>重新开始本关</button>
      )}
      <p className={styles.muted} data-testid="l1-scope-note">{L01_ACTIVITY_NOTE}</p>
    </div>
  )
}

/**
 * 手机上的任务栏：默认只占一行（“现在要做…” + 一个展开按钮），任务说明、预测输入、三级提示、事后反思都在展开后；
 * 这样默认首屏能看见可操作的积木编辑区。桌面和平板不折叠（CSS 控制，不靠 JS 判断视口，避免水合闪烁）。
 * 任务、提示和操作控件一个都不丢：展开后就是完整的 TaskPanel。
 */
export function CollapsibleTaskPanel({ session }: { session: L01Session }) {
  const { view } = useSession(session)
  const [open, setOpen] = useState(false)
  const needPrediction = view.levelId === 'explore' && !view.predictionReady
  const barText = needPrediction ? '先写下你的预测，再运行' : view.content.step
  return (
    <div className={styles.taskFold} data-open={open} data-testid="l1-task-fold">
      <div className={styles.taskBar} data-testid="l1-task-bar">
        <span className={styles.taskBarText} data-testid="l1-task-bar-text" data-needs-prediction={needPrediction} title={barText}>
          <strong>现在要做：</strong>{barText}
        </span>
        <button type="button" className={styles.btn} aria-expanded={open} aria-controls="l1-task-fold-body" data-testid="l1-task-toggle"
          onClick={() => setOpen(o => !o)}>
          {open ? '收起' : needPrediction ? '写预测' : '任务与提示'}
        </button>
      </div>
      <div className={styles.taskFoldBody} id="l1-task-fold-body" data-testid="l1-task-fold-body">
        <TaskPanel session={session} />
      </div>
    </div>
  )
}
