import { describe, expect, it } from 'vitest'

import { getPracticeLevel, practiceBackHref } from './practice-registry'

/**
 * OPS-090 练习返链回归：G2-U2-L02 的 golden 实现已登记，但宿主能力
 * （SYS-125）未激活前，练习“回课堂”保持旧课堂。
 *
 * 机制：practiceBackHref 只在 engine 为 'scratch' 且 platform 为
 * 'g3-golden' 或 'g2-golden' 时才指 golden；L02 的三类练习 engine 都是
 * 'scratch' 且没有 platform
 * （见 g2-u2-practice.ts 的 makeExercise），因此返链本就不受路由键影响。
 * 本测试把该落点钉住，防止将来有人给 L02 练习补 platform 时悄悄翻转入口。
 */
describe('OPS-090 练习返链：G2-U2-L02 保持旧课堂', () => {
  it('G2-U2-L02 的三类练习“回课堂”都指旧课堂', () => {
    const level = getPracticeLevel('G2-U2-L02')!
    expect(level.exercises).toHaveLength(3)
    for (const exercise of level.exercises) {
      expect(exercise.engine).toBe('scratch')
      // engine === 'scratch' 把联合类型收窄到 ScratchPracticeExercise，
      // 该成员才有可选 platform 字段（直接读未收窄的 exercise.platform
      // 会报 TS2339——这也是 practice-registry.ts 里先判 engine 再读
      // platform 的原因）。
      if (exercise.engine === 'scratch') {
        expect(exercise.platform).toBeUndefined()
      }
      expect(practiceBackHref(level.lessonId, exercise)).toBe('/learn/scratch-lab/G2-U2-L02')
    }
  })

  it('G3 golden 练习仍指 golden（对照：保护只针对 L02，不动已开放入口）', () => {
    expect(
      practiceBackHref('G3-U1-L03', {
        engine: 'scratch',
        platform: 'g3-golden',
        sourceLessonId: 'G3-U1-L03',
      } as never),
    ).toBe('/learn/scratch-lab/G3-U1-L03/golden')
  })


  it('G2 golden 练习指 golden（#647 迁移的 G2 练习返链不被 #650 改回旧课堂）', () => {
    expect(
      practiceBackHref('G2-U1-L03', {
        engine: 'scratch',
        platform: 'g2-golden',
        sourceLessonId: 'G2-U1-L03',
      } as never),
    ).toBe('/learn/scratch-lab/G2-U1-L03/golden')
  })

  it('其他引擎的返链与原内联逻辑一致', () => {
    expect(practiceBackHref('G1-U1-L02', { engine: 'story' } as never)).toBe(
      '/learn/story-lab/G1-U1-L02',
    )
    expect(practiceBackHref('G0-U3-L04', { engine: 'event' } as never)).toBe(
      '/studio/blockly/event/G0-U3-L04',
    )
    expect(practiceBackHref('G2-U2-L03', { engine: 'scratch' } as never)).toBe(
      '/learn/scratch-lab/G2-U2-L03',
    )
  })
})
