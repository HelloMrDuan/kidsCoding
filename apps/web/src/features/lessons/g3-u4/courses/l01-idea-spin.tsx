'use client'

import { check, readProjectJson, runG3Project, saysOf, toCourseJudgment, varsOf } from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment } from '../../golden-scratch/scratch-course-editor'
import { course, LIBRARY, REASONS } from './l01-idea-spin.course'



/**
 * 输入只剩影子、且另有一块顶层游离随机数积木时返回 true
 * （学生看到的“连着”只是游离积木盖住了输入框）。
 * 工程读不到时返回 false，按通用提示走，不影响判定。
 */
async function hasLooseRandomBlock(bytes: ArrayBuffer): Promise<boolean> {
  try {
    const project = (await readProjectJson(bytes)) as {
      targets?: {
        name?: string
        blocks?: Record<string, {
          opcode?: string
          topLevel?: boolean
          inputs?: Record<string, unknown>
          fields?: Record<string, unknown>
        }>
      }[]
    }
    for (const target of project.targets ?? []) {
      if (target.name !== '点子灯') continue
      const blocks = target.blocks ?? {}
      let shadowOnly = false
      let loose = false
      for (const block of Object.values(blocks)) {
        if (block.opcode === 'operator_random' && block.topLevel) loose = true
        if (block.opcode === 'data_setvariableto') {
          const variable = (block.fields as { VARIABLE?: [string, string] } | undefined)?.VARIABLE
          if (variable?.[0] !== '点子编号') continue
          const value = (block.inputs as { VALUE?: unknown } | undefined)?.VALUE
          shadowOnly = Array.isArray(value) && value[0] === 1
        }
      }
      if (shadowOnly && loose) return true
    }
  } catch {
    /* 读不到工程时不追加定位 */
  }
  return false
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const trace = await runG3Project(bytes, {
    frames: 600,
    seed: 20261201,
    drive: ({ frame }) => ({ keys: { space: frame % 16 < 2 } }),
  })
  const numbers = varsOf(trace, '点子编号').map((event) => Number(event.value))
  const chosen = varsOf(trace, '选中点子').map((event) => String(event.value))
  const draws = numbers.length
  const inBounds = draws >= 20 && numbers.every((value) => Number.isInteger(value) && value >= 1 && value <= 4)
  const aligned = chosen.length === draws && chosen.every((name, index) => name === LIBRARY[numbers[index] - 1])
  const coverage = new Set(chosen).size === LIBRARY.length
  const savedList = (trace.finalLists['已抽点子'] ?? []).map(String)
  const listOk = savedList.length === draws && savedList.every((name, index) => name === chosen[index])
  // 2026-12-02 真实浏览器验收：学生把随机上界改成 1 到 4、代码区也显示
  // 1 到 4，检查却 5 次都算出“编号范围 0~0”。复现证明：检查器读到的
  // 工程里“将 点子编号 设为”的输入每次都算出 0（随机数积木没有连进
  // 输入框，或上下限被置空），与代码区显示不一致时就会出现本形态。
  // 判定标准不动（1 到 4 仍须通过），只在该形态下把失败原因说清楚，
  // 让学生知道该重拖积木、保存、再检查，而不是反复点检查。
  const allZero = draws > 0 && numbers.every((value) => value === 0)
  // 全 0 分两种子形态：输入只剩空影子、且代码区另有一块游离随机数积木
  // （看着连在输入框里、实际没连进）vs 根本没有随机数积木。
  // 只在前一种形态下把“拖出来重连”写进提示；判定标准不动。
  const looseRandom = allZero && (await hasLooseRandomBlock(bytes))
  const reasonSays = saysOf(trace).filter((event) => event.text.startsWith('理由：'))
  const reasonOk = reasonSays.length >= draws
    && reasonSays.every((event) => REASONS.includes(event.text.slice('理由：'.length)))
  const checks = [
    check('run', 'stage', '程序跑完', !trace.error, trace.error ?? `运行 ${trace.frames} 帧，没有报错`),
    check('coverage', 'task', '四个点子都能抽到', inBounds && aligned && coverage,
      `抽了 ${draws} 次，出现 ${[...new Set(chosen)].join('、') || '无'}；编号范围 ${draws ? `${Math.min(...numbers)}~${Math.max(...numbers)}` : '无'}${allZero ? (looseRandom ? '。点子编号每次都是 0：随机数积木看着在输入框里，但实际没有连进去——它还是一块游离积木。请把它拖出来，再拖进“将 点子编号 设为”的输入框，看到积木卡进框里再松手，改好上下限 1 和 4 后点“保存”，再重新检查' : '。点子编号每次都是 0：请检查随机数积木是不是真的连进了“将 点子编号 设为”、上下限是不是 1 和 4，改好后点“保存”，再重新检查') : ''}`),
  ]
  if (step >= 1) {
    checks.push(check('record', 'knowledge', '抽过的点子按顺序记录', listOk,
      `已抽点子 ${savedList.length} 项，抽了 ${draws} 次${listOk ? '，顺序一致' : '，与抽出顺序不一致'}`))
  }
  if (step >= 2) {
    checks.push(check('reason', 'task', '每次选择都有理由', reasonOk,
      `理由播报 ${reasonSays.length} 次，对应抽了 ${draws} 次`))
  }
  // 检查提示按关卡区分：只提当前关及之前关的任务，不提前要求后续关内容。
  let failLine = '点子转盘还没转全：先修随机范围。'
  if (step >= 1) failLine = '点子转盘还没转全：先修随机范围，再补抽取记录。'
  if (step >= 2) failLine = '点子转盘还没转全：先修随机范围，再补抽取记录和理由。'
  return toCourseJudgment(
    checks,
    `抽了 ${draws} 次，出现过 ${[...new Set(chosen)].length} 个不同点子，已抽列表 ${savedList.length} 项。`,
    '四个点子都能被抽到，抽过的点子和选择理由都记下来了。',
    failLine,
  )
}

export function IdeaSpinCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
