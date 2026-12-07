/**
 * G0-U4 课后练习：条件与小游戏。
 *
 * 六节课都复用课堂同一个真实网格 / 条件执行器与 Grid 练习适配器；
 * 练习只换关卡参数（桥、松果、信号灯、水坑、钥匙门的位置与目标）和
 * 练习目标 / 提示，解法由引擎现场运行判定，不把课堂关卡照搬给孩子。
 */
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import type {
  GridPracticeExercise,
  GridPracticeLevel,
  PracticeHints,
  UnitPracticeProject,
} from './practice-model'

const UNIT = 'G0-U4'
const TRACK = 'G0' as const
const F = 'move_forward'
const PULL = 'pull_lever'
const PICK = 'pick_pinecone'
const PRESS = 'press_signal'
const JUMP = 'jump_forward'
const KEY = 'pick_key'
const DOOR = 'open_door'
const IF = 'if_else'
const REPEAT = 'repeat_times'

const f: ProgramBlock = { type: F }
const pull: ProgramBlock = { type: PULL }
const pick: ProgramBlock = { type: PICK }
const press: ProgramBlock = { type: PRESS }
const jump: ProgramBlock = { type: JUMP }
const key: ProgramBlock = { type: KEY }
const door: ProgramBlock = { type: DOOR }

const P = (...blocks: ProgramBlock[]): ProgramBlock[] => [{ type: 'when_start' }, ...blocks]
const ifb = (condition: string, then: ProgramBlock[], otherwise: ProgramBlock[] = []): ProgramBlock => ({
  type: IF,
  condition,
  then,
  else: otherwise,
})
const rep = (times: number, ...body: ProgramBlock[]): ProgramBlock => ({ type: REPEAT, times, body })
const fs = (count: number) => Array.from({ length: count }, () => f)
const walkOrJump = () => ifb('front_clear', [f], [jump])

const bridgeLevel = (goalX: number, waterX: number[], leverX = 1) => ({
  cols: goalX + 1,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  water: waterX.map((x) => ({ x, y: 0 })),
  bridge: waterX.map((x) => ({ x, y: 0 })),
  lever: { x: leverX, y: 0 },
})

const pineLevel = (goalX: number, pineconesX: number[], need: number) => ({
  cols: goalX + 1,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  pinecones: pineconesX.map((x) => ({ x, y: 0 })),
  needPinecones: need,
})

const signalLevel = (goalX: number, buttonX: number, crosswalkX: number[]) => ({
  cols: goalX + 1,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  signalButton: { x: buttonX, y: 0 },
  crosswalk: crosswalkX.map((x) => ({ x, y: 0 })),
  signal: 'red' as const,
})

const gapLevel = (goalX: number, waterX: number[]) => ({
  cols: goalX + 1,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  water: waterX.map((x) => ({ x, y: 0 })),
})

const keyLevel = (goalX: number, keyX: number, doorX: number) => ({
  cols: goalX + 1,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  key: { x: keyX, y: 0 },
  door: { x: doorX, y: 0 },
})

const base = {
  unitId: UNIT,
  track: TRACK,
  engine: 'grid' as const,
  starterBlocks: [] as ProgramBlock[],
}

function gx(
  lessonId: string,
  kind: GridPracticeExercise['kind'],
  title: string,
  scenario: string,
  goal: string,
  minutes: [number, number],
  hints: PracticeHints,
  allowedBlocks: string[],
  level: GridPracticeExercise['level'],
  solutions: ProgramBlock[][],
  counterExamples: GridPracticeExercise['counterExamples'],
  extra: Partial<GridPracticeExercise> = {},
): GridPracticeExercise {
  return {
    ...base,
    id: `${lessonId}/${kind}`,
    lessonId,
    kind,
    title,
    scenario,
    goal,
    minutes,
    hints,
    allowedBlocks,
    level,
    solutions,
    counterExamples,
    transfer: '桥、松果、信号灯、水坑和钥匙门的位置都换了；判断仍然来自真实运行时的状态，不是背课堂路线。',
    ...extra,
  }
}

