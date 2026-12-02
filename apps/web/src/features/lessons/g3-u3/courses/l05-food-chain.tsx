'use client'

import { check, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

const course: ScratchGoldenCourse = {
  id: 'G3-U3-L05',
  title: '生态食物链模拟',
  story: '草地上有草、兔子和狐狸。兔子吃草会繁殖，狐狸吃兔子也会繁殖。可狐狸脚本里的繁殖门槛多写了一个 0，写成“兔 > 30”，兔子再多也等不到。先修好门槛，再让兔子按草量繁殖，最后每年记录兔子数量。',
  sample: '/scratch-samples/g3-u3-l05-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '食物链模拟完成',
  badge: '生态观察员',
  nextLessonId: 'G3-U3-L06',
  activities: [
    {
      title: '狐狸只吃兔子',
      goal: '点绿旗看数量变化：狐狸几乎不繁殖，因为门槛写成了 30。把“兔 > 30”里的 30 改成 3，让狐狸在兔子够多时繁殖。',
      prediction: { question: '狐狸繁殖的门槛应该是兔子多于几只？', choices: ['3 只', '30 只'] },
      hints: [
        '狐狸吃兔子，繁殖条件应该看兔子。',
        '找到狐狸增加前的那一个“如果”。',
        '把条件里的 30 改成 3。',
      ],
    },
    {
      title: '兔子按草量繁殖',
      goal: '现在兔子每年固定 +1。改成按草量繁殖：用“草 ÷ 10 向下取整”作为每年新增兔子数，草越多兔子繁殖越多。',
      hints: [
        '草 20 时应该能多繁殖几只，草 5 时一只也不多。',
        '除法之后用“向下取整”得到整数。',
        '把固定的 1 换成“floor(草 ÷ 10)”。',
      ],
    },
    {
      title: '每 10 年记录兔子数量',
      goal: '用“年 除以 10 的余数 = 0”判断，每 10 年把兔子数量加入“生态记录”列表，方便画变化曲线。',
      hints: [
        '年份每增加 1，判断是不是整十年。',
        '余数为 0 表示正好到 10 的倍数。',
        '把“兔”加入列表，不要加入草或狐。',
      ],
    },
  ],
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, { frames: 420, seed: 20261201 })
  const vars = ['草', '兔', '狐'] as const
  const sequences = Object.fromEntries(vars.map((name) => [name, varsOf(trace, name)])) as Record<(typeof vars)[number], ReturnType<typeof varsOf>>
  const negative = vars.some((name) => sequences[name].some((event) => Number(event.value) < 0))
  const final = Object.fromEntries(vars.map((name) => [name, Number(trace.finalVars[name] ?? 0)])) as Record<(typeof vars)[number], number>
  const within = final.草 <= 40 && final.兔 <= 20 && final.狐 <= 10

  let rabbit = 0
  let foxIncreases = 0
  let badFoxIncreases = 0
  let rabbitBy = 0
  for (const event of trace.events) {
    if (event.type !== 'var') continue
    if (event.name === '兔') {
      const value = Number(event.value)
      if (event.by !== null && Number(event.by) > rabbitBy) rabbitBy = Number(event.by)
      rabbit = value
    }
    if (event.name === '狐') {
      const previous = Number(event.previous ?? 0)
      const value = Number(event.value)
      if (value > previous) {
        foxIncreases += 1
        if (rabbit < 3) badFoxIncreases += 1
      }
    }
  }
  const chain = foxIncreases > 0 && badFoxIncreases === 0
  const breeding = rabbitBy > 1
  const list = (trace.finalLists['生态记录'] ?? []).map((value) => Number(value))
  const recorded = list.length >= 5 && list.every((value) => value >= 0 && value <= 20)
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('chain', 'task', '狐狸只在兔子多时繁殖', chain,
      `狐狸增加 ${foxIncreases} 次，其中兔子少于 3 只时增加 ${badFoxIncreases} 次`),
    check('bounds', 'stage', '数量不出现负数', !negative && within,
      `最终 草=${final.草}、兔=${final.兔}、狐=${final.狐}${negative ? '，出现负数' : ''}`),
  ]
  if (step >= 1) {
    checks.push(check('breed', 'knowledge', '兔子按草量繁殖', breeding,
      `兔子单次最大新增 ${rabbitBy}（需要大于 1）`))
  }
  if (step >= 2) {
    checks.push(check('record', 'knowledge', '每 10 年记录兔子', recorded,
      `生态记录 ${list.length} 项${list.length ? `：${list.slice(0, 8).join('、')}${list.length > 8 ? '…' : ''}` : ''}`))
  }
  return toCourseJudgment(
    checks,
    `狐狸增加 ${foxIncreases} 次，兔子单次最大新增 ${rabbitBy}，最终 草=${final.草}、兔=${final.兔}、狐=${final.狐}。`,
    '狐狸和兔子按食物数量繁殖，数量不再出现负数，生态记录也保存下来了。',
    '食物链还没有稳定：先修狐狸的捕食条件，再补按草繁殖和年度记录。',
  )
}

export function FoodChainCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
