import type { ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

export const course: ScratchGoldenCourse = {
  id: 'G3-U4-L05',
  title: '优化玩法与表现',
  story: '试玩反馈说：“一开始还行，后来越玩越无聊。”那就让难度动起来：分数越高，陨石掉得越快；速度变快时陨石还会烫到发红；但速度必须有上限，否则一眨眼就结束。先修好变速，再补表现和上限。',
  sample: '/scratch-samples/g3-u4-l05-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '难度曲线完成',
  badge: '玩法调优师',
  nextLessonId: 'G3-U4-L06',
  activities: [
    {
      title: '让速度跟着分数变快',
      goal: '分数一直在涨，速度却总是 1，因为“分数 × 0”把增长抹掉了。把乘数 0 改成 1，让速度等于 1 加分数。',
      prediction: { question: '分数增加后速度一直停在 1，问题出在哪？', choices: ['速度没有乘上分数', '分数没有增加'] },
      hints: [
        '看看速度是怎么算出来的。',
        '分数乘 0 永远是 0。',
        '把“分数 × 0”改成“分数 × 1”。',
      ],
    },
    {
      title: '速度变快时换成炽热样子',
      goal: '速度超过 6 时，把陨石换成“炽热陨石”造型；速度降回 6 以下时换回“陨石”，让玩家看得出变难了。',
      hints: [
        '用速度判断要不要换造型。',
        '速度大于 6 换炽热造型。',
        '再加一个判断，速度小于 7 换回普通造型。',
      ],
    },
    {
      title: '给速度加上限',
      goal: '速度一直涨下去会变得没法玩。让速度最高停在 12：一旦超过 12 就把它设回 12。',
      hints: [
        '算出新速度之后马上检查。',
        '速度大于 12 时把它设回 12。',
        '把判断放在改变 y 坐标之前。',
      ],
    },
  ],
}
