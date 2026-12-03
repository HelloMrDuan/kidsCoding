'use client'

import {
  broadcastsOf, check, clonesOf, fmt, runG3Project, saysOf, toCourseJudgment, varsOf, type G3Drive, type G3DriveContext, type G3Trace,
} from '../shared/trace'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'
import { course } from './l06-defense.course'

function skilledDriver() {
  return (context: G3DriveContext) => {
    const targets = context.targets()
    const ship = targets.find((target) => target.name === '飞船' && !target.clone)
    const candidates = targets
      .filter((target) => target.name === '敌机' && target.visible && target.y > -100)
      .sort((a, b) => a.y - b.y)
    const enemy = candidates[0]
    if (!ship || !enemy) return { keys: {} }
    const dx = enemy.x - ship.x
    const keys: Record<string, boolean> = {}
    if (Math.abs(dx) > 24) keys[dx > 0 ? 'right arrow' : 'left arrow'] = true
    else keys.space = true
    return { keys }
  }
}

function restartDriver(): G3Drive {
  let phase: 'lose' | 'press' | 'watch' = 'lose'
  return (context: G3DriveContext) => {
    if (phase === 'lose') {
      if (Number(context.vars()['游戏结束']) === 1) phase = 'press'
      return { keys: {} as Record<string, boolean> }
    }
    if (phase === 'press') {
      phase = 'watch'
      return { keys: { r: true } as Record<string, boolean> }
    }
    return { keys: {} as Record<string, boolean> }
  }
}

function scoreEvents(trace: G3Trace) {
  return varsOf(trace, '得分').filter((event) => event.by === 1 || Number(event.value) > 0)
}

function firstGameOver(trace: G3Trace, run = 0) {
  return varsOf(trace, '游戏结束', run).find((event) => Number(event.value) === 1)
}

function createdAfter(trace: G3Trace, name: string, frame: number) {
  return clonesOf(trace, 'create').filter((event) => event.name === name && event.frame > frame)
}

