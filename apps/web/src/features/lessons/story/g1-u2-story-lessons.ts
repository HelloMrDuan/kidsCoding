/**
 * RELEASE-105 G1-U2 L01–L06 course data（坐标与运动）.
 *
 * Same configurable story model/runtime as U1: cast, backdrop, allowed blocks,
 * starter programs, five levels and declarative goal checks. The coordinate
 * grid and race clock are stage options on the lesson, not new classrooms.
 */
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import type { StoryLesson, StoryStep } from './story-model'
import {
  announcementBeforeFirstMove,
  announcementAfterLastMove,
  atLeast,
  finalHeading,
  finalPosition,
  passesPoints,
  raceWonBy,
  reachedAtLeastX,
  rotationSequence,
  sameTimeDoubleDisplacement,
  speedDifference,
  waitedAtLeast,
} from './story-goals'

const start = { type: 'when_start' }
const setX = (x: number): ProgramBlock => ({ type: 'story_set_x', fields: { X: String(x) } })
const setY = (y: number): ProgramBlock => ({ type: 'story_set_y', fields: { Y: String(y) } })
const changeX = (dx: number): ProgramBlock => ({ type: 'story_change_x', fields: { DX: String(dx) } })
const changeY = (dy: number): ProgramBlock => ({ type: 'story_change_y', fields: { DY: String(dy) } })
const turn = (deg: 90 | -90): ProgramBlock => ({ type: 'story_turn', fields: { DEG: String(deg) } })
const speed = (value: number): ProgramBlock => ({ type: 'story_set_speed', fields: { SPEED: String(value) } })
const move = (steps: number): ProgramBlock => ({ type: 'story_move_forward', fields: { STEPS: String(steps) } })
const wait = (ms: number): ProgramBlock => ({ type: 'story_wait', fields: { MS: String(ms) } })
const announce = (line: string): ProgramBlock => ({ type: 'story_announce', line })
const parallel = (body: ProgramBlock[], bodyB: ProgramBlock[]): ProgramBlock =>
  ({ type: 'story_parallel', body, bodyB })

const COORD_BLOCKS = [
  'when_start', 'story_set_x', 'story_set_y', 'story_change_x', 'story_change_y',
  'story_announce', 'story_subtitle',
]
const TURN_BLOCKS = [
  'when_start', 'story_move_forward', 'story_turn', 'story_set_rotation',
  'story_announce', 'story_subtitle',
]
const SPEED_BLOCKS = [
  'when_start', 'story_set_speed', 'story_move_forward', 'story_parallel',
  'story_announce', 'story_subtitle',
]
const RACE_BLOCKS = [
  'when_start', 'story_move_forward', 'story_wait', 'story_set_speed',
  'story_announce', 'story_subtitle',
]

function reviewStep(id: string, question: string, hint: string): StoryStep {
  return {
    id,
    kind: 'review',
    title: '说清楚为什么',
    instruction: question,
    taskCard: question,
    goalText: '选一个能解释程序为什么成功的答案。',
    hints: ['先回想运行时的舞台变化。', hint, '排除只描述“好看”而不解释坐标/速度的选项。'],
    allowedBlocks: [],
    starterBlocks: [],
    sayChoices: [],
    goal: { checks: [] },
    reflection: {
      question,
      options: {
        a: { text: hint, correct: true },
        b: { text: '因为积木颜色好看，所以程序会成功。', correct: false },
        c: { text: '只要多放几块积木就一定会成功。', correct: false },
      },
    },
  }
}

