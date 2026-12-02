'use client'

import { check, listsOf, runG3Project, saysOf, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U3-L06',
  title: '科学互动展板',
  story: '展厅有三块互动展板：按 1 看太阳、按 2 看雨滴、按 3 看骰子。可按 3 时讲解员却报出“雨滴”，因为展板脚本复制后忘了改名字。先修好骰子展板，再让每块展板说出自己的知识，最后集齐三块展板报“参观完成”。',
  sample: '/scratch-samples/g3-u3-l06-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '科学展板完成',
  badge: '展厅讲解员',
  nextLessonId: undefined,
  activities: [
    {
      title: '修好骰子展板',
      goal: '依次按 1、2、3，观察“当前展区”和讲解员的话。按 3 时显示的却是雨滴。把骰子展板脚本里的“雨滴”改成“骰子”，设置当前展区和加入参观记录两处都要改。',
      prediction: { question: '按 3 时，当前展区应该是什么？', choices: ['雨滴', '骰子'] },
      hints: [
        '对比三块展板的脚本，找出复制后没改的字符串。',
        '按 3 的脚本里有两处写着“雨滴”。',
        '把设置当前展区和加入已参观里的“雨滴”都改成“骰子”。',
      ],
    },
    {
      title: '每块展板说出知识',
      goal: '讲解员只会说“现在参观 ××”。让每块展板被按下时也说出自己的科学知识：太阳带来光和热、雨滴从云里落下、骰子每面概率相近。',
      hints: [
        '每块展板各说一句，内容要对应自己的展区。',
        '用“说”积木放在切换展区之后。',
        '三句话分别写太阳、雨滴、骰子的知识。',
      ],
    },
    {
      title: '集齐三块展板',
      goal: '把“已参观”列表在绿旗时清空，并在集齐三项时说出“三个展区都参观完了”。连按两轮也能正确清空重新集章。',
      hints: [
        '每次运行都要从空名单开始。',
        '用列表长度判断是不是已经三项。',
        '绿旗脚本里清空列表，展板脚本里判断长度等于 3。',
      ],
    },
  ],
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 200,
    runs: step >= 2 ? 2 : 1,
    seed: 20261201,
    drive: ({ frame }) => {
      const local = frame % 200
      const keys: Record<string, boolean> = {}
      if (local >= 10 && local < 13) keys['1'] = true
      if (local >= 70 && local < 73) keys['2'] = true
      if (local >= 130 && local < 133) keys['3'] = true
      return { keys }
    },
  })
  const section = String(trace.finalVars['当前展区'] ?? '')
  const visits = listsOf(trace, '已参观')
  const adds = visits.filter((event) => event.op === 'add').map((event) => String(event.item))
  const order = adds.slice(0, 3)
  const named = section === '骰子' && order.join(',') === '太阳,雨滴,骰子'
  const facts = saysOf(trace).map((event) => event.text)
  const factCount = ['太阳给地球带来光和热', '雨滴从云里落下形成雨', '骰子每一面出现的概率相近']
    .filter((text) => facts.includes(text)).length
  const done = facts.filter((text) => text === '三个展区都参观完了').length
  const perRun = Array.from({ length: trace.runs }, (_, run) => visits.filter((event) => event.run === run && event.op === 'add').length)
  const cleared = perRun.every((count) => count === 3)
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('panel', 'task', '骰子展板报对名字', named,
      `最后展区“${section || '空'}”，参观顺序：${adds.join(' → ') || '没有记录'}`),
    check('guide', 'stage', '讲解员跟着展区说话', facts.length >= 2,
      `讲解 ${facts.length} 次${facts.length ? `，最后一句“${facts.at(-1)}”` : ''}`),
  ]
  if (step >= 1) {
    checks.push(check('facts', 'knowledge', '三块展板各说知识', factCount === 3,
      `三句知识说到 ${factCount} 句`))
  }
  if (step >= 2) {
    checks.push(check('finish', 'knowledge', '集齐三块并重置', cleared && done >= 1,
      `每轮加入 ${perRun.join('/')} 项，完成提示 ${done} 次`))
  }
  return toCourseJudgment(
    checks,
    `最后展区“${section}”，参观 ${adds.join(' → ')}，讲解 ${facts.length} 次。`,
    '三块展板名字、知识和集章都正确，展厅可以自己讲解了。',
    '互动展板还没讲对：先修骰子展板的名字，再补知识和集章。',
  )
}

export function ScienceBoardCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
