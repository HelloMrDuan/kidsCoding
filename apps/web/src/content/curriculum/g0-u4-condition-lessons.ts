import type { GridLesson, GridLessonStep } from './g0-u1-grid-lessons'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

/**
 * OPS-060 — G0-U4《条件与小游戏》六节完整单元。
 *
 * 全部关卡由 grid-engine 的条件执行器真实运行：木桥开关/水位、松果计数、
 * 信号灯状态和 if 分支都在运行时读写关卡状态，不存在“点按钮就通过”的
 * 预设答案。每个 step 的 solutions / counterExamples 由定向测试逐条跑真。
 */

const toBlock = (block: string | ProgramBlock): ProgramBlock =>
  typeof block === 'string' ? { type: block } : block

const P = (...blocks: Array<string | ProgramBlock>): ProgramBlock[] => [
  { type: 'when_start' },
  ...blocks.map(toBlock),
]
const f = 'move_forward'
const ifb = (condition: string, then: Array<string | ProgramBlock>, otherwise: Array<string | ProgramBlock> = []): ProgramBlock => ({
  type: 'if_else',
  condition,
  then: then.map(toBlock),
  else: otherwise.map(toBlock),
})
const rep = (times: number, ...body: Array<string | ProgramBlock>): ProgramBlock => ({
  type: 'repeat_times',
  times,
  body: body.map(toBlock),
})

const bridgeLevel = (goalX = 4) => ({
  cols: 7,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  water: [{ x: 2, y: 0 }, { x: 3, y: 0 }],
  bridge: [{ x: 2, y: 0 }, { x: 3, y: 0 }],
  lever: { x: 1, y: 0 },
})

const pineLevel = (goalX = 6, cols = goalX + 1) => ({
  cols,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  pinecones: [{ x: 1, y: 0 }, { x: 3, y: 0 }, { x: 5, y: 0 }],
  needPinecones: 3,
})

const signalLevel = (goalX = 4) => ({
  cols: 6,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  signalButton: { x: 1, y: 0 },
  crosswalk: [{ x: 2, y: 0 }, { x: 3, y: 0 }],
  signal: 'red' as const,
})

const gapLevel = (goalX = 3, waterX = [1]) => ({
  cols: 6,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  water: waterX.map((x) => ({ x, y: 0 })),
})

const keyLevel = (goalX = 4) => ({
  cols: 6,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  key: { x: 1, y: 0 },
  door: { x: 3, y: 0 },
})

const capLevel = (goalX = 9) => ({
  cols: 11,
  rows: 1,
  start: { x: 0, y: 0, facing: 'right' as const },
  goal: { x: goalX, y: 0 },
  pinecones: [{ x: 1, y: 0 }, { x: 4, y: 0 }, { x: 7, y: 0 }],
  needPinecones: 3,
})