const L01: GridPracticeLevel = {
  lessonId: 'G0-U4-L01',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    gx(
      'G0-U4-L01', 'basic', '更远的树屋',
      '木桥后面的树屋搬远了一格。小狐狸还是要先到开关，把桥放下，再走过河。',
      '先走到第 2 格拉下开关，再一直走到第 6 格树屋；木桥没放下时不能上桥。',
      [5, 10],
      ['先看看开关在哪一格，桥和小河在哪几格。', '开关只需要拉一次，桥放下以后才是干地。', '走到第 2 格拉开关，然后连续向前走四格。'],
      ['when_start', F, PULL, IF],
      bridgeLevel(5, [2, 3]),
      [P(f, pull, ...fs(4))],
      [{ program: P(f, f), failure: 'bridge_closed' }],
      { starterBlocks: P(f) },
    ),
    gx(
      'G0-U4-L01', 'advanced', '两段桥',
      '这条河上有两段木桥，中间隔着干地。开关在岸边，拉一次会把两段桥一起放下。',
      '先拉下开关，再走过两段桥到第 7 格；只拉一次开关，不能漏掉第二段桥。',
      [10, 15],
      ['两段桥都受同一个开关控制。', '先拉开关，再一段一段往前走。', '走到第 2 格拉开关，然后向前走五格到树屋。'],
      ['when_start', F, PULL, IF],
      bridgeLevel(6, [2, 4]),
      [P(f, pull, ...fs(5))],
      [{ program: P(f, pull, pull, f), failure: 'bridge_closed' }],
      { starterBlocks: P(f, pull) },
    ),
    gx(
      'G0-U4-L01', 'creative', '我选树屋距离',
      '树屋可以放在桥后第 1、2 或 3 格。先选一个位置，再让程序先拉桥、后过桥。',
      '选一个树屋位置，先拉下开关，再按实际格数走过桥；到达你选的那一格才算通过。',
      [15, 30],
      ['树屋越远，拉完开关后要多走几格。', '开关只拉一次，桥放下后条件一直是真的。', '例如树屋在桥后第 3 格：向前一格、拉开关、再向前走五格。'],
      ['when_start', F, PULL, IF],
      bridgeLevel(4, [2, 3]),
      [P(f, pull, ...fs(3)), P(f, pull, ...fs(4)), P(f, pull, ...fs(5))],
      [{ program: P(f, f), failure: 'bridge_closed' }],
      {
        kind: 'creative',
        starterBlocks: P(f, pull),
        goalChoices: [
          { cell: { x: 4, y: 0 }, label: '桥后第 1 格', level: bridgeLevel(4, [2, 3]) },
          { cell: { x: 5, y: 0 }, label: '桥后第 2 格', level: bridgeLevel(5, [2, 3]) },
          { cell: { x: 6, y: 0 }, label: '桥后第 3 格', level: bridgeLevel(6, [2, 3]) },
        ],
      },
    ),
  ],
}

