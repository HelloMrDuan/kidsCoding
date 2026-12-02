// G3 G3-U2 Golden Scratch 课堂：每课一个已验证的正反例（SYS-105 要求每个试玩课程至少有一关同时有正确示例和错误示例）。
// 正例 = 完整作品从第一关起三关全过；反例 = 初始工程第一关判定不通过。两者均由本单元 courses.test.ts（starter / solution 工程实测）与 E2E spec 实证，
// 不是凭空写的教学断言。逐关正反例由课程作者后续补齐，本文件只登记已验证的整课一对。
export type G3GoldenStep = { id: string; solutions: string[]; counterExamples: string[] }
export type G3GoldenLesson = { id: string; steps: G3GoldenStep[] }

export const g3U2GoldenLessons: Record<string, G3GoldenLesson> = {
  'G3-U2-L01': {
    id: 'G3-U2-L01',
    steps: [
      { id: 'golden', solutions: ['给空格接上切背景与广播，三关判定全过'], counterExamples: ['初始工程空格没有接切背景与广播，第一关判定不通过'] },
    ],
  },
  'G3-U2-L02': {
    id: 'G3-U2-L02',
    steps: [
      { id: 'golden', solutions: ['修正三个接收广播的背景，三关判定全过'], counterExamples: ['初始工程三个接收广播的背景有错，第一关判定不通过'] },
    ],
  },
  'G3-U2-L03': {
    id: 'G3-U2-L03',
    steps: [
      { id: 'golden', solutions: ['把第三把钥匙放进背包并隐藏，三关判定全过'], counterExamples: ['初始工程第三把钥匙不在背包里，第一关判定不通过'] },
    ],
  },
  'G3-U2-L04': {
    id: 'G3-U2-L04',
    steps: [
      { id: 'golden', solutions: ['把右边界速度改成负数，三关判定全过'], counterExamples: ['初始工程右边界速度不是负数，第一关判定不通过'] },
    ],
  },
  'G3-U2-L05': {
    id: 'G3-U2-L05',
    steps: [
      { id: 'golden', solutions: ['给受伤补上冷却赋值，三关判定全过'], counterExamples: ['初始工程受伤没有冷却赋值，第一关判定不通过'] },
    ],
  },
  'G3-U2-L06': {
    id: 'G3-U2-L06',
    steps: [
      { id: 'golden', solutions: ['把开门条件改成三把钥匙，三关判定全过'], counterExamples: ['初始工程开门条件不是三把钥匙，第一关判定不通过'] },
    ],
  },
}
