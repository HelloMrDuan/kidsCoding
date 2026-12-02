'use client'

import { check, runG3Project, saysOf, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U3-L03',
  title: '掷骰子概率实验',
  story: '科学小队要做概率实验：按空格掷骰子，记录每次点数，统计 6 出现了多少次。现在的骰子只会在 1 到 5 之间取随机数，永远掷不出 6。先修好取值范围，再把结果记进列表，最后播报 6 的次数。',
  sample: '/scratch-samples/g3-u3-l03-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '概率实验完成',
  badge: '数据统计员',
  nextLessonId: 'G3-U3-L04',
  activities: [
    {
      title: '让骰子掷出 1 到 6',
      goal: '连续按空格掷几次，结果最大只到 5。把“在 1 和 5 之间取随机数”改成 1 到 6，骰子六面才都有机会出现。',
      prediction: { question: '骰子有六面，随机数范围应该是多少？', choices: ['1 到 5', '1 到 6'] },
      hints: [
        '骰子面数是 6，随机范围要包含 6。',
        '找到设置“点数”的随机数积木。',
        '把上界 5 改成 6。',
      ],
    },
    {
      title: '记录每次结果',
      goal: '每次掷完，把点数加入“结果”列表。列表长度应该和掷次数一致，顺序也和掷出的顺序一致。',
      hints: [
        '列表用来按顺序保存每次实验数据。',
        '先设置点数，再把点数加入列表。',
        '用“将 点数 加入 结果”。',
      ],
    },
    {
      title: '统计并播报 6 的次数',
      goal: '“六次数”只在不等于 6 时加，一直停在 0。让它在点数为 6 时加 1，并在掷完后说出当前 6 出现的次数。',
      hints: [
        '判断条件要写成“点数等于 6”。',
        '计数之后再用“连接”把文字和数字拼起来说。',
        '用“这次 点数 点，6 出现 六次数 次”这样的句子播报。',
      ],
    },
  ],
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 700,
    seed: 20261201,
    drive: ({ frame }) => {
      const keys: Record<string, boolean> = {}
      if (frame % 16 < 2) keys.space = true
      return { keys }
    },
  })
  const points = varsOf(trace, '点数').map((event) => Number(event.value))
  const rolls = points.length
  const sixes = points.filter((value) => value === 6).length
  const inFaces = rolls >= 20 && points.every((value) => Number.isInteger(value) && value >= 1 && value <= 6)
  const list = (trace.finalLists['结果'] ?? []).map((value) => Number(value))
  const listOk = list.length === rolls && list.every((value, index) => value === points[index])
  const counted = Number(trace.finalVars['六次数'] ?? -1)
  const says = saysOf(trace).map((event) => event.text)
  const report = says.filter((text) => text.includes('6 出现')).length
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('faces', 'task', '六面都有机会', inFaces && sixes >= 1,
      `掷了 ${rolls} 次，范围 ${rolls ? `${Math.min(...points)}~${Math.max(...points)}` : '无'}，6 出现 ${sixes} 次`),
    check('different', 'stage', '结果不是每次都一样', new Set(points).size >= 3,
      `出现过的点数：${[...new Set(points)].sort((a, b) => a - b).join('、') || '无'}`),
  ]
  if (step >= 1) {
    checks.push(check('list', 'knowledge', '每次结果按顺序记录', listOk,
      `列表 ${list.length} 项，掷了 ${rolls} 次${listOk ? '，顺序一致' : '，与掷出顺序不一致'}`))
  }
  if (step >= 2) {
    checks.push(check('count', 'knowledge', '6 的次数统计正确', counted === sixes && report >= 1,
      `六次数=${counted}，实际 ${sixes} 次；播报 ${report} 次`))
  }
  return toCourseJudgment(
    checks,
    `掷了 ${rolls} 次，6 出现 ${sixes} 次，列表 ${list.length} 项，六次数 ${counted}。`,
    '骰子六面都可能出现，结果按顺序记录，6 的次数也统计并播报了。',
    '概率实验还没完成：先修随机范围，再补列表记录和次数播报。',
  )
}

export function DiceProbabilityCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
