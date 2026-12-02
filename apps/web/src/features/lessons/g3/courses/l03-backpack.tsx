'use client'

import { check, listsOf, runG3Project, toCourseJudgment } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U1-L03',
  title: '列表管理背包',
  story: '探险机器人要出发了。背包用一张 Scratch 列表记录装备，可管理员把“绳索”写成了“绳子”，还漏了钥匙。整理好背包，再用位置删除取出中间那件，最后让重复探险也保持整洁。',
  sample: '/scratch-samples/g3-u1-l03-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '背包整理完成',
  badge: '背包整理师',
  nextLessonId: 'G3-U1-L04',
  activities: [
    {
      title: '补齐三件装备',
      goal: '运行一次，看看背包列表。把写错的“绳子”改成“绳索”，并在末尾加入“钥匙”，让背包依次是罗盘、绳索、钥匙。',
      hints: [
        '列表监视器就在舞台左上角，能看到每次加入的内容。',
        '找到“将……加入背包”积木，检查文字是不是写错了。',
        '把第二块加入积木的文字改成“绳索”，再补一块“将钥匙加入背包”。',
      ],
    },
    {
      title: '取出中间的绳索',
      goal: '三件装备已经齐了。用“删除背包的第 2 项”取出绳索，让背包剩下罗盘和钥匙。',
      prediction: { question: '删除第 2 项以后，钥匙会排在第几项？', choices: ['第 1 项', '第 2 项', '第 3 项'] },
      hints: [
        '列表的项从 1 开始数：罗盘是第 1 项，绳索是第 2 项。',
        '在列表分类找“删除背包的第几项”。',
        '把数字填成 2，放在两次加入之后，保存后再看列表监视器。',
      ],
    },
    {
      title: '重复探险也不重复装备',
      goal: '连点两次绿旗，观察背包会不会变成六件。在绿旗开头先清空背包，再做整理；验证两次运行的背包都一样。',
      hints: [
        'Scratch 的列表不会因为重新运行就自动清空。',
        '列表分类里有“删除背包的全部项目”。',
        '把它接在绿旗下面、第一次加入之前，然后连续检查两次。',
      ],
    },
  ],
}

function lastValue(events: ReturnType<typeof listsOf>) {
  return events.length > 0 ? events[events.length - 1].value : []
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, { frames: 90, runs: step >= 2 ? 2 : 1 })
  const events = listsOf(trace, '背包')
  const run0 = events.filter((event) => event.run === 0)
  const run1 = events.filter((event) => event.run === 1)
  const final0 = lastValue(run0)
  const final1 = lastValue(run1)
  const admin = trace.finalTargets.some((target) => target.name === '管理员')
  const adds0 = run0.filter((event) => event.op === 'add')
  const deleted = run0.filter((event) => event.op === 'delete')
  const cleared0 = run0.some((event) => event.op === 'clear')
  // 导入已完成的作品会从第一关重新验证：如果孩子已经做到后面的删除，
  // 第一关按“三件都加对了、删除后的结果与程序一致”验收，而不是要求把
  // 后面的删除积木先拆掉。
  const deleteHappened = deleted.some((event) => Number(event.index) === 2)
  const expected = step === 0 && !deleteHappened ? ['罗盘', '绳索', '钥匙'] : ['罗盘', '钥匙']

  const checks = [
    check('run', 'stage', '程序跑完', trace.endReason === 'finished' && !trace.error,
      trace.error ?? `${trace.runs} 次运行，${trace.frames} 帧内结束`),
    check('admin', 'stage', '管理员在舞台上', admin, admin ? '管理员角色已加载' : '舞台上没有管理员角色'),
    check('order', 'task', '背包内容正确', final0.join('|') === expected.join('|'),
      `结束时背包：${final0.length > 0 ? final0.join('、') : '空'}；应为 ${expected.join('、')}`),
    check('adds', 'knowledge', '按顺序加入装备', adds0.length === 3 && String(adds0[0]?.item) === '罗盘' && String(adds0[1]?.item) === '绳索' && String(adds0[2]?.item) === '钥匙',
      `加入记录：${adds0.map((event) => String(event.item)).join(' → ') || '无'}`),
  ]
  if (step >= 1) {
    checks.push(check('delete', 'knowledge', '按位置删除第 2 项', deleted.some((event) => Number(event.index) === 2),
      deleted.length > 0 ? `删除记录：第 ${deleted.map((event) => String(event.index)).join('、')} 项` : '没有观察到删除第 2 项的记录'))
  }
  if (step >= 2) {
    checks.push(check('clear', 'task', '每次绿旗都先清空', cleared0 && run1.some((event) => event.op === 'clear'),
      cleared0 ? '两次运行都先清空背包' : '没有在加入前清空背包'))
    checks.push(check('repeat', 'stage', '连续运行结果一致', final0.join('|') === final1.join('|') && final1.join('|') === expected.join('|'),
      `第一次：${final0.join('、') || '空'}；第二次：${final1.join('、') || '空'}`))
  }
  return toCourseJudgment(
    checks,
    `背包最终为 ${final0.join('、') || '空'}，共 ${adds0.length} 次加入、${deleted.length} 次删除。`,
    '背包顺序正确，绳索按位置取出，重复运行也不会乱。',
    '背包还没有达到本步要求：对照列表监视器，检查加入内容和删除位置。',
  )
}

export function BackpackCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
