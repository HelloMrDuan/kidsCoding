import { evaluateG2U1L02, g2u1L02, observedPrediction } from '@/content/curriculum/g2-u1-scratch-lessons'
import { observeCatCostumes } from './cat-costumes-runtime'
import { g2Activity, g2Prediction, type LegacyG2Course } from './legacy-g2-activities'
import type { CourseJudgment } from './scratch-course-editor'

const [practiceA, practiceB, debug, create] = g2u1L02.tasks

async function judge(bytes: ArrayBuffer, step: number): Promise<CourseJudgment> {
  const { observations, reachedFrameCap } = await observeCatCostumes(bytes)
  if (reachedFrameCap) return { passed: false, detail: '脚本还在运行。请检查循环次数和等待时间，再检查任务。' }

  const checks = evaluateG2U1L02(observations)
  const cat = observations.costumesAfterRun?.['小橘猫'] ?? '未知造型'
  const bird = observations.costumesAfterRun?.['小鸟'] ?? '未知造型'
  const changes = observations.clickCostumeChanges['小橘猫'] ?? 0

  switch (step) {
    case 0: {
      const transition = observations.firstClickTransition['小橘猫']
      const answer = observedPrediction(g2u1L02.id, observations)
      return {
        passed: answer !== null,
        detail: answer && transition
          ? `点小橘猫后，它从“${transition.from}”换成了“${transition.to}”。`
          : '点小橘猫后没有观察到换造型。请检查小橘猫的点击脚本。',
      }
    }
    case 1:
      return { passed: checks.practiceA, detail: `绿旗后小橘猫是“${cat}”。${checks.practiceA ? '它上台就挥手了。' : '请在它的绿旗脚本里选“挥手”。'}` }
    case 2:
      return { passed: checks.practiceB, detail: `点一次小橘猫，造型换了 ${changes} 次。${checks.practiceB ? '舞蹈演出成功。' : '让它一次至少换 3 次。'}` }
    case 3:
      return {
        passed: checks.debug && checks.practiceA,
        detail: checks.debug && checks.practiceA
          ? '舞台只有背景。Scratch 在舞台试换“挥手”时，舞台和精灵都没有变化。绿旗后是小橘猫自己换成了“挥手”。'
          : '请保留小橘猫的“挥手”造型，并让小橘猫自己的绿旗脚本执行换造型。',
      }
    default: {
      const passed = checks.practiceA && checks.practiceB && checks.debug && checks.create
      return {
        passed,
        detail: `绿旗后小鸟是“${bird}”。${passed ? '小鸟展翅，小橘猫挥手并跳舞，演出完成。' : '让小鸟在绿旗后展翅，并保留小橘猫的挥手和舞蹈。'}`,
      }
    }
  }
}

export const catCostumesCourse: LegacyG2Course = {
  badge: '造型动画师',
  activities: [
    g2Prediction(g2u1L02, '先猜一猜，再从“站立”造型点一下小橘猫，观察第一次变化。', [
      '选中小橘猫，看看它有哪些造型。',
      '在“当角色被点击”下找“下一个造型”。',
      '用绿旗回到站立，再点舞台上的小橘猫。留意它第一次换成什么样子。',
    ]),
    g2Activity(practiceA, '让小橘猫在绿旗后换成“挥手”。改好积木后点绿旗，再检查任务。', [
      '先在角色区选中小橘猫。',
      '找到绿旗下面的“换成……造型”。',
      '把下拉框从“站立”改成“挥手”，再点绿旗。',
    ]),
    g2Activity(practiceB, '在舞台上只点小橘猫一次，让它连续换至少 3 次造型。', [
      '在小橘猫的脚本里找点击事件。',
      '把“下一个造型”和“等待”留在同一个重复积木里面。',
      '把重复次数改成 3 或更多。可以用 0.2～1.0 秒的等待比较节奏。',
    ]),
    g2Activity(debug, '选中舞台，查看它的外观积木。检查时会用 Scratch 试一次把舞台换成“挥手”，看看舞台和小橘猫各有什么变化。', g2u1L02.hints),
    g2Activity(create, '让小鸟在绿旗后展翅，保留小橘猫的挥手和舞蹈。检查通过后保存或导出作品。', [
      '选中小鸟，查看它自己的造型。',
      '找到小鸟绿旗下面的“换成……造型”。',
      '把“收翅”改成“展翅”，点绿旗，再点一下小橘猫检查舞蹈。',
    ]),
  ],
  judge,
}
