import type { ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

export const course: ScratchGoldenCourse = {
  id: 'G3-U4-L02',
  title: '制作角色与世界观',
  story: '点子想好了，还要把它变成一个世界。主角原本穿着机器人装在太空基地里飘着，可你的游戏发生在森林营地：小猫探险家应该站在地面上，还能向右走到舞台中间。先把世界和角色配对，再调好站位，最后让主角动起来。',
  sample: '/scratch-samples/g3-u4-l02-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '世界搭好了',
  badge: '场景搭建师',
  nextLessonId: 'G3-U4-L03',
  activities: [
    {
      title: '把世界和角色配成一套',
      goal: '背景和主角服装还不搭：现在是太空基地配探险机器人。把背景换成“森林营地”，把主角服装换成“探险小猫”，让它们属于同一个世界。',
      prediction: { question: '森林营地里的主角，应该穿哪套服装？', choices: ['探险机器人', '探险小猫'] },
      hints: [
        '先想清楚游戏发生在哪个世界。',
        '背景和服装都要和这个世界一致。',
        '背景选“森林营地”，服装选“探险小猫”。',
      ],
    },
    {
      title: '让主角站在地面上',
      goal: '主角现在停在 y=40 的半空中。把出生位置调到 y=−80，让他的脚落在森林地面上。',
      hints: [
        'y 越大越靠上，y 越小越靠下。',
        '找到绿旗时设置位置的积木。',
        '把出生 y 坐标从 40 改成 −80。',
      ],
    },
    {
      title: '让主角走到舞台中央',
      goal: '按住右方向键，主角应该向右走，到了 x=180 就停住，不能走出舞台。',
      hints: [
        '需要一条“当按下右方向键”的脚本。',
        '每次按键改变 x 坐标。',
        '走到边界时用判断把 x 限在 180。',
      ],
    },
  ],
}
