// G3 G3-U1 Golden Scratch 课堂：每课一个已验证的正反例（SYS-105 要求每个试玩课程至少有一关同时有正确示例和错误示例）。
// 正例 = 完整作品从第一关起三关全过；反例 = 初始工程第一关判定不通过。两者均由本单元 courses.test.ts（starter / solution 工程实测）与 E2E spec 实证，
// 不是凭空写的教学断言。逐关正反例由课程作者后续补齐，本文件只登记已验证的整课一对。
export type G3GoldenStep = { id: string; solutions: string[]; counterExamples: string[] }
export type G3GoldenLesson = { id: string; steps: G3GoldenStep[] }

export const g3U1GoldenLessons: Record<string, G3GoldenLesson> = {
  'G3-U1-L01': {
    id: 'G3-U1-L01',
    steps: [
      { id: 'golden', solutions: ['尺寸参数接进移动积木、尺寸序列改成 30 起步每次加 10、再加颜色参数，三关判定全过'], counterExamples: ['初始工程六颗星一样大，第一关判定不通过'] },
    ],
  },
  'G3-U1-L03': {
    id: 'G3-U1-L03',
    steps: [
      { id: 'golden', solutions: ['补齐三件装备、按位置取出绳索、清空背包，三关判定全过'], counterExamples: ['初始工程没有钥匙，也没有按位置删除，第一关判定不通过'] },
    ],
  },
  'G3-U1-L04': {
    id: 'G3-U1-L04',
    steps: [
      { id: 'golden', solutions: ['造型映射接好、受伤时不再前冲、只扣一次生命并退开恢复，三关判定全过'], counterExamples: ['初始工程没有造型映射，第一关判定不通过'] },
    ],
  },
  'G3-U1-L05': {
    id: 'G3-U1-L05',
    steps: [
      { id: 'golden', solutions: ['按关卡生成敌机、退场和跑道接好、清空名单后两次运行都是五架，三关判定全过'], counterExamples: ['初始工程只按固定 3 架生成，第一关判定不通过'] },
    ],
  },
  'G3-U1-L06': {
    id: 'G3-U1-L06',
    steps: [
      { id: 'golden', solutions: ['开火有光弹、胜利与失败条件齐全、R 键完整复位并重新生成敌机，三关判定全过'], counterExamples: ['初始工程开火没有光弹，第一关判定不通过'] },
    ],
  },
}
