import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { g2ScratchLessons, type G2Observations } from '@/content/curriculum/g2-u1-scratch-lessons'
import { g2u2ScratchLessons } from '@/content/curriculum/g2-u2-scratch-lessons'
import { decodeSampleArchive } from '@/features/scratch-g2/scratch-g2-draft'
import { legacyG2Courses } from './legacy-g2-courses'
import type { LiveStopVerdict } from './live-stop-evidence'
import { observeLegacyG2 } from './legacy-g2-runtime'

/* eslint-disable @typescript-eslint/no-explicit-any */
type LessonId = keyof typeof legacyG2Courses
type Blocks = Record<string, Record<string, any>>

function starter(id: LessonId) {
  const lesson = ({ ...g2ScratchLessons, ...g2u2ScratchLessons } as Record<string, { sample: string }>)[id]
  return decodeSampleArchive(readFileSync(`public${lesson.sample}`, 'utf8'))
}

/** Edit the starter's real project.json, the same way a learner changes block values. */
async function edited(id: LessonId, edit: (sprites: Record<string, Blocks>) => void) {
  const zip = await JSZip.loadAsync(starter(id))
  const project = JSON.parse(await zip.file('project.json')!.async('string'))
  edit(Object.fromEntries(project.targets.map((target: { name: string; blocks: Blocks }) => [target.name, target.blocks])))
  zip.file('project.json', JSON.stringify(project))
  return zip.generateAsync({ type: 'arraybuffer' })
}

const setInput = (block: Record<string, any>, name: string, value: string) => { block.inputs[name][1][1] = value }
const setField = (block: Record<string, any>, name: string, value: string, id?: string) => {
  block.fields[name] = id === undefined ? [value, block.fields[name][1] ?? null] : [value, id]
}

function judge(id: LessonId, bytes: ArrayBuffer, step: number, observed = false, live?: LiveStopVerdict) {
  return legacyG2Courses[id].judge(bytes, step, observed, live)
}

