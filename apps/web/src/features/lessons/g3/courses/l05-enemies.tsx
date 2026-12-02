'use client'

import {
  check, clonesOf, listsOf, patchProjectVariables, runG3Project, toCourseJudgment, varsOf,
} from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l05-enemies.course'

function lastOf(events: ReturnType<typeof varsOf>) {
  return events.length > 0 ? Number(events[events.length - 1].value) : 0
}

function listAt(trace: Awaited<ReturnType<typeof runG3Project>>, name: string, run: number) {
  const events = listsOf(trace, name, run)
  return events.length > 0 ? events[events.length - 1].value.map(String) : []
}

function enemies(trace: Awaited<ReturnType<typeof runG3Project>>, run?: number) {
  return clonesOf(trace, 'create', run).filter((event) => event.name === '敌机')
}

function retirements(trace: Awaited<ReturnType<typeof runG3Project>>, run?: number) {
  return clonesOf(trace, 'delete', run).filter((event) => event.name === '敌机')
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const twoRuns = step >= 2
  const trace = await runG3Project(bytes, { frames: 210, runs: twoRuns ? 2 : 1 })
  const boundary = await runG3Project(await patchProjectVariables(bytes, { 关卡: 1 }), { frames: 210 })
  const created0 = enemies(trace, 0)
  const retired0 = retirements(trace, 0)
  const roster0 = listAt(trace, '敌人名单', 0)
  const roster1 = listAt(trace, '敌人名单', 1)
  const expected = ['敌人1', '敌人2', '敌人3', '敌人4', '敌人5']
  const alive0 = lastOf(varsOf(trace, '存活', 0))
  const killed0 = lastOf(varsOf(trace, '已消灭', 0))
  const lanes = [...new Set(retired0.map((event) => Math.round(event.x)))].sort((a, b) => a - b)
  const net = trace.finalTargets.find((target) => target.name === '防御网')
  const cleared0 = listsOf(trace, '敌人名单', 0).some((event) => event.op === 'clear')
  const cleared1 = listsOf(trace, '敌人名单', 1).some((event) => event.op === 'clear')

  const checks = [
    check('run', 'stage', '程序跑完', trace.endReason === 'finished' && !trace.error,
      trace.error ?? `第 2 关在 ${trace.frames} 帧内跑完，生成 ${created0.length} 架`),
    check('net', 'stage', '防御网在场上', Boolean(net), net ? `防御网位于 y=${Math.round(net.y)}` : '舞台上缺少防御网'),
    check('count', 'task', '第 2 关生成 5 架', created0.length === 5, `第 2 关生成 ${created0.length} 架敌机`),
    check('formula', 'knowledge', '生成数量跟着关卡变', enemies(boundary).length === 4,
      `把关卡改成 1 后生成 ${enemies(boundary).length} 架（应为 4，说明用了 3 + 关卡）`),
  ]
  if (step >= 1) {
    checks.push(check('retire', 'task', '每架敌机恰好退场一次', retired0.length === 5 && alive0 === 0 && killed0 === 5,
      `退场 ${retired0.length} 次，存活 ${alive0}，已消灭 ${killed0}`))
    checks.push(check('lanes', 'knowledge', '每架敌机有自己的跑道', lanes.length === 5,
      `退场位置 x：${lanes.join('、') || '无'}`))
    checks.push(check('names', 'task', '名单记录五架敌机', roster0.join('|') === expected.join('|'),
      `第一次名单：${roster0.join('、') || '空'}`))
  }
  if (step >= 2) {
    checks.push(check('clear', 'knowledge', '每次开始先清空名单', cleared0 && cleared1,
      cleared0 ? '两次运行都先清空名单' : '没有在生成前清空名单'))
    checks.push(check('repeat', 'stage', '两次运行名单一致', roster0.join('|') === expected.join('|') && roster1.join('|') === expected.join('|'),
      `第一次：${roster0.join('、') || '空'}；第二次：${roster1.join('、') || '空'}`))
  }
  return toCourseJudgment(
    checks,
    `第 2 关生成 ${created0.length} 架，名单 ${roster0.join('、') || '空'}；退场 ${retired0.length} 次。`,
    '敌机数量、跑道、名单与退场计数全部一致。',
    '编队还有问题：对照生成数量、退场次数和名单逐项检查。',
  )
}

export function EnemiesCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
