/**
 * G0-U3 课后练习：四节网格课（规律 / 水坑 / 浇水 / 围栏）与两节事件课
 * （萤火虫同步 / 节奏演出）使用课堂同一套引擎。练习只换场景与参数，
 * 解法由真实引擎重新验证，不把课堂答案预装给孩子。
 */
import type { Footprint } from '@/features/lessons/grid/grid-engine'
import type { EventLevel } from '@/features/lessons/event/event-engine'

import type {
  EventPracticeExercise,
  EventPracticeLevel,
  GridPracticeExercise,
  GridPracticeLevel,
  PracticeHints,
  UnitPracticeProject,
} from './practice-model'

const UNIT = 'G0-U3'
const TRACK = 'G0' as const
const F = 'move_forward'
const J = 'jump_forward'
const R = 'stamp_red'
const B = 'stamp_blue'
const W = 'water_plant'
const REPEAT = 'repeat_times'

const rep = (times: number, ...body: string[]) => ({ type: REPEAT, times, body: body.map((type) => ({ type })) })
const P = (...blocks: Array<string | { type: string; times?: number; body?: Array<{ type: string }> }>) =>
  [{ type: 'when_start' }, ...blocks.map((block) => (typeof block === 'string' ? { type: block } : block))]

const trail = (colors: Array<'red' | 'blue'>, rounds: number, y = 1): Footprint[] =>
  Array.from({ length: colors.length * rounds }, (_, index) => ({ x: index, y, color: colors[index % colors.length] }))
const puddles = (...xs: number[]) => xs.map((x) => ({ x, y: 1 }))
const pots = (...xs: number[]) => xs.map((x) => ({ x, y: 1 }))

const gridBase = {
  unitId: UNIT,
  track: TRACK,
  engine: 'grid' as const,
  starterBlocks: [] as GridPracticeExercise['starterBlocks'],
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
  solutions: GridPracticeExercise['solutions'],
  counterExamples: GridPracticeExercise['counterExamples'],
  extra: Partial<GridPracticeExercise> = {},
): GridPracticeExercise {
  return {
    ...gridBase,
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
    transfer: '同一个循环 / 方向概念换一条路、换一组数量，判定仍然来自真实网格引擎。',
    ...extra,
  }
}

const L01: GridPracticeLevel = {
  lessonId: 'G0-U3-L01',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    gx(
      'G0-U3-L01', 'basic', '蓝红蘑菇路',
      '小熊这次先踩蓝色脚印，再踩红色脚印：蓝、红、蓝、红……小狐狸要照着重印一条完整的小路。',
      '用重复积木，把“放蓝脚印、向前走、放红脚印、向前走”做 4 遍，走到小路尽头。',
      [5, 10],
      ['一个单元是“蓝、红”两个脚印。', '8 个脚印就是 4 个单元。', '“重复 4 次（放蓝脚印、向前走、放红脚印、向前走）”。'],
      ['when_start', R, B, F, REPEAT],
      { cols: 9, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 8, y: 1 }, footprints: trail(['blue', 'red'], 4), scenery: 'mushroompath' },
      [P(rep(4, B, F, R, F))],
      [
        { program: P(rep(3, B, F, R, F)), failure: 'pattern_short' },
        { program: P(rep(4, R, F, B, F)), failure: 'wrong_pattern' },
      ],
      { starterBlocks: P(B, F) },
    ),
    gx(
      'G0-U3-L01', 'advanced', '红红蓝的节奏',
      '这次一个单元有三个脚印：红、红、蓝。小路一共两组，共 6 个脚印。',
      '把“红、红、蓝”作为一个单元，用重复积木印两组，走到蘑菇屋。',
      [10, 15],
      ['先数一个单元：红、红、蓝，是 3 个脚印。', '6 个脚印正好两组，重复次数是 2。', '“重复 2 次（红、走、红、走、蓝、走）”。'],
      ['when_start', R, B, F, REPEAT],
      { cols: 7, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 6, y: 1 }, footprints: trail(['red', 'red', 'blue'], 2), scenery: 'mushroompath' },
      [P(rep(2, R, F, R, F, B, F))],
      [
        { program: P(rep(2, R, F, B, F)), failure: 'wrong_pattern' },
        { program: P(R, F, R, F, B, F), failure: 'pattern_short' },
      ],
      { starterBlocks: P(rep(2, R, F, B, F)) },
    ),
    gx(
      'G0-U3-L01', 'creative', '自选一条节奏小路',
      '三条小路各有一种节奏。你选一条，把它的最小单元找出来，再用重复积木铺到尽头。',
      '选一种节奏，用重复积木准确印出全部脚印，走到蘑菇屋。',
      [15, 30],
      ['先看第一个脚印是什么颜色，再找重复单元。', '单元里有几个脚印，单元后面就要跟几块“向前走”。', '例如“红红蓝”：重复 2 次（红、走、红、走、蓝、走）。'],
      ['when_start', R, B, F, REPEAT],
      { cols: 7, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 4, y: 1 }, footprints: trail(['blue', 'red'], 2), scenery: 'mushroompath' },
      [
        P(rep(2, B, F, R, F)),
        P(rep(2, R, F, R, F, B, F)),
        P(rep(3, R, F, B, F, B, F)),
      ],
      [
        { program: P(B, F, R, F), failure: 'pattern_short' },
        { program: P(rep(2, R, F, B, F)), failure: 'wrong_pattern' },
      ],
      {
        kind: 'creative',
        starterBlocks: P(B, F),
        goalChoices: [
          { cell: { x: 4, y: 1 }, label: '蓝红 · 2 组', level: { cols: 7, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 4, y: 1 }, footprints: trail(['blue', 'red'], 2), scenery: 'mushroompath' } },
          { cell: { x: 6, y: 1 }, label: '红红蓝 · 2 组', level: { cols: 7, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 6, y: 1 }, footprints: trail(['red', 'red', 'blue'], 2), scenery: 'mushroompath' } },
          { cell: { x: 9, y: 1 }, label: '红蓝蓝 · 3 组', level: { cols: 10, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 9, y: 1 }, footprints: trail(['red', 'blue', 'blue'], 3), scenery: 'mushroompath' } },
        ],
      },
    ),
  ],
}

