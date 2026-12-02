import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { buildSb3 } from '../../../../../scripts/g3/project.mjs'
import { buildUnit1Project } from '../../../../../scripts/g3/courses.mjs'
import { judge as judgeL01 } from './l01-star-flags'
import { judge as judgeL03 } from './l03-backpack'
import { judge as judgeL04 } from './l04-states'
import { judge as judgeL05 } from './l05-enemies'
import { judge as judgeL06 } from './l06-defense'

async function fileBytes(path: string) {
  const data = await readFile(path)
  return new Uint8Array(data).buffer
}

async function starter(lesson: string) {
  return fileBytes(`public/scratch-samples/${lesson}-golden-starter.sb3`)
}

async function fixture(name: string) {
  return fileBytes(`scripts/g3/fixtures/${name}.sb3`)
}

async function solution(lesson: string, step = 99) {
  return buildSb3(buildUnit1Project(lesson, { solution: true, step }))
}

describe('G3-U1-L01 用自制积木画图', () => {
  it('初始工程画不出大小不同的星星', async () => {
    const result = await judgeL01(await starter('g3-u1-l01'), 0)
    expect(result.passed, result.detail).toBe(false)
  })

  it('接上尺寸参数后通过，但原序列不算重新设计', async () => {
    const basic = await fixture('l01-basic')
    const first = await judgeL01(basic, 0)
    expect(first.passed, first.detail).toBe(true)
    const second = await judgeL01(basic, 1)
    expect(second.passed, second.detail).toBe(false)
  })

  it('新的尺寸序列通过第二步', async () => {
    const result = await judgeL01(await fixture('l01-redesign'), 1)
    expect(result.passed, result.detail).toBe(true)
  })

  it('两个参数和六种颜色只在最后一步要求', async () => {
    const basic = await judgeL01(await fixture('l01-basic'), 2)
    expect(basic.passed, basic.detail).toBe(false)
    const color = await judgeL01(await fixture('l01-color-redesign'), 2)
    expect(color.passed, color.detail).toBe(true)
  })
})

describe('G3-U1-L03 列表管理背包', () => {
  it('初始工程没有钥匙，也没有按位置删除', async () => {
    const result = await judgeL03(await starter('g3-u1-l03'), 0)
    expect(result.passed, result.detail).toBe(false)
  })

  it('补齐三件装备只通过第一步', async () => {
    const project = await solution('G3-U1-L03', 0)
    const first = await judgeL03(project, 0)
    expect(first.passed, first.detail).toBe(true)
    const second = await judgeL03(project, 1)
    expect(second.passed, second.detail).toBe(false)
  })

  it('按位置取出绳索后通过第二步', async () => {
    const project = await solution('G3-U1-L03', 1)
    const second = await judgeL03(project, 1)
    expect(second.passed, second.detail).toBe(true)
    const third = await judgeL03(project, 2)
    expect(third.passed, third.detail).toBe(false)
  })

  it('清空背包后连续两次运行都一致', async () => {
    const result = await judgeL03(await solution('G3-U1-L03', 2), 2)
    expect(result.passed, result.detail).toBe(true)
  })

  it('导入已完成的作品从第一关验证也能通过', async () => {
    const finished = await solution('G3-U1-L03', 2)
    for (const step of [0, 1, 2]) {
      const result = await judgeL03(finished, step)
      expect(result.passed, `第 ${step + 1} 关：${result.detail}`).toBe(true)
    }
  })
})

describe('G3-U1-L04 角色状态切换', () => {
  it('初始工程没有造型映射', async () => {
    const result = await judgeL04(await starter('g3-u1-l04'), 0)
    expect(result.passed, result.detail).toBe(false)
  })

  it('造型映射通过第一步，但移动不受状态限制', async () => {
    const project = await solution('G3-U1-L04', 0)
    const first = await judgeL04(project, 0)
    expect(first.passed, first.detail).toBe(true)
    const second = await judgeL04(project, 1)
    expect(second.passed, second.detail).toBe(false)
  })

  it('受伤时不再前冲通过第二步', async () => {
    const project = await solution('G3-U1-L04', 1)
    const second = await judgeL04(project, 1)
    expect(second.passed, second.detail).toBe(true)
    const third = await judgeL04(project, 2)
    expect(third.passed, third.detail).toBe(false)
  })

  it('只扣一次生命并退开恢复', async () => {
    const result = await judgeL04(await solution('G3-U1-L04', 2), 2)
    expect(result.passed, result.detail).toBe(true)
  })
})

describe('G3-U1-L05 批量生成敌人', () => {
  it('初始工程只按固定 3 架生成', async () => {
    const result = await judgeL05(await starter('g3-u1-l05'), 0)
    expect(result.passed, result.detail).toBe(false)
  })

  it('按关卡生成通过第一步，但敌机不会退场', async () => {
    const project = await solution('G3-U1-L05', 0)
    const first = await judgeL05(project, 0)
    expect(first.passed, first.detail).toBe(true)
    const second = await judgeL05(project, 1)
    expect(second.passed, second.detail).toBe(false)
  })

  it('退场和跑道通过第二步，但重复运行会叠加名单', async () => {
    const project = await solution('G3-U1-L05', 1)
    const second = await judgeL05(project, 1)
    expect(second.passed, second.detail).toBe(true)
    const third = await judgeL05(project, 2)
    expect(third.passed, third.detail).toBe(false)
  })

  it('清空名单后两次运行都是五架', async () => {
    const result = await judgeL05(await solution('G3-U1-L05', 2), 2)
    expect(result.passed, result.detail).toBe(true)
  })
})

describe('G3-U1-L06 星际防御小游戏', () => {
  it('初始工程开火没有光弹', async () => {
    const result = await judgeL06(await starter('g3-u1-l06'), 0)
    expect(result.passed, result.detail).toBe(false)
  })

  it('能开火通过第一步，但没有胜利条件', async () => {
    const project = await solution('G3-U1-L06', 0)
    const first = await judgeL06(project, 0)
    expect(first.passed, first.detail).toBe(true)
    const second = await judgeL06(project, 1)
    expect(second.passed, second.detail).toBe(false)
  })

  it('胜利条件通过第二步，但没有失败条件', async () => {
    const project = await solution('G3-U1-L06', 1)
    const second = await judgeL06(project, 1)
    expect(second.passed, second.detail).toBe(true)
    const third = await judgeL06(project, 2)
    expect(third.passed, third.detail).toBe(false)
  })

  it('失败条件通过第三步，但 R 键没有恢复生命和敌机', async () => {
    const project = await solution('G3-U1-L06', 2)
    const third = await judgeL06(project, 2)
    expect(third.passed, third.detail).toBe(true)
    const fourth = await judgeL06(project, 3)
    expect(fourth.passed, fourth.detail).toBe(false)
  })

  it('重新挑战完整复位并重新生成敌机', async () => {
    const result = await judgeL06(await solution('G3-U1-L06', 3), 3)
    expect(result.passed, result.detail).toBe(true)
  })
})