const L01: GridLesson = {
  id: 'G0-U4-L01',
  title: '遇到河流怎么办',
  story: '森林里的小河挡住了去路，河上有一座可以拉起的木桥。小狐狸要先找到桥边的开关，把桥放下，才能安全走到对岸的树屋。',
  concept: '条件判断：先看木桥是不是放下了，再决定能不能过河',
  objectives: [
    '知道过河前要先检查木桥的状态，而不是一直往前走',
    '会先拉下开关，再用“如果木桥已经放下”判断这条路能不能走',
    '运行后能根据“木桥还没放下”的提示，找到该补的开关积木',
  ],
  diagnoses: {
    bridge_closed: '木桥还立着，前面就是小河。先走到开关那一格，拉下木桥开关，再往前走。',
    no_lever_here: '这里没有木桥开关。开关在河边的第一格，先走到那里再拉。',
    not_at_goal: '桥放下了，但小狐狸还没走到对岸的树屋。数一数还差几格。',
    fell_in_water: '桥还没放下就往前走，掉进小河了。先拉开关，再检查桥是否放下。',
    out_of_bounds: '走过头了，树屋就在桥后的那一格。数一数桥后还要走几格。',
  },
  steps: [
    {
      id: 'no-bridge',
      kind: 'error-lab',
      title: '错误实验：桥没放下就过河',
      instruction: '小狐狸的程序一直往前走，没有拉开关。这是一个故意的错误：先按原样运行，看看它停在哪里，再补上拉开关和过桥的判断。',
      predict: '先猜一猜：木桥还立着的时候一直往前走，会发生什么？',
      predictChoices: [
        { text: '顺利走到树屋', when: 'pass' },
        { text: '被小河挡住，走不过去', when: 'bridge_closed' },
      ],
      errorLab: {
        expect: 'bridge_closed',
        expected: '如果木桥放下了，小狐狸能走过河到树屋。',
        actual: '木桥还立着，小狐狸走到河边就停住了：桥没放下，不能过河。',
      },
      level: bridgeLevel(4),
      allowedBlocks: ['when_start', f, 'pull_lever', 'if_else'],
      starterBlocks: P(f, f),
      hints: [
        '小狐狸停在河边，木桥还是立着的。',
        '木桥要先拉下开关才会放下；放下以后才能走过河。',
        '先接“向前走一格”到开关，再接“拉下木桥开关”，最后往前走三格。',
      ],
      solutions: [P(f, 'pull_lever', f, f, f)],
      counterExamples: [{ program: P(f, f), failure: 'bridge_closed' }],
    },
    {
      id: 'pull-and-cross',
      kind: 'guided',
      title: '先拉开关，再过桥',
      instruction: '开关就在第一格。先走到开关，拉下它；听见“咔哒”一声，木桥就放下了。然后一步一步走过桥。',
      predict: '先猜一猜：拉下开关以后，河面会变成什么样？',
      level: bridgeLevel(3),
      allowedBlocks: ['when_start', f, 'pull_lever'],
      hints: [
        '走到第一格以后，先别急着过河。',
        '“拉下木桥开关”只有在开关那一格才有用。',
        '接：向前走一格 → 拉下木桥开关 → 向前走一格 → 向前走一格。',
      ],
      solutions: [P(f, 'pull_lever', f, f)],
      counterExamples: [
        { program: P(f, f), failure: 'bridge_closed' },
        { program: P('pull_lever'), failure: 'no_lever_here' },
      ],
    },
    {
      id: 'if-bridge-open',
      kind: 'practice-a',
      title: '练习 A：如果桥放下了',
      instruction: '这次用“如果”积木：如果木桥已经放下，就走过河；否则先停一停。先把开关拉下，再让判断决定能不能走。',
      predict: '先猜一猜：拉下开关后，“木桥已经放下”这个条件是真的还是假的？',
      level: bridgeLevel(4),
      allowedBlocks: ['when_start', f, 'pull_lever', 'if_else'],
      hints: [
        '“如果”里面的条件要去舞台上找答案：看看桥是立着还是放下的。',
        '先拉开关，条件“木桥已经放下”才会变成真的。',
        '接：向前走一格 → 拉下木桥开关 → 如果在“木桥已经放下”就向前走三格。',
      ],
      solutions: [P(f, 'pull_lever', ifb('bridge_open', [f, f, f]))],
      counterExamples: [
        { program: P(f, f), failure: 'bridge_closed' },
        { program: P(f, 'pull_lever', ifb('bridge_open', [])), failure: 'not_at_goal' },
      ],
    },
    {
      id: 'fix-empty-branch',
      kind: 'practice-b',
      title: '练习 B：判断对了却没走',
      instruction: '这段程序已经拉下了开关，条件也是真的，可“就”的嘴巴是空的。先运行，看看小狐狸为什么没动，再把过桥的动作放进正确的分支。',
      predict: '先猜一猜：条件为真，但“就”里面是空的，小狐狸会走到树屋吗？',
      level: bridgeLevel(4),
      allowedBlocks: ['when_start', f, 'pull_lever', 'if_else'],
      starterBlocks: P(f, 'pull_lever', ifb('bridge_open', [], [f])),
      hints: [
        '小狐狸停在开关旁边：条件是真的，但“就”里面没有动作。',
        '“如果”只执行条件为真的那一支；空的支什么也不做。',
        '把向前走三格放进“木桥已经放下”的“就”里，把“否则”里的动作移出去。',
      ],
      solutions: [P(f, 'pull_lever', ifb('bridge_open', [f, f, f]))],
      counterExamples: [{ program: P(f, 'pull_lever', ifb('bridge_open', [], [f])), failure: 'not_at_goal' }],
    },
    {
      id: 'my-bridge-path',
      kind: 'creative',
      title: '创意改造：树屋搬到哪里',
      instruction: '树屋可以搬到桥后的不同格子。先选一个位置，再让程序先拉桥、再按条件过桥；树屋越远，条件为真时要走的格数越多。',
      predict: '先猜一猜：树屋搬远一格，“就”里面要多放几块“向前走一格”？',
      creative: {
        prompt: '把树屋搬到桥后的哪一格？',
        goalChoices: [{ x: 4, y: 0 }, { x: 5, y: 0 }, { x: 6, y: 0 }],
        labels: ['桥后第 1 格', '桥后第 2 格', '桥后第 3 格'],
      },
      level: bridgeLevel(4),
      allowedBlocks: ['when_start', f, 'pull_lever', 'if_else'],
      hints: [
        '先看树屋在哪一格，再看木桥有没有放下。',
        '开关只需要拉一次；桥放下后，条件就一直是真的。',
        '例如树屋在桥后第 2 格：向前走一格 → 拉开关 → 如果木桥已经放下，就向前走四格。',
      ],
      solutions: [P(f, 'pull_lever', ifb('bridge_open', [f, f, f]))],
      counterExamples: [
        { program: P(f, f), failure: 'bridge_closed' },
      ],
    },
  ],
  review: {
    whatIf: '如果木桥已经放下了，还需要再拉一次开关吗？',
    answer: '不需要。开关会改变桥的状态；桥已经放下时，再拉一次反而会把它收起来，过河前要先看状态。',
  },
  reflection: '说一说：为什么过河前要先拉开关，再用“如果”判断？',
  reflectionCheck: {
    question: '木桥还立着的时候，小狐狸能直接走过河吗？',
    options: [
      { text: '不能，要先拉下开关', correct: true },
      { text: '能，直接走就行', correct: false },
      { text: '要跳过去', correct: false },
    ],
    why: '木桥的状态决定了河能不能过；先改变状态，再判断，才是真实的条件执行。',
  },
  parentQuestion: '请孩子演示：先不拉开关运行一次，再拉下开关运行一次，说说两次结果为什么不同。',
  project: { stepId: 'my-bridge-path', title: '我的过桥计划' },
}

