import { describe, expect, it } from 'vitest'

import { g0u2EventLessons } from '@/content/curriculum/g0-u2-event-lessons'
import { g0u3EventLessons } from '@/content/curriculum/g0-u3-event-loop-lessons'
import { getMistakeStep } from '@/content/curriculum/mistake-steps'
import { getPracticeStepFor } from '@/content/curriculum/practice-steps'
import { findCoachAudio } from '@/features/lessons/voice/coach-audio'

import { buildEventCoach } from '../event-v3/event-v3-coach'
import { EVENT_V3_LESSON_IDS, getEventV3Lesson } from '../event-v3/event-v3-lessons'
import { buildGridCoach } from '../grid-v3/grid-v3-coach'
import { GRID_V3_LESSON_IDS, getGridV3Lesson } from '../grid-v3/grid-v3-lessons'
import { buildLaunchCoach, launchStepUsesClick } from '../launch-v3/launch-v3-coach'
import { getLaunchV3Lesson, LAUNCH_V3_LESSON_IDS } from '../launch-v3/launch-v3-lessons'
import { createHint } from './step-coach'
function expectNoLaterTitle(coach: { question?: string; hints: string[] }, laterTitles: string[]) {
  const text = [coach.question ?? '', ...coach.hints].join('\n')
  for (const title of laterTitles) expect(text).not.toContain(title)
  expect(text).not.toMatch(/走完 \d+ 关/)
  expect(text).not.toMatch(/第 \d+ 关（/)
}

describe('OPS-058 grid current-step coaching (16 lessons / 80 steps)', () => {
  it('builds a card for every step and never leaks a later step title', () => {
    let steps = 0
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        steps += 1
        const coach = buildGridCoach(lesson, step, index)
        expect(coach.hints).toHaveLength(3)
        expect(coach.question).toBeTruthy()
        for (const hint of coach.hints) expect(hint.trim().length).toBeGreaterThan(0)
        expectNoLaterTitle(coach, lesson.steps.slice(index + 1).map((item) => item.title))
      })
    }
    expect(steps).toBe(80)
  })

  it('maps the six real teaching kinds without inventing a new one', () => {
    const kinds = new Set<string>()
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        const { kind } = buildGridCoach(lesson, step, index)
        kinds.add(kind)
        if (step.kind === 'error-lab') expect(kind).toBe('debug')
        else if (step.kind === 'creative') expect(kind).toBe('create')
        else if (step.kind === 'practice-a' || step.kind === 'practice-b') expect(kind).toBe('solo')
        else if (step.title.includes('回顾')) expect(kind).toBe('review')
        else expect(kind).toBe(index === 0 ? 'learn' : 'apply')
      })
    }
    // Grid steps start with the designed error lab, so 学一学 / 想一想 come from
    // the launch lessons; the four kinds below really occur in the grid suite.
    expect([...kinds].sort()).toEqual(['apply', 'create', 'debug', 'solo'])
  })

  it('independent practice keeps only the first two observation hints and adds a movement self-try hint', () => {
    const lesson = getGridV3Lesson('G0-U1-L03')!
    const index = lesson.steps.findIndex((step) => step.kind === 'practice-a')
    const step = lesson.steps[index]
    const coach = buildGridCoach(lesson, step, index)
    expect(coach.kind).toBe('solo')
    expect(coach.domain).toBe('movement')
    expect(coach.hints.slice(0, 2)).toEqual(step.hints.slice(0, 2))
    expect(coach.hints[2]).not.toBe(step.hints[2])
    expect(coach.hints[2]).toContain('先自己拼一次')
    expect(coach.hints[2]).toContain('停在哪里')
  })

  it('creative steps close with an open-ended, non-answer hint for their real domain', () => {
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      const index = lesson.steps.findIndex((step) => step.kind === 'creative')
      if (index < 0) continue
      const step = lesson.steps[index]
      const coach = buildGridCoach(lesson, step, index)
      expect(coach.hints[2]).toBe(createHint(coach.domain))
    }
  })

  it('practice-b repair labs hide the repair by default and keep a concrete local tier 3', () => {
    let count = 0
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        if (step.kind !== 'practice-b') return
        count += 1
        const coach = buildGridCoach(lesson, step, index)
        expect(coach.task).toContain('先不要改积木')
        expect(coach.task).not.toMatch(FIX_WORDS)
        expect(coach.question).toContain('先猜一猜')
        expect(coach.question).not.toMatch(FIX_WORDS)
        // Tier 3 is the step's own concrete local operation, not a generic
        // "try it yourself" line; it is only visible after three clicks.
        expect(coach.hints[2]).toBe(step.hints[2])
        expect(coach.hints[2].length).toBeGreaterThan(10)
      })
    }
    expect(count).toBe(16)
  })

  it('facing repair asks for the final direction, not only the final position', () => {
    const lesson = getGridV3Lesson('G0-U3-L05')!
    const index = lesson.steps.findIndex((step) => step.id === 'facing-check')
    expect(index).toBeGreaterThanOrEqual(0)
    const coach = buildGridCoach(lesson, lesson.steps[index], index)
    expect(coach.task).toContain('脸朝哪边')
    expect(coach.question).toContain('脸朝哪边')
    expect(coach.task).not.toMatch(FIX_WORDS)
  })
})

