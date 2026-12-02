'use client'

import { check, fmt, penOf, proceduresOf, runG3Project, toCourseJudgment, type G3Event } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U1-L01',
  title: '用自制积木画图',
  story: '星际旗帜工坊要挂出六面大小不同的星星旗。画笔的程序员把“画星形”做成了自制积木，可每面旗都一样大。找出参数没有接上的地方，让六颗星星按尺寸长大。',
  sample: '/scratch-samples/g3-u1-l01-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '六颗星星旗完成',
  badge: '参数工程师',
  nextLessonId: 'G3-U1-L03',
  activities: [
    {
      title: '让星形听尺寸的话',
      goal: '点绿旗，看看六颗星星是不是一样大。打开“画星形”的定义，把移动步数从固定数字改成接收“大小”参数，再运行。',
      hints: [
        '先观察舞台：六颗星星一样大，说明积木没有使用每次传入的尺寸。',
        '找到“定义 画星形 大小”，看循环里的“移动 20 步”是不是写死了。',
        '把“大小”参数拖进移动积木的数字槽，替换 20；六次调用会各自传入不同尺寸。',
      ],
    },
    {
      title: '重新设计尺寸序列',
      goal: '六颗星星现在会变大了。把绿旗下方“将 size 设为”和“将 size 增加”改掉（例如从 30 开始、每次加 10），让旗子换上新的尺寸节奏。',
      prediction: { question: '改变起始尺寸和每次的增量以后，星星会怎样？', choices: ['每颗星的线条长度跟着新尺寸变化', '星星形状不变，只是换了位置'] },
      hints: [
        '尺寸序列由绿旗下方的“将 size 设为”和“将 size 增加”两块积木控制。',
        '一块决定第一颗星的大小，另一块决定相邻两颗的差。',
        '把起始的 20 改成 30，再把每次增加的 20 改成 10，保存后重新运行。',
      ],
    },
    {
      title: '给星星加颜色参数',
      goal: '给“画星形”再加一个“颜色”参数：在定义里用颜色参数设置画笔颜色，六次调用分别传入不同颜色。六颗星星仍要按尺寸从小到大。',
      hints: [
        '自制积木可以接收不止一个参数。',
        '在定义上点“添加输入项”，输入“颜色”，再把它拖进“将画笔颜色设为”。',
        '六次调用各填一个不同的颜色数值，例如 0、30、60、90、120、150。',
      ],
    },
  ],
}

type MotionEvent = Extract<G3Event, { type: 'motion' }>

function starReport(trace: Awaited<ReturnType<typeof runG3Project>>) {
  const calls = proceduresOf(trace)
  const drawn = trace.events.filter((event): event is MotionEvent =>
    event.type === 'motion' && event.steps !== null && event.penDown)
  const groups: MotionEvent[][] = []
  for (let index = 0; index < drawn.length; index += 5) groups.push(drawn.slice(index, index + 5))
  const sizes = calls.map((call) => Number(call.vars.size))
  const follows = calls.length > 0 && groups.length === calls.length &&
    groups.every((group, index) =>
      group.length === 5 && group.every((move) => Math.abs(Number(move.steps) - sizes[index]) < 0.01))
  const increasing = sizes.length >= 2 && sizes.every((size, index) => index === 0 || size > sizes[index - 1])
  const colors = penOf(trace, 'colorParam')
    .map((event) => Number((event.value as { value?: unknown })?.value))
    .filter((value) => Number.isFinite(value))
  const distinctColors = [...new Set(colors)]
  return { calls, drawn, groups, sizes, follows, increasing, colors, distinctColors }
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, { frames: 120 })
  const report = starReport(trace)
  const sixCalls = report.calls.length === 6
  const shape = report.follows
  const sizeText = report.sizes.map(fmt).join(' → ')
  const starterSequence = report.sizes[0] === 20 && report.sizes[1] - report.sizes[0] === 20
  const checks = [
    check('run', 'stage', '程序跑完', trace.endReason === 'finished' && !trace.error,
      trace.error ?? `六次调用、${report.drawn.length} 次落笔移动，程序正常结束`),
    check('calls', 'task', '六面旗各调用一次', sixCalls, `检测到 ${report.calls.length} 次“画星形”调用`),
    check('pen', 'stage', '画笔真的画了', report.groups.every((group) => group.length === 5) && report.drawn.length === report.calls.length * 5,
      `落笔移动 ${report.drawn.length} 次，应为每次调用 5 次`),
    check('follow', 'knowledge', '移动步数跟着尺寸参数走', shape, `调用尺寸：${sizeText || '未取到'}；每组 5 步是否等于该次尺寸：${shape ? '是' : '否'}`),
    check('grow', 'task', '六颗星星从小到大', report.increasing,
      report.increasing ? `尺寸递增：${sizeText}` : `尺寸序列 ${sizeText || '缺失'} 没有严格递增`),
  ]
  if (step >= 1) {
    checks.push(check('redesign', 'task', '尺寸序列已重新设计', !starterSequence,
      starterSequence ? '序列仍是 20、40、60、80、100、120，请改起始尺寸和增量' : `新序列：${sizeText}`))
  }
  if (step >= 2) {
    const twoArgs = report.calls.every((call) => (call.proccode.match(/%s/g) ?? []).length >= 2)
    const colored = report.distinctColors.length >= 6
    checks.push(check('arg2', 'knowledge', '自制积木多了一个颜色参数', twoArgs,
      twoArgs ? `积木签名：${report.calls[0]?.proccode ?? '未取到'}` : `当前积木签名：${report.calls[0]?.proccode ?? '未取到'}，需要两个参数`))
    checks.push(check('colors', 'task', '六颗星星颜色不同', colored,
      `定义了 ${report.distinctColors.length} 种颜色：${report.distinctColors.map(fmt).join('、') || '无'}`))
  }
  return toCourseJudgment(
    checks,
    `程序在 ${trace.frames} 帧内结束，尺寸序列为 ${sizeText || '空'}。`,
    '六颗星星旗按尺寸长大，并且都用上了自制积木的参数。',
    '还差一点：先让移动步数跟着尺寸参数走，再检查调用序列。',
  )
}

export function StarFlagsCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
