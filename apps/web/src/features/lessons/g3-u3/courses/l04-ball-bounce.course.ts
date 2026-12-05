import type { ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

export const course: ScratchGoldenCourse = {
  id: 'G3-U3-L04',
  title: '小球反弹物理',
  story: '小球在实验箱里来回弹跳。可它碰到下边界时速度仍然是 −2，于是一直往下钻，再也不回来。先修好下边界的速度方向，再让每次反弹后速度变快一点，最后播报反弹次数。',
  sample: '/scratch-samples/g3-u3-l04-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '小球反弹完成',
  badge: '物理实验员',
  nextLessonId: 'G3-U3-L05',
  activities: [
    {
      title: '让小球从下边界弹回',
      goal: '点绿旗，小球落到下边界后继续往下走，反弹次数不再增加。把下边界判断里的“将速度y设为 −2”改成 2，让小球向上弹回。',
      prediction: { question: '小球碰到下边界后，速度y 应该是什么方向？', choices: ['负数，继续往下', '正数，向上弹回'] },
      hints: [
        '看小球碰到下边界那一帧，y 坐标和速度y 的符号。',
        '速度y 为正数时 y 坐标增加，向上运动。',
        '把下边界的 −2 改成 2。',
      ],
    },
    {
      title: '每次反弹快一点',
      goal: '现在小球速度一直不变。把四个边界判断里的“速度 = 速度 × −1”改成“速度 = 速度 × −1.25”，让每次反弹后速度增加 25%。',
      hints: [
        '反弹既要换方向，又可以让速度变大。',
        '把乘以 −1 换成乘以 −1.25。',
        '四个边界（左右上下）都要改。',
      ],
    },
    {
      title: '播报反弹次数',
      goal: '每次反弹都让“反弹次数”加 1，并说出“反弹 次数”，方便观察能量变化。',
      hints: [
        '每碰到一个边界都要计数。',
        '计数后马上说，别放在循环外。',
        '用“连接”把“反弹 ”和次数拼起来。',
      ],
    },
  ],
}