const L02: GridPracticeLevel = {
  lessonId: 'G0-U4-L02',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    gx(
      'G0-U4-L02', 'basic', '松果换了位置',
      '三颗松果不再在原来的格子上，而是换到了 3、5、7 格。树洞在第 8 格。',
      '每经过一颗松果就停下来捡，捡够三颗后走到第 8 格树洞。',
      [5, 10],
      ['先数松果：3、5、7 格各一颗。', '走过一颗松果的格子时，停下来捡一次。', '走到第 3、5、7 格各捡一次，最后走到第 8 格。'],
      ['when_start', F, PICK, IF],
      pineLevel(7, [2, 4, 6], 3),
      [P(f, f, pick, f, f, pick, f, f, pick, f)],
      [{ program: P(...fs(7)), failure: 'pinecones_missed' }],
      { starterBlocks: P(f, f) },
    ),
    gx(
      'G0-U4-L02', 'advanced', '四颗松果',
      '路上有四颗松果，分别在 2、4、6、8 格；树洞在第 9 格。数量不够不能回家。',
      '把四颗松果全部捡起来，再走到第 9 格树洞；漏掉任何一颗都不算通过。',
      [10, 15],
      ['数一数松果：2、4、6、8 格。', '每捡一颗，数量才增加一；四颗都要捡。', '走到每颗松果的格子捡一次，最后走到第 9 格。'],
      ['when_start', F, PICK, IF, REPEAT],
      pineLevel(8, [1, 3, 5, 7], 4),
      [P(f, pick, f, f, pick, f, f, pick, f, f, pick, f)],
      [{ program: P(f, pick, f, f, pick, f, f, pick, f), failure: 'pinecones_missed' }],
      { starterBlocks: P(f, pick) },
    ),
    gx(
      'G0-U4-L02', 'creative', '我选树洞位置',
      '三颗松果在 2、4、6 格。树洞可以搬到第 7、8 或 9 格。',
      '选一个树洞位置，把三颗松果都捡起来，再走到你选的那一格。',
      [15, 30],
      ['松果位置不变，变的只是最后多走几格。', '先保证三颗松果都捡到，再数到树洞的步数。', '例如树洞在第 9 格：捡完第三颗后，再向前走三格。'],
      ['when_start', F, PICK, IF],
      pineLevel(6, [1, 3, 5], 3),
      [
        P(f, pick, f, f, pick, f, f, pick, f),
        P(f, pick, f, f, pick, f, f, pick, f, f),
        P(f, pick, f, f, pick, f, f, pick, f, f, f),
      ],
      [{ program: P(...fs(6)), failure: 'pinecones_missed' }],
      {
        kind: 'creative',
        starterBlocks: P(f, pick),
        goalChoices: [
          { cell: { x: 6, y: 0 }, label: '第 7 格', level: pineLevel(6, [1, 3, 5], 3) },
          { cell: { x: 7, y: 0 }, label: '第 8 格', level: pineLevel(7, [1, 3, 5], 3) },
          { cell: { x: 8, y: 0 }, label: '第 9 格', level: pineLevel(8, [1, 3, 5], 3) },
        ],
      },
    ),
  ],
}

const L03: GridPracticeLevel = {
  lessonId: 'G0-U4-L03',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    gx(
      'G0-U4-L03', 'basic', '更长的斑马线',
      '信号灯按钮在第 2 格，斑马线有 3、4 两格，目标搬到第 6 格。',
      '先按一下按钮把灯变绿，再走过 3、4 格斑马线，最后走到第 6 格。',
      [5, 10],
      ['按钮在第 2 格，按一次就变绿。', '灯是红色时不能踏上斑马线。', '向前走到按钮、按一下，再连续向前走四格。'],
      ['when_start', F, PRESS, IF],
      signalLevel(5, 1, [2, 3]),
      [P(f, press, ...fs(4))],
      [{ program: P(f, f), failure: 'red_light' }],
      { starterBlocks: P(f) },
    ),
    gx(
      'G0-U4-L03', 'advanced', '按钮在后面',
      '按钮搬到了第 3 格，斑马线在 4、5 格，目标在第 7 格。',
      '先走到第 3 格按按钮，灯变绿后走过斑马线，再到第 7 格。',
      [10, 15],
      ['按钮不在第 2 格，要先走两格。', '按完按钮再上斑马线；红灯时会被拦住。', '向前走两格、按按钮，再向前走四格。'],
      ['when_start', F, PRESS, IF],
      signalLevel(6, 2, [3, 4]),
      [P(f, f, press, ...fs(4))],
      [{ program: P(f, f, f), failure: 'red_light' }],
      { starterBlocks: P(f, f) },
    ),
    gx(
      'G0-U4-L03', 'creative', '我选马路对面',
      '按钮在第 2 格，斑马线在 3、4 格。对面目标可以选对面第 1、2 或 3 格。',
      '选一个目标位置，按一次按钮变绿，再安全走过斑马线到目标。',
      [15, 30],
      ['按钮按一次就好，按两次又会变红。', '先按按钮，确认绿灯后再上斑马线。', '例如目标在对面第 3 格：按完按钮后向前走五格。'],
      ['when_start', F, PRESS, IF],
      signalLevel(4, 1, [2, 3]),
      [P(f, press, ...fs(3)), P(f, press, ...fs(4)), P(f, press, ...fs(5))],
      [{ program: P(f, f), failure: 'red_light' }],
      {
        kind: 'creative',
        starterBlocks: P(f, press),
        goalChoices: [
          { cell: { x: 4, y: 0 }, label: '对面第 1 格', level: signalLevel(4, 1, [2, 3]) },
          { cell: { x: 5, y: 0 }, label: '对面第 2 格', level: signalLevel(5, 1, [2, 3]) },
          { cell: { x: 6, y: 0 }, label: '对面第 3 格', level: signalLevel(6, 1, [2, 3]) },
        ],
      },
    ),
  ],
}