const L02: GridPracticeLevel = {
  lessonId: 'G0-U3-L02',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    gx(
      'G0-U3-L02', 'basic', '三个水坑',
      '雨后的路上有三个小水坑。小兔子一次跳一格，正好跳过每个水坑。',
      '用重复积木跳 3 下，越过三个水坑，落到家门口。',
      [5, 10],
      ['一个水坑跳一下。', '先数水坑：1、2、3。', '“重复 3 次（向前跳一下）”。'],
      ['when_start', J, F, REPEAT],
      { cols: 7, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 6, y: 1 }, water: puddles(1, 3, 5), actor: 'rabbit', scenery: 'puddlesign' },
      [P(rep(3, J))],
      [
        { program: P(rep(2, J)), failure: 'not_at_goal' },
        { program: P(rep(3, F)), failure: 'fell_in_water' },
      ],
      { starterBlocks: P(J) },
    ),
    gx(
      'G0-U3-L02', 'advanced', '先跳再走',
      '这条路一个单元是“跳过水坑、在干地上走一格”。水坑在 1 和 4 格，家在第 6 格。',
      '把“向前跳、向前走”放进重复，做 2 遍，安全走到家。',
      [10, 15],
      ['第一步不能先走：门口就是水坑。', '跳过水坑后，前面是干地，才能走一格。', '“重复 2 次（向前跳一下、向前走一格）”。'],
      ['when_start', J, F, REPEAT],
      { cols: 7, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 6, y: 1 }, water: puddles(1, 4), actor: 'rabbit', scenery: 'puddlesign' },
      [P(rep(2, J, F))],
      [
        { program: P(rep(2, F, J)), failure: 'fell_in_water' },
        { program: P(J, F), failure: 'not_at_goal' },
      ],
      { starterBlocks: P(rep(2, F, J)) },
    ),
    gx(
      'G0-U3-L02', 'creative', '我的水坑数量',
      '雨下得不一样大：路上可以有 2、3 或 4 个水坑。你选一种，再决定重复几次。',
      '选一种水坑数量，用重复积木跳过全部水坑，落到家门口。',
      [15, 30],
      ['有几个水坑就跳几下。', '水坑之间隔着干地，但这里一跳正好越过一个水坑。', '例如 4 个水坑：“重复 4 次（向前跳一下）”。'],
      ['when_start', J, F, REPEAT],
      { cols: 9, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 4, y: 1 }, water: puddles(1, 3), actor: 'rabbit', scenery: 'puddlesign' },
      [P(rep(2, J)), P(rep(3, J)), P(rep(4, J))],
      [
        { program: P(J), failure: 'not_at_goal' },
        { program: P(rep(2, F)), failure: 'fell_in_water' },
      ],
      {
        kind: 'creative',
        starterBlocks: P(J),
        goalChoices: [
          { cell: { x: 4, y: 1 }, label: '2 个水坑', level: { cols: 9, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 4, y: 1 }, water: puddles(1, 3), actor: 'rabbit', scenery: 'puddlesign' } },
          { cell: { x: 6, y: 1 }, label: '3 个水坑', level: { cols: 9, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 6, y: 1 }, water: puddles(1, 3, 5), actor: 'rabbit', scenery: 'puddlesign' } },
          { cell: { x: 8, y: 1 }, label: '4 个水坑', level: { cols: 9, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 8, y: 1 }, water: puddles(1, 3, 5, 7), actor: 'rabbit', scenery: 'puddlesign' } },
        ],
      },
    ),
  ],
}