describe('legacy G2 courses judged from real Scratch VM runs', () => {
  it('G2-U1-L04 sees the cat walk left, the fish zone and the windmill turns', async () => {
    const start = await judge('G2-U1-L04', starter('G2-U1-L04'), 0)
    expect(start).toMatchObject({ passed: true, observed: true })
    expect(start.detail).toContain('x -200')
    expect((await judge('G2-U1-L04', starter('G2-U1-L04'), 1)).passed).toBe(false)
    expect((await judge('G2-U1-L04', starter('G2-U1-L04'), 2)).passed).toBe(false)

    const quarter = await edited('G2-U1-L04', s => { setInput(s['风车'].wheel_repeat, 'TIMES', '3'); setInput(s['风车'].wheel_turn, 'DEGREES', '30') })
    expect((await judge('G2-U1-L04', quarter, 2)).passed).toBe(true)

    const fixed = await edited('G2-U1-L04', s => {
      setInput(s['小橘猫'].cat_point, 'DIRECTION', '90')
      setInput(s['小橘猫'].cat_move, 'STEPS', '240')
      setInput(s['小橘猫'].cat_say, 'MESSAGE', '我找到小鱼啦！')
      setInput(s['风车'].wheel_repeat, 'TIMES', '12')
      setInput(s['风车'].wheel_turn, 'DEGREES', '30')
    })
    expect((await judge('G2-U1-L04', fixed, 1)).passed).toBe(true)
    expect((await judge('G2-U1-L04', fixed, 3, true)).passed).toBe(true)
    expect((await judge('G2-U1-L04', fixed, 4)).passed).toBe(true)
    // A full turn without a new line is not the creative task.
    const sameLine = await edited('G2-U1-L04', s => {
      setInput(s['小橘猫'].cat_point, 'DIRECTION', '90')
      setInput(s['小橘猫'].cat_move, 'STEPS', '240')
      setInput(s['风车'].wheel_repeat, 'TIMES', '12')
      setInput(s['风车'].wheel_turn, 'DEGREES', '30')
    })
    expect((await judge('G2-U1-L04', sameLine, 4)).passed).toBe(false)
  }, 120_000)

  it('G2-U1-L05 times the opening line and “开场” in the same click thread', async () => {
    const run = await observeLegacyG2(starter('G2-U1-L05'), 'G2-U1-L05', 0)
    expect(run.openingDelayMs).toBe(2000)
    expect(await judge('G2-U1-L05', starter('G2-U1-L05'), 0)).toMatchObject({ passed: true, observed: true })
    expect((await judge('G2-U1-L05', starter('G2-U1-L05'), 3)).passed).toBe(false)

    // Without “say … for secs” the broadcast no longer follows a finished opening line.
    const noWait = await edited('G2-U1-L05', s => {
      s['小橘猫'].cat_say.opcode = 'looks_say'
      delete s['小橘猫'].cat_say.inputs.SECS
    })
    expect((await observeLegacyG2(noWait, 'G2-U1-L05', 0)).openingDelayMs).toBeNull()
    expect((await judge('G2-U1-L05', noWait, 1)).passed).toBe(false)

    const fixed = await edited('G2-U1-L05', s => {
      setField(s.Stage.stage_backdrop_menu, 'BACKDROP', '灯光舞台')
      setInput(s['小白兔'].rabbit_goto, 'X', '0')
      setField(s['小鸟'].bird_recv, 'BROADCAST_OPTION', '开场', 'kc-msg-open')
      setInput(s['小鸟'].bird_say, 'MESSAGE', '欢迎来看表演！')
    })
    for (const step of [1, 2, 4]) expect((await judge('G2-U1-L05', fixed, step)).passed).toBe(true)
    expect((await judge('G2-U1-L05', fixed, 3, true)).passed).toBe(true)
  }, 120_000)

  it('G2-U1-L05 does not credit a line said after the broadcast by a non-receiver', async () => {
    // The cat says a second line after broadcasting "开场", on its own click
    // thread. It really speaks, but it never received the broadcast, so it must
    // not count as a broadcast response.
    const trailing = await edited('G2-U1-L05', s => {
      s['小橘猫'].cat_say2 = {
        opcode: 'looks_sayforsecs', next: null, parent: 'cat_bcast',
        inputs: { MESSAGE: [1, [10, '谢谢大家！']], SECS: [1, [4, '1']] },
        fields: {}, shadow: false, topLevel: false,
      }
      s['小橘猫'].cat_bcast.next = 'cat_say2'
    })
    const run = await observeLegacyG2(trailing, 'G2-U1-L05', 0)
    const opening = run.observations.broadcastRuns.find(r => r.message === '开场')
    expect(opening).toBeDefined()
    expect(opening?.speakers ?? []).not.toContain('小橘猫')
    expect(run.observations.lastSaid['小橘猫']).toBe('谢谢大家！')
    expect(run.openingDelayMs).toBe(2000)
  }, 120_000)

  it('G2-U1-L06 hears the overlap, the balloon height and the lit-candle song', async () => {
    expect(await judge('G2-U1-L06', starter('G2-U1-L06'), 0)).toMatchObject({ passed: true, observed: true })
    expect((await judge('G2-U1-L06', starter('G2-U1-L06'), 1)).passed).toBe(false)
    expect((await judge('G2-U1-L06', starter('G2-U1-L06'), 2)).passed).toBe(false)

    const fixed = await edited('G2-U1-L06', s => {
      setField(s['蛋糕'].cake_costume_menu, 'COSTUME', '蜡烛点亮')
      setInput(s['气球'].balloon_wait, 'DURATION', '2')
      setInput(s['气球'].balloon_repeat, 'TIMES', '6')
      setInput(s['小橘猫'].cat_say, 'MESSAGE', '祝你天天开心！')
    })
    for (const step of [1, 2, 4]) expect((await judge('G2-U1-L06', fixed, step)).passed).toBe(true)
    expect((await judge('G2-U1-L06', fixed, 3, true)).passed).toBe(true)
  }, 120_000)

  it('G2-U2-L01 measures the frame gaps and the door position', async () => {
    expect(await judge('G2-U2-L01', starter('G2-U2-L01'), 0)).toMatchObject({ passed: true, observed: true })
    expect((await judge('G2-U2-L01', starter('G2-U2-L01'), 1)).passed).toBe(false)

    const fixed = await edited('G2-U2-L01', s => {
      setInput(s['小橘猫'].cat_wait, 'DURATION', '0.2')
      setInput(s['小橘猫'].cat_repeat, 'TIMES', '12')
      setInput(s['小橘猫'].cat_move, 'STEPS', '25')
      setInput(s['小橘猫'].cat_say, 'MESSAGE', '我回到家门口啦！')
    })
    for (const step of [1, 2, 4]) expect((await judge('G2-U2-L01', fixed, step)).passed).toBe(true)
    expect((await judge('G2-U2-L01', fixed, 3, true)).passed).toBe(true)
    // 0.1 s per frame is still too fast to see.
    const fast = await edited('G2-U2-L01', s => setInput(s['小橘猫'].cat_wait, 'DURATION', '0.1'))
    expect((await judge('G2-U2-L01', fast, 3, true)).passed).toBe(false)
  }, 120_000)

  it('G2-U2-L03 counts beats per bar from the sounds the VM plays', async () => {
    expect(await judge('G2-U2-L03', starter('G2-U2-L03'), 0)).toMatchObject({ passed: true, observed: true })
    expect((await judge('G2-U2-L03', starter('G2-U2-L03'), 1)).passed).toBe(false)

    const fixed = await edited('G2-U2-L03', s => {
      setInput(s['小鼓'].drum_bars, 'TIMES', '4')
      setInput(s['小鼓'].drum_beats, 'TIMES', '3')
      setField(s['小鼓'].drum_accent_menu, 'SOUND_MENU', '啪')
      setInput(s['小鼓'].drum_wait1, 'DURATION', '0.4')
      setInput(s['小鼓'].drum_wait2, 'DURATION', '0.5')
      setInput(s['小橘猫'].cat_say, 'MESSAGE', '跟着鼓点拍拍手！')
    })
    for (const step of [1, 2, 4]) expect((await judge('G2-U2-L03', fixed, step)).passed).toBe(true)
    expect((await judge('G2-U2-L03', fixed, 3, true)).passed).toBe(true)
    // Uneven waits: the accent gap is far longer than the beat gap.
    const uneven = await edited('G2-U2-L03', s => setInput(s['小鼓'].drum_wait2, 'DURATION', '1.2'))
    expect((await judge('G2-U2-L03', uneven, 2)).passed).toBe(false)
  }, 120_000)

  it('G2-U2-L04 adds up the real turns and moves of the butterfly', async () => {
    expect(await judge('G2-U2-L04', starter('G2-U2-L04'), 0)).toMatchObject({ passed: true, observed: true })
    expect((await judge('G2-U2-L04', starter('G2-U2-L04'), 1)).passed).toBe(false)

    const circle = await edited('G2-U2-L04', s => setInput(s['蝴蝶'].fly_repeat, 'TIMES', '8'))
    expect((await judge('G2-U2-L04', circle, 1)).passed).toBe(true)
    expect((await judge('G2-U2-L04', circle, 3, true)).passed).toBe(true)
    const twice = await edited('G2-U2-L04', s => setInput(s['蝴蝶'].fly_repeat, 'TIMES', '16'))
    expect((await judge('G2-U2-L04', twice, 2)).passed).toBe(true)
    expect((await judge('G2-U2-L04', circle, 2)).passed).toBe(false)

    const create = await edited('G2-U2-L04', s => {
      setInput(s['蝴蝶'].fly_repeat, 'TIMES', '12')
      setInput(s['蝴蝶'].fly_move, 'STEPS', '20')
      setInput(s['蝴蝶'].fly_turn, 'DEGREES', '30')
      setInput(s['蝴蝶'].fly_say, 'MESSAGE', '花园转一圈真好玩！')
    })
    expect((await judge('G2-U2-L04', create, 4)).passed).toBe(true)
    // A closed circle of 8 moves is too few for the creative task.
    expect((await judge('G2-U2-L04', circle, 4)).passed).toBe(false)
  }, 120_000)

  it('G2-U2-L05 compares when both actors speak after “开演”', async () => {
    expect(await judge('G2-U2-L05', starter('G2-U2-L05'), 0)).toMatchObject({ passed: true, observed: true })

    const listen = (wait: string) => edited('G2-U2-L05', s => {
      setField(s['小白兔'].rabbit_recv, 'BROADCAST_OPTION', '开演', 'kc-msg-show')
      setInput(s['小白兔'].rabbit_wait, 'DURATION', wait)
    })
    const together = await listen('0')
    expect((await judge('G2-U2-L05', together, 1)).passed).toBe(true)
    expect((await judge('G2-U2-L05', together, 2)).passed).toBe(false)
    expect((await judge('G2-U2-L05', together, 3, true)).passed).toBe(true)
    const late = await listen('1')
    expect((await judge('G2-U2-L05', late, 2)).passed).toBe(true)
    // Half a second is neither together nor late enough.
    const half = await listen('0.5')
    expect((await judge('G2-U2-L05', half, 1)).passed).toBe(false)
    expect((await judge('G2-U2-L05', half, 2)).passed).toBe(false)

    const create = await edited('G2-U2-L05', s => {
      setField(s['小白兔'].rabbit_recv, 'BROADCAST_OPTION', '开演', 'kc-msg-show')
      setInput(s['小狐狸'].fox_say, 'MESSAGE', '森林剧场开演啦！')
      setInput(s['小白兔'].rabbit_say, 'MESSAGE', '我来跳个舞！')
    })
    expect((await judge('G2-U2-L05', create, 4)).passed).toBe(true)
    expect((await judge('G2-U2-L05', together, 4)).passed).toBe(false)
  }, 120_000)

  it('G2-U2-L05 does not credit a flag script’s line as a broadcast response', async () => {
    // The rabbit's script is re-hatted as a green-flag script: it still says its
    // line after "开演" is broadcast, but it never received the broadcast, so the
    // debug task (fix the rabbit to listen) must not pass on its line.
    const impersonating = await edited('G2-U2-L05', s => {
      s['小白兔'].rabbit_recv.opcode = 'event_whenflagclicked'
    })
    const run = await observeLegacyG2(impersonating, 'G2-U2-L05', 0)
    const show = run.observations.broadcastRuns.find(r => r.message === '开演')
    expect(show).toBeDefined()
    expect(show?.speakers ?? []).toContain('小狐狸')
    expect(show?.speakers ?? []).not.toContain('小白兔')
    // The line really was said — just not as a broadcast response.
    expect(run.observations.lastSaid['小白兔']).toBe('我是小白兔！')
    expect((await judge('G2-U2-L05', impersonating, 3, true)).passed).toBe(false)
  }, 120_000)

  it('G2-U2-L06 plays the whole film and watches what keeps running after the ending', async () => {
    const run = await observeLegacyG2(starter('G2-U2-L06'), 'G2-U2-L06', 0)
    expect(run.reachedFrameCap).toBe(true)
    expect(run.observations.filmRuns[0].stop).toMatchObject({ option: 'this script' })
    expect(await judge('G2-U2-L06', starter('G2-U2-L06'), 0)).toMatchObject({ passed: true, observed: true })
    expect((await judge('G2-U2-L06', starter('G2-U2-L06'), 2)).passed).toBe(false)

    const film = (stop: string, middle: string) => edited('G2-U2-L06', s => {
      setField(s['小橘猫'].cat_stop, 'STOP_OPTION', stop)
      setInput(s.Stage.stage_wait1, 'DURATION', '5')
      setInput(s.Stage.stage_wait2, 'DURATION', middle)
      setInput(s['小橘猫'].cat_wait, 'DURATION', '0.5')
      setInput(s['小橘猫'].cat_hello, 'MESSAGE', '欢迎来看我们的短片！')
      setInput(s['小橘猫'].cat_bye, 'MESSAGE', '下次再见！')
    })
    const fixed = await film('all', '35')
    const fixedRun = await observeLegacyG2(fixed, 'G2-U2-L06', 4)
    expect(fixedRun.reachedFrameCap).toBe(false)
    expect(fixedRun.observations.filmRuns[0].ended).toBe(true)
    for (const step of [1, 2, 4]) expect((await judge('G2-U2-L06', fixed, step)).passed).toBe(true)
    expect((await judge('G2-U2-L06', fixed, 3, true)).passed).toBe(true)

    // Stopping only this script leaves the dance and the drum going after the ending.
    const kept = await film('this script', '35')
    expect((await judge('G2-U2-L06', kept, 3, true)).passed).toBe(false)
    expect((await judge('G2-U2-L06', kept, 4)).passed).toBe(false)
    // A 26 s film is too short.
    const short = await film('all', '21')
    expect((await judge('G2-U2-L06', short, 2)).passed).toBe(false)
  }, 240_000)

  it('G2-U2-L06 only credits the cat’s own 结尾-thread stop as the finale stop', async () => {
    // The stage's "结尾" script also runs a stop block, right after switching the
    // backdrop. It fires before the cat finishes its closing line, but it is not
    // the cat's finale stop, so the film's recorded stop must still be the cat's.
    const stageStop = await edited('G2-U2-L06', s => {
      s.Stage.stage_end_stop = {
        opcode: 'control_stop', next: null, parent: 'stage_to_curtain',
        inputs: {}, fields: { STOP_OPTION: ['this script', null] },
        shadow: false, topLevel: false,
      }
      s.Stage.stage_to_curtain.next = 'stage_end_stop'
    })
    const run = await observeLegacyG2(stageStop, 'G2-U2-L06', 0)
    const film = run.observations.filmRuns[0]
    const endAt = film.broadcasts.find(b => b.message === '结尾')?.t
    expect(endAt).toBeDefined()
    // The recorded stop is the cat's, after its 2 s closing line — not the
    // stage's stop, which fires in the same frame as the "结尾" broadcast.
    expect(film.stop).toMatchObject({ option: 'this script' })
    expect((film.stop?.t ?? 0) - (endAt ?? 0)).toBeGreaterThanOrEqual(1500)

    // With the cat's stop fixed to "全部脚本", the same unrelated stage stop
    // must not steal the finale: the debug task passes on the cat's stop alone.
    const fixed = await edited('G2-U2-L06', s => {
      s.Stage.stage_end_stop = {
        opcode: 'control_stop', next: null, parent: 'stage_to_curtain',
        inputs: {}, fields: { STOP_OPTION: ['this script', null] },
        shadow: false, topLevel: false,
      }
      s.Stage.stage_to_curtain.next = 'stage_end_stop'
      setField(s['小橘猫'].cat_stop, 'STOP_OPTION', 'all')
      setInput(s.Stage.stage_wait1, 'DURATION', '5')
      setInput(s.Stage.stage_wait2, 'DURATION', '35')
      setInput(s['小橘猫'].cat_wait, 'DURATION', '0.5')
      setInput(s['小橘猫'].cat_hello, 'MESSAGE', '欢迎来看我们的短片！')
      setInput(s['小橘猫'].cat_bye, 'MESSAGE', '下次再见！')
    })
    const fixedRun = await observeLegacyG2(fixed, 'G2-U2-L06', 4)
    expect(fixedRun.observations.filmRuns[0].stop).toMatchObject({ option: 'all' })
    expect((await judge('G2-U2-L06', fixed, 3, true)).passed).toBe(true)
  }, 240_000)

  it('G2-U2-L02 stops the replay after 3 switches and judges the live stop snapshot', async () => {
    const stopWhen = (obs: G2Observations) =>
      (obs.cycleRuns.at(-1)?.switches ?? 0) >= 3
    // 没有 stopWhen 时永远循环跑满 600 帧上限；有 stopWhen 时 3 次切换就停。
    const uncapped = await observeLegacyG2(starter('G2-U2-L02'), 'G2-U2-L02', 0)
    expect(uncapped.reachedFrameCap).toBe(true)
    const run = await observeLegacyG2(starter('G2-U2-L02'), 'G2-U2-L02', 0, stopWhen)
    expect(run.reachedFrameCap).toBe(false)
    expect(run.observations.cycleRuns[0].switches).toBe(3)
    expect(run.observations.cycleRuns[0].avgMs).toBe(1000)
    // 最慢情形（等待 5 秒）也在 600 帧内恰好 3 次切换。
    const slow = await edited('G2-U2-L02', (s) => setInput(s.Stage.stage_wait, 'DURATION', '5'))
    const slowRun = await observeLegacyG2(slow, 'G2-U2-L02', 0, stopWhen)
    expect(slowRun.reachedFrameCap).toBe(false)
    expect(slowRun.observations.cycleRuns[0].switches).toBe(3)
    expect(slowRun.observations.cycleRuns[0].avgMs).toBe(5000)

    // 预测：初始作品（猫头鹰白天叫）通过，且记录了白天叫的缺陷。
    expect(await judge('G2-U2-L02', starter('G2-U2-L02'), 0)).toMatchObject({ passed: true, observed: true })

    // 练习 A 只认 live 快照：没按停止、按得太早、旧运行的证据都不通过。
    const fixed = await edited('G2-U2-L02', (s) => {
      setInput(s.Stage.stage_wait, 'DURATION', '3')
      setField(s['猫头鹰'].owl_hat, 'BACKDROP', '夜晚')
      setField(s['小橘猫'].cat_hat, 'BACKDROP', '白天')
      setInput(s['猫头鹰'].owl_say, 'MESSAGE', '月亮出来啦！')
    })
    expect((await judge('G2-U2-L02', fixed, 1)).passed).toBe(false)
    const valid: LiveStopVerdict = { passed: true, switches: 2, avgMs: 3000 }
    expect(await judge('G2-U2-L02', fixed, 1, false, valid)).toMatchObject({ passed: true })
    const early: LiveStopVerdict = { passed: false, reason: 'too-early', switches: 0, avgMs: null }
    const earlyJudgment = await judge('G2-U2-L02', fixed, 1, false, early)
    expect(earlyJudgment.passed).toBe(false)
    expect(earlyJudgment.detail).toContain('按停止太早了')
    const stale: LiveStopVerdict = { passed: false, reason: 'stale-run', switches: 2, avgMs: 3000 }
    const staleJudgment = await judge('G2-U2-L02', fixed, 1, false, stale)
    expect(staleJudgment.passed).toBe(false)
    expect(staleJudgment.detail).toContain('又点了绿旗')
    // 等待 1 秒的作品即使按了停止（live 快照平均 1 秒）也不通过。
    const short: LiveStopVerdict = { passed: false, reason: 'too-early', switches: 2, avgMs: 1000 }
    const shortJudgment = await judge('G2-U2-L02', starter('G2-U2-L02'), 1, false, short)
    expect(shortJudgment.passed).toBe(false)
    expect(shortJudgment.detail).toContain('不到约 3 秒')

    // 练习 B 与调试、创意仍由无头重跑判定。
    expect((await judge('G2-U2-L02', starter('G2-U2-L02'), 2)).passed).toBe(false)
    expect((await judge('G2-U2-L02', fixed, 2)).passed).toBe(true)
    expect((await judge('G2-U2-L02', starter('G2-U2-L02'), 3, true)).passed).toBe(false)
    expect((await judge('G2-U2-L02', fixed, 3, true)).passed).toBe(true)
    expect((await judge('G2-U2-L02', fixed, 4)).passed).toBe(true)
    const sameLine = await edited('G2-U2-L02', (s) => {
      setInput(s.Stage.stage_wait, 'DURATION', '3')
      setField(s['猫头鹰'].owl_hat, 'BACKDROP', '夜晚')
      setField(s['小橘猫'].cat_hat, 'BACKDROP', '白天')
    })
    expect((await judge('G2-U2-L02', sameLine, 4)).passed).toBe(false)
  }, 120_000)
})