const L04: GridPracticeLevel = {
  lessonId: 'G0-U4-L04',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    gx(
      'G0-U4-L04', 'basic', '水坑换了格子',
      '这次水坑在第 3 格，目标在第 5 格。每一步都要先看前面，再决定走还是跳。',
      '每一格先判断前面干不干净：干净就向前走，有水就向前跳，最后到第 5 格。',
      [5, 10],
      ['先检查第 2 格前面：第 3 格是水。', '条件为假时走“否则”，用跳。', '接三次判断：走到第 2 格、跳过第 3 格、再走到第 5 格。'],
      ['when_start', F, JUMP, IF],
      gapLevel(4, [2]),
      [P(walkOrJump(), walkOrJump(), walkOrJump())],
      [{ program: P(f, f), failure: 'fell_in_water' }],
      { starterBlocks: P(walkOrJump()) },
    ),
    gx(
      'G0-U4-L04', 'advanced', '三个水坑',
      '水坑在 2、4、6 格，目标在第 7 格。每次跳过水坑后，前面还是水。',
      '每一格都重新判断：前面有水就跳，是干地就走，连续跳过三个水坑到第 7 格。',
      [10, 15],
      ['不能只判断一次：跳过第 1 个水坑后，前面还有水坑。', '条件要用“前面没有石头和水”。', '连续接三次“如果前面干净就走，否则跳”。'],
      ['when_start', F, JUMP, IF],
      gapLevel(6, [1, 3, 5]),
      [P(walkOrJump(), walkOrJump(), walkOrJump())],
      [{ program: P(f, f), failure: 'fell_in_water' }],
      { starterBlocks: P(walkOrJump()) },
    ),
    gx(
      'G0-U4-L04', 'creative', '我选水坑终点',
      '水坑在 2、4 格。目标可以选第 4、5 或 6 格。',
      '选一个目标，每一格都先判断，再决定走还是跳；到目标才算通过。',
      [15, 30],
      ['先数水坑：2、4 格。', '目标在第 5 格时，两次跳就到；更远还要继续判断。', '跳到第 3、5 格后，再按目标补走。'],
      ['when_start', F, JUMP, IF],
      gapLevel(3, [1]),
      [
        P(walkOrJump(), f),
        P(walkOrJump(), walkOrJump()),
        P(walkOrJump(), walkOrJump(), f),
      ],
      [{ program: P(f, f), failure: 'fell_in_water' }],
      {
        kind: 'creative',
        starterBlocks: P(walkOrJump()),
        goalChoices: [
          { cell: { x: 3, y: 0 }, label: '第 4 格', level: gapLevel(3, [1]) },
          { cell: { x: 4, y: 0 }, label: '第 5 格', level: gapLevel(4, [1, 3]) },
          { cell: { x: 5, y: 0 }, label: '第 6 格', level: gapLevel(5, [1, 3]) },
        ],
      },
    ),
  ],
}