const L03: GridPracticeLevel = {
  lessonId: 'G0-U3-L03',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    gx(
      'G0-U3-L03', 'basic', '四盆挨着的花',
      '浇水机器人面前有四盆挨着的花。每一轮先走一格，再浇一次水。',
      '用重复积木浇完四盆花，每盆只浇一次，最后停在第四盆。',
      [5, 10],
      ['一轮浇一盆。', '四盆花就是四轮。', '“重复 4 次（向前走一格、给这盆花浇水）”。'],
      ['when_start', F, W, REPEAT],
      { cols: 5, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 4, y: 1 }, pots: pots(1, 2, 3, 4), actor: 'robot', scenery: 'wateringplan' },
      [P(rep(4, F, W))],
      [
        { program: P(rep(3, F, W)), failure: 'pots_missed' },
        { program: P(rep(4, W, F)), failure: 'no_pot_here' },
      ],
      { starterBlocks: P(rep(3, F, W)) },
    ),
    gx(
      'G0-U3-L03', 'advanced', '隔开的花盆',
      '这次每两盆花之间空一格。机器人每一轮要走两格，才能到下一盆花前。',
      '用重复积木，给 2、4、6、8 格的四盆花各浇一次水。',
      [10, 15],
      ['第一次浇水洒在空地上，是因为少走了一格。', '花盆隔一格：每一轮走两格再浇。', '“重复 4 次（走一格、走一格、浇水）”。'],
      ['when_start', F, W, REPEAT],
      { cols: 9, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 8, y: 1 }, pots: pots(2, 4, 6, 8), actor: 'robot', scenery: 'wateringplan' },
      [P(rep(4, F, F, W))],
      [
        { program: P(rep(4, F, W)), failure: 'no_pot_here' },
        { program: P(rep(4, F, F)), failure: 'pots_missed' },
      ],
      { starterBlocks: P(rep(4, F, W)) },
    ),
    gx(
      'G0-U3-L03', 'creative', '我的花园布局',
      '花盆可以挨着放，也可以隔开。你选一种花园，再想清楚每轮走几步、要几轮。',
      '选一种花园布局，用重复积木给每盆花各浇一次水。',
      [15, 30],
      ['几盆花就重复几次。', '挨着走一格，隔开走两格。', '例如 5 盆挨着：“重复 5 次（走一格、浇水）”。'],
      ['when_start', F, W, REPEAT],
      { cols: 7, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 3, y: 1 }, pots: pots(1, 2, 3), actor: 'robot', scenery: 'wateringplan' },
      [P(rep(3, F, W)), P(rep(5, F, W)), P(rep(3, F, F, W))],
      [
        { program: P(rep(2, F, W)), failure: 'pots_missed' },
        { program: P(rep(3, W, F)), failure: 'no_pot_here' },
      ],
      {
        kind: 'creative',
        starterBlocks: P(rep(2, F, W)),
        goalChoices: [
          { cell: { x: 3, y: 1 }, label: '3 盆挨着', level: { cols: 7, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 3, y: 1 }, pots: pots(1, 2, 3), actor: 'robot', scenery: 'wateringplan' } },
          { cell: { x: 5, y: 1 }, label: '5 盆挨着', level: { cols: 7, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 5, y: 1 }, pots: pots(1, 2, 3, 4, 5), actor: 'robot', scenery: 'wateringplan' } },
          { cell: { x: 6, y: 1 }, label: '3 盆隔开', level: { cols: 7, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 6, y: 1 }, pots: pots(2, 4, 6), actor: 'robot', scenery: 'wateringplan' } },
        ],
      },
    ),
  ],
}

