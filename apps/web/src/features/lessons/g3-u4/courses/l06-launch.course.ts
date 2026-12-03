import type { ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

export const course: ScratchGoldenCourse = {
  id: 'G3-U4-L06',
  title: '个人创作发布会',
  story: '游戏做完了，该请同学来玩了。发布会上，主持人要介绍游戏名、类型和目标，最后广播“发布会”让彩带飘起来，再鞠躬说“谢谢大家”。可现在的开场白还写着占位符“未命名”。先给游戏起名，再补介绍和谢幕。',
  sample: '/scratch-samples/g3-u4-l06-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '发布会完成',
  badge: '作品主理人',
  nextLessonId: undefined,
  activities: [
    {
      title: '给游戏起一个名字',
      goal: '主持人开场说“我的游戏：未命名”。把设置游戏名的那块文字改成你自己想的名字，比如“星星大冒险”。',
      prediction: { question: '开场白说“我的游戏：未命名”，应该改哪里？', choices: ['设置游戏名的那块文字', '主持人角色的名字'] },
      hints: [
        '“未命名”是游戏名变量的占位符。',
        '找到绿旗时设置游戏名的积木。',
        '把“未命名”换成你的游戏名。',
      ],
    },
    {
      title: '介绍类型和目标',
      goal: '只说名字还不够。让主持人接着说出游戏类型和游戏目标，比如“类型：收集类”“目标：收集星星”。',
      hints: [
        '类型和目标也都放在变量里。',
        '用“说”加“连接”拼出介绍句。',
        '在游戏名之后再补两句介绍。',
      ],
    },
    {
      title: '谢幕广播和彩带',
      goal: '介绍完广播“发布会”，让彩带生成 3 条并飘落，主持人最后说“谢谢大家！”。',
      hints: [
        '先用广播通知彩带。',
        '彩带收到广播后克隆自己 3 次。',
        '克隆体往下飘，落地后删除自己。',
      ],
    },
  ],
}