const L05: GridPracticeLevel = {
  lessonId: 'G0-U4-L05',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    gx(
      'G0-U4-L05', 'basic', '钥匙换了位置',
      '金钥匙在第 3 格，树洞门在第 5 格，小鸟在第 6 格。',
      '先走到第 3 格捡钥匙，走到门旁边开门，再走到第 6 格救小鸟。',
      [5, 10],
      ['钥匙在第 3 格，不在第 2 格。', '开门要站在门旁边的格子，并且手里有钥匙。', '向前走两格捡钥匙，再向前一格开门，最后走两格。'],
      ['when_start', F, KEY, DOOR, IF],
      keyLevel(5, 2, 4),
      [P(f, f, key, f, door, f, f)],
      [{ program: P(f, f, f, f), failure: 'door_locked' }],
      { starterBlocks: P(f, f) },
    ),
    gx(
      'G0-U4-L05', 'advanced', '更远的树洞',
      '钥匙在第 2 格，门在第 4 格，小鸟在第 6 格。门后多走一段路。',
      '捡钥匙、开门后继续走到第 6 格；顺序错了门不会开。',
      [10, 15],
      ['先捡钥匙，再到门旁边开门。', '开门以后才能穿过门那一格。', '向前一格捡钥匙，再向前一格开门，最后走三格。'],
      ['when_start', F, KEY, DOOR, IF],
      keyLevel(5, 1, 3),
      [P(f, key, f, door, f, f, f)],
      [{ program: P(f, f, f), failure: 'door_locked' }],
      { starterBlocks: P(f, key) },
    ),
    gx(
      'G0-U4-L05', 'creative', '我选小鸟的新树洞',
      '钥匙在第 2 格，门在第 4 格。小鸟的树洞可以搬到门后第 1、2 或 3 格。',
      '选一个树洞位置，按“捡钥匙 → 开门 → 走过去”的顺序救小鸟。',
      [15, 30],
      ['钥匙和门的位置不变，只有门后要走的路变长。', '先捡钥匙，再走到门旁边开门。', '例如树洞在门后第 3 格：开门后再向前走四格。'],
      ['when_start', F, KEY, DOOR, IF],
      keyLevel(4, 1, 3),
      [
        P(f, key, f, door, f, f),
        P(f, key, f, door, f, f, f),
        P(f, key, f, door, f, f, f, f),
      ],
      [{ program: P(f, f, f), failure: 'door_locked' }],
      {
        kind: 'creative',
        starterBlocks: P(f, key),
        goalChoices: [
          { cell: { x: 4, y: 0 }, label: '门后第 1 格', level: keyLevel(4, 1, 3) },
          { cell: { x: 5, y: 0 }, label: '门后第 2 格', level: keyLevel(5, 1, 3) },
          { cell: { x: 6, y: 0 }, label: '门后第 3 格', level: keyLevel(6, 1, 3) },
        ],
      },
    ),
  ],
}