function fence(side: number, x = 0) {
  const home = { x, y: 0, facing: 'right' as const }
  const moves = Array.from({ length: side }, (_, index) => index + 1)
  return {
    cols: 5,
    rows: 4,
    start: home,
    goal: home,
    route: [
      home,
      ...moves.map((step) => ({ x: x + step, y: 0 })),
      ...moves.map((step) => ({ x: x + side, y: step })),
      ...moves.map((step) => ({ x: x + side - step, y: side })),
      ...moves.map((step) => ({ x, y: side - step })),
    ],
    goalFacing: 'right' as const,
  }
}
const square = (side: number) => P(rep(4, ...Array<string>(side).fill('move_forward'), 'turn_right'))
const two = fence(2)
const three = fence(3, 1)

const L05: GridPracticeLevel = {
  lessonId: 'G0-U3-L05',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    gx(
      'G0-U3-L05', 'basic', '两格边长的小围栏',
      '花圃是一个小正方形，每条边两格。小熊要沿虚线走一圈，最后回到起点。',
      '用重复积木走完正方形的四条边，回到起点并面朝右。',
      [5, 10],
      ['正方形有四条边。', '每条边都是“走两格、向右转”。', '“重复 4 次（走一格、走一格、向右转）”。'],
      ['when_start', F, 'turn_right', REPEAT],
      { ...two, repeatMode: undefined },
      [square(2)],
      [
        { program: P(rep(3, F, F, 'turn_right')), failure: 'wrong_route' },
        { program: P(rep(4, F, 'turn_right')), failure: 'wrong_route' },
      ],
      { starterBlocks: P(rep(3, F, F, 'turn_right')) },
    ),
    gx(
      'G0-U3-L05', 'advanced', '三格边长的围栏',
      '这个花圃每条边长三格。这一关要求真的使用一个重复积木，而不是把动作一块块抄四遍。',
      '用一个“重复 4 次”的积木，围出每边三格的正方形，回到起点并面朝右。',
      [10, 15],
      ['每条边三块“向前走”。', '四边仍然是四次重复。', '“重复 4 次（走、走、走、向右转）”。'],
      ['when_start', F, 'turn_right', REPEAT],
      { ...three, repeatMode: 'single-layer-required' },
      [P(rep(4, F, F, F, 'turn_right'))],
      [
        { program: P(rep(3, F, F, F, 'turn_right')), failure: 'wrong_route' },
        { program: P(F, F, F, 'turn_right', F, F, F, 'turn_right', F, F, F, 'turn_right', F, F, F, 'turn_right'), failure: 'repeat_required' },
      ],
      { starterBlocks: P(rep(3, F, F, F, 'turn_right')) },
    ),
    gx(
      'G0-U3-L05', 'creative', '我的围栏分组',
      '围栏还是每边三格，但你可以决定重复里面怎么分组：一个“重复 4 次”，或先重复 2 次再做 2 次。',
      '用重复积木围出每边三格的正方形，回到起点并面朝右；分组方式由你决定。',
      [15, 30],
      ['位置回到起点还不够，箭头也要回到向右。', '每次重复都要包含完整的一条边和一次转弯。', '可以“重复 4 次（走三格、右转）”，也可以分成两段重复 2 次。'],
      ['when_start', F, 'turn_right', REPEAT],
      { ...three },
      [P(rep(4, F, F, F, 'turn_right')), P(rep(2, F, F, F, 'turn_right'), rep(2, F, F, F, 'turn_right'))],
      [
        { program: P(rep(3, F, F, F, 'turn_right')), failure: 'wrong_route' },
        { program: P(rep(4, F, F, 'turn_right')), failure: 'wrong_route' },
      ],
      { kind: 'creative', starterBlocks: P(rep(3, F, F, F, 'turn_right')) },
    ),
  ],
}

const firefly = (id: 'firefly_a' | 'firefly_b', x: number) => ({
  id,
  name: id === 'firefly_a' ? '亮亮' : '点点',
  can: ['glow_on', 'glow_off'] as Array<'glow_on' | 'glow_off'>,
  x,
  y: 44,
})
const FIREFLY_ONE: EventLevel = { actors: [firefly('firefly_a', 50)], scenery: 'firefly-night' }
const FIREFLY_TWO: EventLevel = { actors: [firefly('firefly_a', 40), firefly('firefly_b', 62)], scenery: 'firefly-night', parallel: true }

