import type { ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

export const course: ScratchGoldenCourse = {
  id: 'G3-U4-L04',
  title: '三轮用户反馈',
  story: '试玩版做好了，要请三位小伙伴来试玩。按 1、2、3 分别记录他们的反馈。可第三位测试员复制了第二位的话，连编号都忘了改。先把编号改对，再让重复按键不重复记录，最后总结收到了几条反馈。',
  sample: '/scratch-samples/g3-u4-l04-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '反馈收齐了',
  badge: '用户研究员',
  nextLessonId: 'G3-U4-L05',
  activities: [
    {
      title: '改对第三位测试员的编号',
      goal: '按 3 时，反馈墙写的是“第2位：希望有存档”。把这句话改成“第3位：希望有存档”，让三条反馈各自属于一位测试员。',
      prediction: { question: '第三位测试员复制了第二位的话，反馈里会出现什么？', choices: ['两条一样的反馈', '三条不同反馈'] },
      hints: [
        '对比三条反馈的开头编号。',
        '按 3 的那条脚本里写着“第2位”。',
        '把“第2位：希望有存档”改成“第3位：希望有存档”。',
      ],
    },
    {
      title: '重复按键不重复记录',
      goal: '同一个键连按两次，反馈墙会出现两条一样的话。加一个“列表里还没有这句话”的判断，重复按键就不再加。',
      hints: [
        '先在列表里查这句话在不在。',
        '用“列表包含”配合“不成立”。',
        '把加入列表和计数放进“如果 不成立”里面。',
      ],
    },
    {
      title: '总结收到的反馈',
      goal: '三条反馈都记下后，测试员要说“收到 3 条反馈”，提醒大家可以开始改进。连开两轮也要各自从空列表开始。',
      hints: [
        '用反馈数判断是不是已经三条。',
        '在计数之后加一句总结。',
        '绿旗时清空列表和反馈数。',
      ],
    },
  ],
}
