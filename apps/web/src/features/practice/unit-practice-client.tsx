'use client'

import { PracticeExerciseRunner } from './practice-exercise-runner'
import { getUnitPracticeProject } from './practice-registry'
import { PracticeWorkbenchContext } from './practice-workbench'
import { projectAsPracticeExercise } from './unit-project-exercise'

export function UnitPracticeClient({ unitId, owner, host }: { unitId: string; owner: string | null; host?: string }) {
  const project = getUnitPracticeProject(unitId)
  if (!project) {
    return (
      <main className="min-h-screen bg-[linear-gradient(150deg,#eaf7f0_0%,#f7faff_65%,#fff9ea_100%)] px-4 py-6 md:px-8">
        <p className="mx-auto max-w-6xl rounded-2xl bg-white p-5 text-sm text-slate-600">这个单元还没有登记真实综合项目。</p>
      </main>
    )
  }
  const exercise = projectAsPracticeExercise(project)
  const projectTask = (
    <section className="kc-practice-project-task" aria-label="单元项目任务" data-testid="practice-project-task">
      <p>{project.theme}</p>
      <h3>项目目标</h3>
      <ul>{project.goals.map((item) => <li key={item}>{item}</li>)}</ul>
      <h3>客观验收与开放部分</h3>
      <ul>{project.objectiveAcceptance.map((item) => <li key={item}>{item}</li>)}</ul>
      <p>作品名、路线风格和讲述由你决定，机器不会假装评价好看或同伴意见。</p>
      <details open>
        <summary>知识清单</summary>
        <ul>{project.knowledge.map((item) => <li key={item}>{item}</li>)}</ul>
      </details>
      <details>
        <summary>分阶段建议（不是答案）</summary>
        <ol>{project.suggestions.map((item) => <li key={item}>{item}</li>)}</ol>
        <p>创意延伸：{project.creativeExtensions.join('；')}。</p>
        <p>展示：{project.showcase}</p>
      </details>
    </section>
  )
  return (
    <PracticeWorkbenchContext.Provider value={{ backHref: `/learn/catalog/${project.unitId}-L06`, projectTask }}>
      <PracticeExerciseRunner key={project.id} exercise={exercise} owner={owner} host={host} project />
    </PracticeWorkbenchContext.Provider>
  )
}
