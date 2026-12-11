import {
  evaluateG2U1L04, evaluateG2U1L05, evaluateG2U1L06,
  g2u1L04, g2u1L05, g2u1L06, L04_ARRIVAL, L04_CAT_START, L05_BIRD_LINE, L06_CAT_LINE,
  observedPrediction, type G2Lesson, type G2Observations,
} from '@/content/curriculum/g2-u1-scratch-lessons'
import {
  beatSummary, evaluateG2U2L01, evaluateG2U2L02, evaluateG2U2L03, evaluateG2U2L05, filmSummary, flightSummary,
  g2u2L01, g2u2L02, g2u2L03, g2u2L04, g2u2L05, g2u2L06,
  L07_CAT_LINE, L07_TOO_FAST_MS, L07_VISIBLE_MS, L08_OWL_LINE, L09_CAT_LINE, L10_FLY_LINE,
  L11_FOX_LINE, L11_RABBIT_LINE, L12_BYE, L12_FILM_MAX_MS, L12_FILM_MIN_MS, L12_HELLO, L12_SCENES,
  syncSummary,
} from '@/content/curriculum/g2-u2-scratch-lessons'
import { g2u3L01, U3_BOAT_START_X } from '@/content/curriculum/g2-u3-scratch-lessons'
import { g2Activity, g2Prediction, type LegacyG2Course } from './legacy-g2-activities'
import { observeLegacyG2 } from './legacy-g2-runtime'
import type { LiveStopVerdict } from './live-stop-evidence'
import type { CourseJudgment } from './scratch-course-editor'

type LegacyRun = Awaited<ReturnType<typeof observeLegacyG2>>

const incompleteRun: CourseJudgment = {
  passed: false,
  detail: '这次检查到了运行时限。请检查循环和等待时间，再检查任务。',
}

function judgeLesson(
  lesson: G2Lesson,
  evaluate: (run: LegacyRun, step: number, observed: boolean, live?: LiveStopVerdict) => CourseJudgment,
  // G2-U2-L02 v2.1：可选的重跑观测停止条件（见 observeLegacyG2 的 stopWhen）。
  stopWhen?: (obs: G2Observations) => boolean,
): LegacyG2Course['judge'] {
  return async (bytes, step, observed, live) => {
    const run = await observeLegacyG2(bytes, lesson.id, step, stopWhen)
    // The film can reach the cap after its ending, with evidence of loops still running.
    if (run.reachedFrameCap && lesson !== g2u2L06) return incompleteRun
    return evaluate(run, step, observed, live)
  }
}

function debugJudgment({ observed, defect, fixed, detail, reproduce, repair }: {
  observed: boolean
  defect: boolean
  fixed: boolean
  detail: string
  reproduce: string
  repair: string
}): CourseJudgment {
  // The editor saves a newly observed defect even when this check does not advance.
  if (observed && fixed) return { passed: true, detail }
  return {
    passed: false,
    observed: defect,
    detail: detail + (observed || defect ? repair : reproduce),
  }
}

function hasNewLine(line: string | undefined, starter: string): boolean {
  const text = line?.trim()
  return !!text && text !== starter
}

function seconds(ms: number): string {
  return `${Number((ms / 1000).toFixed(3))} 秒`
}