const eventBase = {
  unitId: UNIT,
  track: TRACK,
  engine: 'event' as const,
  starterBlocks: [] as EventPracticeExercise['starterBlocks'],
}

function ex(
  lessonId: string,
  kind: EventPracticeExercise['kind'],
  title: string,
  scenario: string,
  goal: string,
  minutes: [number, number],
  hints: PracticeHints,
  allowedBlocks: string[],
  level: EventLevel,
  editable: EventPracticeExercise['editable'],
  goalSpec: EventPracticeExercise['goalSpec'],
  solutions: EventPracticeExercise['solutions'],
  counterExamples: EventPracticeExercise['counterExamples'],
  extra: Partial<EventPracticeExercise> = {},
): EventPracticeExercise {
  return {
    ...eventBase,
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
    editable,
    goalSpec,
    solutions,
    counterExamples,
    transfer: '同一条重复节奏换角色、换轮数，由真实事件引擎逐拍判定。',
    ...extra,
  }
}

const L04: EventPracticeLevel = {
  lessonId: 'G0-U3-L04',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    ex(
      'G0-U3-L04', 'basic', '亮一下再关灯',
      '池塘边只有亮亮一只萤火虫。按开始旗，它先亮起来，再关掉。',
      '按开始旗：亮亮先亮，再熄灭。',
      [5, 10],
      ['一个“亮”后要跟一个“灭”。', '两块动作都接在“开始时”下面。', '亮亮：“开始时 → 亮起来 → 熄灭”。'],
      ['when_start', 'glow_on', 'glow_off', REPEAT],
      FIREFLY_ONE, ['firefly_a'],
      { expectations: [{ interaction: { kind: 'start' }, effects: [['firefly_a', 'glow_on'], ['firefly_a', 'glow_off']] }] },
      [{ firefly_a: ['when_start', 'glow_on', 'glow_off'] }],
      [{ scripts: { firefly_a: ['when_start', 'glow_on'] }, failure: 'missing_effect' }],
    ),
    ex(
      'G0-U3-L04', 'advanced', '闪三次就停',
      '亮亮要闪三下：亮、灭、亮、灭、亮、灭。最后必须关着灯。',
      '用一个“重复 3 次”的积木，让亮亮亮灭三次，最后是熄灭的。',
      [10, 15],
      ['一个单元是“亮、灭”。', '闪三下就是重复 3 次这个单元。', '“重复 3 次（亮起来、熄灭）”。'],
      ['when_start', 'glow_on', 'glow_off', REPEAT],
      FIREFLY_ONE, ['firefly_a'],
      {
        expectations: [{
          interaction: { kind: 'start' },
          effects: [['firefly_a', 'glow_on'], ['firefly_a', 'glow_off'], ['firefly_a', 'glow_on'], ['firefly_a', 'glow_off'], ['firefly_a', 'glow_on'], ['firefly_a', 'glow_off']],
        }],
      },
      [{ firefly_a: ['when_start', { repeat: 3, body: ['glow_on', 'glow_off'] }] }],
      [{ scripts: { firefly_a: ['when_start', 'glow_on'] }, failure: 'missing_effect' }],
      { starterScripts: { firefly_a: ['when_start', 'glow_on'] } },
    ),
    ex(
      'G0-U3-L04', 'creative', '两只萤火虫一起闪',
      '亮亮和点点要表演同步闪光。它们必须在同一拍亮、同一拍灭，连闪两下，演完都关灯。',
      '给两只萤火虫拼一样的节奏：一起亮、一起灭，连续两下，最后都熄灭。分组方式由你决定。',
      [15, 30],
      ['表演舞台看的是同一拍：两只萤火虫的动作要一样。', '两下可以“重复 2 次（亮、灭）”，也可以拆成两块重复各做一次。', '两只都要以“灭”结束，不能亮着灯停下。'],
      ['when_start', 'glow_on', 'glow_off', REPEAT],
      FIREFLY_TWO, ['firefly_a', 'firefly_b'],
      {
        expectations: [{
          interaction: { kind: 'start' },
          effects: [
            ['firefly_a', 'glow_on'], ['firefly_a', 'glow_off'], ['firefly_a', 'glow_on'], ['firefly_a', 'glow_off'],
            ['firefly_b', 'glow_on'], ['firefly_b', 'glow_off'], ['firefly_b', 'glow_on'], ['firefly_b', 'glow_off'],
          ],
        }],
      },
      [
        { firefly_a: ['when_start', { repeat: 2, body: ['glow_on', 'glow_off'] }], firefly_b: ['when_start', { repeat: 2, body: ['glow_on', 'glow_off'] }] },
        { firefly_a: ['when_start', 'glow_on', 'glow_off', 'glow_on', 'glow_off'], firefly_b: ['when_start', 'glow_on', 'glow_off', 'glow_on', 'glow_off'] },
      ],
      [
        { scripts: { firefly_a: ['when_start', 'glow_on', 'glow_off', 'glow_on', 'glow_off'], firefly_b: ['when_start', 'glow_on', 'glow_off'] }, failure: 'missing_effect' },
        { scripts: { firefly_a: ['when_start', 'glow_on'], firefly_b: ['when_start', 'glow_on'] }, failure: 'left_glowing' },
      ],
      { kind: 'creative', starterScripts: { firefly_a: ['when_start'], firefly_b: ['when_start'] } },
    ),
  ],
}

