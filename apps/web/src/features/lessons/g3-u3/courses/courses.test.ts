import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { buildSb3 } from '../../../../../scripts/g3u3/project.mjs'
import { buildUnit3Project } from '../../../../../scripts/g3u3/courses-u3.mjs'
import { judge as judgeL01 } from './l01-day-night'
import { judge as judgeL02 } from './l02-rain-drops'
import { judge as judgeL03 } from './l03-dice-probability'
import { judge as judgeL04 } from './l04-ball-bounce'
import { judge as judgeL05 } from './l05-food-chain'
import { judge as judgeL06 } from './l06-science-board'

async function fileBytes(path: string) {
  const data = await readFile(path)
  return new Uint8Array(data).buffer
}

async function starter(lesson: string) {
  return fileBytes(`public/scratch-samples/${lesson}-golden-starter.sb3`)
}

async function solution(lesson: string, step = 99) {
  return buildSb3(buildUnit3Project(lesson, { solution: true, step }))
}

const lessons = [
  { id: 'G3-U3-L01', name: '模拟昼夜温度', judge: judgeL01, starter: 'g3-u3-l01' },
  { id: 'G3-U3-L02', name: '雨滴落下规律', judge: judgeL02, starter: 'g3-u3-l02' },
  { id: 'G3-U3-L03', name: '掷骰子概率实验', judge: judgeL03, starter: 'g3-u3-l03' },
  { id: 'G3-U3-L04', name: '小球反弹物理', judge: judgeL04, starter: 'g3-u3-l04' },
  { id: 'G3-U3-L05', name: '生态食物链模拟', judge: judgeL05, starter: 'g3-u3-l05' },
  { id: 'G3-U3-L06', name: '科学互动展板', judge: judgeL06, starter: 'g3-u3-l06' },
]

describe.each(lessons)('$id $name', ({ id, judge, starter: starterName }) => {
  it('初始工程达不到第一关', { timeout: 60_000 }, async () => {
    const result = await judge(await starter(starterName), 0)
    expect(result.passed, result.detail).toBe(false)
  })

  it('每步示范工程只通过当前步，再往后会暴露下一步', { timeout: 60_000 }, async () => {
    for (const step of [0, 1]) {
      const project = await solution(id, step)
      const current = await judge(project, step)
      expect(current.passed, `第 ${step + 1} 关：${current.detail}`).toBe(true)
      const next = await judge(project, step + 1)
      expect(next.passed, `第 ${step + 1} 关的工程不应通过第 ${step + 2} 关`).toBe(false)
    }
  })

  it('完整作品从第一关起全部通过', { timeout: 60_000 }, async () => {
    const finished = await solution(id, 2)
    for (const step of [0, 1, 2]) {
      const result = await judge(finished, step)
      expect(result.passed, `第 ${step + 1} 关：${result.detail}`).toBe(true)
    }
  })
})