const L06: GridPracticeLevel = {
  lessonId: 'G0-U4-L06',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    gx(
      'G0-U4-L06', 'basic', '更远的毕业树屋',
      '三颗松果还在 2、5、8 格，毕业树屋搬到了第 11 格。',
      '把三颗松果都捡起来，再走到第 11 格；重复里的动作顺序不能乱。',
      [5, 10],
      ['每颗松果之间隔两格干地。', '一轮是：走到松果、捡起来、再走两格。', '把“走、捡、走、走”重复三次，最后再补走一格。'],
      ['when_start', F, PICK, REPEAT, IF],
      pineLevel(10, [1, 4, 7], 3),
      [P(rep(3, f, pick, f, f), f)],
      [{ program: P(rep(2, f, pick, f, f)), failure: 'pinecones_missed' }],
      { starterBlocks: P(rep(2, f, pick, f, f)) },
    ),
    gx(
      'G0-U4-L06', 'advanced', '四颗松果的毕业冒险',
      '四颗松果在 2、5、8、11 格，毕业树屋在第 13 格。',
      '每一轮处理一颗松果，重复四次后走到第 13 格；次数少了会漏捡。',
      [10, 15],
      ['每轮走一格到松果、捡起、再走两格。', '四颗松果要重复四次。', '重复四次“走、捡、走、走”。'],
      ['when_start', F, PICK, REPEAT, IF],
      pineLevel(12, [1, 4, 7, 10], 4),
      [P(rep(4, f, pick, f, f))],
      [{ program: P(rep(3, f, pick, f, f)), failure: 'pinecones_missed' }],
      { starterBlocks: P(rep(3, f, pick, f, f)) },
    ),
    gx(
      'G0-U4-L06', 'creative', '我选毕业树屋',
      '三颗松果在 2、5、8 格。毕业树屋可以放在第 10、11 或 12 格。',
      '选一个树屋位置，捡够三颗松果后再走到那里；重复次数和最后的步数都要自己算。',
      [15, 30],
      ['松果位置不变，最后补走的格数随树屋变化。', '先保证重复三次把三颗松果都捡到。', '例如树屋在第 12 格：重复三次后，再向前走两格。'],
      ['when_start', F, PICK, REPEAT, IF],
      pineLevel(9, [1, 4, 7], 3),
      [
        P(rep(3, f, pick, f, f)),
        P(rep(3, f, pick, f, f), f),
        P(rep(3, f, pick, f, f), f, f),
      ],
      [{ program: P(rep(2, f, pick, f, f)), failure: 'pinecones_missed' }],
      {
        kind: 'creative',
        starterBlocks: P(rep(2, f, pick, f, f)),
        goalChoices: [
          { cell: { x: 9, y: 0 }, label: '第 10 格', level: pineLevel(9, [1, 4, 7], 3) },
          { cell: { x: 10, y: 0 }, label: '第 11 格', level: pineLevel(10, [1, 4, 7], 3) },
          { cell: { x: 11, y: 0 }, label: '第 12 格', level: pineLevel(11, [1, 4, 7], 3) },
        ],
      },
    ),
  ],
}

export const G0_U4_PRACTICE: Record<string, GridPracticeLevel> = {
  'G0-U4-L01': L01,
  'G0-U4-L02': L02,
  'G0-U4-L03': L03,
  'G0-U4-L04': L04,
  'G0-U4-L05': L05,
  'G0-U4-L06': L06,
}

export const G0_U4_PROJECT: UnitPracticeProject = {
  id: 'G0-U4/project',
  unitId: UNIT,
  track: TRACK,
  title: '我的森林毕业冒险',
  theme: '把条件判断、计数和重复串成一条完整的毕业路线：遇到松果就捡，捡够四颗才能回到毕业树屋。',
  knowledge: ['先看状态再决定动作', '每颗松果只捡一次', '把“走、捡、走”放进重复', '次数和最后步数都要自己算'],
  goals: ['捡起路上全部四颗松果', '没有在空地上乱捡', '最后走到第 13 格毕业树屋'],
  engine: 'grid',
  allowedBlocks: ['when_start', F, PICK, REPEAT, IF],
  starterBlocks: P(rep(3, f, pick, f, f)),
  suggestions: ['先看四颗松果各在第几格。', '一轮“走、捡、走、走”处理一颗松果。', '如果漏捡，检查重复次数是不是少了一轮。'],
  objectiveAcceptance: [
    '真实网格引擎判定：四颗松果都捡到，且没有在非松果格重复捡',
    '程序没有掉进水坑或走出地图',
    '最后停在毕业树屋所在格',
  ],
  creativeExtensions: ['把毕业树屋搬远一格，重新计算重复后的步数', '把重复里的动作顺序讲给家人听', '设计一条新的松果路线并说明为什么这样重复'],
  showcase: '作品中心会保留这次的毕业冒险程序；重新打开后可以再运行，也可以继续改次数。',
  level: pineLevel(12, [1, 4, 7, 10], 4),
  solutions: [P(rep(4, f, pick, f, f))],
  counterExamples: [
    { program: P(rep(3, f, pick, f, f)), failure: 'pinecones_missed' },
    { program: P(...fs(12)), failure: 'pinecones_missed' },
  ],
}