const drummer = (id: 'fox' | 'rabbit', name: string, x: number) => ({
  id,
  name,
  can: ['enter_stage', 'drum_beat', 'jump'] as Array<'enter_stage' | 'drum_beat' | 'jump'>,
  x,
  y: 56,
})
const DRUM_ONE: EventLevel = { actors: [drummer('fox', '小狐狸', 50)], scenery: 'meeting-stage' }
const DRUM_TWO: EventLevel = { actors: [drummer('fox', '小狐狸', 38), drummer('rabbit', '小兔子', 62)], scenery: 'meeting-stage', parallel: true }

const L06: EventPracticeLevel = {
  lessonId: 'G0-U3-L06',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    ex(
      'G0-U3-L06', 'basic', '上台、敲鼓、跳一下',
      '小狐狸要上台表演一小节：先走上舞台，再敲一下鼓，然后跳一下。',
      '按开始旗：小狐狸走上舞台、敲鼓、跳一下。',
      [5, 10],
      ['顺序是上台 → 敲鼓 → 跳。', '三块动作接在同一个“开始时”下面。', '“开始时 → 走上舞台 → 敲鼓 → 跳一下”。'],
      ['when_start', 'enter_stage', 'drum_beat', 'jump', REPEAT],
      DRUM_ONE, ['fox'],
      { expectations: [{ interaction: { kind: 'start' }, effects: [['fox', 'enter_stage'], ['fox', 'drum_beat'], ['fox', 'jump']] }] },
      [{ fox: ['when_start', 'enter_stage', 'drum_beat', 'jump'] }],
      [{ scripts: { fox: ['when_start', 'enter_stage', 'jump', 'drum_beat'] }, failure: 'wrong_order' }],
    ),
    ex(
      'G0-U3-L06', 'advanced', '两轮节奏',
      '小狐狸上台后要连续两轮“敲鼓、跳”，敲完跳完就停，不要多演一轮。',
      '用一个“重复 2 次”的积木：小狐狸上台后，敲鼓、跳，重复两轮。',
      [10, 15],
      ['一个单元是“敲鼓、跳”。', '两轮就是重复 2 次。', '“开始时 → 走上舞台 → 重复 2 次（敲鼓、跳）”。'],
      ['when_start', 'enter_stage', 'drum_beat', 'jump', REPEAT],
      DRUM_ONE, ['fox'],
      {
        expectations: [{
          interaction: { kind: 'start' },
          effects: [['fox', 'enter_stage'], ['fox', 'drum_beat'], ['fox', 'jump'], ['fox', 'drum_beat'], ['fox', 'jump']],
        }],
      },
      [{ fox: ['when_start', 'enter_stage', { repeat: 2, body: ['drum_beat', 'jump'] }] }],
      [
        { scripts: { fox: ['when_start', 'enter_stage', 'drum_beat'] }, failure: 'missing_effect' },
        { scripts: { fox: ['when_start', 'enter_stage', { repeat: 3, body: ['drum_beat', 'jump'] }] }, failure: 'extra_effect' },
      ],
      { starterScripts: { fox: ['when_start', 'enter_stage', 'drum_beat'] } },
    ),
    ex(
      'G0-U3-L06', 'creative', '双人同步副歌',
      '小狐狸和小兔子要一起演一段副歌：同一拍上台、同一拍敲鼓、同一拍跳，重复两轮后一起停。',
      '给两位乐手拼同一段节奏：上台后重复 2 次（敲鼓、跳），两人必须完全同步。',
      [15, 30],
      ['两个人的重复次数和动作顺序要一模一样。', '同一拍的动作会一起出现在舞台上。', '两人都拼：“开始时 → 上台 → 重复 2 次（敲鼓、跳）”。'],
      ['when_start', 'enter_stage', 'drum_beat', 'jump', REPEAT],
      DRUM_TWO, ['fox', 'rabbit'],
      {
        expectations: [{
          interaction: { kind: 'start' },
          effects: [
            ['fox', 'enter_stage'], ['fox', 'drum_beat'], ['fox', 'jump'], ['fox', 'drum_beat'], ['fox', 'jump'],
            ['rabbit', 'enter_stage'], ['rabbit', 'drum_beat'], ['rabbit', 'jump'], ['rabbit', 'drum_beat'], ['rabbit', 'jump'],
          ],
        }],
      },
      [
        { fox: ['when_start', 'enter_stage', { repeat: 2, body: ['drum_beat', 'jump'] }], rabbit: ['when_start', 'enter_stage', { repeat: 2, body: ['drum_beat', 'jump'] }] },
      ],
      [
        { scripts: { fox: ['when_start', 'enter_stage', { repeat: 2, body: ['drum_beat', 'jump'] }], rabbit: ['when_start', 'enter_stage', 'jump', 'drum_beat', 'jump', 'drum_beat'] }, failure: 'out_of_sync' },
        { scripts: { fox: ['when_start', 'enter_stage', { repeat: 2, body: ['drum_beat', 'jump'] }], rabbit: ['when_start', 'enter_stage', 'drum_beat', 'jump'] }, failure: 'missing_effect' },
      ],
      { kind: 'creative', starterScripts: { fox: ['when_start'], rabbit: ['when_start'] } },
    ),
  ],
}