export async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  if (step === 0) {
    const trace = await runG3Project(bytes, {
      frames: 360,
      drive: skilledDriver(),
      stopWhen: (live) => Number(live.finalVars['得分']) >= 1 || Number(live.finalVars['游戏结束']) === 1,
    })
    const bullets = clonesOf(trace, 'create').filter((event) => event.name === '光弹')
    const hits = trace.events.filter((event) => event.type === 'touch' && event.who === '光弹' && event.result)
    const scores = scoreEvents(trace)
    const checks = [
      check('run', 'stage', '程序跑起来', trace.endReason !== 'error', trace.error ?? `驾驶飞船 ${trace.frames} 帧`),
      check('ship', 'stage', '飞船在场上', trace.finalTargets.some((target) => target.name === '飞船'), '飞船角色已加载'),
      check('fire', 'task', '空格真的生成光弹', bullets.length >= 1, `生成光弹 ${bullets.length} 枚`),
      check('hit', 'knowledge', '光弹能命中敌机', hits.length > 0, `光弹碰撞 ${hits.length} 次`),
      check('score', 'task', '命中后得分增加', scores.some((event) => Number(event.value) >= 1),
        `得分变化：${varsOf(trace, '得分').map((event) => fmt(event.value)).join(' → ') || '无'}`),
    ]
    return toCourseJudgment(checks, `生成 ${bullets.length} 枚光弹，得分事件 ${scores.length} 次。`,
      '开火链路打通：空格生成光弹，命中敌机加分。',
      '开火还没有完成：检查开火判断里是否生成了光弹。')
  }

  if (step === 1) {
    const trace = await runG3Project(bytes, {
      frames: 480,
      drive: skilledDriver(),
      stopWhen: (live) => Number(live.finalVars['游戏结束']) === 1,
    })
    const over = firstGameOver(trace)
    const win = over && broadcastsOf(trace, '胜利').length > 0
    const after = over ? createdAfter(trace, '敌机', over.frame) : []
    const leftovers = trace.finalTargets.filter((target) => target.name === '敌机' && target.clone)
    const say = saysOf(trace, '字幕员').some((event) => event.text.includes('胜利'))
    const checks = [
      check('run', 'stage', '程序跑起来', trace.endReason !== 'error', trace.error ?? `驾驶飞船 ${trace.frames} 帧`),
      check('score', 'task', '击落五架敌机', Number(trace.finalVars['得分']) >= 5, `结束时得分 ${fmt(trace.finalVars['得分'])}`),
      check('over', 'knowledge', '结束状态被设置', Boolean(over), over ? `第 ${over.frame} 帧设置游戏结束` : '整局没有进入结束状态'),
      check('win', 'task', '广播胜利并显示文字', Boolean(win) && say,
        win ? '胜利广播已发出' : '没有观察到“胜利”广播'),
      check('stop', 'knowledge', '结束后不再生成敌机', Boolean(over) && after.length === 0,
        after.length === 0 ? '结束后没有新的敌机生成' : `结束后又生成了 ${after.length} 架敌机`),
      check('clean', 'stage', '场上不留敌机分身', leftovers.length === 0, `结束时敌机分身 ${leftovers.length} 个`),
    ]
    return toCourseJudgment(checks, `得分 ${fmt(trace.finalVars['得分'])}，第 ${over?.frame ?? '—'} 帧结束。`,
      '胜利链路完整：五次命中、广播胜利、清理分身。',
      '胜利还没有正确触发：检查得分阈值、结束状态和广播。')
  }

  if (step === 2) {
    const trace = await runG3Project(bytes, {
      frames: 480,
      drive: () => ({ keys: {} }),
      stopWhen: (live) => Number(live.finalVars['游戏结束']) === 1,
    })
    const over = firstGameOver(trace)
    const lose = over && broadcastsOf(trace, '失败').length > 0
    const after = over ? createdAfter(trace, '敌机', over.frame) : []
    const say = saysOf(trace, '字幕员').some((event) => event.text.includes('失败'))
    const checks = [
      check('run', 'stage', '程序跑起来', trace.endReason !== 'error', trace.error ?? `不出手，观察 ${trace.frames} 帧`),
      check('life', 'task', '生命被敌机耗尽', Number(trace.finalVars['生命']) < 1, `结束时生命 ${fmt(trace.finalVars['生命'])}`),
      check('over', 'knowledge', '结束状态被设置', Boolean(over), over ? `第 ${over.frame} 帧设置游戏结束` : '生命耗尽后没有进入结束状态'),
      check('lose', 'task', '广播失败并显示文字', Boolean(lose) && say,
        lose ? '失败广播已发出' : '没有观察到“失败”广播'),
      check('stop', 'knowledge', '结束后不再生成敌机', Boolean(over) && after.length === 0,
        after.length === 0 ? '结束后没有新的敌机生成' : `结束后又生成了 ${after.length} 架敌机`),
    ]
    return toCourseJudgment(checks, `生命 ${fmt(trace.finalVars['生命'])}，第 ${over?.frame ?? '—'} 帧结束。`,
      '失败链路完整：生命耗尽、广播失败、停止生成。',
      '失败还没有正确触发：检查生命条件和失败广播。')
  }

  let restartFrame = -1
  const trace = await runG3Project(bytes, {
    frames: 600,
    drive: restartDriver(),
    stopWhen: (live) => {
      if (restartFrame < 0) {
        const lost = varsOf(live, '游戏结束').find((event) => Number(event.value) === 1)
        const reset = lost && varsOf(live, '游戏结束').find((event) => event.frame > lost.frame && Number(event.value) === 0)
        if (reset) restartFrame = reset.frame
      }
      return restartFrame >= 0 && live.frames > restartFrame + 60 &&
        createdAfter(live, '敌机', restartFrame).length > 0
    },
  })
  const loss = firstGameOver(trace)
  const reset = loss ? varsOf(trace, '游戏结束').find((event) => event.frame > loss.frame && Number(event.value) === 0) : undefined
  const restarted = reset !== undefined
  const restartedAt = reset?.frame ?? -1
  const scoreReset = restarted && varsOf(trace, '得分').some((event) => event.frame >= restartedAt && Number(event.value) === 0)
  const lifeReset = restarted && varsOf(trace, '生命').some((event) => event.frame >= restartedAt && Number(event.value) === 3)
  const reopened = restarted && broadcastsOf(trace, '开始游戏').some((event) => event.frame >= restartedAt)
  const respawn = restarted && createdAfter(trace, '敌机', restartedAt).length > 0
  const stays = restarted && !varsOf(trace, '游戏结束').some((event) => event.frame > restartedAt && Number(event.value) === 1)
  const checks = [
    check('run', 'stage', '程序跑起来', trace.endReason !== 'error', trace.error ?? `失败后按一次 R，观察 ${trace.frames} 帧`),
    check('loss', 'stage', '先真实失败一局', Boolean(loss) && broadcastsOf(trace, '失败').length > 0,
      loss ? `第 ${loss.frame} 帧失败` : '没有观察到失败'),
    check('reset', 'task', '按 R 复位全部变量', scoreReset && lifeReset,
      `得分复位 ${scoreReset ? '是' : '否'}，生命复位 ${lifeReset ? '是' : '否'}`),
    check('over', 'knowledge', '结束状态回到 0', restarted, restarted ? `第 ${restartedAt} 帧游戏结束变回 0` : '没有观察到游戏结束复原'),
    check('broadcast', 'task', '重新广播开始游戏', reopened, reopened ? '开始游戏已重新广播' : '重新开始后没有广播开始游戏'),
    check('respawn', 'knowledge', '敌机重新出现', respawn, respawn ? '重启后出现新的敌机' : '重启后没有生成敌机'),
    check('stable', 'stage', '重启后不会立刻再输', stays, stays ? '重启 60 帧内没有再次结束' : '重启后很快又进入结束状态'),
  ]
  return toCourseJudgment(checks, `失败于第 ${loss?.frame ?? '—'} 帧，重启于第 ${restartedAt > 0 ? restartedAt : '—'} 帧。`,
    '重新挑战链路完整：复位、广播、敌机重生。',
    '重新挑战还没修好：对照绿旗脚本，把漏掉的复位和广播补齐。')
}

export function DefenseCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={course} owner={owner} host={host} judge={judge} />
}