describe('OPS-058 event current-step coaching (8 lessons / 40 steps)', () => {
  it('builds a card for every step and never leaks a later step title', () => {
    let steps = 0
    for (const id of EVENT_V3_LESSON_IDS) {
      const lesson = getEventV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        steps += 1
        const coach = buildEventCoach(lesson, step, index)
        expect(coach.hints).toHaveLength(3)
        expect(coach.question).toBeTruthy()
        for (const hint of coach.hints) expect(hint.trim().length).toBeGreaterThan(0)
        expectNoLaterTitle(coach, lesson.steps.slice(index + 1).map((item) => item.title))
      })
    }
    expect(steps).toBe(40)
  })

  it('maps practice, error-lab and creative to solo / debug / create', () => {
    for (const lesson of [...Object.values(g0u2EventLessons), ...Object.values(g0u3EventLessons)]) {
      lesson.steps.forEach((step, index) => {
        const { kind } = buildEventCoach(lesson, step, index)
        if (step.kind === 'error-lab') expect(kind).toBe('debug')
        else if (step.kind === 'creative') expect(kind).toBe('create')
        else if (step.kind.startsWith('practice')) expect(kind).toBe('solo')
      })
    }
  })

  it('practice in a message lesson uses message knowledge, not movement-distance copy', () => {
    const lesson = g0u2EventLessons['G0-U2-L03']
    const index = lesson.steps.findIndex((step) => step.kind === 'practice-a')
    const step = lesson.steps[index]
    const coach = buildEventCoach(lesson, step, index)
    expect(coach.domain).toBe('message')
    expect(coach.hints[2]).not.toBe(step.hints[2])
    expect(coach.hints[2]).toContain('先自己接一次')
    expect(coach.hints[2]).toContain('消息')
    expect(coach.hints[2]).not.toMatch(/停在哪里|差几步/)
  })

  it('practice-b repair labs hide the repair by default and keep a concrete local tier 3', () => {
    let count = 0
    for (const lesson of [...Object.values(g0u2EventLessons), ...Object.values(g0u3EventLessons)]) {
      lesson.steps.forEach((step, index) => {
        if (step.kind !== 'practice-b') return
        count += 1
        const coach = buildEventCoach(lesson, step, index)
        expect(coach.task).toContain('先不要改积木')
        expect(coach.task).not.toMatch(FIX_WORDS)
        expect(coach.question).toContain('先猜一猜')
        expect(coach.question).not.toMatch(FIX_WORDS)
        expect(coach.hints[2]).toBe(step.hints[2])
        expect(coach.hints[2].length).toBeGreaterThan(10)
      })
    }
    expect(count).toBe(8)
  })
})

