// G3 G3-U4 Golden Scratch 课堂：每课一个已验证的正反例（SYS-105 要求每个试玩课程至少有一关同时有正确示例和错误示例）。
// 正例 = 完整作品从第一关起三关全过；反例 = 初始工程第一关判定不通过。两者均由本单元 courses.test.ts（starter / solution 工程实测）与 E2E spec 实证，
// 不是凭空写的教学断言。逐关正反例由课程作者后续补齐，本文件只登记已验证的整课一对。
export type G3GoldenStep = { id: string; solutions: string[]; counterExamples: string[] }
export type G3GoldenLesson = { id: string; steps: G3GoldenStep[] }

export const g3U4GoldenLessons: Record<string, G3GoldenLesson> = {
  'G3-U4-L01': {
    id: 'G3-U4-L01',
    steps: [
      { id: 'golden', solutions: ['把随机上界从 3 改成 4，三关判定全过'], counterExamples: ['初始工程随机上界是 3，第一关判定不通过'] },
    ],
  },
  'G3-U4-L02': {
    id: 'G3-U4-L02',
    steps: [
      { id: 'golden', solutions: ['把太空基地和机器人换成森林营地和探险小猫，三关判定全过'], counterExamples: ['初始工程还是太空基地和机器人，第一关判定不通过'] },
    ],
  },
  'G3-U4-L03': {
    id: 'G3-U4-L03',
    steps: [
      { id: 'golden', solutions: ['把通关判断的 0 改成 5，三关判定全过'], counterExamples: ['初始工程通关判断是 0，第一关判定不通过'] },
    ],
  },
  'G3-U4-L04': {
    id: 'G3-U4-L04',
    steps: [
      { id: 'golden', solutions: ['把第三位测试员的编号从 2 改成 3，三关判定全过'], counterExamples: ['初始工程第三位测试员编号是 2，第一关判定不通过'] },
    ],
  },
  'G3-U4-L05': {
    id: 'G3-U4-L05',
    steps: [
      { id: 'golden', solutions: ['把速度乘数从 0 改成 1，三关判定全过'], counterExamples: ['初始工程速度乘数是 0，第一关判定不通过'] },
    ],
  },
  'G3-U4-L06': {
    id: 'G3-U4-L06',
    steps: [
      { id: 'golden', solutions: ['把游戏名从“未命名”改成“星星大冒险”，三关判定全过'], counterExamples: ['初始工程游戏名还是“未命名”，第一关判定不通过'] },
    ],
  },
}
