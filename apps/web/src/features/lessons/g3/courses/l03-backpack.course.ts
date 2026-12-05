import type { ScratchGoldenCourse } from '../../golden-scratch/scratch-course-editor'

export const course: ScratchGoldenCourse = {
  id: 'G3-U1-L03',
  title: '列表管理背包',
  story: '探险机器人要出发了。背包用一张 Scratch 列表记录装备，可管理员把“绳索”写成了“绳子”，还漏了钥匙。整理好背包，再用位置删除取出中间那件，最后让重复探险也保持整洁。',
  sample: '/scratch-samples/g3-u1-l03-golden-starter.sb3',
  fitPhone: true,
  completionTitle: '背包整理完成',
  badge: '背包整理师',
  nextLessonId: 'G3-U1-L04',
  activities: [
    {
      title: '补齐三件装备',
      goal: '运行一次，看看背包列表。把写错的“绳子”改成“绳索”，并在末尾加入“钥匙”，让背包依次是罗盘、绳索、钥匙。',
      hints: [
        '列表监视器就在舞台左上角，能看到每次加入的内容。',
        '找到“将……加入背包”积木，检查文字是不是写错了。',
        '把第二块加入积木的文字改成“绳索”，再补一块“将钥匙加入背包”。',
      ],
    },
    {
      title: '取出中间的绳索',
      goal: '三件装备已经齐了。用“删除背包的第 2 项”取出绳索，让背包剩下罗盘和钥匙。',
      prediction: { question: '删除第 2 项以后，钥匙会排在第几项？', choices: ['第 1 项', '第 2 项', '第 3 项'] },
      hints: [
        '列表的项从 1 开始数：罗盘是第 1 项，绳索是第 2 项。',
        '在列表分类找“删除背包的第几项”。',
        '把数字填成 2，放在两次加入之后，保存后再看列表监视器。',
      ],
    },
    {
      title: '重复探险也不重复装备',
      goal: '连点两次绿旗，观察背包会不会变成六件。在绿旗开头先清空背包，再做整理；验证两次运行的背包都一样。',
      hints: [
        'Scratch 的列表不会因为重新运行就自动清空。',
        '列表分类里有“删除背包的全部项目”。',
        '把它接在绿旗下面、第一次加入之前，然后连续检查两次。',
      ],
    },
  ],
}
