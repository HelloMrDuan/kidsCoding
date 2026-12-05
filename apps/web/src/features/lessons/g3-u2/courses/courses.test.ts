import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { buildSb3 } from '../../../../../scripts/g3u2/project.mjs'
import { buildUnit2Project } from '../../../../../scripts/g3u2/courses-u2.mjs'
import { judge as judgeL01 } from './l01-level-entry'
import { judge as judgeL02 } from './l02-multi-backdrop'
import { judge as judgeL03 } from './l03-collect-unlock'
import { judge as judgeL04 } from './l04-moving-platform'
import { judge as judgeL05 } from './l05-retry-challenge'
import { judge as judgeL06 } from './l06-fantasy-castle'

async function fileBytes(path: string) {
  const data = await readFile(path)
  return new Uint8Array(data).buffer
}

async function starter(lesson: string) {
  return fileBytes(`public/scratch-samples/${lesson}-golden-starter.sb3`)
}

async function solution(lesson: string, step = 99) {
  return buildSb3(buildUnit2Project(lesson, { solution: true, step }))
}

const lessons = [
  { id: 'G3-U2-L01', name: '设计关卡入口', judge: judgeL01, starter: 'g3-u2-l01' },
  { id: 'G3-U2-L02', name: '多背景切换', judge: judgeL02, starter: 'g3-u2-l02' },
  { id: 'G3-U2-L03', name: '收集与解锁道具', judge: judgeL03, starter: 'g3-u2-l03' },
  { id: 'G3-U2-L04', name: '制作移动平台', judge: judgeL04, starter: 'g3-u2-l04' },
  { id: 'G3-U2-L05', name: '失败后重新挑战', judge: judgeL05, starter: 'g3-u2-l05' },
  { id: 'G3-U2-L06', name: '奇幻城堡冒险', judge: judgeL06, starter: 'g3-u2-l06' },
]

describe.each(lessons)('$id $name', ({ id, judge, starter: starterName }) => {
  it('初始工程达不到第一关', async () => {
    const result = await judge(await starter(starterName), 0)
    expect(result.passed, result.detail).toBe(false)
  })

  it('每步示范工程只通过当前步，再往后会暴露下一步', async () => {
    for (const step of [0, 1]) {
      const project = await solution(id, step)
      const current = await judge(project, step)
      expect(current.passed, `第 ${step + 1} 关：${current.detail}`).toBe(true)
      const next = await judge(project, step + 1)
      expect(next.passed, `第 ${step + 1} 关的工程不应通过第 ${step + 2} 关`).toBe(false)
    }
  })

  it('完整作品从第一关起全部通过', async () => {
    const finished = await solution(id, 2)
    for (const step of [0, 1, 2]) {
      const result = await judge(finished, step)
      expect(result.passed, `第 ${step + 1} 关：${result.detail}`).toBe(true)
    }
  })
})
