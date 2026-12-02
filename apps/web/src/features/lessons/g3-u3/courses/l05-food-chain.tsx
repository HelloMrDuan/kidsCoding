'use client'

import { check, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l05-food-chain.course'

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