const L02: GridLesson = {
  id: 'G0-U4-L02',
  title: '收集三颗松果',
  story: '小松鼠把三颗松果藏在林间小路上。小狐狸要一边走一边捡，捡够三颗才能回到树洞。每颗松果只能捡一次，重复捡不会变多。',
  concept: '计数与条件：每捡一颗松果，数量才增加一',
  objectives: [
    '知道只有站在松果那一格，“捡起松果”才会让数量增加',
    '会用“脚下有松果”的条件决定什么时候捡',
    '运行后能根据“松果没捡够”的提示，找出漏掉的那一颗',
  ],
  diagnoses: {
    no_pinecone_here: '脚下没有松果。先走到松果那一格，再捡起来。',
    pinecone_twice: '这颗松果已经捡过了，再捡一次不会变多。捡完就继续往前走。',
    pinecones_missed: '松果还没捡够。数一数路上有几颗松果，每一颗都要停下来捡一次。',
    not_at_goal: '松果捡够了，但还没回到树洞。数一数还差几格。',
    out_of_bounds: '走过头了，树洞就在小路尽头。数一数松果之间的格数。',
  },
  steps: [
    {
      id: 'only-one-cone',
      kind: 'error-lab',
      title: '错误实验：只捡了一颗',
      instruction: '小狐狸一路走到树洞，只在第一颗松果那里停了一下。这是一个故意的错误：先运行，看看它捡到几颗、为什么不能回家。',
      predict: '先猜一猜：只捡一颗松果，能回树洞吗？',
      predictChoices: [
        { text: '能，到家就行', when: 'pass' },
        { text: '不能，松果还没捡够', when: 'pinecones_missed' },
      ],
      errorLab: {
        expect: 'pinecones_missed',
        expected: '如果三颗松果都捡到，小狐狸能带着三颗松果回到树洞。',
        actual: '只捡到一颗松果：另外两颗松果经过时没有停下来捡。',
      },
      level: pineLevel(6),
      allowedBlocks: ['when_start', f, 'pick_pinecone', 'if_else'],
      starterBlocks: P(f, 'pick_pinecone', f, f, f, f, f),
      hints: [
        '舞台只显示捡到一颗松果，路上还有两颗。',
        '每经过一颗松果，都要停下来用“捡起松果”。',
        '在第二颗、第三颗松果的格子上各补一块“捡起松果”。',
      ],
      solutions: [P(f, 'pick_pinecone', f, f, 'pick_pinecone', f, f, 'pick_pinecone', f)],
      counterExamples: [
        { program: P(f, 'pick_pinecone', f, f, f, f, f), failure: 'pinecones_missed' },
      ],
    },
    {
      id: 'one-pinecone',
      kind: 'guided',
      title: '先学捡一颗',
      instruction: '路上只有一颗松果。走到松果那一格，停下来，用“捡起松果”；再走到树洞。',
      predict: '先猜一猜：站在松果旁边、不走到它那一格，能捡起来吗？',
      level: { cols: 3, rows: 1, start: { x: 0, y: 0, facing: 'right' }, goal: { x: 2, y: 0 }, pinecones: [{ x: 1, y: 0 }], needPinecones: 1 },
      allowedBlocks: ['when_start', f, 'pick_pinecone'],
      hints: [
        '松果在第 2 格，小狐狸要先走到那一格。',
        '“捡起松果”只对脚下的松果有效。',
        '接：向前走一格 → 捡起松果 → 向前走一格。',
      ],
      solutions: [P(f, 'pick_pinecone', f)],
      counterExamples: [
        { program: P(f, f), failure: 'pinecones_missed' },
        { program: P('pick_pinecone', f, f), failure: 'no_pinecone_here' },
      ],
    },
    {
      id: 'collect-three',
      kind: 'practice-a',
      title: '练习 A：捡够三颗',
      instruction: '小路上有三颗松果。看着舞台数一数：每一颗松果在哪一格？经过时停下来捡，最后走到树洞。',
      predict: '先猜一猜：走完整条小路，一共要停下来捡几次？',
      level: pineLevel(6),
      allowedBlocks: ['when_start', f, 'pick_pinecone'],
      hints: [
        '看看舞台：小狐狸还差几颗松果？',
        '三颗松果分别在走 1、3、5 格以后的那一格。',
        '每到一个松果格就放“捡起松果”，再继续向前走。',
      ],
      solutions: [P(f, 'pick_pinecone', f, f, 'pick_pinecone', f, f, 'pick_pinecone', f)],
      counterExamples: [
        { program: P(f, 'pick_pinecone', f, f, 'pick_pinecone', f, f, f), failure: 'pinecones_missed' },
        { program: P(f, 'pick_pinecone', f, f, 'pick_pinecone', f, f, 'pick_pinecone', f, f), failure: 'out_of_bounds' },
      ],
    },
    {
      id: 'pick-with-condition',
      kind: 'practice-b',
      title: '练习 B：脚下有松果才捡',
      instruction: '这段程序在起点就捡松果，结果什么也没捡到。先运行看到提示，再用“如果脚下有松果”把捡的动作保护起来。',
      predict: '先猜一猜：起点没有松果，直接“捡起松果”会发生什么？',
      level: pineLevel(6),
      allowedBlocks: ['when_start', f, 'pick_pinecone', 'if_else'],
      starterBlocks: P('pick_pinecone', f, f, f, f, f, f),
      hints: [
        '起点脚下没有松果，所以第一块“捡起松果”失败了。',
        '“如果脚下有松果，就捡起来”，可以把捡的动作放到正确的位置。',
        '先向前走一格，再“如果脚下有松果，就捡起松果”，然后继续走。',
      ],
      solutions: [P(f, ifb('pinecone_here', ['pick_pinecone']), f, f, ifb('pinecone_here', ['pick_pinecone']), f, f, ifb('pinecone_here', ['pick_pinecone']), f)],
      counterExamples: [
        { program: P('pick_pinecone', f, f, f, f, f, f), failure: 'no_pinecone_here' },
      ],
    },
    {
      id: 'my-pinecone-trail',
      kind: 'creative',
      title: '创意改造：树洞搬到哪里',
      instruction: '树洞可以搬到更远的地方。选一个位置，再沿着三颗松果把路走完；多出来的格数要补上“向前走一格”。',
      predict: '先猜一猜：树洞搬远一格，最后要多走几格？',
      creative: {
        prompt: '把树洞搬到哪一格？',
        goalChoices: [{ x: 6, y: 0 }, { x: 7, y: 0 }],
        labels: ['第 7 格', '第 8 格'],
      },
      level: pineLevel(6, 8),
      allowedBlocks: ['when_start', f, 'pick_pinecone', 'if_else'],
      hints: [
        '先看树洞在第几格，再看三颗松果有没有都捡到。',
        '三颗松果的位置不变，变的只是最后还要走几格。',
        '例如树洞在第 8 格：捡完第三颗松果后，再多走一格。',
      ],
      solutions: [P(f, 'pick_pinecone', f, f, 'pick_pinecone', f, f, 'pick_pinecone', f)],
      counterExamples: [
        { program: P(f, 'pick_pinecone', f, f, 'pick_pinecone', f, f, f), failure: 'pinecones_missed' },
      ],
    },
  ],
  review: {
    whatIf: '如果在同一颗松果上连按两次“捡起松果”，数量会变成几？',
    answer: '还是只增加一颗。同一颗松果只能捡一次，第二次会被真实运行拒绝。',
  },
  reflection: '说一说：松果的数量是怎么一颗一颗变多的？',
  reflectionCheck: {
    question: '要让松果数量从 1 变成 2，应该怎么做？',
    options: [
      { text: '走到第二颗松果，再捡一次', correct: true },
      { text: '在同一个地方连捡两次', correct: false },
      { text: '一直向前走，不用捡', correct: false },
    ],
    why: '数量只在真正捡起一颗新松果时增加；同一颗不会重复计数。',
  },
  parentQuestion: '请孩子演示：在起点直接捡松果，和在松果格上捡，结果有什么不同？',
  project: { stepId: 'my-pinecone-trail', title: '我的松果小路' },
}