describe('OPS-058 launch current-step coaching (11 lessons / 47 steps)', () => {
  it('builds a card for every step and never uses the lesson-level hint layers', () => {
    let steps = 0
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        steps += 1
        const coach = buildLaunchCoach(id, index)
        expect(coach).not.toBeNull()
        expect(coach!.hints).toHaveLength(3)
        expect(coach!.question).toBeTruthy()
        for (const hint of coach!.hints) expect(hint.trim().length).toBeGreaterThan(0)
        expectNoLaterTitle(coach!, lesson.steps.slice(index + 1).map((item) => item.title))
        for (const layer of lesson.hintLayers) expect(coach!.hints).not.toContain(layer.copy)
      })
    }
    expect(steps).toBe(47)
  })

  it('lesson-12 step 1 asks the real repeat/switch prediction question instead of leaking the bear-distance answer', () => {
    const lesson = getLaunchV3Lesson('lesson-12-graduation-show')!
    const coach = buildLaunchCoach('lesson-12-graduation-show', 0)!
    expect(coach.kind).toBe('review')
    expect(coach.task).toContain('只观察起点')
    expect(coach.task).toContain('做预测')
    expect(coach.task).toContain('不用拼完整毕业节目')
    expect(coach.question).toContain('切换后接“重复”')
    expect(coach.question).toContain('会交给谁')
    expect(coach.hints.join('\n')).not.toContain('小熊的距离')
    expect(coach.hints.join('\n')).not.toContain(lesson.hintLayers[0].copy)
  })

  it('practice steps use their own question and put their hint at tier 3', () => {
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        const practice = getPracticeStepFor(id, step)
        if (!practice) return
        const coach = buildLaunchCoach(id, index)!
        expect(coach.kind).toBe('solo')
        expect(coach.question).toBe(practice.question)
        expect(coach.hints[2]).toBe(practice.hint)
      })
    }
  })

  it('selects the authored mistake question recording only after observing the wrong run', () => {
    let checked = 0
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        const mistake = getMistakeStep(id, step.id)
        if (!mistake) return
        checked += 1
        const before = buildLaunchCoach(id, index)!
        const after = buildLaunchCoach(id, index, true)!
        expect(before.questionAudioKeySuffix).toBeUndefined()
        expect(after.question).toBe(mistake.question)
        expect(after.questionAudioKeySuffix).toBe('mistake-question')
        const audioKey = `${id}/${step.id}/${after.questionAudioKeySuffix}`
        expect(findCoachAudio({ text: mistake.question, speaker: 'xiaoyi', audioKey })?.audioKey).toBe(audioKey)
      })
    }
    expect(checked).toBeGreaterThan(0)
  })

  it('duo lessons keep their observation step, mistake step and create step distinct', () => {
    for (const id of LAUNCH_V3_LESSON_IDS) {
      if (!id.startsWith('lesson-10') && !id.startsWith('lesson-11') && !id.startsWith('lesson-12')) continue
      expect(buildLaunchCoach(id, 0)!.kind).toBe('review')
      expect(buildLaunchCoach(id, 3)!.kind).toBe('debug')
      expect(buildLaunchCoach(id, 4)!.kind).toBe('create')
      expect(buildLaunchCoach(id, 4)!.hints[2]).toBe(createHint('duo'))
    }
  })

  it('unregistered lessons and out-of-range steps return null (fail-closed)', () => {
    expect(buildLaunchCoach('lesson-01-forest-hello', 0)).toBeNull()
    expect(buildLaunchCoach('lesson-03-forest-story', 99)).toBeNull()
  })
})

describe('OPS-058 all 29 lessons together cover the six approved teaching kinds', () => {
  it('学一学 / 想一想 / 试一试 / 自己做 / 找一找 / 创一创 all occur in real steps', () => {
    const kinds = new Set<string>()
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      lesson.steps.forEach((step, index) => kinds.add(buildGridCoach(lesson, step, index).kind))
    }
    for (const id of EVENT_V3_LESSON_IDS) {
      const lesson = getEventV3Lesson(id)!
      lesson.steps.forEach((step, index) => kinds.add(buildEventCoach(lesson, step, index).kind))
    }
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      lesson.steps.forEach((_, index) => kinds.add(buildLaunchCoach(id, index)!.kind))
    }
    expect([...kinds].sort()).toEqual(['apply', 'create', 'debug', 'learn', 'review', 'solo'])
  })
})

