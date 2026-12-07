import { g2u1L03 } from '@/content/curriculum/g2-u1-scratch-lessons'

import type { ScratchGoldenCourse } from './scratch-course-editor'

/** The sample's default host line; a creative answer must replace it. */
export const FOREST_CONCERT_STARTER_LINE = '欢迎来到森林音乐会！'

export const course: ScratchGoldenCourse = {
  id: g2u1L03.id,
  title: g2u1L03.title,
  story: g2u1L03.story,
  sample: g2u1L03.sample,
  completionTitle: '音乐会已完成',
  badge: '森林音乐会导演',
  nextLessonId: 'G2-U1-L04',
  legacyLabHref: '/learn/scratch-lab/G2-U1-L03',
  activities: [
    {
      title: '给舞台换上绿色草地',
      goal: '选择舞台。从“外观”找到换背景积木，让它在绿旗后执行。先猜一猜：不用积木，仅选一个背景，重新点绿旗还会保持吗？',
      hints: ['看一看点击绿旗后出现的背景。', '背景属于舞台，背景脚本也要放在舞台下。', '接好“当绿旗被点击”与“换成绿色草地背景”，再检查。'],
    },
    {
      title: '让小鸟唱另一首歌',
      goal: '在小鸟的脚本里，把点击时播放的声音改成“啾啾”，再在舞台点小鸟听听。',
      hints: ['检查响起来的是“叽叽”还是“啾啾”。', '声音列表跟随选中的角色。', '在小鸟的点击事件下面选择“播放声音 啾啾”。'],
    },
    {
      title: '观察三声开幕铃',
      goal: '先预测开幕铃会响几次。保持舞台原来的重复脚本，点击绿旗听一听，再检查。',
      prediction: { question: '按绿旗后，开幕铃响几次？', choices: ['响 1 次', '响 3 次', '一直响'] },
      hints: ['听一听是否有多声铃。', '播放声音在“重复执行”里面。', '先保留重复次数 3，点击绿旗后检查。'],
    },
    {
      title: '修好一直响的开幕铃',
      goal: '让音乐会每次开始只响一遍开幕铃，绿色草地仍然会出现。',
      hints: ['检查时看有几次铃声。', '每执行一遍循环就播放一次声音。', '把舞台脚本的重复次数改成 1，保留换背景和播放两块积木。'],
    },
    {
      title: '编排自己的音乐会开场',
      goal: '给小橘猫写一句新的开场词，再检查背景、开幕铃与小鸟的歌声。',
      hints: ['开场铃和歌声要各自出现。', '猫的对白应由猫的点击事件触发。', '选小橘猫，改“说”的文字，再点猫试一遍。'],
    },
  ],
}
