// G3 G3-U3 Golden Scratch 课堂：每课一个已验证的正反例（SYS-105 要求每个试玩课程至少有一关同时有正确示例和错误示例）。
// 正例 = 完整作品从第一关起三关全过；反例 = 初始工程第一关判定不通过。两者均由本单元 courses.test.ts（starter / solution 工程实测）与 E2E spec 实证，
// 不是凭空写的教学断言。逐关正反例由课程作者后续补齐，本文件只登记已验证的整课一对。
export type G3GoldenStep = { id: string; solutions: string[]; counterExamples: string[] }
export type G3GoldenLesson = { id: string; steps: G3GoldenStep[] }

export const g3U3GoldenLessons: Record<string, G3GoldenLesson> = {
  'G3-U3-L01': {
    id: 'G3-U3-L01',
    steps: [
      { id: 'golden', solutions: ['把日落门槛改成 17.9，三关判定全过'], counterExamples: ['初始工程日落门槛不是 17.9，第一关判定不通过'] },
    ],
  },
  'G3-U3-L02': {
    id: 'G3-U3-L02',
    steps: [
      { id: 'golden', solutions: ['把雨滴下落改成 −8，三关判定全过'], counterExamples: ['初始工程雨滴下落不是 −8，第一关判定不通过'] },
    ],
  },
  'G3-U3-L03': {
    id: 'G3-U3-L03',
    steps: [
      { id: 'golden', solutions: ['把随机范围改成 1 到 6，三关判定全过'], counterExamples: ['初始工程随机范围不是 1 到 6，第一关判定不通过'] },
    ],
  },
  'G3-U3-L04': {
    id: 'G3-U3-L04',
    steps: [
      { id: 'golden', solutions: ['把下边界速度改成正数，三关判定全过'], counterExamples: ['初始工程下边界速度不是正数，第一关判定不通过'] },
    ],
  },
  'G3-U3-L05': {
    id: 'G3-U3-L05',
    steps: [
      { id: 'golden', solutions: ['把狐狸繁殖门槛 30 改成 3，三关判定全过'], counterExamples: ['初始工程狐狸繁殖门槛是 30，第一关判定不通过'] },
    ],
  },
  'G3-U3-L06': {
    id: 'G3-U3-L06',
    steps: [
      { id: 'golden', solutions: ['把骰子展板的雨滴改成骰子，三关判定全过'], counterExamples: ['初始工程骰子展板上还是雨滴，第一关判定不通过'] },
    ],
  },
}