const L03: GridLesson = {
  id: 'G0-U4-L03',
  title: '红绿灯过马路',
  story: '森林路口新装了一盏信号灯。小狐狸要按一下按钮，等灯变绿，才能走过斑马线。红灯时硬闯，会被路口的交警拦住。',
  concept: '状态与条件：信号灯的颜色决定现在能不能过马路',
  objectives: [
    '知道信号灯的颜色是一种会变化的状态',
    '会先按按钮把灯变绿，再用“如果信号灯是绿色”过马路',
    '红灯时能根据提示先改变信号灯，而不是直接往前走',
  ],
  diagnoses: {
    red_light: '红灯亮着，不能过马路。先按一下信号灯按钮，等它变绿再走。',
    no_signal_here: '这里没有信号灯按钮。走到按钮那一格再按。',
    not_at_goal: '过了马路，但还没走到目标格。数一数还差几格。',
    out_of_bounds: '走过头了，目标就在马路对面。数一数过马路后还要走几格。',
  },
  steps: [
    {
      id: 'red-light-error',
      kind: 'error-lab',
      title: '错误实验：红灯硬闯',
      instruction: '小狐狸没按按钮就往斑马线走。这是一个故意的错误：先运行，看看红灯会怎样拦住它。',
      predict: '先猜一猜：红灯亮着时走上斑马线，会顺利过去吗？',
      predictChoices: [
        { text: '能过去', when: 'pass' },
        { text: '被红灯拦住', when: 'red_light' },
      ],
      errorLab: {
        expect: 'red_light',
        expected: '如果先按按钮把灯变绿，小狐狸能安全走过斑马线。',
        actual: '红灯还亮着，小狐狸刚踏上斑马线就被拦住了：红灯不能过马路。',
      },
      level: signalLevel(4),
      allowedBlocks: ['when_start', f, 'press_signal', 'if_else'],
      starterBlocks: P(f, f),
      hints: [
        '小狐狸在斑马线前停住了，信号灯还是红色的。',
        '信号灯按钮在第 2 格；先走到按钮，按一下，灯才会变色。',
        '接：向前走一格 → 按一下信号灯 → 向前走三格。',
      ],
      solutions: [P(f, 'press_signal', f, f, f)],
      counterExamples: [{ program: P(f, f), failure: 'red_light' }],
    },
    {
      id: 'press-and-cross',
      kind: 'guided',
      title: '先按按钮，等绿灯',
      instruction: '按钮在斑马线前面。走到按钮，按一下，看看灯变成什么颜色；变绿以后再走过斑马线。',
      predict: '先猜一猜：按一下按钮，信号灯会从红变成什么颜色？',
      level: { cols: 4, rows: 1, start: { x: 0, y: 0, facing: 'right' }, goal: { x: 3, y: 0 }, signalButton: { x: 1, y: 0 }, crosswalk: [{ x: 2, y: 0 }], signal: 'red' },
      allowedBlocks: ['when_start', f, 'press_signal'],
      hints: [
        '信号灯现在是红色的，斑马线不能走。',
        '“按一下信号灯”会改变灯的颜色，按钮在第二格。',
        '接：向前走一格 → 按一下信号灯 → 向前走一格 → 向前走一格。',
      ],
      solutions: [P(f, 'press_signal', f, f)],
      counterExamples: [
        { program: P(f, f), failure: 'red_light' },
        { program: P('press_signal'), failure: 'no_signal_here' },
      ],
    },
    {
      id: 'if-green',
      kind: 'practice-a',
      title: '练习 A：如果灯是绿的',
      instruction: '用“如果信号灯是绿色的”来决定过不过马路。先按按钮，再让条件检查灯的颜色。',
      predict: '先猜一猜：按按钮之前，“信号灯是绿色的”这个条件是真的还是假的？',
      level: signalLevel(4),
      allowedBlocks: ['when_start', f, 'press_signal', 'if_else'],
      hints: [
        '“如果”的条件来自舞台上的信号灯，不是猜出来的。',
        '按按钮以后，灯变绿，条件才为真。',
        '接：向前走一格 → 按一下信号灯 → 如果信号灯是绿色的，就向前走三格。',
      ],
      solutions: [P(f, 'press_signal', ifb('signal_green', [f, f, f]))],
      counterExamples: [
        { program: P(f, f), failure: 'red_light' },
        { program: P(f, 'press_signal', ifb('signal_green', [])), failure: 'not_at_goal' },
      ],
    },
    {
      id: 'double-press',
      kind: 'practice-b',
      title: '练习 B：按了两次按钮',
      instruction: '这段程序按了两次信号灯。先运行，看看灯最后是什么颜色；再改成一个正确的程序，让灯保持绿色过马路。',
      predict: '先猜一猜：连按两次，灯会一直是绿色的吗？',
      level: signalLevel(4),
      allowedBlocks: ['when_start', f, 'press_signal', 'if_else'],
      starterBlocks: P(f, 'press_signal', 'press_signal', ifb('signal_green', [f, f, f], [f])),
      hints: [
        '按一次变绿，再按一次又变回红色。',
        '按钮是“切换”状态：每按一次，红绿互换。',
        '只按一次；把多出来的那块“按一下信号灯”删掉。',
      ],
      solutions: [P(f, 'press_signal', ifb('signal_green', [f, f, f]))],
      counterExamples: [
        { program: P(f, 'press_signal', 'press_signal', f, f, f), failure: 'red_light' },
      ],
    },
    {
      id: 'my-safe-crossing',
      kind: 'creative',
      title: '创意改造：走到马路对面',
      instruction: '目标可以搬到马路对面的不同位置。先选一个目标，再按按钮、等绿灯、走过斑马线；目标越远，绿灯后要多走几格。',
      predict: '先猜一猜：目标搬远一格，绿灯后要多走几格？',
      creative: {
        prompt: '把目标搬到马路对面的哪一格？',
        goalChoices: [{ x: 4, y: 0 }, { x: 5, y: 0 }],
        labels: ['对面第 1 格', '对面第 2 格'],
      },
      level: signalLevel(4),
      allowedBlocks: ['when_start', f, 'press_signal', 'if_else'],
      hints: [
        '先看目标在哪一格，再确认灯是不是绿色。',
        '按钮只按一次；红灯时不要走上斑马线。',
        '例如目标在对面第 2 格：绿灯后向前走四格。',
      ],
      solutions: [P(f, 'press_signal', ifb('signal_green', [f, f, f]))],
      counterExamples: [{ program: P(f, f, f, f), failure: 'red_light' }],
    },
  ],
  review: {
    whatIf: '如果信号灯一直是红色的，应该先改程序还是先改灯？',
    answer: '先走到按钮把灯变绿。程序里的“如果”只读取灯的颜色，不能替灯变色。',
  },
  reflection: '说一说：为什么信号灯的颜色会让同一段程序有时能走、有时不能走？',
  reflectionCheck: {
    question: '红灯亮着时，正确的做法是什么？',
    options: [
      { text: '先按按钮把灯变绿，再过马路', correct: true },
      { text: '直接跑过去', correct: false },
      { text: '一直按着按钮不放', correct: false },
    ],
    why: '灯的颜色是运行时的真实状态；先改变状态，再让条件判断。',
  },
  parentQuestion: '请孩子演示红灯硬闯和按按钮变绿两次运行，问问为什么同一段路结果不同。',
  project: { stepId: 'my-safe-crossing', title: '我的安全过马路' },
}