export const G0_U3_GRID_PRACTICE: Record<string, GridPracticeLevel> = {
  [L01.lessonId]: L01,
  [L02.lessonId]: L02,
  [L03.lessonId]: L03,
  [L05.lessonId]: L05,
}

export const G0_U3_EVENT_PRACTICE: Record<string, EventPracticeLevel> = {
  [L04.lessonId]: L04,
  [L06.lessonId]: L06,
}

export const G0_U3_PROJECT: UnitPracticeProject = {
  id: 'G0-U3/project',
  unitId: UNIT,
  track: TRACK,
  title: '花园的一日循环',
  theme: '机器人每天沿花园巡一遍：跳过水沟，给每一盆花浇水。把“跳、浇水”装进一个重复，让一天的工作自动完成。',
  knowledge: ['找出重复单元并用固定次数重复', '重复里面可以同时包含移动和浇水', '次数少了会漏掉对象，动作错了会掉进水里'],
  goals: ['跳过路上的每一个水沟', '给 2、4、6、8 格的四盆花各浇一次水', '最后停在最后一盆花旁'],
  engine: 'grid',
  allowedBlocks: ['when_start', J, F, W, REPEAT],
  starterBlocks: P(J),
  suggestions: ['先看一个单元里要做几件事：跳过水沟、浇水。', '四盆花说明要重复四轮。', '如果掉进水里，检查该用跳还是走。'],
  objectiveAcceptance: ['真实引擎判定：四盆花都浇到一次，且没有洒在空地上', '小狐狸没有踩进水沟', '终点在最后一盆花所在格'],
  creativeExtensions: ['给花园再加一盆花，改重复次数', '把浇水顺序改成先浇水再出发（如果地图允许）', '把作品讲给家人听：为什么一次重复就能照顾一整排花'],
  showcase: '作品中心会保留这次的循环程序；重新打开后可以再运行，也可以继续改次数。',
  level: { cols: 9, rows: 3, start: { x: 0, y: 1, facing: 'right' }, goal: { x: 8, y: 1 }, water: puddles(1, 3, 5, 7), pots: pots(2, 4, 6, 8), actor: 'robot', scenery: 'wateringplan' },
  solutions: [P(rep(4, J, W))],
  counterExamples: [
    { program: P(rep(3, J, W)), failure: 'pots_missed' },
    { program: P(rep(4, F, W)), failure: 'fell_in_water' },
  ],
}