const FIX_WORDS = /添上|换成|换回|放进|挪到|移到|修好|补上|接在.{0,10}下面|把.{0,20}(?:放|接|移|换)/

describe('OPS-058 semantic remediation: error-lab default copy', () => {
  it('every debug default states only observation, never the cause or fix', () => {
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        const coach = buildGridCoach(lesson, step, index)
        if (coach.kind !== 'debug') return
        expect(coach.task).toBeTruthy()
        expect(coach.task).toContain('先不要改积木')
        expect(coach.task).not.toMatch(FIX_WORDS)
        expect(coach.question).toContain('先猜一猜')
        expect(coach.question).not.toMatch(FIX_WORDS)
        expect(coach.hints).not.toContain(coach.task)
      })
    }
    for (const id of EVENT_V3_LESSON_IDS) {
      const lesson = getEventV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        const coach = buildEventCoach(lesson, step, index)
        if (coach.kind !== 'debug') return
        expect(coach.task).toContain('先不要改积木')
        expect(coach.task).not.toMatch(FIX_WORDS)
        expect(coach.question).toContain('先猜一猜')
        expect(coach.question).not.toMatch(FIX_WORDS)
        expect(coach.hints).not.toContain(coach.task)
      })
    }
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      lesson.steps.forEach((_, index) => {
        const coach = buildLaunchCoach(id, index)!
        if (coach.kind !== 'debug') return
        expect(coach.task).toContain('先不要改积木')
        expect(coach.task).not.toMatch(FIX_WORDS)
        expect(coach.question).toContain('先猜一猜')
        expect(coach.question).not.toMatch(FIX_WORDS)
        expect(coach.hints).not.toContain(coach.task)
      })
    }
  })

  it('the four audited error labs no longer publish their known answer by default', () => {
    const gridStart = getGridV3Lesson('G0-U1-L01')!
    const startCoach = buildGridCoach(gridStart, gridStart.steps[0], 0)
    expect(startCoach.kind).toBe('debug')
    expect(startCoach.domain).toBe('event')
    expect(startCoach.task).not.toContain('开始时')
    expect(startCoach.question).not.toContain('开始时')
    expect(startCoach.hints[1]).toContain('开始或触发积木')
    expect(startCoach.hints[2]).toContain('添上')

    const gridWrongWay = getGridV3Lesson('G0-U1-L02')!
    const wayCoach = buildGridCoach(gridWrongWay, gridWrongWay.steps[0], 0)
    expect(wayCoach.domain).toBe('movement')
    expect(wayCoach.task).not.toContain('向下')
    expect(wayCoach.task).not.toContain('方向改对')

    const swapped = g0u2EventLessons['G0-U2-L03']
    const swappedCoach = buildEventCoach(swapped, swapped.steps[0], 0)
    expect(swappedCoach.domain).toBe('message')
    expect(swappedCoach.task).not.toContain('铃铛')
    expect(swappedCoach.task).not.toMatch(/换回来|弄反/)
    expect(swappedCoach.question).not.toContain('铃铛')
    expect(swappedCoach.question).not.toMatch(/换回来|弄反/)

    const rhythm = g0u3EventLessons['G0-U3-L06']
    const rhythmCoach = buildEventCoach(rhythm, rhythm.steps[0], 0)
    expect(rhythmCoach.domain).toBe('rhythm')
    expect(rhythmCoach.task).not.toContain('敲鼓、敲鼓、跳一下')
    expect(rhythmCoach.task).not.toContain('放进重复')
    expect(rhythmCoach.question).not.toContain('敲鼓、敲鼓、跳一下')
    expect(rhythmCoach.question).not.toContain('空的')
  })
})