const L04: GridLesson = {
  id: 'G0-U4-L04',
  title: '迷宫找错路线',
  story: '雨后的林间小路多了一个水坑。小狐狸要先用“如果”看看前面干不干净：干净就走，不干净就跳过去。',
  concept: '用条件选择动作：先看前面，再决定走还是跳',
  objectives: [
    '知道“如果前面没有石头和水”是在出发前检查下一格',
    '会在条件为假时用“向前跳一下”跨过水坑',
    '能根据真实失败位置，改对条件或分支里的动作',
  ],
  diagnoses: {
    fell_in_water: '前面是水坑，直接走会掉下去。先用“如果”检查，再决定走还是跳。',
    out_of_bounds: '跳过头了，目标就在前面。数一数水坑有几格、还要走几格。',
    not_at_goal: '没走到目标格。看看条件为真或为假时，分支里是不是少了一块动作。',
    hit_rock: '前面有石头，走不过去。条件为假时应该换一条路或跳过障碍。',
  },
  steps: [
    {
      id: 'walk-into-water',
      kind: 'error-lab',
      title: '错误实验：直接走进水坑',
      instruction: '小狐狸一直向前走，没有检查水坑。这是一个故意的错误：先运行，看看它掉进哪里，再用“如果”修好。',
      predict: '先猜一猜：前面是水坑，一直走会发生什么？',
      predictChoices: [
        { text: '顺利走到目标', when: 'pass' },
        { text: '掉进水坑', when: 'fell_in_water' },
      ],
      errorLab: {
        expect: 'fell_in_water',
        expected: '如果先判断前面是水，就跳过去，小狐狸能到目标格。',
        actual: '小狐狸直接走进水坑，掉下去了：它没有先检查前面。',
      },
      level: gapLevel(3, [1]),
      allowedBlocks: ['when_start', f, 'jump_forward', 'if_else'],
      starterBlocks: P(f, f),
      hints: [
        '小狐狸在第一格就掉进了水坑。',
        '“如果前面没有石头和水，就走；否则就跳过去”。',
        '接：如果前面干净就走，否则向前跳一下；跳过水坑后再向前走一格。',
      ],
      solutions: [P(ifb('front_clear', [f], ['jump_forward']), f)],
      counterExamples: [{ program: P(f, f), failure: 'fell_in_water' }],
    },
    {
      id: 'choose-walk-or-jump',
      kind: 'guided',
      title: '先看，再走或跳',
      instruction: '前面是水坑。用“如果前面没有石头和水”判断：条件为假就走“否则”，用“向前跳一下”跳过水坑。',
      predict: '先猜一猜：起点前面有水，条件会走“就”还是“否则”？',
      level: gapLevel(3, [1]),
      allowedBlocks: ['when_start', f, 'jump_forward', 'if_else'],
      hints: [
        '起点前面是水，所以“前面没有石头和水”是假的。',
        '条件为假时执行“否则”里的动作。',
        '接：如果前面干净就向前走；否则向前跳一下。最后再向前走一格。',
      ],
      solutions: [P(ifb('front_clear', [f], ['jump_forward']), f)],
      counterExamples: [
        { program: P('jump_forward', 'jump_forward', 'jump_forward'), failure: 'out_of_bounds' },
      ],
    },
    {
      id: 'two-puddles',
      kind: 'practice-a',
      title: '练习 A：两个水坑',
      instruction: '这条路上有两个分开的水坑。每一格都先检查，再决定走还是跳。',
      predict: '先猜一猜：跳过一次以后，前面还有没有水坑？',
      level: gapLevel(4, [1, 3]),
      allowedBlocks: ['when_start', f, 'jump_forward', 'if_else'],
      hints: [
        '起点前面是水，第一下要跳；跳到第 3 格后，前面又是水。',
        '每一格的条件都要重新判断，不能只判断一次。',
        '接两次“如果”：第一次跳过第 2 格的水，第二次跳过第 4 格的水。',
      ],
      solutions: [P(ifb('front_clear', [f], ['jump_forward']), ifb('front_clear', [f], ['jump_forward']))],
      counterExamples: [
        { program: P(f, f, f), failure: 'fell_in_water' },
        { program: P(ifb('front_clear', [f], ['jump_forward'])), failure: 'not_at_goal' },
      ],
    },
    {
      id: 'wrong-condition',
      kind: 'practice-b',
      title: '练习 B：条件选错了',
      instruction: '这段程序用“木桥已经放下”来判断水坑，结果乱跳一通。先运行看它错在哪，再把条件改成“前面没有石头和水”。',
      predict: '先猜一猜：用木桥条件判断水坑，会发生什么？',
      level: gapLevel(3, [1]),
      allowedBlocks: ['when_start', f, 'jump_forward', 'if_else'],
      starterBlocks: P(ifb('bridge_open', [f], ['jump_forward']), f, f, f, f),
      hints: [
        '这里没有木桥，所以条件一直是假，程序每次都走“否则”跳。',
        '要判断的是前面的格子干不干净，不是桥放没放下。',
        '把条件改成“前面没有石头和水”，保留走和跳两个分支。',
      ],
      solutions: [P(ifb('front_clear', [f], ['jump_forward']), f)],
      counterExamples: [
        { program: P(ifb('bridge_open', [f], ['jump_forward']), f, f, f, f), failure: 'out_of_bounds' },
      ],
    },
    {
      id: 'my-gap-route',
      kind: 'creative',
      title: '创意改造：水坑迷宫',
      instruction: '选一个目标格，水坑会跟着位置变化。先用“如果”检查每一格，再决定走还是跳，把路线安全走完。',
      predict: '先猜一猜：目标越远，要判断几次？',
      creative: {
        prompt: '把目标放到哪里？',
        goalChoices: [{ x: 3, y: 0 }, { x: 4, y: 0 }, { x: 5, y: 0 }],
        labels: ['水坑后第 1 格', '水坑后第 2 格', '水坑后第 3 格'],
        waters: [
          [{ x: 1, y: 0 }],
          [{ x: 1, y: 0 }, { x: 3, y: 0 }],
          [{ x: 1, y: 0 }, { x: 3, y: 0 }],
        ],
      },
      level: gapLevel(3, [1]),
      allowedBlocks: ['when_start', f, 'jump_forward', 'if_else'],
      hints: [
        '先数一数中间有几个水坑，再数目标后面还要走几格。',
        '每遇到一格都先判断：前面干就走，前面是水就跳。',
        '例如两个水坑、目标在第 5 格：跳、跳、走。',
      ],
      solutions: [P(ifb('front_clear', [f], ['jump_forward']), f)],
      counterExamples: [{ program: P(f, f), failure: 'fell_in_water' }],
    },
  ],
  review: {
    whatIf: '如果水坑变成两格宽，一次“向前跳一下”够吗？',
    answer: '不够。一次跳只跨过一格；两个水坑要连跳两次，或者重新规划路线。',
  },
  reflection: '说一说：为什么“如果”要在每一格重新判断？',
  reflectionCheck: {
    question: '前面是水坑时，“前面没有石头和水”这个条件是真的还是假的？',
    options: [
      { text: '假的，要走“否则”', correct: true },
      { text: '真的，直接走', correct: false },
      { text: '条件不会检查水坑', correct: false },
    ],
    why: '条件读取的是当前位置前面的真实格子；水坑让条件为假，程序才选择跳。',
  },
  parentQuestion: '请孩子演示两版程序：一版不判断直接走，一版每格判断；问为什么第二版能过水坑。',
  project: { stepId: 'my-gap-route', title: '我的水坑路线' },
}

