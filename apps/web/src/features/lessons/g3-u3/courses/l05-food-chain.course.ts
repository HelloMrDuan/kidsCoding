import type { ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

export const course: ScratchGoldenCourse = {
  id: 'G3-U3-L05',
  title: '生态食物链模拟',
  story: '草地上有草、兔子和狐狸。兔子吃草会繁殖，狐狸吃兔子也会繁殖。可狐狸脚本里的繁殖门槛多写了一个 0，写成“兔 > 30”，兔子再多也等不到。先修好门槛，再让兔子按草量繁殖，最后每年记录兔子数量。',
  sample: '/scratch-samples/g3-u3-l05-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '食物链模拟完成',
  badge: '生态观察员',
  nextLessonId: 'G3-U3-L06',
  activities: [
    {
      title: '狐狸只吃兔子',
      goal: '点绿旗看数量变化：狐狸几乎不繁殖，因为门槛写成了 30。把“兔 > 30”里的 30 改成 3，让狐狸在兔子够多时繁殖。',
      prediction: { question: '狐狸繁殖的门槛应该是兔子多于几只？', choices: ['3 只', '30 只'] },
      hints: [
        '狐狸吃兔子，繁殖条件应该看兔子。',
        '找到狐狸增加前的那一个“如果”。',
        '把条件里的 30 改成 3。',
      ],
    },
    {
      title: '兔子按草量繁殖',
      goal: '现在兔子每年固定 +1。改成按草量繁殖：用“草 ÷ 10 向下取整”作为每年新增兔子数，草越多兔子繁殖越多。',
      hints: [
        '草 20 时应该能多繁殖几只，草 5 时一只也不多。',
        '除法之后用“向下取整”得到整数。',
        '把固定的 1 换成“floor(草 ÷ 10)”。',
      ],
    },
    {
      title: '每 10 年记录兔子数量',
      goal: '用“年 除以 10 的余数 = 0”判断，每 10 年把兔子数量加入“生态记录”列表，方便画变化曲线。',
      hints: [
        '年份每增加 1，判断是不是整十年。',
        '余数为 0 表示正好到 10 的倍数。',
        '把“兔”加入列表，不要加入草或狐。',
      ],
    },
  ],
}