describe('OPS-058 semantic remediation: knowledge-point hints', () => {
  it('classifies each lesson by its real concept', () => {
    expect(buildGridCoach(getGridV3Lesson('G0-U1-L02')!, getGridV3Lesson('G0-U1-L02')!.steps[0], 0).domain).toBe('movement')
    const loop = getGridV3Lesson('G0-U3-L01')!
    expect(buildGridCoach(loop, loop.steps[0], 0).domain).toBe('loop')
    const keyLesson = getGridV3Lesson('G0-U1-L05')!
    const keyIndex = keyLesson.steps.findIndex((step) => step.kind === 'practice-a')
    const keyCoach = buildGridCoach(keyLesson, keyLesson.steps[keyIndex], keyIndex)
    expect(keyCoach.domain).toBe('sequence')
    expect(keyCoach.hints[2]).toMatch(/顺序|前提条件/)
    expect(keyCoach.hints[2]).not.toContain('触发积木')

    const startLesson = getGridV3Lesson('G0-U1-L01')!
    const stopIndex = startLesson.steps.findIndex((step) => step.kind === 'practice-a')
    const stopCoach = buildGridCoach(startLesson, startLesson.steps[stopIndex], stopIndex)
    expect(stopCoach.domain).toBe('movement')
    expect(stopCoach.hints[2]).toContain('停在哪里')

    const message = g0u2EventLessons['G0-U2-L03']
    expect(buildEventCoach(message, message.steps[0], 0).domain).toBe('message')
    const story = g0u3EventLessons['G0-U3-L06']
    expect(buildEventCoach(story, story.steps[0], 0).domain).toBe('rhythm')
    expect(buildLaunchCoach('lesson-02-forest-greeting', 0)!.domain).toBe('story')
    expect(buildLaunchCoach('lesson-07-garden-click', 0)!.domain).toBe('event')
    expect(buildLaunchCoach('lesson-10-second-friend', 0)!.domain).toBe('duo')
  })

  it('message and rhythm practice hint tiers never reuse movement-distance copy', () => {
    const messageLesson = g0u2EventLessons['G0-U2-L03']
    const messageIndex = messageLesson.steps.findIndex((step) => step.kind === 'practice-a')
    const messageCoach = buildEventCoach(messageLesson, messageLesson.steps[messageIndex], messageIndex)
    expect(messageCoach.domain).toBe('message')
    expect(messageCoach.hints[2]).toContain('消息')
    expect(messageCoach.hints[2]).not.toMatch(/停在哪里|差几步/)

    const rhythmLesson = g0u3EventLessons['G0-U3-L06']
    const rhythmIndex = rhythmLesson.steps.findIndex((step) => step.kind === 'practice-a')
    const rhythmCoach = buildEventCoach(rhythmLesson, rhythmLesson.steps[rhythmIndex], rhythmIndex)
    expect(rhythmCoach.domain).toBe('rhythm')
    expect(rhythmCoach.hints[2]).toMatch(/鼓点|节拍|同步/)
    expect(rhythmCoach.hints[2]).not.toMatch(/停在哪里|差几步/)
  })

  it('launch tiers help concretely without printing an unverified full order', () => {
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        const coach = buildLaunchCoach(id, index)!
        const practice = getPracticeStepFor(id, step)
        if (practice) {
          expect(coach.hints[1]).not.toContain(' → ')
          expect(coach.hints[2]).toBe(practice.hint)
          return
        }
        if (coach.kind !== 'apply' && coach.kind !== 'learn') return
        expect(coach.hints[2]).not.toContain(' → ')
        expect(coach.hints[2]).toMatch(/再运行|运行看结果/)
        expect(coach.hints[2]).not.toBe(coach.hints[1])
      })
    }
  })

  it('click guidance depends on the current step, not a click elsewhere in the lesson', () => {
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      lesson.steps.forEach((step, index) => {
        expect(launchStepUsesClick(step)).toBe(step.requiredBlockTypes[0] === 'when_clicked')
        const coach = buildLaunchCoach(id, index)!
        if (coach.question?.includes('等你点击')) {
          expect(step.requiredBlockTypes[0]).toBe('when_clicked')
        }
      })
    }
    const lesson08 = getLaunchV3Lesson('lesson-08-garden-dialogue')!
    expect(launchStepUsesClick(lesson08.steps[2])).toBe(false)
    expect(buildLaunchCoach('lesson-08-garden-dialogue', 2)!.question).not.toContain('等你点击')
    expect(launchStepUsesClick(lesson08.steps[0])).toBe(true)
  })

  it('duo mistake tiers match who really acts in each lesson', () => {
    expect(buildLaunchCoach('lesson-10-second-friend', 3)!.hints[2]).toContain('插入“切换角色”')
    expect(buildLaunchCoach('lesson-11-duo-rehearsal', 3)!.hints[2]).toContain('挪到“切换角色”之后')
    expect(buildLaunchCoach('lesson-12-graduation-show', 3)!.hints[2]).toContain('补一块移动或“重复”')
  })
})

