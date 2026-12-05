import type { ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

export const LIBRARY = ['跑酷', '解谜', '收集', '对战']
export const REASONS = ['跑酷：跑得越来越快', '解谜：动脑找线索', '收集：把宝贝收齐', '对战：和伙伴比一比']

export const course: ScratchGoldenCourse = {
  id: 'G3-U4-L01',
  title: '提出自己的游戏点子',
  story: '开始做游戏之前，先想清楚要做什么。点子灯里放着四个游戏点子，按空格就能抽一个。可它的随机范围只到 3，“对战”永远抽不到。先修好范围，再把抽过的点子记下来，最后说说为什么选它。',
  sample: '/scratch-samples/g3-u4-l01-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '点子转盘完成',
  badge: '点子发明家',
  nextLessonId: 'G3-U4-L02',
  activities: [
    {
      title: '让四个点子都有机会',
      goal: '点子库里有 4 个点子，按空格抽出的编号却只在 1 到 3 之间，“对战”永远抽不到。把随机上界改成 4，让四个点子都可能出现。',
      prediction: { question: '点子库有 4 个点子，随机编号范围应该是？', choices: ['1 到 3', '1 到 4'] },
      hints: [
        '数一数点子库里一共有几个点子。',
        '找到设置“点子编号”的随机数积木。',
        '把随机上界 3 改成 4。',
      ],
    },
    {
      title: '记录抽过的点子',
      goal: '每抽出一次，就把选中的点子加入“已抽点子”列表。列表的顺序应该和抽出的顺序完全一致。',
      hints: [
        '列表适合按顺序保存抽到的结果。',
        '先选中点子，再加入列表。',
        '用“将 选中点子 加入 已抽点子”。',
      ],
    },
    {
      title: '说出选择理由',
      goal: '“理由库”里每个点子都配了一句理由。按同样的编号取出理由，用“理由：”开头说出来，让别人知道你为什么选它。',
      hints: [
        '理由库和点子库的编号是对应的。',
        '用“第 点子编号 项”从理由库取内容。',
        '把“理由：”和取出的内容连接起来说。',
      ],
    },
  ],
}
