'use client'

import {
  BIRD_NEST_ZONE,
  DEFAULT_CAT_GREETING,
  g2u1L01,
  inBirdNest,
} from '@/content/curriculum/g2-u1-scratch-lessons'
import { observeParkFriends, type ParkFriendsObservation } from './park-friends-runtime'
import { ScratchCourseEditor, type CourseJudgment, type ScratchGoldenCourse } from './scratch-course-editor'

const [taskA, taskB, taskC, taskD] = g2u1L01.tasks
const nest = `x ${BIRD_NEST_ZONE.minX}～${BIRD_NEST_ZONE.maxX}、y ${BIRD_NEST_ZONE.minY}～${BIRD_NEST_ZONE.maxY}`

export const parkFriendsCourse: ScratchGoldenCourse = {
  id: g2u1L01.id,
  title: g2u1L01.title,
  story: g2u1L01.story,
  sample: g2u1L01.sample,
  completionTitle: '公园新朋友完成',
  badge: '舞台与精灵观察员',
  nextLessonId: 'G2-U1-L02',
  legacyLabHref: '/learn/scratch-lab/G2-U1-L01',
  activities: [
    {
      title: taskA.title,
      goal: `${taskA.goal}先在 Scratch 里点一点小橘猫、再点一点小鸟，听听谁在说话，最后点“检查任务”。`,
      prediction: { question: g2u1L01.predict.question, choices: g2u1L01.predict.options },
      hints: [
        '在角色区选中一个精灵，下面的积木区就显示它自己的脚本。',
        '“当角色被点击”写在小鸟自己的脚本里，点小鸟只有小鸟会说话。',
        '分别点小橘猫和小鸟各一次，让两个精灵都说完，再点“检查任务”。',
      ],
    },
    {
      title: taskB.title,
      goal: `${taskB.goal}鸟窝大约在 ${nest} 的地方；不同的数字都可以，只要真的落在鸟窝范围里。`,
      hints: [
        '先选中小鸟，再找它“当绿旗被点击”下面的“移到 x y”。',
        `点数字就能改：x 设在 ${BIRD_NEST_ZONE.minX}～${BIRD_NEST_ZONE.maxX}，y 设在 ${BIRD_NEST_ZONE.minY}～${BIRD_NEST_ZONE.maxY}。`,
        '改好后点绿旗，看小鸟是不是停在树上的鸟窝，再点“检查任务”。',
      ],
    },
    {
      title: taskC.title,
      goal: `${taskC.goal}选中舞台仔细看：舞台没有 x、y，积木分类里也没有“运动”。确认小鸟的移动积木留在它自己的绿旗脚本里，再点“检查任务”。`,
      hints: [
        '在角色区点“舞台”，会发现舞台没有位置，也没有“运动”积木。',
        '舞台是背景；只有精灵才有 x、y，移动积木只属于精灵。',
        '回到小鸟，确认“移到 x y”还在它的绿旗脚本里，并且绿旗后落在鸟窝。',
      ],
    },
    {
      title: taskD.title,
      goal: `${taskD.goal}改完文字后点一下小橘猫，听它说出你的开场白，再点“检查任务”并保存作品。`,
      hints: [
        '选中小橘猫，找到它“当角色被点击”下面的“说”。',
        `把默认的“${DEFAULT_CAT_GREETING}”改成你自己的话。`,
        '点小橘猫验证新开场白，再用“保存”存到本机或“导出 .sb3”。',
      ],
    },
  ],
}

function where(point: { x: number; y: number } | null) {
  return point ? `x ${Math.round(point.x)}、y ${Math.round(point.y)}` : '没有读到位置'
}

function judgeStep(step: number, result: ParkFriendsObservation): CourseJudgment {
  const cat = result.catLine?.trim() ?? ''
  const bird = result.birdLine?.trim() ?? ''

  if (step === 0) {
    const both = cat.length > 0 && bird.length > 0
    return {
      passed: both,
      detail: both
        ? `点小橘猫，它说“${cat}”；点小鸟，它说“${bird}”——每个精灵执行的是自己的点击脚本。`
        : `还没有听到两个精灵都说话：小橘猫${cat ? '说了' : '没说话'}，小鸟${bird ? '说了' : '没说话'}。分别点它们一次再检查。`,
    }
  }

  if (step === 1) {
    const nestHit = inBirdNest(result.birdPosition)
    return {
      passed: nestHit,
      detail: nestHit
        ? `绿旗后小鸟停在 ${where(result.birdPosition)}，真的落进了鸟窝。`
        : `绿旗后小鸟停在 ${where(result.birdPosition)}，还不在这棵树的鸟窝里（鸟窝大约 ${nest}）。`,
    }
  }

  if (step === 2) {
    const stageClean = !result.stageHasPosition && result.stageMotionOpcodes.length === 0
    const nestHit = inBirdNest(result.birdPosition)
    if (!stageClean) {
      return {
        passed: false,
        detail: result.stageHasPosition
          ? '读到舞台带有位置坐标；Scratch 的舞台是背景，不能移动。请把移动积木放回精灵。'
          : `读到舞台上有运动积木（${result.stageMotionOpcodes.join('、')}）。运动积木只属于精灵，请把它放回小鸟的脚本。`,
      }
    }
    if (!nestHit) {
      return {
        passed: false,
        detail: `舞台确实没有 x、y，也没有运动积木；但小鸟绿旗后停在 ${where(result.birdPosition)}，还不算回到鸟窝。移动积木要留给小鸟。`,
      }
    }
    return {
      passed: true,
      detail: `舞台没有 x、y，积木里也没有运动积木；小鸟的移动积木在自己的绿旗脚本里，绿旗后停在 ${where(result.birdPosition)} 的鸟窝。`,
    }
  }

  const changed = cat.length > 0 && cat !== DEFAULT_CAT_GREETING
  return {
    passed: changed,
    detail: changed
      ? `小橘猫说：“${cat}”。这是你自己写的开场白，和默认的“${DEFAULT_CAT_GREETING}”不一样。`
      : `小橘猫现在说的是“${cat || '空白'}”。把“说”的文字改成你自己的开场白，再点它验证。`,
  }
}

export async function judgeParkFriends(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const result = await observeParkFriends(bytes)
  if (result.reachedFrameCap) {
    return { passed: false, detail: '绿旗脚本一直在运行。先检查是否有多余的“重复执行”或“等待”，再重新检查。' }
  }
  return judgeStep(step, result)
}

export function ParkFriendsCourse({ owner, host }: { owner: string; host?: string }) {
  return <ScratchCourseEditor course={parkFriendsCourse} owner={owner} host={host} judge={judgeParkFriends} />
}