export const legacyG2Courses = {
  'G2-U1-L04': {
    badge: '运动小达人',
    activities: [
      g2Prediction(g2u1L04, '先猜小橘猫会朝哪边走。保留原来的方向，点绿旗看它停在哪里。', [
        '从小橘猫的绿旗脚本找出起点 x。',
        '比较“面向 -90 方向”和“移动 100 步”，想想哪块积木决定朝哪边走。',
        '点绿旗后，看看小橘猫停在起点左边还是右边，再检查任务。',
      ]),
      g2Activity(g2u1L04.tasks[0], '让小橘猫从 x -100、y -70 出发，停在小鱼区。小鱼区的 x 是 100～170，y 是 -90～-50。', [
        '小鱼在小橘猫的右边。',
        '在小橘猫的绿旗脚本里，把“面向”的方向改成 90，再调移动步数。',
        '从 x -100 向右走 240 步会到 x 140。保持 y -70，再点绿旗试试。',
      ]),
      g2Activity(g2u1L04.tasks[1], '点一下风车，让它累计右转 90 度。', [
        '四分之一圈是 90 度。',
        '选中风车，看看点击脚本中每次右转几度、一共重复几次。',
        '试试重复 3 次，每次右转 30 度。也可以搭配出别的 90 度。',
      ]),
      g2Activity(g2u1L04.tasks[2], '对比小橘猫朝左走和朝右走的结果。让绿旗运行时它朝小鱼的方向走。', [
        '把小橘猫最后的 x 和起点 -100 比一比。',
        '如果还没记录过向左走，先把“面向”改成 -90，检查一次。',
        '把方向改回 90，再检查小橘猫的 x 有没有变大。',
      ]),
      g2Activity(g2u1L04.tasks[3], '让小橘猫走到小鱼区并说一句新台词。点一下风车，让它转满一圈庆祝。', [
        '小橘猫要停在小鱼区。给它写一句到达时说的话。',
        '一整圈是 360 度。用重复次数乘每次右转的度数。',
        '试试风车重复 12 次，每次右转 30 度。点绿旗看小橘猫，再点风车。',
      ]),
    ],
    judge: judgeLesson(g2u1L04, ({ observations }, step, observed) => {
      const checks = evaluateG2U1L04(observations)
      const cat = observations.flagRuns[0]?.positions?.['小橘猫']
      const movedLeft = !!cat && cat.x < L04_CAT_START.x
      const movedRight = !!cat && cat.x > L04_CAT_START.x
      const catPosition = cat ? `点绿旗后，小橘猫停在 x ${cat.x}、y ${cat.y}。` : '这次没有记录到小橘猫的落点。'
      const turns = observations.clickTurns['风车'] ?? []
      const wheelTurn = turns.length ? `点一次风车，它转了 ${turns[0]} 度。` : '这次没有记录到风车转动。'
      switch (step) {
        case 0: {
          const answer = observedPrediction(g2u1L04.id, observations)
          return {
            passed: answer !== null,
            observed: movedLeft,
            detail: answer ? `小橘猫从 x -100 ${answer}。${catPosition}` : `${catPosition}请检查小橘猫绿旗脚本里的方向和步数。`,
          }
        }
        case 1:
          return { passed: checks.practiceA, detail: catPosition + (checks.practiceA ? '小橘猫到了小鱼区。' : '请调好方向和步数，让它停进小鱼区。') }
        case 2:
          return { passed: checks.practiceB, detail: wheelTurn + (checks.practiceB ? '正好是四分之一圈。' : '请调整重复次数或右转角度，让它转 90 度。') }
        case 3:
          return debugJudgment({
            observed, defect: movedLeft, fixed: movedRight, detail: catPosition,
            reproduce: '请先把方向设为 -90，检查一次向左走的结果。',
            repair: '把“面向”设为 90，再检查小橘猫是否从起点向右走。',
          })
        default: {
          const passed = checks.create && hasNewLine(observations.lastSaid['小橘猫'], L04_ARRIVAL)
          return {
            passed,
            detail: catPosition + wheelTurn + (passed ? '小橘猫到达小鱼区，说出了你的新台词。' : '请让小橘猫到达小鱼区并说出新台词，同时让风车转 360 度。'),
          }
        }
      }
    }),
  },
  'G2-U1-L05': {
    badge: '广播小导演',
    activities: [
      g2Prediction(g2u1L05, '先猜小鸟会不会说话。点绿旗重置舞台，再点小橘猫，听完开场白后观察小鸟。', [
        '看看小橘猫说完话后会广播哪条消息。',
        '选中小鸟，找“当接收到”积木。',
        '把小鸟在等的消息和小橘猫发出的消息比一比。',
      ]),
      g2Activity(g2u1L05.tasks[0], '让小橘猫说完开场白后广播“开场”。舞台收到消息后换成“灯光舞台”。', [
        '选中舞台，找它的“当接收到 开场”脚本。',
        '在这个脚本里把要换的背景设为“灯光舞台”。',
        '点绿旗让幕布出现，再点小橘猫。观察灯光舞台是不是在开场白之后出现。',
      ]),
      g2Activity(g2u1L05.tasks[1], '让小白兔收到“开场”后走到舞台中间，x 在 -40～40。', [
        '绿旗会把小白兔送回右边后台。',
        '选中小白兔，改它收到“开场”后“移到”积木中的 x。',
        '试试 x 0。点绿旗，再点小橘猫，看小白兔最后站在哪里。',
      ]),
      g2Activity(g2u1L05.tasks[2], '对比小鸟安静和开口的两次开场。修好小鸟听的消息，让它收到“开场”就说话。', [
        '看小橘猫发出“开场”后，小鸟有没有说话。',
        '如果还没记录过小鸟不响应的样子，先让它等“谢幕”，检查一次。',
        '把小鸟的“当接收到”改成“开场”。点小橘猫，再检查小鸟是否开口。',
      ]),
      g2Activity(g2u1L05.tasks[3], '编一句小鸟的新欢迎词。一次“开场”广播让舞台亮灯、小白兔站到中间、小鸟说出新欢迎词。', [
        '给小鸟写一句自己的欢迎词，放进收到“开场”的脚本。',
        '保留舞台的灯光背景和小白兔到中间的动作。',
        '点绿旗，再点小橘猫。等主持人说完，看看三个对象有没有按你的安排响应。',
      ]),
    ],
    judge: judgeLesson(g2u1L05, ({ observations, openingDelayMs }, step, observed) => {
      const opening = observations.broadcastRuns.find(run => run.message === '开场')
      if (!opening) return { passed: false, detail: '点小橘猫后没有记录到“开场”广播。请检查它的点击脚本。' }
      if (openingDelayMs === null) {
        return { passed: false, detail: '没有记录到小橘猫说完开场白后才广播。请把“广播 开场”接在“说……持续……秒”后面。' }
      }
      const checks = evaluateG2U1L05(observations)
      const birdSpoke = opening.speakers.includes('小鸟')
      const bird = birdSpoke ? '收到“开场”后，小鸟说话了。' : '广播“开场”后，小鸟没有说话。'
      const rabbitX = opening.positions['小白兔']?.x
      const rabbit = rabbitX === undefined ? '没有记录到小白兔的位置。' : `小白兔停在 x ${rabbitX}。`
      switch (step) {
        case 0:
          return { passed: true, observed: !birdSpoke, detail: `小橘猫开口 ${seconds(openingDelayMs)} 后发出“开场”。${bird}` }
        case 1:
          return { passed: checks.practiceA, detail: `广播后，背景是“${opening.backdrop}”。${checks.practiceA ? '舞台亮灯了。' : '请让舞台收到“开场”时换成“灯光舞台”。'}` }
        case 2:
          return { passed: checks.practiceB, detail: rabbit + (checks.practiceB ? '它到了舞台中间。' : '请让它收到“开场”时移到 x -40～40。') }
        case 3:
          return debugJudgment({
            observed, defect: !birdSpoke, fixed: birdSpoke, detail: bird,
            reproduce: '请先让小鸟接收“谢幕”，检查一次它不响应“开场”的现象。',
            repair: '请让小鸟接收“开场”，再检查它有没有开口。',
          })
        default: {
          const passed = checks.create && hasNewLine(observations.lastSaid['小鸟'], L05_BIRD_LINE)
          return {
            passed,
            detail: `广播后，背景是“${opening.backdrop}”。${rabbit}${bird}${passed ? '小鸟说出了你的新欢迎词。' : '请让背景亮灯、小白兔站到中间，小鸟说出新欢迎词。'}`,
          }
        }
      }
    }),
  },
  'G2-U1-L06': {
    badge: '生日贺卡设计师',
    activities: [
      g2Prediction(g2u1L06, '先猜气球会不会抢话。保持原来的等待时间，点绿旗看两句话出现的先后。', [
        '找到小橘猫的祝福，看看它说几秒。',
        '选中气球，看看它在说话前等待了几秒。',
        '点绿旗时留意气球开口的那一刻，小橘猫的话还在舞台上吗？',
      ]),
      g2Activity(g2u1L06.tasks[0], '点蛋糕后先点亮蜡烛，再播放生日歌。', [
        '蛋糕有“蜡烛熄灭”和“蜡烛点亮”两个造型。',
        '在蛋糕的点击脚本里找“换成……造型”和播放声音积木。',
        '让蛋糕先换成“蜡烛点亮”，再播放“生日歌”。点绿旗重置后试点蛋糕。',
      ]),
      g2Activity(g2u1L06.tasks[1], '让气球从 y -90 出发，最后停在彩带的高度 y -40～-20。', [
        '气球要往上飘，y 要变大。',
        '总共升高的步数是重复次数乘每次增加的 y。',
        '试试每次增加 10，重复 6 次。气球会停在 y -30。',
      ]),
      g2Activity(g2u1L06.tasks[2], '看过气球抢话后，改好说话顺序。让小橘猫说完，气球才开口。', [
        '看看气球开口时，小橘猫的祝福是否还显示着。',
        '如果还没记录过抢话，先把气球说话前的等待设为 0，检查一次。',
        '试试让气球等 2 秒或更久，再点绿旗听两句祝福。',
      ]),
      g2Activity(g2u1L06.tasks[3], '写一句生日祝福。小橘猫先说，气球后说并飘到彩带上。点蛋糕时，蜡烛亮着唱生日歌。', [
        '选中小橘猫，改绿旗脚本里说出的祝福。',
        '检查气球的等待、重复次数和每次增加的 y。',
        '点绿旗听完两句祝福，看气球停在哪里。再点蛋糕，检查声音响起时的蜡烛。',
      ]),
    ],
    judge: judgeLesson(g2u1L06, ({ observations }, step, observed) => {
      const checks = evaluateG2U1L06(observations)
      const run = observations.speechRuns.find(r => r.speakers.includes('小橘猫') && r.speakers.includes('气球'))
      const overlap = !!run && run.overlaps > 0
      const tookTurns = !!run && run.overlaps === 0 && run.speakers.indexOf('小橘猫') < run.speakers.indexOf('气球')
      const speech = run ? `说话顺序是${run.speakers.join('、')}，抢话 ${run.overlaps} 次。` : '还没有记录到小橘猫和气球都开口。'
      const balloonY = observations.speechRuns[0]?.positions['气球']?.y
      const balloon = balloonY === undefined ? '没有记录到气球的位置。' : `气球停在 y ${balloonY}。`
      const song = observations.soundCostumes.find(s => s.target === '蛋糕' && s.sound === '生日歌')
      const cake = checks.practiceA ? '蜡烛点亮时，生日歌响了。' : song ? `生日歌响起时，蛋糕是“${song.costume}”造型。` : '点蛋糕后没有记录到生日歌。'
      switch (step) {
        case 0:
          return { passed: observedPrediction(g2u1L06.id, observations) !== null, observed: overlap, detail: speech }
        case 1:
          return { passed: checks.practiceA, detail: cake + (checks.practiceA ? '' : '请让蛋糕先点亮蜡烛，再播放生日歌。') }
        case 2:
          return { passed: checks.practiceB, detail: balloon + (checks.practiceB ? '气球到彩带了。' : '请调整重复次数和 y 的增量，让气球停到彩带上。') }
        case 3:
          return debugJudgment({
            observed, defect: overlap, fixed: tookTurns, detail: speech,
            reproduce: '请先让气球等待 0 秒，检查一次抢话。',
            repair: '请调整气球说话前的等待，让小橘猫先说完。',
          })
        default: {
          const passed = checks.create && hasNewLine(observations.lastSaid['小橘猫'], L06_CAT_LINE)
          return {
            passed,
            detail: speech + balloon + cake + (passed ? '小橘猫说出了你的新祝福。' : '请检查新祝福、轮流说话、彩带和点亮蜡烛后的生日歌。'),
          }
        }
      }
    }),
  },
  'G2-U2-L01': {
    badge: '走路动画师',
    activities: [
      g2Prediction(g2u2L01, '先猜不等待时能不能看清脚步。点绿旗，对比小橘猫换动作和小鸟扇翅膀的速度。', [
        '小橘猫有四个走路造型，每个造型是一帧。',
        '在小橘猫的循环里找到“下一个造型”后面的等待。',
        '保留 0 秒等待，点绿旗，再看腿的变化。',
      ]),
      g2Activity(g2u2L01.tasks[0], '让小橘猫至少换 4 帧，最后停在“走路1”。', [
        '小橘猫从“走路1”开始。',
        '每做一次“下一个造型”就往前换一帧，第四帧后回到第一帧。',
        '试试重复 4 次或 8 次，绿旗后看看停在第几帧。',
      ]),
      g2Activity(g2u2L01.tasks[1], '让小橘猫沿小路走到 x 100～170 的小屋门口。', [
        '小橘猫从 x -160 出发，需要向右走 260～330 步。',
        '用重复次数乘每次移动的步数，算出走了多远。',
        '试试重复 12 次，每次走 25 步，最后会到 x 140。',
      ]),
      g2Activity(g2u2L01.tasks[2], '看过脚步换得太快的样子后，调整等待，让每帧平均至少停 0.15 秒。', [
        '比较小橘猫和小鸟换造型的速度。',
        '如果还没检查过脚步太快的样子，先把小橘猫循环中的等待改成 0 秒，检查一次。',
        '试试把小橘猫的等待改成 0.2 秒，再点绿旗看看。',
      ]),
      g2Activity(g2u2L01.tasks[3], '让小橘猫一步步走到门口，脚步看得清，停在“走路1”，并说出你写的新台词。', [
        '保留看得清的帧间等待，再检查最后的 x 和造型。',
        '可以把造型完整循环和走到门口合起来，比如重复 12 次、每次走 25 步。',
        '改循环后面的台词。点绿旗，看它走完再听它说话。',
      ]),
    ],
    judge: judgeLesson(g2u2L01, ({ observations }, step, observed) => {
      const checks = evaluateG2U2L01(observations)
      const run = observations.frameRuns[0]
      const frames = run?.frames['小橘猫']
      const avgMs = frames?.avgMs ?? null
      const timing = avgMs === null ? '还没有足够的换帧记录来计算间隔。' : `小橘猫平均每帧停 ${seconds(avgMs)}。`
      const frameDetail = frames ? `小橘猫换了 ${frames.count} 帧，最后是“${frames.end}”。` : '没有记录到小橘猫的换帧。'
      const x = run?.positions['小橘猫']?.x
      const position = x === undefined ? '没有记录到小橘猫的落点。' : `小橘猫停在 x ${x}。`
      const tooFast = avgMs !== null && avgMs < L07_TOO_FAST_MS
      const visible = avgMs !== null && avgMs >= L07_VISIBLE_MS
      switch (step) {
        case 0: {
          const answer = observedPrediction(g2u2L01.id, observations)
          return { passed: answer !== null, observed: tooFast, detail: timing + (answer ? `脚步${answer}。` : '请用原来的 0 秒等待试一遍。') }
        }
        case 1:
          return { passed: checks.practiceA, detail: frameDetail + (checks.practiceA ? '小橘猫走完了完整的步伐。' : '请让它至少换 4 帧，最后回到“走路1”。') }
        case 2:
          return { passed: checks.practiceB, detail: position + (checks.practiceB ? '它到了门口。' : '请让它停在 x 100～170。') }
        case 3:
          return debugJudgment({
            observed, defect: tooFast, fixed: visible, detail: timing,
            reproduce: '请先把循环中的等待设为 0 秒，检查一次换帧太快的样子。',
            repair: '请把每帧的平均间隔调到至少 0.15 秒。',
          })
        default: {
          const passed = checks.create && hasNewLine(observations.lastSaid['小橘猫'], L07_CAT_LINE)
          return {
            passed,
            detail: frameDetail + position + timing + (passed ? '小橘猫说出了你的新台词。' : '请检查完整步伐、门口位置、换帧速度和新台词。'),
          }
        }
      }
    }),
  },
  'G2-U2-L02': {
    badge: '昼夜导演',
    activities: [
      g2Prediction(g2u2L02, '先猜昼夜会一直换还是换 1 次就停。点绿旗，看舞台换背景。', [
        '舞台的“重复执行”没有填次数。',
        '“下一个背景”每次把背景换成下一个。',
        '点绿旗后留意背景换了几次、停没停，再检查任务。',
      ]),
      g2Activity(g2u2L02.tasks[0], '让白天和黑夜都长一点：把舞台循环里的等待改成 3 或更大，点绿旗看够 2 次切换，再按红色停止按钮。', [
        '等待 1 秒时，一天一夜只有 2 秒。',
        '选中舞台，在循环里把“等待”改成 3。',
        '点绿旗，看够 2 次切换、每段约 3 秒，再按红色停止按钮。',
      ]),
      g2Activity(g2u2L02.tasks[1], '让小橘猫在白天开口：把它的“当背景换成”改成白天，再改它的话。', [
        '小橘猫现在听的是“夜晚”，所以只在天黑时说话。',
        '选中小橘猫，把“当背景换成”改成“白天”。',
        '把它的台词改成早安的话。点绿旗，等背景换成白天再听。',
      ]),
      g2Activity(g2u2L02.tasks[2], '看过猫头鹰白天叫，再修好它：把它的“当背景换成”改成夜晚。', [
        '看看猫头鹰开口时，舞台的背景是白天还是夜晚。',
        '如果还没记录过它白天叫，先保持原来的“白天”检查一次。',
        '把猫头鹰的“当背景换成”改成“夜晚”，再点绿旗。',
      ]),
      g2Activity(g2u2L02.tasks[3], '给猫头鹰换一句夜里的话：每段至少 3 秒，猫头鹰只在夜晚叫、小橘猫在白天开口。', [
        '保留舞台 3 秒的等待和猫头鹰“当背景换成夜晚”。',
        '给猫头鹰写一句夜里的话（1～20 字）。',
        '点绿旗，等猫头鹰在夜晚开口、小橘猫在白天开口。',
      ]),
    ],
    judge: judgeLesson(g2u2L02, ({ observations }, step, observed, live) => {
      const checks = evaluateG2U2L02(observations)
      const cycle = observations.cycleRuns[0]
      const owlSpoke = (backdrop: string) => !!cycle?.speech.some(s => s.target === '猫头鹰' && s.backdrop === backdrop)
      const owlOnDay = owlSpoke('白天')
      const owlOnlyAtNight = owlSpoke('夜晚') && !owlOnDay
      const catOnDay = !!cycle?.speech.some(s => s.target === '小橘猫' && s.backdrop === '白天')
      const switches = cycle?.switches ?? 0
      const cycleDetail = `这次运行换了 ${switches} 次背景。`
      switch (step) {
        case 0: {
          const answer = observedPrediction(g2u2L02.id, observations)
          return {
            passed: answer !== null,
            observed: owlOnDay,
            detail: answer ? `昼夜${answer}。${cycleDetail}` : `${cycleDetail}请用原来的永远循环再试一遍。`,
          }
        }
        case 1: {
          // v2.1：practiceA 只认 live 快照——同一次现场运行满足 longPhases
          // 后按停止。无头重跑的 practiceA（evaluateG2U2L02）不再作证。
          const verdict = live ?? { passed: false, reason: 'not-pressed', switches: 0, avgMs: null } as const
          if (verdict.passed) {
            return {
              passed: true,
              detail: `这次运行换了 ${verdict.switches} 次背景，平均每段 ${seconds(verdict.avgMs ?? 0)}，按红色停止按钮后全部脚本停下。`,
            }
          }
          switch (verdict.reason) {
            case 'old-host':
              return { passed: false, detail: '当前编辑器版本不会记录按停止（请等宿主更新后重试）。' }
            case 'stale-run':
              return { passed: false, detail: '按停止后又点了绿旗，之前的按停止已经作废。请在这次运行里看够 2 次切换后再按停止。' }
            case 'stale-work':
              return { passed: false, detail: '按停止后作品又改了。请用现在的作品重新运行、看够 2 次切换后再按停止。' }
            case 'run-invalidated':
              // OPS-090 HOLD 整改 1：运行中改了作品或重新载入/导入了作品，
              // 这轮的按停止证据已失效——必须重新点绿旗跑一遍。
              return { passed: false, detail: '运行中改了作品或重新载入了作品，这轮的按停止证据已失效。请重新点绿旗跑一遍、看够 2 次切换后再按停止。' }
            case 'stale-session':
              return { passed: false, detail: '编辑器重新加载了，之前的按停止已经作废。请重新运行、看够 2 次切换后再按停止。' }
            case 'too-early': {
              const behavior = verdict.switches < 2
                ? `这次运行只换了 ${verdict.switches} 次背景（需要至少 2 次）。`
                : `每段平均只有 ${seconds(verdict.avgMs ?? 0)}，不到约 3 秒。`
              return { passed: false, detail: `按停止太早了：${behavior}请等够 2 次切换、每段约 3 秒后再按停止。` }
            }
            default:
              return { passed: false, detail: '这次还没有按红色停止按钮。先点绿旗看够 2 次切换，再按停止。' }
          }
        }
        case 2:
          return { passed: checks.practiceB, detail: (catOnDay ? '背景换成白天时，小橘猫开口了。' : '背景换成白天时，小橘猫没有开口。') + (checks.practiceB ? '' : '请让小橘猫听“白天”，再改它的台词。') }
        case 3:
          return debugJudgment({
            observed, defect: owlOnDay, fixed: owlOnlyAtNight, detail: owlOnDay ? '猫头鹰在白天开口了。' : '猫头鹰没有在白天开口。',
            reproduce: '请先让猫头鹰听“白天”，检查一次它大白天就叫的现象。',
            repair: '请让猫头鹰听“夜晚”，再检查它是不是只在天黑时开口。',
          })
        default: {
          const passed = checks.create && hasNewLine(observations.lastSaid['猫头鹰'], L08_OWL_LINE)
          return {
            passed,
            detail: cycleDetail + (owlOnlyAtNight ? '猫头鹰只在夜晚叫。' : '猫头鹰还会在白天叫。') + (catOnDay ? '小橘猫在白天开口了。' : '小橘猫还没有在白天开口。') + (passed ? '猫头鹰说出了你的新夜话。' : '请检查每段时长、猫头鹰只在夜晚叫、小橘猫在白天开口和新夜话。'),
          }
        }
      }
    }, (obs) => (obs.cycleRuns.at(-1)?.switches ?? 0) >= 3),
  },
  'G2-U2-L03': {
    badge: '节奏编曲师',
    activities: [
      g2Prediction(g2u2L03, '先猜小鼓一共会敲几下“咚”。点绿旗，数一数，重音另算。', [
        '在小鼓脚本里找套在一起的两个“重复执行”。',
        '里层的重复次数决定每小节有几下“咚”。',
        '原来的里层重复 4 次，外层重复 2 次。点绿旗，听一听你数得对不对。',
      ]),
      g2Activity(g2u2L03.tasks[0], '让小鼓正好打 4 小节。每小节最后有一下重音。', [
        '每听见一次重音，就结束一小节。',
        '选中小鼓，找到最外面包着整小节的重复积木。',
        '把外层重复次数改成 4，点绿旗数重音。',
      ]),
      g2Activity(g2u2L03.tasks[1], '调两个等待，让“咚”之间和重音之后的平均拍间隔相差不超过 0.06 秒。', [
        '从一拍开始到下一拍开始，隔了多久？听听重音后的那一拍。',
        '用“播放声音等待播完”时，间隔包含声音本身和后面的等待。“咚”长 0.18 秒，“嗒”长 0.06 秒，“啪”长 0.08 秒。',
        '试试“咚”后等 0.4 秒，重音后等 0.5 秒。也可以把两种声音都改用“播放声音”，再用相同的等待。',
      ]),
      g2Activity(g2u2L03.tasks[2], '先听出每小节 5 拍，再用里层循环把每小节改成 4 拍。至少播放两小节来检查。', [
        '每小节有几下“咚”？重音也算一拍。',
        '如果还没记录过 5 拍，先把里层设成 4 次，检查一次。',
        '把里层改成 3 次，留下最后一拍重音，就成了“咚、咚、咚、嗒”。',
      ]),
      g2Activity(g2u2L03.tasks[3], '编一段 4 小节的表演，每小节 4 拍，拍子均匀，重音用“啪”。给小橘猫写一句新开场白。', [
        '保留外层 4 次、里层 3 次，把小鼓的重音改成“啪”。',
        '“啪”也比“咚”短。用“播放声音等待播完”时，试试“咚”后等 0.4 秒，“啪”后等 0.5 秒。',
        '改小橘猫的开场白。点绿旗，检查是不是听到了四组“咚、咚、咚、啪”。',
      ]),
    ],
    judge: judgeLesson(g2u2L03, ({ observations }, step, observed) => {
      const checks = evaluateG2U2L03(observations)
      const beat = beatSummary(observations.beatRuns.find(run => run.finished))
      const fiveBeats = beat.bars >= 1 && beat.beatsPerBar.every(count => count === 5)
      const fourBeats = beat.bars >= 2 && beat.beatsPerBar.every(count => count === 4)
      const bars = beat.bars ? `小鼓打了 ${beat.bars} 小节，各小节是 ${beat.beatsPerBar.join('、')} 拍。` : '没有记录到以重音结束的小节。'
      const timing = beat.innerMs !== null && beat.gapMs !== null
        ? `小节内平均隔 ${seconds(beat.innerMs)}，重音后平均隔 ${seconds(beat.gapMs)}。`
        : '这次的拍数还不够测出两种间隔。'
      switch (step) {
        case 0: {
          const answer = observedPrediction(g2u2L03.id, observations)
          return {
            passed: answer !== null, observed: fiveBeats,
            detail: `小鼓实际敲了 ${beat.dongs} 下“咚”。${bars}${answer ? '' : '请让小鼓用原来的两层循环再打一遍。'}`,
          }
        }
        case 1:
          return { passed: checks.practiceA, detail: bars + (checks.practiceA ? '' : '请把外层重复次数调整到能打完 4 小节。') }
        case 2:
          return { passed: checks.practiceB, detail: timing + (checks.practiceB ? '两种平均间隔相差不超过 0.06 秒。' : '请播放至少两小节，并调节两个等待来对齐拍子。') }
        case 3:
          return debugJudgment({
            observed, defect: fiveBeats, fixed: fourBeats, detail: bars,
            reproduce: '请先用里层 4 次检查一次每小节 5 拍的节奏。',
            repair: '请让里层重复 3 次，加上重音一共 4 拍，并播放至少两小节。',
          })
        default: {
          const passed = checks.create && beat.beats === 16 && hasNewLine(observations.lastSaid['小橘猫'], L09_CAT_LINE)
          return {
            passed,
            detail: bars + timing + (passed ? '每小节用“啪”收尾，小橘猫说出了新开场白。' : '请检查四小节各四拍、两种间隔、“啪”重音和新开场白。'),
          }
        }
      }
    }),
  },
  'G2-U2-L04': {
    badge: '花园飞行员',
    activities: [
      g2Prediction(g2u2L04, '先猜蝴蝶能不能飞回起点圈。保留原来的次数和角度，点绿旗观察。', [
        '找出蝴蝶的循环里每次右转几度。',
        '把右转度数乘重复次数，算出总共转了多少度。',
        '用 6 × 45 和一整圈的 360 度比一比，再看蝴蝶最后停在哪里。',
      ]),
      g2Activity(g2u2L04.tasks[0], '让蝴蝶飞完一整圈或几整圈，最后离起点不超过 12 步。', [
        '移动画出一段路线，右转改变下一段的方向。',
        '每圈的累计转角是 360 度。',
        '试试重复 8 次，每次移动 40 步、右转 45 度。',
      ]),
      g2Activity(g2u2L04.tasks[1], '让蝴蝶累计右转 720 度，绕两圈后飞回起点圈。', [
        '两圈一共转 2 × 360 度。',
        '可以保留每次转的度数，再把能飞一圈的重复次数加倍。',
        '试试重复 16 次，每次右转 45 度，再看落点。',
      ]),
      g2Activity(g2u2L04.tasks[2], '对比蝴蝶转不到整圈和转满整圈的落点，让它飞回起点。', [
        '查看蝴蝶的总转角和落点。',
        '如果还没检查过没转满整圈的路线，先试重复 6 次、每次右转 45 度。',
        '修好时可以改次数或角度。试试 6 次，每次右转 60 度。',
      ]),
      g2Activity(g2u2L04.tasks[3], '飞出至少 10 段移动组成的整圈路线，回到起点圈，再让蝴蝶说一句自己的台词。', [
        '多飞几小段，每次少转一点，路线看起来会更圆。',
        '在重复积木中保留“移动”和“右转”。试试 12 次，每次移动 20 步、右转 30 度。',
        '把循环后的话改成你写的台词。点绿旗看它有没有飞回起点再开口。',
      ]),
    ],
    judge: judgeLesson(g2u2L04, ({ observations, butterflyMoves }, step, observed) => {
      const flight = flightSummary(observations.frameRuns[0])
      const closed = !!flight?.closed && butterflyMoves > 0
      const partialTurn = !!flight && butterflyMoves > 0 && flight.turn > 0 && flight.turn % 360 !== 0
      const detail = flight?.distance !== null && flight?.distance !== undefined
        ? `蝴蝶移动了 ${butterflyMoves} 段，累计转了 ${flight.turn} 度，落点离起点约 ${Number(flight.distance.toFixed(1))} 步。`
        : '没有记录到蝴蝶的落点。'
      switch (step) {
        case 0:
          return {
            passed: butterflyMoves > 0 && observedPrediction(g2u2L04.id, observations) !== null,
            observed: partialTurn,
            detail,
          }
        case 1:
          return { passed: closed, detail: detail + (closed ? '蝴蝶绕完整圈回来了。' : '请让蝴蝶边移动边转满整圈，飞回起点圈。') }
        case 2: {
          const passed = closed && flight?.turn === 720
          return { passed, detail: detail + (passed ? '蝴蝶绕两圈回来了。' : '请让蝴蝶累计右转 720 度并回到起点。') }
        }
        case 3:
          return debugJudgment({
            observed, defect: partialTurn, fixed: closed, detail,
            reproduce: '请先试 6 次、每次右转 45 度，检查一次没转满整圈的路线。',
            repair: '请调节次数或右转度数，让它飞完整圈并回到起点。',
          })
        default: {
          const passed = closed && butterflyMoves >= 10 && hasNewLine(observations.lastSaid['蝴蝶'], L10_FLY_LINE)
          return { passed, detail: detail + (passed ? '蝴蝶说出了你的新台词。' : '请让蝴蝶至少飞 10 段，转完整圈、回到起点，再说一句新台词。') }
        }
      }
    }),
  },
  'G2-U2-L05': {
    badge: '双人演出导演',
    activities: [
      g2Prediction(g2u2L05, '先猜小白兔会不会上台。点绿旗，看看“开演”后谁先开口，谁还在后台。', [
        '选中舞台，找绿旗下广播的消息。',
        '比较小狐狸和小白兔的“当接收到”积木。',
        '保留原来的消息，点绿旗等一等，看看小白兔有没有回应。',
      ]),
      g2Activity(g2u2L05.tasks[0], '用同一条“开演”广播叫两只精灵一起亮相。两句台词开始的时间相差不超过 0.15 秒。', [
        '两只精灵都要听“开演”。',
        '在小白兔的收听脚本里找上台前的等待。',
        '让小白兔收到“开演”，把等待设为 0 秒，点绿旗看它和小狐狸是否一起说话。',
      ]),
      g2Activity(g2u2L05.tasks[1], '让小白兔比小狐狸晚约 1 秒开口，时间差在 0.9～1.1 秒。', [
        '保留同一条广播，让两只精灵都收到“开演”。',
        '在小白兔收到消息之后、上台之前安排等待。',
        '把小白兔的等待调到 1 秒。点绿旗，听两句台词的先后。',
      ]),
      g2Activity(g2u2L05.tasks[2], '看过小狐狸开口、小白兔没响应的场面后，修好小白兔的收听脚本，让它也上台说话。', [
        '对一对舞台发出的消息和小白兔在听的消息。',
        '如果还没记录过小白兔没响应，先把它在听的消息改成“谢幕”，检查一次。',
        '再把小白兔改成“当接收到 开演”。点绿旗，检查两只精灵是否都开口。',
      ]),
      g2Activity(g2u2L05.tasks[3], '给小狐狸和小白兔各写一句新台词，让它们听到同一个“开演”后，按你选的时机上台说话。', [
        '保留两只精灵的“开演”收听脚本。',
        '想让小白兔一起亮相就等 0 秒，也可以让它等 0.5 秒，稍晚一点。',
        '分别改两只精灵的台词。点绿旗，确认两句新对白都出现。',
      ]),
    ],
    judge: judgeLesson(g2u2L05, ({ observations }, step, observed) => {
      const show = observations.broadcastRuns.find(run => run.message === '开演')
      if (!show) return { passed: false, detail: '点绿旗后没有记录到“开演”广播。请检查舞台的绿旗脚本。' }
      const sync = syncSummary(show)
      const gap = sync.gapMs
      const missingRabbit = sync.entered.includes('小狐狸') && !show.speakers.includes('小白兔')
      let detail = sync.entered.length ? `收到“开演”后，记录到${sync.entered.join('和')}开口。` : '“开演”后还没有记录到两只精灵的开口时刻。'
      if (gap === 0) detail = '收到“开演”后，小狐狸和小白兔同时开口。'
      if (gap !== null && gap !== 0) detail = `收到“开演”后，小白兔比小狐狸${gap > 0 ? '晚' : '早'} ${seconds(Math.abs(gap))} 开口。`
      switch (step) {
        case 0:
          return { passed: observedPrediction(g2u2L05.id, observations) !== null, observed: missingRabbit, detail }
        case 1:
          return { passed: sync.together, detail: detail + (sync.together ? '时间差在 0.15 秒内。' : '请让两只精灵都收到“开演”，并把开口时间差调到 0.15 秒内。') }
        case 2:
          return { passed: sync.late, detail: detail + (sync.late ? '' : '请让小白兔比小狐狸晚 0.9～1.1 秒开口。') }
        case 3:
          return debugJudgment({
            observed, defect: missingRabbit, fixed: gap !== null, detail,
            reproduce: '请先让小白兔听“谢幕”，检查一次小狐狸开口、小白兔没响应的场面。',
            repair: '请让小白兔听“开演”，再检查两只精灵是否都开口。',
          })
        default: {
          const checks = evaluateG2U2L05(observations)
          const passed = checks.create && hasNewLine(observations.lastSaid['小狐狸'], L11_FOX_LINE)
            && hasNewLine(observations.lastSaid['小白兔'], L11_RABBIT_LINE)
          return { passed, detail: detail + (passed ? '两只精灵都说出了新的台词。' : '请让两只精灵都收到“开演”，并各说一句新的台词。') }
        }
      }
    }),
  },
  'G2-U2-L06': {
    badge: '音乐短片导演',
    activities: [
      g2Prediction(g2u2L06, '先猜小鼓谢幕后还会不会响。点绿旗，等小橘猫说完谢幕词后再观察鼓声。', [
        '在小橘猫收到“结尾”的脚本中找到“停止”积木。',
        '找找小鼓在什么脚本里一直敲鼓。',
        '保留“停止 这个脚本”，等到谢幕后听听鼓还响不响，再检查任务。',
      ]),
      g2Activity(g2u2L06.tasks[0], '让小橘猫的舞步踩上小鼓的拍子。中段至少有 6 帧和 6 拍，换帧和鼓点的时间相差不超过 0.1 秒。', [
        '找出小橘猫和小鼓各自收到“中段”的脚本。',
        '小鼓用“播放声音”开始敲鼓，两个循环里的等待决定了舞步和鼓点的快慢。',
        '试试小橘猫换造型后等 0.5 秒，小鼓敲一下也等 0.5 秒。',
      ]),
      g2Activity(g2u2L06.tasks[1], '让舞台依次广播“开头”“中段”“结尾”。从“开头”到“结尾”安排 30～60 秒。', [
        '两个等待都在舞台的绿旗脚本里。',
        '第一个等待是开头的时长，第二个等待是中段的时长。',
        '试试开头等 5 秒，中段等 35 秒。两段加起来是 40 秒。',
      ]),
      g2Activity(g2u2L06.tasks[2], '看过谢幕后还有动作或鼓声的场面，再让小橘猫结束所有脚本。', [
        '想一想，“停止 这个脚本”会停止小鼓自己的循环吗？',
        '如果还没记录过谢幕后继续播放的现象，先用“停止 这个脚本”检查一次。',
        '在小橘猫收到“结尾”的脚本里改成“停止 全部脚本”，再完整播放一遍。',
      ]),
      g2Activity(g2u2L06.tasks[3], '给短片写新的开场白和谢幕词。三幕顺序播放，中段舞步踩上鼓点，30～60 秒到“结尾”，谢幕后全部停止。', [
        '选中小橘猫，分别改“开头”和“结尾”脚本中的两句台词。',
        '保留舞台的两个等待和猫、鼓同步的节拍。',
        '完整播放，等谢幕词说完，确认舞步和鼓声都停下。检查通过后保存作品。',
      ]),
    ],
    judge: judgeLesson(g2u2L06, ({ observations, reachedFrameCap }, step, observed) => {
      const run = observations.filmRuns[0]
      const film = filmSummary(run)
      const endAt = run?.broadcasts.find(broadcast => broadcast.message === '结尾')?.t
      const endingStop = !!run?.stop && endAt !== undefined && run.stop.t >= endAt
      const defect = endingStop && film.stop === 'this script' && film.keptRunning
      const stopped = endingStop && film.stoppedAll
      if (reachedFrameCap && !defect) return incompleteRun

      const allScenes = L12_SCENES.every((scene, index) => film.scenes[index] === scene)
      const duration = film.totalMs
      const rightLength = duration !== null && duration >= L12_FILM_MIN_MS && duration <= L12_FILM_MAX_MS
      const sceneDetail = `从“中段”开始换了 ${film.frames} 帧、敲了 ${film.beats} 拍，其中 ${film.onBeat} 帧踩上鼓点。`
      const lengthDetail = duration === null ? '没有测到“开头”到“结尾”的时长。' : `从“开头”到“结尾”经过 ${seconds(duration)}。`
      const ending = stopped ? '谢幕时停止了全部脚本。' : endingStop
        ? `谢幕执行停止积木后，记录到 ${film.tailFrames} 次延续换帧、${film.tailBeats} 次延续鼓声。`
        : '没有记录到“结尾”场景里的停止积木执行。'
      switch (step) {
        case 0: {
          const answer = observedPrediction(g2u2L06.id, observations)
          return { passed: endingStop && answer !== null, observed: defect, detail: ending }
        }
        case 1:
          return { passed: film.synced, detail: sceneDetail + (film.synced ? '舞步和鼓点同步了。' : '请对齐两个循环的节拍，让至少 6 帧和 6 拍相互配合。') }
        case 2: {
          const passed = allScenes && rightLength
          return { passed, detail: lengthDetail + (passed ? '三幕依次播出了。' : '请依次播放三幕，把时长调到 30～60 秒。') }
        }
        case 3:
          return debugJudgment({
            observed, defect, fixed: stopped, detail: ending,
            reproduce: '请先用“停止 这个脚本”完整放一次，检查谢幕后继续播放的现象。',
            repair: '请在小橘猫收到“结尾”的脚本里用“停止 全部脚本”，再播放一遍。',
          })
        default: {
          const passed = allScenes && rightLength && film.synced && stopped && film.lines.length >= 2
            && hasNewLine(film.lines[0], L12_HELLO) && hasNewLine(film.lines.at(-1), L12_BYE)
          return {
            passed,
            detail: lengthDetail + sceneDetail + ending + (passed ? '短片依次播完三幕，开场白和谢幕词都是你写的新台词。' : '请检查三幕顺序、时长、同步的舞步和鼓声、两句新台词和谢幕停止。'),
          }
        }
      }
    }),
  },
  'G2-U3-L01': {
    badge: '小船巡逻员',
    activities: [
      g2Prediction(g2u3L01, '先猜右方向键会让船去哪边。从原点按一下右键，再点绿旗回到原点，按一下左键作比较。', [
        '点绿旗后，小船在 x 0。',
        '找到小船按右键时运行的“将 x 坐标增加”积木。',
        '分别从原点按右键和左键，看每次按键后 x 变大还是变小。',
      ]),
      g2Activity(g2u3L01.tasks[0], '从 x 0 出发，按三次右方向键，每次向右 10 步，到达 x 30。', [
        '先点绿旗回到原点。',
        '在右方向键脚本里，让“将 x 坐标增加”用 10。',
        '一次按一下右键，小船应依次到 x 10、20、30。',
      ]),
      g2Activity(g2u3L01.tasks[1], '从原点按一次右方向键开出去，再按一次左方向键开回 x 0。', [
        '右方向键让 x 变大，左方向键要让 x 变小。',
        '试着让左键移动的步数抵消右键移动的步数。',
        '例如右键用 10、左键用 -10。点绿旗后按右键、左键各一次。',
      ]),
      g2Activity(g2u3L01.tasks[2], '看过按左键也向右走的现象，再修好它。点绿旗后按一次左键，小船应向左走。', [
        '从 x 0 按左方向键，看看 x 怎么变。',
        '如果还没记录过左键往右走，先把左键脚本的 x 增量设成 10，检查一次。',
        '把左键脚本改成增加负数，例如 -10。点绿旗再试一次左键。',
      ]),
      g2Activity(g2u3L01.tasks[3], '设计一条从 x 0 出发、最后回到 x 0 的巡逻路线。每次按键往正确方向走 1～20 步，至少改动一个键原来的 10 步。', [
        '右方向键的 x 增量用正数，左方向键的 x 增量用负数。',
        '左右每次移动的步数可以不同。想想怎样让向左和向右的总步数相等。',
        '试试右键 20、左键 -5。按一次右键开出去，按四次左键开回来。',
      ]),
    ],
    judge: judgeLesson(g2u3L01, ({ boatPresses, boatX }, step, observed) => {
      const start = U3_BOAT_START_X
      const right = boatPresses.find(press => press.key === 'right arrow')
      const left = boatPresses.find(press => press.key === 'left arrow')
      const last = boatPresses.at(-1)
      const finalX = boatX ?? last?.to
      const returned = last?.to === start && finalX === start
      const leftFromStart = left?.from === start
      const leftGoesRight = leftFromStart && left.to > left.from
      const leftGoesLeft = leftFromStart && left.to < left.from
      const rightDetail = right ? `按右键时，小船从 x ${right.from} 到 x ${right.to}。` : '没有记录到右键测试。'
      const leftDetail = left ? `按左键时，小船从 x ${left.from} 到 x ${left.to}。` : '没有记录到左键测试。'
      const route = boatPresses.length ? `按键后，小船依次到了 x ${boatPresses.map(press => press.to).join('、')}。` : '没有记录到小船的按键路线。'
      switch (step) {
        case 0:
          return { passed: right?.from === start && leftFromStart, observed: leftGoesRight, detail: rightDetail + leftDetail }
        case 1: {
          const passed = boatPresses.length === 3 && finalX === start + 30 && boatPresses.every((press, index) =>
            press.key === 'right arrow' && press.from === start + index * 10 && press.to === press.from + 10)
          return { passed, detail: route + (passed ? '三次都往右开了 10 步。' : '请从原点出发，让三次右键分别到 x 10、20、30。') }
        }
        case 2: {
          const passed = boatPresses.length === 2 && right?.from === start && right.to > start
            && left?.from === right.to && last?.key === 'left arrow' && returned
          return { passed, detail: rightDetail + leftDetail + (passed ? '小船回到原点了。' : '请让右键开出去一次，左键开回来一次，最后停在 x 0。') }
        }
        case 3:
          return debugJudgment({
            observed, defect: leftGoesRight, fixed: leftGoesLeft, detail: leftDetail,
            reproduce: '请先让左键的 x 增量为 10，检查一次按左键却往右走的现象。',
            repair: '请把左键的 x 增量改成负数，再从原点测试。',
          })
        default: {
          const continuous = boatPresses.every((press, index) => press.from === (index === 0 ? start : boatPresses[index - 1].to))
          const correctSteps = boatPresses.every(press => {
            const steps = press.key === 'right arrow' ? press.to - press.from : press.from - press.to
            return steps >= 1 && steps <= 20
          })
          const changed = boatPresses.some(press => Math.abs(press.to - press.from) !== 10)
          const passed = !!right && !!left && returned && continuous && correctSteps && changed
          return { passed, detail: route + (passed ? '小船按你的新步数巡逻，最后回到原点。' : '请让两个键各朝正确方向走 1～20 步，改动至少一个键的步数，并回到原点。') }
        }
      }
    }),
  },
} satisfies Record<string, LegacyG2Course>
