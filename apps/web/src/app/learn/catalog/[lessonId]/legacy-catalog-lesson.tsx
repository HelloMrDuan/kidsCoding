import Link from 'next/link'
import { notFound } from 'next/navigation'
import { WorkspaceLink } from '@/features/create/workspace'

import { getCatalogLesson, getUnitProject } from '@/features/curriculum/full-catalog-access'
import { getLessonMaturity } from '@/features/curriculum/lesson-maturity'
import { g0u3LoopLessons } from '@/content/curriculum/g0-u3-loop-lessons'
import { EVENT_V3_ROUTE_PREFIX } from '@/features/lessons/event-v3/event-v3-lessons'
import { getPracticeLevel, practiceRoute } from '@/features/practice/practice-registry'
import { getCourseDetailView } from '@/features/curriculum/course-detail/course-detail-data'
import { isCourseReleased } from '@/features/curriculum/course-release-gate'

/**
 * OPS-083: the previous catalog detail page, kept verbatim while the new
 * course-detail template is reviewed on the sample lesson only. Every lesson
 * other than the sample keeps this page until the rollout is approved.
 */
export function LegacyCatalogLesson({ lessonId }: { lessonId: string }) {
  const found = getCatalogLesson(lessonId)
  if (!found) notFound()
  const { lesson, unit, track } = found
  const capstone = getUnitProject(unit.id)
  const maturity = getLessonMaturity(lesson.id)!
  const trial = maturity.trialAvailable ? maturity.trialRoute : null
  const gridIntroduction = g0u3LoopLessons[lesson.id]?.trialIntroduction
  const practice = getPracticeLevel(lesson.id)
  const successor = unit.lessons[unit.lessons.findIndex(item => item.id === lessonId) + 1]
  // OPS-102: P0/A0 detail steps from the real classroom data assembly.
  const detailSteps = getCourseDetailView(lesson.id)?.steps ?? []
  // OPS-053/OPS-054/OPS-055: G0-U2 event lessons, G0-U3-L04 and G0-U3-L06 open the V3 studio
  // (/studio/blockly/event/<id>); any unmigrated event lesson keeps /learn/event-lab/<id>.
  // Both keep the same event card.
  const eventTrial = !!trial && (trial.startsWith('/learn/event-lab/') || trial.startsWith(EVENT_V3_ROUTE_PREFIX))
  return (
    <main className="min-h-screen bg-[linear-gradient(150deg,#eaf7f0_0%,#f7faff_65%,#fff9ea_100%)] p-5 md:p-10">
      <div className="mx-auto max-w-4xl space-y-6">
        <Link href={`/learn/catalog?track=${track.id}`} className="text-sm font-bold text-emerald-800">← 返回{track.title}</Link>
        <section className="rounded-[2rem] bg-white p-7 shadow-sm md:p-10">
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-800">{track.title} · {unit.title}</span>
          <h1 className="mt-5 text-3xl font-black md:text-4xl">{lesson.title}</h1>
          <p className="mt-4 text-base leading-8 text-slate-700">{lesson.learningOutcome}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {lesson.concepts.map((concept) => <span key={concept} className="rounded-full bg-sky-50 px-3 py-2 text-sm font-bold text-sky-700">{concept}</span>)}
          </div>
          <div className="mt-7 rounded-[1.5rem] bg-amber-50 p-5">
            <p className="font-bold text-amber-900" data-testid="catalog-lesson-maturity" data-level={maturity.level}>课程成熟度：L{maturity.level} {maturity.label}</p>
            <p className="mt-2 text-sm leading-7 text-amber-900">{maturity.published ? '已正式发布。' : trial ? '这是实验入口，可以试玩，但还不是正式发布的课程，不记录正式成绩。' : '当前仅供了解课程内容，执行引擎、角色素材及自动评测尚未完成验收，因此暂不开放直接闯关。'}{maturity.blockers[0] ? ` 升级还差：${maturity.blockers[0]}。` : ''}</p>
          </div>
        </section>
        <section className="rounded-[2rem] bg-white p-7 shadow-sm">
          <h2 className="text-2xl font-black">这一课将学会什么？</h2>
          <p className="mt-4 text-base leading-8 text-slate-700">{lesson.focusConcept}：{lesson.learningOutcome}</p>
          <h3 className="mt-6 text-lg font-black">完成后能做出来的作品</h3>
          <p className="mt-2 text-slate-700">{lesson.projectArtifact}</p>
          <h3 className="mt-6 text-lg font-black">怎么判断真正学会了？</h3>
          <p className="mt-2 leading-8 text-slate-700">{lesson.evidence}</p>
          <h3 className="mt-6 text-lg font-black">本单元最终挑战</h3>
          <p className="mt-2 leading-8 text-slate-700">{capstone?.title ?? unit.title}</p>
          {unit.id === 'P0-U1' && capstone && isCourseReleased(capstone.id) && <Link href="/learn/practice/unit/P0-U1" className="mt-2 inline-block font-bold text-emerald-800" data-testid="p0-u1-project-entry">进入名片单元项目 →</Link>}
          {unit.id === 'P0-U1' && <div className="mt-3">
            {successor ? <Link href={`/learn/catalog/${successor.id}`} className="font-bold text-emerald-800">下一课：{successor.title} →</Link> : <Link href="/learn/catalog/P0-U2-L01" className="font-bold text-emerald-800">下一课：判断今天穿什么 →</Link>}
          </div>}
        </section>
        {detailSteps.length ? (
          <section className="rounded-[2rem] bg-white p-7 shadow-sm" data-testid="course-detail-route">
            <h2 className="text-2xl font-black">课堂闯关路线</h2>
            <ol className="mt-4 space-y-3">
              {detailSteps.map((step, index) => (
                <li key={step.id} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-black text-emerald-800">{index + 1}</span>
                  <span className="font-bold text-slate-800">{step.title}</span>
                  <span className="text-sm text-slate-500">{step.kindLabel}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
        {trial && maturity.engine === 'scratch-vm' && trial.endsWith('/golden') ? (
          <section className="rounded-[2rem] border-2 border-indigo-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-black">用 Scratch 完成《{lesson.title}》</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">在原生编辑器里编写脚本，用绿旗观察舞台。完整作品可保存和导出。</p>
            <WorkspaceLink data-testid="scratch-trial-entry" href={trial} className="mt-4 inline-flex rounded-full bg-indigo-700 px-6 py-3 font-bold text-white">进入 Scratch 课堂 →</WorkspaceLink>
          </section>
        ) : null}
        {trial && maturity.engine === 'scratch-vm' && lesson.id.startsWith('G2-') && !trial.endsWith('/golden') ? (
          <section className="rounded-[2rem] border-2 border-indigo-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-bold text-indigo-700">Scratch VM 真实执行 · 受限积木编辑</p>
            <h2 className="mt-2 text-xl font-black">打开本课的原创 Scratch 项目</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">加载真正的 .sb3 文件，在舞台上点精灵、改积木再让 Scratch VM 真正运行；有两项不同的动手练习、一处找错和分层提示，作品可保存、导出和重新导入。此实验仍不保存正式成绩。</p>
            <Link data-testid="scratch-trial-entry" href={trial} className="mt-4 inline-flex rounded-full bg-indigo-700 px-6 py-3 font-bold text-white">体验 Scratch VM →</Link>
          </section>
        ) : null}
        {trial && maturity.engine === 'scratch-vm' && !lesson.id.startsWith('G2-') && !trial.endsWith('/golden') ? (
          <section className="rounded-[2rem] border-2 border-indigo-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-bold text-indigo-700">Scratch VM 真实执行 · 受限积木编辑</p>
            <h2 className="mt-2 text-xl font-black">运行原创流星分身 Scratch 项目</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">加载真正的 .sb3 文件，通过课程专用 Blockly 编辑生成数量、下落步长和生成间隔，再让 Scratch VM 真正运行；加载失败可点“重新加载”重试。此实验仍不保存正式成绩。</p>
            <Link data-testid="scratch-trial-entry" href={trial} className="mt-4 inline-flex rounded-full bg-indigo-700 px-6 py-3 font-bold text-white">体验 Scratch VM →</Link>
          </section>
        ) : null}
        {trial && maturity.engine === 'blockly' && eventTrial ? (
          <section className="rounded-[2rem] border-2 border-amber-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-bold text-amber-700">Blockly 真运行 · 事件舞台 · 浏览器草稿</p>
            <h2 className="mt-2 text-xl font-black">给每个角色拼事件积木</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">按开始旗、点角色，事件真的发生了积木才运行；每关都由检查程序真实运行判定，错了会说清是哪个角色、哪一步。程序自动保存在本机，正式课程仍未发布。</p>
            <Link href={trial} data-testid="event-trial-entry" className="mt-4 inline-flex rounded-full bg-amber-500 px-6 py-3 font-bold text-white">开始事件舞台 →</Link>
          </section>
        ) : null}
        {trial && maturity.engine === 'blockly' && trial.startsWith('/learn/story-lab/') ? (
          <section className="rounded-[2rem] border-2 border-sky-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-black">给森林剧场编排开场</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">用积木控制狐狸和兔子的动作与对白。先预测，再运行，最后为演出加一句问候。程序保存在本机。</p>
            <Link href={trial} data-testid="story-trial-entry" className="mt-4 inline-flex rounded-full bg-blue-600 px-6 py-3 font-bold text-white">开始编排故事 →</Link>
          </section>
        ) : null}
        {trial && maturity.engine === 'blockly' && !eventTrial && !trial.startsWith('/learn/story-lab/') ? (
          <section className="rounded-[2rem] border-2 border-amber-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-bold text-amber-700">Blockly 真运行 · 森林网格 · 浏览器草稿</p>
            <h2 className="mt-2 text-xl font-black">{gridIntroduction?.title ?? '用积木带小狐狸走格子'}</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">{gridIntroduction?.description ?? '四关都要真的运行到目标才算过；走错会告诉你撞到了什么、差几格。程序自动保存在本机，正式课程仍未发布。'}</p>
            <Link href={trial} data-testid="grid-trial-entry" className="mt-4 inline-flex rounded-full bg-amber-500 px-6 py-3 font-bold text-white">{gridIntroduction?.action ?? '开始森林寻路'} →</Link>
          </section>
        ) : null}
        {trial && maturity.engine === 'pyodide' && lesson.id !== 'P0-U1-L01' ? (
          <section className="rounded-[2rem] border-2 border-emerald-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-bold text-emerald-700">Python 真运行 · 多组自动评测 · 浏览器草稿</p>
            <h2 className="mt-2 text-xl font-black">编写函数，用多组真实数据与边界条件验证</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">真实运行函数并检查不同参数的结果，自动保存本机草稿和试验完成状态。正式课程仍未发布。</p>
            <Link href={trial} data-testid="python-multi-trial-entry" className="mt-4 inline-flex rounded-full bg-emerald-700 px-6 py-3 font-bold text-white">开始多用例练习 →</Link>
          </section>
        ) : null}
        {trial && maturity.engine === 'pyodide' && lesson.id === 'P0-U1-L01' ? (
          <section className="rounded-[2rem] border-2 border-emerald-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-bold text-emerald-700">独立实验关卡 · Python 真运行</p>
            <h2 className="mt-2 text-xl font-black">试试亲手运行第一段 Python 程序</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">提供可修改的代码、实际 Python 标准输出和本地自动反馈。该入口不是正式课程发布，也不会提交成绩。</p>
            <Link data-testid="python-trial-entry" href={trial} className="mt-4 inline-flex rounded-full bg-emerald-700 px-6 py-3 font-bold text-white">进入 Python 实验室 →</Link>
          </section>
        ) : null}
        {trial && maturity.engine === 'classify' ? (
          <section className="rounded-[2rem] border-2 border-indigo-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-bold text-indigo-700">分类判定 · 真实课堂</p>
            <h2 className="mt-2 text-xl font-black">给生活里的工具分类，说出你的理由</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">把工具分成 AI 相关、传统程序和非数字工具，每一项都要写出理由；至少 5 项分类有依据才算通过。</p>
            <Link href={trial} data-testid="classify-trial-entry" className="mt-4 inline-flex rounded-full bg-indigo-700 px-6 py-3 font-bold text-white">开始分类课堂 →</Link>
          </section>
        ) : null}
        {practice ? (
          <section className="rounded-[2rem] border-2 border-sky-200 bg-white p-6 shadow-sm" data-testid="practice-entry">
            <p className="text-xs font-bold text-sky-700">课后练习 · 独立记录，不影响正式课程进度</p>
            <h2 className="mt-2 text-xl font-black">学完再来三题：基础、进阶、创作</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">换一个场景独立完成、改条件修错误，再自己决定目标和做法。每题都有三层收起提示，只有真实运行通过才算完成；作品会保存到“我的作品”。</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {practice.exercises.map((exercise) => (
                <Link key={exercise.id} href={practiceRoute(lesson.id, exercise.kind)} data-testid={`practice-entry-${exercise.kind}`} className="rounded-full border border-sky-300 bg-sky-50 px-4 py-2 text-sm font-bold text-sky-900">
                  {{ basic: '基础练习', advanced: '进阶练习', creative: '创作练习' }[exercise.kind]} →
                </Link>
              ))}
            </div>
          </section>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Link href="/learn/map" className="rounded-full bg-emerald-700 px-6 py-3 font-bold text-white">先去体验已有启蒙课程</Link>
          <Link href={`/learn/catalog?track=${track.id}`} className="rounded-full bg-white px-6 py-3 font-bold text-slate-700">浏览同路线课程</Link>
        </div>
      </div>
    </main>
  )
}
