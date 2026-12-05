'use client'

import { broadcastsOf, check, runG3Project, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l05-retry-challenge.course'

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const resetting = step >= 1
  const trace = await runG3Project(bytes, {
    frames: resetting ? 300 : 130,
    drive: ({ frame }) => {
      const keys: Record<string, boolean> = {}
      if (frame >= 5 && frame < (resetting ? 260 : 65)) keys['right arrow'] = true
      if (resetting && frame >= 270 && frame < 276) keys.r = true
      return { keys }
    },
  })
  const hits = varsOf(trace, '生命').filter((event) => Number(event.by) < 0)
  const gaps = hits.slice(1).map((event, index) => event.frame - hits[index].frame)
  const spaced = hits.length >= 1 && gaps.every((gap) => gap >= 8)
  const backdrops = trace.events.filter((event) => event.type === 'backdrop').map((event) => event.name)
  const failed = backdrops.includes('地牢')
  const life = Number(trace.finalVars['生命'])
  const retry = Number(trace.finalVars['重试次数'])
  const started = broadcastsOf(trace, '开始')
  const backInHall = backdrops.at(-1) === '城堡大厅'
  const reset = failed && life === 3 && backInHall && started.length >= 1
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('hurt', 'task', '碰到地刺会扣血', hits.length >= 1, hits.length >= 1 ? `共扣血 ${hits.length} 次` : '没有观察到扣血'),
    check('cooldown', 'knowledge', '一次碰撞只扣一条命', spaced,
      gaps.length === 0 ? (hits.length === 1 ? '只扣了 1 次血' : '没有连续扣血记录') : `相邻扣血间隔（帧）：${gaps.join('、')}`),
  ]
  if (step >= 1) {
    checks.push(check('fail', 'stage', '生命归零显示失败', failed,
      failed ? `背景经过：${backdrops.join(' → ')}` : '生命归零后没有切到地牢'))
    checks.push(check('reset', 'task', '按 R 回到大厅重新开始', reset,
      reset ? `生命 ${life}，最后背景城堡大厅，开始广播 ${started.length} 次` : `生命 ${life}，最后背景 ${backdrops.at(-1) ?? '未知'}，开始广播 ${started.length} 次`))
  }
  if (step >= 2) {
    checks.push(check('retry', 'knowledge', '重试次数增加', retry >= 1,
      `重试次数 = ${retry}；按一次 R 应为 1`))
    checks.push(check('score', 'task', '重试后得分清零', Number(trace.finalVars['得分']) === 0,
      `得分 = ${String(trace.finalVars['得分'] ?? '未设置')}`))
  }
  return toCourseJudgment(
    checks,
    `扣血 ${hits.length} 次，生命 ${life}，最后背景 ${backdrops.at(-1) ?? '未知'}，重试次数 ${retry}。`,
    '受伤有冷却，失败会显示，按 R 能完整复位并记录挑战次数。',
    '受伤还没有冷却：先让一次碰撞只扣一条命，再检查失败画面和重新挑战。',
  )
}

export function RetryChallengeCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