const L05: GridLesson = {
  id: 'G0-U4-L05',
  title: '救援落单小鸟',
  story: '一只小鸟被树洞门挡住了。小狐狸要先找到金钥匙，再用“如果手里有钥匙”打开门，才能救出小鸟。',
  concept: '条件与前提：先拿到钥匙，门才会打开',
  objectives: [
    '知道开门的前提是手里有钥匙',
    '会用“如果手里有钥匙”决定开门还是先去找钥匙',
    '运行后能根据“还没拿钥匙”或“离门太远”的提示修好顺序',
  ],
  diagnoses: {
    need_key: '门锁着，小狐狸手里还没有钥匙。先去捡钥匙，再回来开门。',
    no_key_here: '这里没有钥匙。先走到金钥匙那一格。',
    not_at_door: '离树洞门太远了。走到门旁边的格子再开门。',
    door_locked: '门还关着，撞门过不去。先拿钥匙、再开门，最后才往前走。',
    not_at_goal: '门开了，但还没走到小鸟那里。数一数还差几格。',
  },
  steps: [
    {
      id: 'door-without-key',
      kind: 'error-lab',
      title: '错误实验：没拿钥匙就开门',
      instruction: '小狐狸直接走到门前，却没有捡钥匙。这是一个故意的错误：先运行，看看门会不会开。',
      predict: '先猜一猜：手里没有钥匙，门能打开吗？',
      predictChoices: [
        { text: '能打开', when: 'pass' },
        { text: '打不开，门锁着', when: 'door_locked' },
      ],
      errorLab: {
        expect: 'door_locked',
        expected: '如果先捡钥匙、再开门，小狐狸能穿过门救出小鸟。',
        actual: '小狐狸撞在门上：手里没有钥匙，门打不开。',
      },
      level: keyLevel(4),
      allowedBlocks: ['when_start', f, 'pick_key', 'open_door', 'if_else'],
      starterBlocks: P(f, f, f),
      hints: [
        '小狐狸在门前停住了，钥匙还在第一格。',
        '钥匙必须先捡起来；捡到以后才能开门。',
        '接：向前走一格捡钥匙 → 向前走一格 → 打开树洞门 → 向前走两格。',
      ],
      solutions: [P(f, 'pick_key', f, 'open_door', f, f)],
      counterExamples: [{ program: P(f, f, f), failure: 'door_locked' }],
    },
    {
      id: 'key-then-door',
      kind: 'guided',
      title: '先拿钥匙，再开门',
      instruction: '金钥匙在第一格，树洞门在后面。先走到钥匙格捡起它，再走到门旁边开门，最后走进树洞。',
      predict: '先猜一猜：捡到钥匙以后，小狐狸身上会多出什么？',
      level: keyLevel(4),
      allowedBlocks: ['when_start', f, 'pick_key', 'open_door'],
      hints: [
        '钥匙在第一格，门在第四格。',
        '开门要站在门旁边的格子。',
        '接：向前走一格 → 捡起钥匙 → 向前走一格 → 打开树洞门 → 向前走两格。',
      ],
      solutions: [P(f, 'pick_key', f, 'open_door', f, f)],
      counterExamples: [
        { program: P(f, f, 'open_door'), failure: 'need_key' },
        { program: P('pick_key'), failure: 'no_key_here' },
      ],
    },
    {
      id: 'if-has-key',
      kind: 'practice-a',
      title: '练习 A：如果手里有钥匙',
      instruction: '用“如果手里有钥匙”来决定开门。先走到钥匙、捡起来，再走到门旁边，让条件判断能不能开。',
      predict: '先猜一猜：捡到钥匙前后，“手里有钥匙”的条件有什么变化？',
      level: keyLevel(4),
      allowedBlocks: ['when_start', f, 'pick_key', 'open_door', 'if_else'],
      hints: [
        '捡钥匙之前条件为假，捡到以后才为真。',
        '站在门旁边时，条件为真才能执行“打开树洞门”。',
        '接：向前走一格 → 捡起钥匙 → 向前走一格 → 如果手里有钥匙，就打开门并往前走两格。',
      ],
      solutions: [P(f, 'pick_key', f, ifb('has_key', ['open_door', f, f]))],
      counterExamples: [
        { program: P(f, f, 'open_door'), failure: 'need_key' },
      ],
    },
    {
      id: 'branch-in-wrong-place',
      kind: 'practice-b',
      title: '练习 B：条件放错了位置',
      instruction: '这段程序把“开门”放进了“否则”，结果在起点就想开门。先运行看提示，再把开门动作放进“手里有钥匙”的分支。',
      predict: '先猜一猜：起点离门很远，开门会发生什么？',
      level: keyLevel(4),
      allowedBlocks: ['when_start', f, 'pick_key', 'open_door', 'if_else'],
      starterBlocks: P(ifb('has_key', ['turn_left'], ['open_door']), f, f),
      hints: [
        '起点没有钥匙，程序走“否则”，于是直接在远处开门。',
        '先捡钥匙，再走到门旁边，条件为真时才开门。',
        '把“打开树洞门”和向前走的动作放进“手里有钥匙”的“就”里。',
      ],
      solutions: [P(f, 'pick_key', f, ifb('has_key', ['open_door', f, f]))],
      counterExamples: [
        { program: P(ifb('has_key', ['turn_left'], ['open_door']), f, f), failure: 'not_at_door' },
      ],
    },
    {
      id: 'my-rescue-plan',
      kind: 'creative',
      title: '创意改造：小鸟的新树洞',
      instruction: '小鸟的树洞可以搬到不同的位置。先选一个目标，再按“捡钥匙 → 开门 → 走过去”的顺序救人；目标越远，最后多走几格。',
      predict: '先猜一猜：树洞搬远一格，最后要多走几格？',
      creative: {
        prompt: '把小鸟的树洞搬到哪里？',
        goalChoices: [{ x: 4, y: 0 }, { x: 5, y: 0 }],
        labels: ['门后第 1 格', '门后第 2 格'],
      },
      level: keyLevel(4),
      allowedBlocks: ['when_start', f, 'pick_key', 'open_door', 'if_else'],
      hints: [
        '钥匙和门的位置不变，变的只是门后要走的格数。',
        '先捡钥匙，再走到门旁边，确认手里有钥匙再开门。',
        '例如树洞在门后第 2 格：开门后再向前走三格。',
      ],
      solutions: [P(f, 'pick_key', f, ifb('has_key', ['open_door', f, f]))],
      counterExamples: [{ program: P(f, f, f), failure: 'door_locked' }],
    },
  ],
  review: {
    whatIf: '如果先开门再捡钥匙，程序会成功吗？',
    answer: '不会。开门需要“手里有钥匙”这个真实前提；顺序反了，门会一直锁着。',
  },
  reflection: '说一说：为什么“手里有钥匙”是开门的前提？',
  reflectionCheck: {
    question: '开树洞门之前，必须先做什么？',
    options: [
      { text: '先捡起金钥匙', correct: true },
      { text: '先撞门试试', correct: false },
      { text: '先转三圈', correct: false },
    ],
    why: '门只检查小狐狸手里有没有钥匙；没有钥匙，开门动作会被真实拒绝。',
  },
  parentQuestion: '请孩子演示先开门和先捡钥匙两种顺序，说说什么叫“前提”。',
  project: { stepId: 'my-rescue-plan', title: '我的救援计划' },
}