const L01: StoryLesson = {
  id: 'G1-U2-L01',
  unit: 'G1-U2',
  order: 1,
  title: '认识舞台坐标',
  story: '小狐狸找不到舞台中心，导演在地上画出坐标网格。',
  objective: '把狐狸放到 (0,0)，再依次移动到 (60,0) 和 (60,40)。',
  extension: '自己选一个新的目标点，用字幕说出它的坐标。',
  startScene: 'forest',
  showGrid: true,
  actors: [{ id: 'fox', name: '狐狸', x: 0, y: 0 }],
  props: [],
  steps: [
    {
      id: 'coordinate-error',
      kind: 'error',
      title: '错误实验：先向上再向右',
      instruction: '原样运行，看看狐狸有没有经过右边的 (60,0)。',
      taskCard: '运行错误程序，找出先改 y 再改 x 会漏掉哪个点。',
      goalText: '先到 (60,0)，再到 (60,40)。',
      hints: ['看网格上的数字：右边是 x，上面是 y。', '先去 x=60，保持 y=0。', '把“把 x 设为 60”移到“把 y 设为 40”前面。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, setY(40), setX(60)],
      goal: {
        checks: [
          passesPoints('fox', [[0, 0], [60, 0], [60, 40]], 8, 'up_before_right',
            '先向右走到 (60, 0)，再向上走到 (60, 40)；先改 y 会错过右边的目标点。'),
          finalPosition('fox', 60, 40),
        ],
      },
    },
    {
      id: 'coordinate-guided',
      kind: 'guided',
      title: '引导：从原点出发',
      instruction: '先把狐狸放在 (0,0)，再补两块积木走到 (60,40)。',
      taskCard: '原点 (0,0) → (60,0) → (60,40)。',
      goalText: '沿 x 轴到 60，再沿 y 轴到 40。',
      hints: ['开始时的坐标是 (0,0)。', '先加“把 x 设为 60”。', '顺序：(0,0) → (60,0) → (60,40)。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, setX(0), setY(0)],
      goal: {
        checks: [
          passesPoints('fox', [[0, 0], [60, 0], [60, 40]]),
          finalPosition('fox', 60, 40),
        ],
      },
    },
    {
      id: 'coordinate-practice',
      kind: 'practice',
      title: '独立练习：自己输入坐标',
      instruction: '从空白开始，把狐狸依次送到 (0,0)、(60,0)、(60,40)。',
      taskCard: '用四块坐标积木完成同一条路线。',
      goalText: '四块坐标积木都按顺序生效。',
      hints: ['x 积木只改左右，y 积木只改上下。', '先 x=0、y=0，再 x=60、y=40。', '每加一块都在网格上看当前坐标。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [],
      starterBlocks: [start],
      goal: {
        checks: [
          passesPoints('fox', [[0, 0], [60, 0], [60, 40]]),
          finalPosition('fox', 60, 40),
        ],
      },
    },
    {
      id: 'coordinate-creative',
      kind: 'creative',
      title: '创意：给狐狸选一个新位置',
      instruction: '把狐狸送到 (80,60)，再加一句字幕说出它的坐标。',
      taskCard: '路线先到 (80,0)，再到 (80,60)，并播报坐标。',
      goalText: '狐狸停在 (80,60)，字幕说明位置。',
      hints: ['x 最大值是 80，y 最大值是 80。', '先 x=80 再 y=60。', '字幕可以写“狐狸在 (80, 60)”。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [{ id: 'grid-done', text: '狐狸到达坐标 (80, 60)。' }],
      starterBlocks: [start],
      goal: {
        checks: [
          passesPoints('fox', [[80, 0], [80, 60]]),
          finalPosition('fox', 80, 60),
        ],
        extension: atLeast('announce', 1, '坐标播报'),
      },
    },
    reviewStep('coordinate-review', '为什么 x 和 y 要分开设置？', '因为 x 控制左右、y 控制上下；分开改才能准确到达每一个网格点。'),
  ],
}

const L02: StoryLesson = {
  id: 'G1-U2-L02',
  unit: 'G1-U2',
  order: 2,
  title: '移动到目标点',
  story: '兔子收到一张藏宝地图，坐标标的是 (-80,20)。',
  objective: '通过设置坐标让兔子直接到达藏宝点 (-80,20)。',
  extension: '再找一个新的藏宝点，用字幕标出坐标。',
  startScene: 'forest',
  showGrid: true,
  actors: [{ id: 'rabbit', name: '兔子', x: 0, y: 0 }],
  props: [{ id: 'treasure', kind: 'star', x: -80, y: 20, label: '藏宝点' }],
  steps: [
    {
      id: 'target-error',
      kind: 'error',
      title: '错误实验：藏宝点在左边',
      instruction: '原样运行，兔子却跑到了舞台右边。x 应该用哪个数？',
      taskCard: '运行错误程序，判断负坐标在舞台哪一边。',
      goalText: '兔子最终在 (-80,20)。',
      hints: ['舞台中心是 x=0。', '左边是负数，右边是正数。', '把 x 从 80 改成 -80。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, setX(80), setY(20)],
      goal: {
        checks: [
          finalPosition('rabbit', -80, 20),
        ],
      },
    },
    {
      id: 'target-guided',
      kind: 'guided',
      title: '引导：只差 x 坐标',
      instruction: 'y 已经是 20 了。补一块 x 积木，把兔子送到 -80。',
      taskCard: 'y=20 已就位，补 x=-80。',
      goalText: '兔子到达 (-80,20)。',
      hints: ['藏宝点在舞台左边。', 'x 要用负数。', '补“把 x 设为 -80”，放在 y 积木前面或后面都可以。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, setY(20)],
      goal: {
        checks: [
          finalPosition('rabbit', -80, 20),
        ],
      },
    },
    {
      id: 'target-practice',
      kind: 'practice',
      title: '独立练习：换一张地图',
      instruction: '从空白开始，把兔子送到 (-60,60)。',
      taskCard: '自己设置 x=-60、y=60。',
      goalText: '兔子停在 (-60,60)。',
      hints: ['向左走 x 变小。', '向上走 y 变大。', '两块坐标积木都要选对数值。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [],
      starterBlocks: [start],
      goal: {
        checks: [
          finalPosition('rabbit', -60, 60),
        ],
      },
    },
    {
      id: 'target-creative',
      kind: 'creative',
      title: '创意：给藏宝点加说明',
      instruction: '把兔子送到 (-40,40)，再加一句字幕说出坐标。',
      taskCard: '目标 (-40,40) + 坐标字幕。',
      goalText: '兔子到达目标点，字幕说明位置。',
      hints: ['x 是 -40，y 是 40。', '字幕用“显示字幕”积木。', '可以写“宝藏就在 (-40, 40)”。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [{ id: 'map-found', text: '宝藏就在坐标 (-40, 40)。' }],
      starterBlocks: [start],
      goal: {
        checks: [
          finalPosition('rabbit', -40, 40),
        ],
        extension: atLeast('subtitle', 1, '坐标字幕'),
      },
    },
    reviewStep('target-review', '为什么 (-80,20) 在舞台左边偏上？', 'x 是负数所以在中心左边，y 是正数所以在中心上方。'),
  ],
}

const L03: StoryLesson = {
  id: 'G1-U2-L03',
  unit: 'G1-U2',
  order: 3,
  title: '让角色沿路走',
  story: '森林邮差需要先向东、再向北，最后再向东送信。',
  objective: '把路程分成向右 80、向上 40、向右 20 三段。',
  extension: '自己设计一条三段路线，并加字幕说明每一段。',
  startScene: 'forest',
  showGrid: true,
  actors: [{ id: 'fox', name: '狐狸', x: 0, y: 0 }],
  props: [{ id: 'mailbox', kind: 'chest', x: 100, y: 40, label: '邮筒' }],
  steps: [
    {
      id: 'route-error',
      kind: 'error',
      title: '错误实验：先向上绕远了',
      instruction: '原样运行，观察路线有没有经过 (80,40)。',
      taskCard: '运行错误程序，找出三段位移的顺序问题。',
      goalText: '向右 80 → 向上 40 → 向右 20。',
      hints: ['第一段应该先向右。', '看“x 增加 80”在程序里的位置。', '顺序：向右 80 → 向上 40 → 向右 20。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, changeX(80), changeX(20), changeY(40)],
      goal: {
        checks: [
          passesPoints('fox', [[80, 0], [80, 40], [100, 40]]),
          finalPosition('fox', 100, 40),
        ],
      },
    },
    {
      id: 'route-guided',
      kind: 'guided',
      title: '引导：补齐向上和最后一段',
      instruction: '第一段向右 80 已经好了。补上向上 40 和向右 20。',
      taskCard: '向右 80 → 向上 40 → 向右 20。',
      goalText: '狐狸沿三段路线到达 (100,40)。',
      hints: ['向上要用“y 增加”。', '最后一段还是向右。', '两块新积木接在“x 增加 80”后面。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, changeX(80)],
      goal: {
        checks: [
          passesPoints('fox', [[80, 0], [80, 40], [100, 40]]),
          finalPosition('fox', 100, 40),
        ],
      },
    },
    {
      id: 'route-practice',
      kind: 'practice',
      title: '独立练习：另一条送信路线',
      instruction: '从 (-40,0) 出发：向右 40、向上 20、再向右 40。',
      taskCard: '自己搭三段位移，终点是 (40,20)。',
      goalText: '狐狸到达 (40,20)。',
      hints: ['向左/右用 x 增加，向上下用 y 增加。', '三段位移都是正数。', '第三段也是 x 增加 40。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [],
      starterBlocks: [start],
      goal: {
        checks: [
          passesPoints('fox', [[0, 0], [0, 20], [40, 20]]),
          finalPosition('fox', 40, 20),
        ],
      },
    },
    {
      id: 'route-creative',
      kind: 'creative',
      title: '创意：给邮差加路线字幕',
      instruction: '走一条向右 80、向上 80、向右 20 的路线，再用字幕说出终点。',
      taskCard: '三段路线 + 终点字幕。',
      goalText: '狐狸到达 (100,80)，字幕说明终点。',
      hints: ['向上 80 要用“y 增加 80”。', '先向右，再向上，最后再向右。', '字幕可以写“邮差到达 (100, 80)”。'],
      allowedBlocks: COORD_BLOCKS,
      sayChoices: [{ id: 'route-done', text: '邮差到达终点 (100, 80)。' }],
      starterBlocks: [start],
      goal: {
        checks: [
          passesPoints('fox', [[80, 0], [80, 80], [100, 80]]),
          finalPosition('fox', 100, 80),
        ],
        extension: atLeast('subtitle', 1, '路线字幕'),
      },
    },
    reviewStep('route-review', '为什么位移积木要按顺序放？', '每一块都在上一块的位置上继续移动；顺序变了，路线和终点就会不同。'),
  ],
}

const L04: StoryLesson = {
  id: 'G1-U2-L04',
  unit: 'G1-U2',
  order: 4,
  title: '快慢不同的追逐',
  story: '狐狸和兔子比赛谁先到达河边，但两人的速度不同。',
  objective: '给狐狸速度 4、兔子速度 2，同时从 -80 出发跑 80 步。',
  extension: '换成兔子更快，再设计一条赛道字幕。',
  startScene: 'riverbank',
  showGrid: true,
  showClock: true,
  actors: [
    { id: 'fox', name: '狐狸', x: -80, y: 20 },
    { id: 'rabbit', name: '兔子', x: -80, y: 0 },
  ],
  props: [],
  steps: [
    {
      id: 'speed-error',
      kind: 'error',
      title: '错误实验：两人一样快',
      instruction: '原样运行，看看计时和两段移动结束的时间是不是一样。',
      taskCard: '运行错误程序，找出速度没有差别的问题。',
      goalText: '狐狸速度 4、兔子速度 2，同时出发。',
      hints: ['两位角色都在“同时开始”里。', '速度积木要放在移动前面。', '把狐狸这一边的速度改成 4。'],
      allowedBlocks: SPEED_BLOCKS,
      sayChoices: [{ id: 'race-result', text: '狐狸先到河边，赢得比赛！' }],
      starterBlocks: [
        start,
        parallel([speed(2), move(80)], [speed(2), move(80)]),
        announce('race-result'),
      ],
      goal: {
        checks: [
          speedDifference('rabbit', 'fox'),
          sameTimeDoubleDisplacement('fox', 'rabbit', 80),
          atLeast('parallel', 1, '同时开始'),
        ],
      },
    },
    {
      id: 'speed-guided',
      kind: 'guided',
      title: '引导：让狐狸快一倍',
      instruction: '狐狸现在是速度 2，兔子是速度 1。把狐狸调到 4。',
      taskCard: '同样 80 步，速度 4 的用时是速度 2 的一半。',
      goalText: '同一时间里狐狸的位移是兔子的两倍。',
      hints: ['速度越大，移动用时越短。', '只改狐狸那条路的速度。', '狐狸速度 4、兔子速度 2。'],
      allowedBlocks: SPEED_BLOCKS,
      sayChoices: [{ id: 'race-result', text: '狐狸先到河边，赢得比赛！' }],
      starterBlocks: [
        start,
        parallel([speed(2), move(80)], [speed(1), move(80)]),
        announce('race-result'),
      ],
      goal: {
        checks: [
          speedDifference('rabbit', 'fox'),
          sameTimeDoubleDisplacement('fox', 'rabbit', 80),
        ],
      },
    },
    {
      id: 'speed-practice',
      kind: 'practice',
      title: '独立练习：兔子反超',
      instruction: '这次让兔子赢：兔子速度 4，狐狸速度 2，到达终点后播报结果。',
      taskCard: '兔子先到终点，再播报赢家。',
      goalText: '兔子先到，结果在移动结束后播报。',
      hints: ['两条路线都在“同时开始”里。', '只调速度，不要改移动步数。', '把兔子那条路的速度改成 4。'],
      allowedBlocks: SPEED_BLOCKS,
      sayChoices: [{ id: 'race-result', text: '兔子先到河边，赢得比赛！' }],
      starterBlocks: [
        start,
        parallel([speed(2), move(80)], [speed(2), move(80)]),
        announce('race-result'),
      ],
      goal: {
        checks: [
          raceWonBy('rabbit', 0),
          speedDifference('fox', 'rabbit'),
          announcementAfterLastMove('race-result'),
        ],
      },
    },
    {
      id: 'speed-creative',
      kind: 'creative',
      title: '创意：给赛道加字幕',
      instruction: '让兔子速度 1、狐狸速度 4，同时出发；再加一句赛道字幕。',
      taskCard: '不同速度 + 同时出发 + 赛道字幕。',
      goalText: '速度差真实生效，并有一句赛道字幕。',
      hints: ['狐狸速度 4、兔子速度 1。', '两位角色都要真的移动。', '字幕可以写“同一条赛道，不同速度”。'],
      allowedBlocks: SPEED_BLOCKS,
      sayChoices: [
        { id: 'race-result', text: '狐狸先到河边，赢得比赛！' },
        { id: 'race-track', text: '同一条赛道，不同速度。' },
      ],
      starterBlocks: [
        start,
        parallel([speed(2), move(80)], [speed(2), move(80)]),
        announce('race-result'),
      ],
      goal: {
        checks: [
          speedDifference('rabbit', 'fox'),
          raceWonBy('fox', 0),
        ],
        extension: atLeast('subtitle', 1, '赛道字幕'),
      },
    },
    reviewStep('speed-review', '为什么速度 4 的角色在同一时间里位移是速度 2 的两倍？', '因为速度 4 每帧走 4 步、速度 2 每帧走 2 步；同样多的帧数里，走的步数正好差两倍。'),
  ],
}

const L05: StoryLesson = {
  id: 'G1-U2-L05',
  unit: 'G1-U2',
  order: 5,
  title: '角色朝向与旋转',
  story: '转弯时小兔子头朝向了反方向，跑步看起来像倒退。',
  objective: '沿正方形路线走一圈，转四次后回到起始朝向。',
  extension: '换一个起点或加字幕，记录每次转向。',
  startScene: 'forest',
  showGrid: true,
  actors: [{ id: 'rabbit', name: '兔子', x: 0, y: 20 }],
  props: [],
  steps: [
    {
      id: 'turn-error',
      kind: 'error',
      title: '错误实验：少转了一次',
      instruction: '原样运行：兔子走回了起点，但朝向没有回到东。',
      taskCard: '运行错误程序，数一数转了几次。',
      goalText: '走一圈要转四次，最后面向东。',
      hints: ['正方形的四条边都要先转向再走。', '程序最后停在朝南。', '在最后补一块“旋转 90°”。'],
      allowedBlocks: TURN_BLOCKS,
      sayChoices: [],
      starterBlocks: [
        start, move(40), turn(90), move(40), turn(90), move(40), turn(90), move(40),
      ],
      goal: {
        checks: [
          rotationSequence('rabbit', [90, 180, 270, 0]),
          finalHeading('rabbit', 0),
          passesPoints('rabbit', [[40, 20], [40, 60], [0, 60], [0, 20]]),
        ],
      },
    },
    {
      id: 'turn-guided',
      kind: 'guided',
      title: '引导：补完正方形的另外两条边',
      instruction: '兔子已经走到北边。继续转向西、向南，再转回东。',
      taskCard: '接上 转向 → 移动 → 转向 → 移动 → 转向。',
      goalText: '四条边都走完，朝向回到东。',
      hints: ['每次先旋转 90° 再移动。', '第三段向西，第四段向南。', '最后再转一次回东。'],
      allowedBlocks: TURN_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, move(40), turn(90), move(40)],
      goal: {
        checks: [
          rotationSequence('rabbit', [90, 180, 270, 0]),
          finalHeading('rabbit', 0),
          passesPoints('rabbit', [[40, 20], [40, 60], [0, 60], [0, 20]]),
        ],
      },
    },
    {
      id: 'turn-practice',
      kind: 'practice',
      title: '独立练习：自己搭一个正方形',
      instruction: '从空白开始：移动、转向、移动、转向、移动、转向、移动、转向。',
      taskCard: '四段移动各 40 步，四次旋转各 90°。',
      goalText: '兔子沿正方形走一圈，朝向回到东。',
      hints: ['移动默认是 20 步，要改成 40。', '旋转默认就是 90°。', '最后一次旋转后不要再移动。'],
      allowedBlocks: TURN_BLOCKS,
      sayChoices: [],
      starterBlocks: [start],
      goal: {
        checks: [
          rotationSequence('rabbit', [90, 180, 270, 0]),
          finalHeading('rabbit', 0),
          passesPoints('rabbit', [[40, 20], [40, 60], [0, 60], [0, 20]]),
        ],
      },
    },
    {
      id: 'turn-creative',
      kind: 'creative',
      title: '创意：给转圈加说明',
      instruction: '保留正方形路线，再加一句字幕说明“转四次回到东”。',
      taskCard: '完整正方形 + 转向说明字幕。',
      goalText: '路径正确，并有转向说明。',
      hints: ['先确认四次旋转都在。', '字幕放在程序最后。', '可以写“转四次，又面向东方”。'],
      allowedBlocks: TURN_BLOCKS,
      sayChoices: [{ id: 'turning-done', text: '转四次，兔子又面向东方。' }],
      starterBlocks: [
        start, move(40), turn(90), move(40), turn(90), move(40), turn(90), move(40), turn(90),
      ],
      goal: {
        checks: [
          rotationSequence('rabbit', [90, 180, 270, 0]),
          finalHeading('rabbit', 0),
          passesPoints('rabbit', [[40, 20], [40, 60], [0, 60], [0, 20]]),
        ],
        extension: atLeast('subtitle', 1, '转向说明'),
      },
    },
    reviewStep('turn-review', '为什么转四次 90° 会回到原来的朝向？', '每转一次改变 90°，四次一共 360°，正好回到一圈的起点方向。'),
  ],
}

const L06: StoryLesson = {
  id: 'G1-U2-L06',
  unit: 'G1-U2',
  order: 6,
  title: '小兔子运动会',
  story: '森林运动会设了赛跑和跳跃两项比赛。',
  objective: '设计出发口令、计时等待、到达终点和结果播报。',
  extension: '把等待调到 2 秒，并加字幕说明比赛项目。',
  startScene: 'forest',
  showGrid: true,
  showClock: true,
  actors: [{ id: 'rabbit', name: '兔子', x: 0, y: 20 }],
  props: [],
  steps: [
    {
      id: 'race-error',
      kind: 'error',
      title: '错误实验：结果播得太早',
      instruction: '原样运行：兔子还没跑完，结果就播报了。结果应该放在哪里？',
      taskCard: '运行错误程序，找出结果播报和终点动作的顺序。',
      goalText: '先出发、再计时移动，到达终点后才播报结果。',
      hints: ['看计时器什么时候变化。', '结果播报要等所有移动结束。', '把结果播报积木移到等待和最后一段移动后面。'],
      allowedBlocks: RACE_BLOCKS,
      sayChoices: [
        { id: 'race-start', text: '各就各位，比赛开始！' },
        { id: 'race-result', text: '兔子到达终点，赢得比赛！' },
      ],
      starterBlocks: [
        start,
        announce('race-start'),
        move(40),
        announce('race-result'),
        wait(1000),
        move(40),
      ],
      goal: {
        checks: [
          announcementBeforeFirstMove('race-start'),
          announcementAfterLastMove('race-result'),
          waitedAtLeast(500),
          reachedAtLeastX('rabbit', 60),
        ],
      },
    },
    {
      id: 'race-guided',
      kind: 'guided',
      title: '引导：补上计时和终点',
      instruction: '出发口令和第一段跑已经好了。补计时等待、第二段跑和结果播报。',
      taskCard: '出发 → 跑 → 计时 → 跑 → 播报结果。',
      goalText: '计时真实经过，结果在终点后出现。',
      hints: ['等待积木放在两段跑之间。', '第二段跑完再播报结果。', '台词选“兔子到达终点”。'],
      allowedBlocks: RACE_BLOCKS,
      sayChoices: [
        { id: 'race-start', text: '各就各位，比赛开始！' },
        { id: 'race-result', text: '兔子到达终点，赢得比赛！' },
      ],
      starterBlocks: [start, announce('race-start'), move(40)],
      goal: {
        checks: [
          announcementBeforeFirstMove('race-start'),
          announcementAfterLastMove('race-result'),
          waitedAtLeast(500),
          reachedAtLeastX('rabbit', 60),
        ],
      },
    },
    {
      id: 'race-practice',
      kind: 'practice',
      title: '独立练习：自己办一场比赛',
      instruction: '从空白开始，按顺序搭出出发、两段跑、计时和结果播报。',
      taskCard: '每一块都由你自己选择和排列。',
      goalText: '比赛流程完整，结果最后才播报。',
      hints: ['先放开始积木。', '两段跑的速度可以自己定。', '播报结果时选“兔子到达终点”。'],
      allowedBlocks: RACE_BLOCKS,
      sayChoices: [
        { id: 'race-start', text: '各就各位，比赛开始！' },
        { id: 'race-result', text: '兔子到达终点，赢得比赛！' },
      ],
      starterBlocks: [start],
      goal: {
        checks: [
          announcementBeforeFirstMove('race-start'),
          announcementAfterLastMove('race-result'),
          waitedAtLeast(500),
          reachedAtLeastX('rabbit', 60),
        ],
      },
    },
    {
      id: 'race-creative',
      kind: 'creative',
      title: '创意：两秒计时 + 项目字幕',
      instruction: '保留完整比赛流程，把等待调到 2 秒，再加字幕说明比赛项目。',
      taskCard: '完整比赛 + 2 秒计时 + 项目字幕。',
      goalText: '比赛流程完整，计时更长，字幕介绍项目。',
      hints: ['两段跑之间保留等待积木。', '把等待改成 2 秒。', '字幕可以写“项目：赛跑和跳跃”。'],
      allowedBlocks: RACE_BLOCKS,
      sayChoices: [
        { id: 'race-start', text: '各就各位，比赛开始！' },
        { id: 'race-result', text: '兔子到达终点，赢得比赛！' },
        { id: 'race-event', text: '比赛项目：赛跑和跳跃。' },
      ],
      starterBlocks: [
        start,
        announce('race-start'),
        move(40),
        wait(500),
        move(40),
        announce('race-result'),
      ],
      goal: {
        checks: [
          announcementBeforeFirstMove('race-start'),
          announcementAfterLastMove('race-result'),
          reachedAtLeastX('rabbit', 60),
          atLeast('subtitle', 1, '项目字幕'),
        ],
        extension: waitedAtLeast(2000),
      },
    },
    reviewStep('race-review', '为什么要等到终点后才播报结果？', '结果要由真实到达决定；先播报就变成预设答案，不是程序运行的结果。'),
  ],
}

export const G1_U2_LESSONS: StoryLesson[] = [L01, L02, L03, L04, L05, L06]