describe('OPS-058 semantic remediation: coverage and current-step replacement', () => {
  it('all 167 steps carry their own domain-aware task', () => {
    let total = 0
    const expectAdjacentChange = (coaches: Array<{ task?: string; question?: string; hints: string[] }>) => {
      for (let index = 1; index < coaches.length; index += 1) {
        const before = coaches[index - 1]
        const after = coaches[index]
        const changed =
          before.task !== after.task ||
          before.question !== after.question ||
          before.hints.join('\n') !== after.hints.join('\n')
        expect(changed).toBe(true)
      }
    }

    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      const coaches = lesson.steps.map((step, index) => buildGridCoach(lesson, step, index))
      expectAdjacentChange(coaches)
      for (const coach of coaches) {
        total += 1
        expect(coach.domain).toBeTruthy()
        expect(coach.task!.trim().length).toBeGreaterThan(8)
      }
    }
    for (const id of EVENT_V3_LESSON_IDS) {
      const lesson = getEventV3Lesson(id)!
      const coaches = lesson.steps.map((step, index) => buildEventCoach(lesson, step, index))
      expectAdjacentChange(coaches)
      for (const coach of coaches) {
        total += 1
        expect(coach.domain).toBeTruthy()
        expect(coach.task!.trim().length).toBeGreaterThan(8)
      }
    }
    for (const id of LAUNCH_V3_LESSON_IDS) {
      const lesson = getLaunchV3Lesson(id)!
      const coaches = lesson.steps.map((_, index) => buildLaunchCoach(id, index)!)
      expectAdjacentChange(coaches)
      for (const coach of coaches) {
        total += 1
        expect(coach.domain).toBeTruthy()
        expect(coach.task!.trim().length).toBeGreaterThan(8)
      }
    }
    expect(total).toBe(167)
  })

  it('every third tier adds real help beyond tier 2, never a bare “try it yourself”', () => {
    const assertTier3 = (coach: { kind: string; hints: string[] }) => {
      const third = coach.hints[2]
      expect(third.trim().length).toBeGreaterThan(10)
      expect(third).not.toBe('先自己试一试。')
      expect(third).not.toBe('先自己试一试')
      expect(third).not.toContain('玩法帮助')
      expect(third).not.toBe(coach.hints[1])
      expect(third).toMatch(/运行|看看|数|接|检查|对照|放|拖|换|补|转|走|敲|说|切|向|格|块|改|删|加|选|点|按/)
    }
    for (const id of GRID_V3_LESSON_IDS) {
      const lesson = getGridV3Lesson(id)!
      lesson.steps.forEach((step, index) => assertTier3(buildGridCoach(lesson, step, index)))
    }
    for (const id of EVENT_V3_LESSON_IDS) {
      const lesson = getEventV3Lesson(id)!
      lesson.steps.forEach((step, index) => assertTier3(buildEventCoach(lesson, step, index)))
    }
    for (const id of LAUNCH_V3_LESSON_IDS) {
      getLaunchV3Lesson(id)!.steps.forEach((_, index) => assertTier3(buildLaunchCoach(id, index)!))
    }
  })
})