const L06: GridLesson = {
  id: 'G0-U4-L06',
  title: '制作森林毕业冒险',
  story: '森林毕业冒险开始了：小狐狸要沿着小路前进，每遇到一颗松果就捡起来，最后带着三颗松果走到毕业树屋。顺序、重复和条件都要配合好。',
  concept: '综合运用：顺序、重复和条件一起完成毕业冒险',
  objectives: [
    '能把“向前走、捡松果”放进重复，连续处理三颗松果',
    '知道重复里的动作顺序错了，松果就捡不到',
    '能根据真实失败位置修改重复次数或重复里的动作',
  ],
  diagnoses: {
    pinecones_missed: '松果没捡够。数一数重复了几次，重复里是不是每颗松果都停下来捡了。',
    no_pinecone_here: '捡松果时脚下没有松果。先向前走到松果格，再捡。',
    not_at_goal: '冒险还没走到毕业树屋。数一数最后还差几格。',
    out_of_bounds: '重复次数太多，走出地图了。看看树屋在第几格。',
    empty_repeat: '“重复”里面是空的：把前进和捡松果的动作放进去。',
  },
  steps: [
    {
      id: 'only-two-rounds',
      kind: 'error-lab',
      title: '错误实验：只重复两次',
      instruction: '小狐狸的重复只做了两轮，第三颗松果还没捡。这是一个故意的错误：先运行，看它停在哪里，再把重复次数改对。',
      predict: '先猜一猜：重复两次能捡够三颗松果吗？',
      predictChoices: [
        { text: '能，捡够三颗', when: 'pass' },
        { text: '不能，还差一颗', when: 'pinecones_missed' },
      ],
      errorLab: {
        expect: 'pinecones_missed',
        expected: '如果重复三次，每轮走、捡、走、走，小狐狸能捡够三颗到树屋。',
        actual: '只重复两次，捡到两颗松果就停了：第三颗还没捡。',
      },
      level: capLevel(9),
      allowedBlocks: ['when_start', f, 'pick_pinecone', 'repeat_times', 'if_else'],
      starterBlocks: P(rep(2, f, 'pick_pinecone', f, f)),
      hints: [
        '舞台显示只捡到两颗松果，第三颗还在前面。',
        '每重复一次，处理一颗松果；三颗松果要重复三次。',
        '把“重复”的次数从 2 改成 3。',
      ],
      solutions: [P(rep(3, f, 'pick_pinecone', f, f))],
      counterExamples: [{ program: P(rep(2, f, 'pick_pinecone', f, f)), failure: 'pinecones_missed' }],
    },
    {
      id: 'repeat-three',
      kind: 'guided',
      title: '重复三次走完冒险',
      instruction: '每一轮都是：向前走到松果、捡起来、再走两格到下一颗。把这一轮放进“重复”，次数设成三。',
      predict: '先猜一猜：重复里的四个动作，顺序能不能换？',
      level: capLevel(9),
      allowedBlocks: ['when_start', f, 'pick_pinecone', 'repeat_times'],
      hints: [
        '先走一格才到松果，捡完还要走两格。',
        '重复里的顺序是：向前走、捡松果、向前走、向前走。',
        '接：重复 3 次（向前走一格、捡起松果、向前走一格、向前走一格）。',
      ],
      solutions: [P(rep(3, f, 'pick_pinecone', f, f))],
      counterExamples: [
        { program: P(rep(2, f, 'pick_pinecone', f, f)), failure: 'pinecones_missed' },
        { program: P(rep(4, f, 'pick_pinecone', f, f)), failure: 'no_pinecone_here' },
      ],
    },
    {
      id: 'unrolled-adventure',
      kind: 'practice-a',
      title: '练习 A：不用重复也能走',
      instruction: '先不用重复，把三轮动作一块一块接起来。接完再和重复版比一比，哪种更短、更清楚。',
      predict: '先猜一猜：重复三次和一块一块接十二块，走的结果一样吗？',
      level: capLevel(9),
      allowedBlocks: ['when_start', f, 'pick_pinecone', 'repeat_times'],
      hints: [
        '每一轮都是四个动作，三轮就是十二块。',
        '每捡完一颗松果，下一块“向前走一格”会把你带到下一颗。',
        '接：走、捡、走、走，连续接三轮；最后应在第 10 格。',
      ],
      solutions: [
        P(f, 'pick_pinecone', f, f, f, 'pick_pinecone', f, f, f, 'pick_pinecone', f, f),
        P(rep(3, f, 'pick_pinecone', f, f)),
      ],
      counterExamples: [
        { program: P(f, 'pick_pinecone', f, f, f, 'pick_pinecone', f, f), failure: 'pinecones_missed' },
      ],
    },
    {
      id: 'wrong-order',
      kind: 'practice-b',
      title: '练习 B：先捡再走',
      instruction: '这段重复把“捡松果”放在了最前面，所以第一轮就在起点捡空气。先运行看提示，再把走到松果的动作放到捡之前。',
      predict: '先猜一猜：起点脚下没有松果，先捡会怎样？',
      level: capLevel(9),
      allowedBlocks: ['when_start', f, 'pick_pinecone', 'repeat_times', 'if_else'],
      starterBlocks: P(rep(3, 'pick_pinecone', f, f, f)),
      hints: [
        '起点没有松果，第一块“捡起松果”就失败了。',
        '每一轮要先向前走一格，才会站到松果上。',
        '把“向前走一格”移到“捡起松果”前面。',
      ],
      solutions: [P(rep(3, f, 'pick_pinecone', f, f))],
      counterExamples: [
        { program: P(rep(3, 'pick_pinecone', f, f, f)), failure: 'no_pinecone_here' },
      ],
    },
    {
      id: 'my-graduation-adventure',
      kind: 'creative',
      title: '创意改造：我的毕业冒险',
      instruction: '毕业树屋可以再远一点。选一个目标，用重复处理三颗松果，再补上最后多出来的路。通过后，这就是你的“毕业冒险”作品。',
      predict: '先猜一猜：树屋搬远一格，重复次数要改吗？',
      creative: {
        prompt: '把毕业树屋搬到哪里？',
        goalChoices: [{ x: 9, y: 0 }, { x: 10, y: 0 }],
        labels: ['第 10 格', '第 11 格'],
      },
      level: capLevel(9),
      allowedBlocks: ['when_start', f, 'pick_pinecone', 'repeat_times', 'if_else'],
      hints: [
        '三颗松果的位置不变，重复三次仍然处理三颗。',
        '树屋更远时，重复后面再补一块“向前走一格”。',
        '例如树屋在第 11 格：重复 3 次以后，再向前走一格。',
      ],
      solutions: [P(rep(3, f, 'pick_pinecone', f, f))],
      counterExamples: [
        { program: P(rep(2, f, 'pick_pinecone', f, f)), failure: 'pinecones_missed' },
      ],
    },
  ],
  review: {
    whatIf: '如果把“捡起松果”移到“向前走一格”后面，冒险会变成什么样？',
    answer: '会先走到松果再捡；顺序对了，三颗都能捡到。顺序错了，第一轮就会在起点捡空。',
  },
  reflection: '说一说：重复、顺序和条件在毕业冒险里分别帮了什么忙？',
  reflectionCheck: {
    question: '毕业冒险里，为什么“向前走一格”要放在“捡起松果”前面？',
    options: [
      { text: '因为要先站到松果那一格才能捡', correct: true },
      { text: '因为捡松果会让人后退', correct: false },
      { text: '顺序可以随便换', correct: false },
    ],
    why: '捡松果只对脚下那一格有效；先走再捡，才能真实地捡到每一颗。',
  },
  parentQuestion: '请孩子比较重复版和十二块长版，问问哪一种更好改、为什么。',
  project: { stepId: 'my-graduation-adventure', title: '我的森林毕业冒险' },
}

export const g0u4ConditionLessons: Record<string, GridLesson> = {
  'G0-U4-L01': L01,
  'G0-U4-L02': L02,
  'G0-U4-L03': L03,
  'G0-U4-L04': L04,
  'G0-U4-L05': L05,
  'G0-U4-L06': L06,
}

export const g0u4ConditionLessonList: GridLesson[] = Object.values(g0u4ConditionLessons)

export type { GridLessonStep }
