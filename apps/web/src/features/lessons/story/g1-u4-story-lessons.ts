/**
 * RELEASE-105 G1-U4 L01–L06 course data（故事创作）.
 *
 * Children plan and build a real three-act play: scene order, storyboard
 * captions, role assignment, dialogue order, a playtest fix and a premiere.
 * Judging reads the program's real scenes/lines/events. Peer playtest notes are
 * a classroom instruction and are not fabricated or machine-verified.
 */
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import type { StoryLesson, StoryStep } from './story-model'
import {
  announcementAfterLastMove,
  atLeast,
  check,
  enterBeforeSayBeforeExit,
  finalScene,
  fourPartStory,
  hasOrder,
  linesInOrder,
  reachedAtLeastX,
  sceneSequence,
  scenesInOrder,
  subtitleBeforeFirstSay,
  subtitleBeforeScene,
  waitedAtLeast,
} from './story-goals'

const start = { type: 'when_start' }
const subtitle = (line: string): ProgramBlock => ({ type: 'story_subtitle', line })
const announce = (line: string): ProgramBlock => ({ type: 'story_announce', line })
const say = (line: string): ProgramBlock => ({ type: 'say_line', line })
const scene = (id: string): ProgramBlock => ({ type: 'story_switch_scene', fields: { SCENE: id } })
const enter = (side = 'left'): ProgramBlock => ({ type: 'story_enter', fields: { SIDE: side } })
const exitBlock = (side = 'right'): ProgramBlock => ({ type: 'story_exit', fields: { SIDE: side } })
const switchActor = { type: 'switch_character' }
const move = (steps: number): ProgramBlock => ({ type: 'story_move_forward', fields: { STEPS: String(steps) } })
const wait = (ms: number): ProgramBlock => ({ type: 'story_wait', fields: { MS: String(ms) } })

const STORY_BLOCKS = ['when_start', 'story_subtitle', 'story_switch_scene', 'say_line', 'story_announce']
const ACTOR_BLOCKS = ['when_start', 'say_line', 'switch_character', 'story_subtitle', 'story_announce']
const DIALOGUE_BLOCKS = ['when_start', 'story_enter', 'story_exit', 'say_line', 'story_subtitle', 'story_announce']
const PLAYTEST_BLOCKS = ['when_start', 'story_move_forward', 'story_wait', 'story_announce', 'story_subtitle']
const PREMIERE_BLOCKS = [
  'when_start', 'say_line', 'switch_character', 'story_switch_scene', 'story_subtitle', 'story_announce',
]

/** Three named acts in order, with a child-facing diagnosis. */
function threeActs(first: string, second: string, third: string): ReturnType<typeof check> {
  return check('three_acts', `三幕：${first} → ${second} → ${third}`, 'incomplete_acts',
    `三幕要按“${first} → ${second} → ${third}”的顺序完成，别漏掉任何一幕。`,
    (sim) => {
      const scenes = sceneSequence(sim).filter((item, index, list) => index === 0 || item !== list[index - 1])
      const wanted = [first, second, third]
      let cursor = 0
      for (const item of scenes) if (item === wanted[cursor]) cursor += 1
      return cursor >= 3
    })
}

function roleOrder(): ReturnType<typeof check> {
  return check('role_order', '狐狸 → 兔子 → 小鸟', 'role_not_assigned',
    '开场由狐狸说，发展要真的由兔子说出，结尾要真的由小鸟说出，并且按这个顺序。',
    (sim) => hasOrder(sim, [
      (event) => event.type === 'say' && event.actor === 'fox' && event.value === 'fox-intro',
      (event) => event.type === 'say' && event.actor === 'rabbit' && event.value === 'rabbit-task',
      (event) => event.type === 'say' && event.actor === 'bird' && event.value === 'bird-task',
    ]))
}

function reviewStep(id: string, question: string, hint: string): StoryStep {
  return {
    id,
    kind: 'review',
    title: '说清楚你的创作',
    instruction: question,
    taskCard: question,
    goalText: '选一个能解释创作决定的答案。',
    hints: ['先回想运行时的场景和台词顺序。', hint, '排除只描述“好看”而不解释结构/顺序的选项。'],
    allowedBlocks: [],
    starterBlocks: [],
    sayChoices: [],
    goal: { checks: [] },
    reflection: {
      question,
      options: {
        a: { text: hint, correct: true },
        b: { text: '因为积木颜色好看，所以故事一定清楚。', correct: false },
        c: { text: '只要多放积木，观众就一定能看懂。', correct: false },
      },
    },
  }
}

const L01: StoryLesson = {
  id: 'G1-U4-L01',
  unit: 'G1-U4',
  order: 1,
  title: '规划三幕故事',
  story: '森林剧场要上演三幕剧：开场、冲突、结尾。',
  objective: '按“森林 → 树屋 → 森林”安排三幕，每一幕都有一句台词。',
  extension: '在三幕之后播报“演出完成”。',
  startScene: 'forest',
  actors: [{ id: 'fox', name: '狐狸', x: -60, y: 20 }],
  props: [],
  steps: [
    {
      id: 'acts-error',
      kind: 'error',
      title: '错误实验：第三幕不见了',
      instruction: '原样运行：故事停在树屋，第三幕还没回来。',
      taskCard: '运行程序，找出缺少的第三幕。',
      goalText: '三幕完整：森林 → 树屋 → 森林。',
      hints: ['第二幕在树屋。', '结尾要回到森林。', '在树屋台词后补“切换森林”和结尾台词。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'act1-line', text: '第一幕：狐狸在森林里发现了一张地图。' },
        { id: 'act2-line', text: '第二幕：树屋里传来奇怪的声音。' },
        { id: 'act3-line', text: '第三幕：狐狸回到森林，和朋友们一起出发。' },
        { id: 'acts-done', text: '三幕演出完成！' },
      ],
      starterBlocks: [
        start, subtitle('act-one'), scene('forest'), say('act1-line'),
        scene('treehouse'), say('act2-line'),
      ],
      goal: {
        checks: [threeActs('forest', 'treehouse', 'forest'), linesInOrder(['act1-line', 'act2-line', 'act3-line']), finalScene('forest')],
      },
    },
    {
      id: 'acts-guided',
      kind: 'guided',
      title: '引导：补上结尾台词',
      instruction: '三幕场景已经齐了，但第三幕还没有台词。补一句结尾。',
      taskCard: '第三幕回到森林后，让狐狸说结尾台词。',
      goalText: '三幕都有台词，最后停在森林。',
      hints: ['场景已经回到森林。', '补一块“说话”。', '台词选“第三幕”。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'act1-line', text: '第一幕：狐狸在森林里发现了一张地图。' },
        { id: 'act2-line', text: '第二幕：树屋里传来奇怪的声音。' },
        { id: 'act3-line', text: '第三幕：狐狸回到森林，和朋友们一起出发。' },
        { id: 'acts-done', text: '三幕演出完成！' },
      ],
      starterBlocks: [
        start, subtitle('act-one'), scene('forest'), say('act1-line'),
        scene('treehouse'), say('act2-line'), scene('forest'),
      ],
      goal: {
        checks: [threeActs('forest', 'treehouse', 'forest'), linesInOrder(['act1-line', 'act2-line', 'act3-line']), finalScene('forest')],
      },
    },
    {
      id: 'acts-practice',
      kind: 'practice',
      title: '独立练习：自己搭三幕',
      instruction: '从空白开始，自己安排三幕场景和三句台词。',
      taskCard: '森林 → 树屋 → 森林，每幕一句台词。',
      goalText: '三幕完整，顺序正确。',
      hints: ['先放开始和片头字幕。', '每一幕先切场景再说台词。', '最后一幕必须回到森林。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'act1-line', text: '第一幕：狐狸在森林里发现了一张地图。' },
        { id: 'act2-line', text: '第二幕：树屋里传来奇怪的声音。' },
        { id: 'act3-line', text: '第三幕：狐狸回到森林，和朋友们一起出发。' },
        { id: 'acts-done', text: '三幕演出完成！' },
      ],
      starterBlocks: [start],
      goal: {
        checks: [threeActs('forest', 'treehouse', 'forest'), linesInOrder(['act1-line', 'act2-line', 'act3-line']), finalScene('forest')],
      },
    },
    {
      id: 'acts-creative',
      kind: 'creative',
      title: '创意：演出完成播报',
      instruction: '三幕已经完整。在最后播报“三幕演出完成”。',
      taskCard: '完整三幕 + 结束播报。',
      goalText: '三幕完整，并真的播报结束。',
      hints: ['播报放在第三幕台词后。', '台词选“三幕演出完成”。', '不要改变三幕顺序。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'act1-line', text: '第一幕：狐狸在森林里发现了一张地图。' },
        { id: 'act2-line', text: '第二幕：树屋里传来奇怪的声音。' },
        { id: 'act3-line', text: '第三幕：狐狸回到森林，和朋友们一起出发。' },
        { id: 'acts-done', text: '三幕演出完成！' },
      ],
      starterBlocks: [
        start, subtitle('act-one'), scene('forest'), say('act1-line'),
        scene('treehouse'), say('act2-line'), scene('forest'), say('act3-line'),
      ],
      goal: {
        checks: [threeActs('forest', 'treehouse', 'forest'), linesInOrder(['act1-line', 'act2-line', 'act3-line'])],
        extension: atLeast('announce', 1, '结束播报'),
      },
    },
    reviewStep('acts-review', '为什么第三幕要回到森林？', '因为三幕故事需要“开场—冲突—结尾”的完整结构；回到开场的地方，观众才能看到问题解决。'),
  ],
}

const L02: StoryLesson = {
  id: 'G1-U4-L02',
  unit: 'G1-U4',
  order: 2,
  title: '绘制场景草图',
  story: '分镜师用一张张场景草图安排镜头。',
  objective: '为森林、树屋、河边三场各写一张分镜字幕，字幕出现在换景之前。',
  extension: '分镜完成后播报“分镜完成”。',
  startScene: 'forest',
  actors: [{ id: 'fox', name: '狐狸', x: -60, y: 20 }],
  props: [],
  steps: [
    {
      id: 'storyboard-error',
      kind: 'error',
      title: '错误实验：第二场草图选错背景',
      instruction: '原样运行：第二张草图写着树屋，背景却去了山洞。',
      taskCard: '运行程序，改对第二场的背景。',
      goalText: '三场草图：森林 → 树屋 → 河边。',
      hints: ['第二张草图的背景参数错了。', '山洞不是这一场的背景。', '把第二场的场景改为树屋。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'sketch-1', text: '分镜一：森林，狐狸发现地图。' },
        { id: 'sketch-2', text: '分镜二：树屋，神秘声音传来。' },
        { id: 'sketch-3', text: '分镜三：河边，朋友们集合。' },
        { id: 'storyboard-done', text: '分镜完成！' },
      ],
      starterBlocks: [
        start, subtitle('sketch-1'), scene('forest'),
        subtitle('sketch-2'), scene('cave'),
        subtitle('sketch-3'), scene('riverbank'),
      ],
      goal: {
        checks: [
          scenesInOrder(['forest', 'treehouse', 'riverbank']),
          subtitleBeforeScene('forest'),
          subtitleBeforeScene('treehouse'),
          subtitleBeforeScene('riverbank'),
        ],
      },
    },
    {
      id: 'storyboard-guided',
      kind: 'guided',
      title: '引导：补第三张草图',
      instruction: '前两场草图已经好了。补第三场的字幕和背景。',
      taskCard: '先写字幕，再切到河边。',
      goalText: '第三张草图也有字幕和背景。',
      hints: ['第三场在河边。', '字幕要放在换背景前面。', '先加字幕，再加场景，然后分别选“分镜三”和“河边”。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'sketch-1', text: '分镜一：森林，狐狸发现地图。' },
        { id: 'sketch-2', text: '分镜二：树屋，神秘声音传来。' },
        { id: 'sketch-3', text: '分镜三：河边，朋友们集合。' },
        { id: 'storyboard-done', text: '分镜完成！' },
      ],
      starterBlocks: [
        start, subtitle('sketch-1'), scene('forest'),
        subtitle('sketch-2'), scene('treehouse'),
      ],
      goal: {
        checks: [
          scenesInOrder(['forest', 'treehouse', 'riverbank']),
          subtitleBeforeScene('forest'),
          subtitleBeforeScene('treehouse'),
          subtitleBeforeScene('riverbank'),
        ],
      },
    },
    {
      id: 'storyboard-practice',
      kind: 'practice',
      title: '独立练习：自己排三张分镜',
      instruction: '从空白开始，为三场各写一张字幕，再切换背景。',
      taskCard: '字幕在前，场景在后，共三场。',
      goalText: '三场都有字幕，顺序正确。',
      hints: ['每一场先放字幕。', '然后再切到对应背景。', '第三场是河边。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'sketch-1', text: '分镜一：森林，狐狸发现地图。' },
        { id: 'sketch-2', text: '分镜二：树屋，神秘声音传来。' },
        { id: 'sketch-3', text: '分镜三：河边，朋友们集合。' },
        { id: 'storyboard-done', text: '分镜完成！' },
      ],
      starterBlocks: [start],
      goal: {
        checks: [
          scenesInOrder(['forest', 'treehouse', 'riverbank']),
          subtitleBeforeScene('forest'),
          subtitleBeforeScene('treehouse'),
          subtitleBeforeScene('riverbank'),
        ],
      },
    },
    {
      id: 'storyboard-creative',
      kind: 'creative',
      title: '创意：分镜播报',
      instruction: '三张分镜已经完整。最后播报“分镜完成”。',
      taskCard: '三张分镜 + 完成播报。',
      goalText: '分镜完整，并播报完成。',
      hints: ['播报放在第三张分镜后。', '台词选“分镜完成”。', '不要打乱字幕和场景的先后。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'sketch-1', text: '分镜一：森林，狐狸发现地图。' },
        { id: 'sketch-2', text: '分镜二：树屋，神秘声音传来。' },
        { id: 'sketch-3', text: '分镜三：河边，朋友们集合。' },
        { id: 'storyboard-done', text: '分镜完成！' },
      ],
      starterBlocks: [
        start, subtitle('sketch-1'), scene('forest'),
        subtitle('sketch-2'), scene('treehouse'),
        subtitle('sketch-3'), scene('riverbank'),
      ],
      goal: {
        checks: [
          scenesInOrder(['forest', 'treehouse', 'riverbank']),
          subtitleBeforeScene('riverbank'),
        ],
        extension: atLeast('announce', 1, '分镜播报'),
      },
    },
    reviewStep('storyboard-review', '为什么分镜字幕要放在换背景之前？', '因为字幕是这一场的说明；先说明再换景，观众才知道接下来要看什么。'),
  ],
}

const L03: StoryLesson = {
  id: 'G1-U4-L03',
  unit: 'G1-U4',
  order: 3,
  title: '给人物分配任务',
  story: '导演要给狐狸、兔子和小鸟各分一句台词。',
  objective: '用“换角色”把开场、发展、结尾分别交给三位角色。',
  extension: '加一张“角色表”字幕，说明谁负责哪一句。',
  startScene: 'forest',
  actors: [
    { id: 'fox', name: '狐狸', x: -60, y: 20 },
    { id: 'rabbit', name: '兔子', x: 0, y: 20 },
    { id: 'bird', name: '小鸟', x: 60, y: 40 },
  ],
  props: [],
  steps: [
    {
      id: 'role-error',
      kind: 'error',
      title: '错误实验：所有台词都是狐狸说',
      instruction: '原样运行：兔子和小鸟一句也没说。看看缺了什么。',
      taskCard: '运行程序，找出没有换角色的地方。',
      goalText: '狐狸说开场、兔子说发展、小鸟说结尾。',
      hints: ['台词会由“当前角色”说出。', '说下一句前要换角色。', '狐狸后换兔子，兔子后换小鸟。'],
      allowedBlocks: ACTOR_BLOCKS,
      sayChoices: [
        { id: 'fox-intro', text: '狐狸：我来打开故事的大门。' },
        { id: 'rabbit-task', text: '兔子：我负责带大家穿过树屋。' },
        { id: 'bird-task', text: '小鸟：我飞到河边看看路。' },
        { id: 'role-list', text: '角色表：狐狸开场，兔子带路，小鸟探路。' },
      ],
      starterBlocks: [start, say('fox-intro'), say('rabbit-task'), say('bird-task')],
      goal: {
        checks: [roleOrder()],
      },
    },
    {
      id: 'role-guided',
      kind: 'guided',
      title: '引导：把结尾交给小鸟',
      instruction: '狐狸和兔子已经分好了。补上小鸟的任务。',
      taskCard: '换到小鸟，再说结尾台词。',
      goalText: '三位角色都真的开口。',
      hints: ['先加“换角色”。', '再加“说话”。', '台词选“小鸟”。'],
      allowedBlocks: ACTOR_BLOCKS,
      sayChoices: [
        { id: 'fox-intro', text: '狐狸：我来打开故事的大门。' },
        { id: 'rabbit-task', text: '兔子：我负责带大家穿过树屋。' },
        { id: 'bird-task', text: '小鸟：我飞到河边看看路。' },
        { id: 'role-list', text: '角色表：狐狸开场，兔子带路，小鸟探路。' },
      ],
      starterBlocks: [start, say('fox-intro'), switchActor, say('rabbit-task')],
      goal: {
        checks: [roleOrder()],
      },
    },
    {
      id: 'role-practice',
      kind: 'practice',
      title: '独立练习：自己分配三句台词',
      instruction: '从空白开始，让三位角色各说一句。',
      taskCard: '换角色 → 说话，重复三次。',
      goalText: '三句台词分别由三位角色说出。',
      hints: ['第一句默认是狐狸。', '每次换角色后再加台词。', '顺序是狐狸、兔子、小鸟。'],
      allowedBlocks: ACTOR_BLOCKS,
      sayChoices: [
        { id: 'fox-intro', text: '狐狸：我来打开故事的大门。' },
        { id: 'rabbit-task', text: '兔子：我负责带大家穿过树屋。' },
        { id: 'bird-task', text: '小鸟：我飞到河边看看路。' },
        { id: 'role-list', text: '角色表：狐狸开场，兔子带路，小鸟探路。' },
      ],
      starterBlocks: [start],
      goal: {
        checks: [roleOrder()],
      },
    },
    {
      id: 'role-creative',
      kind: 'creative',
      title: '创意：加一张角色表',
      instruction: '三位角色都分好了。再加字幕说明谁负责哪一句。',
      taskCard: '三句角色台词 + 角色表字幕。',
      goalText: '角色任务清楚，并出现角色表。',
      hints: ['字幕放在最后。', '台词选“角色表”。', '不要改变三位角色的顺序。'],
      allowedBlocks: ACTOR_BLOCKS,
      sayChoices: [
        { id: 'fox-intro', text: '狐狸：我来打开故事的大门。' },
        { id: 'rabbit-task', text: '兔子：我负责带大家穿过树屋。' },
        { id: 'bird-task', text: '小鸟：我飞到河边看看路。' },
        { id: 'role-list', text: '角色表：狐狸开场，兔子带路，小鸟探路。' },
      ],
      starterBlocks: [
        start, say('fox-intro'), switchActor, say('rabbit-task'), switchActor, say('bird-task'),
      ],
      goal: {
        checks: [roleOrder()],
        extension: atLeast('subtitle', 1, '角色表字幕'),
      },
    },
    reviewStep('role-review', '为什么说完一句要“换角色”？', '因为台词跟着当前角色走；不换角色，后面的话还是会从同一个角色嘴里说出来。'),
  ],
}

const L04: StoryLesson = {
  id: 'G1-U4-L04',
  unit: 'G1-U4',
  order: 4,
  title: '修复对白顺序',
  story: '兔子还没上场就说话了，观众看不见它。',
  objective: '按“片头字幕 → 上场 → 说台词 → 退场”修复对白顺序。',
  extension: '修复后播报“对白顺序已修复”。',
  startScene: 'forest',
  actors: [{ id: 'rabbit', name: '兔子', x: 0, y: 20, visible: false }],
  props: [],
  steps: [
    {
      id: 'order-error',
      kind: 'error',
      title: '错误实验：先说话再上场',
      instruction: '原样运行：兔子说话时还没出现在舞台上。',
      taskCard: '运行程序，找出“上场”和“说话”的先后。',
      goalText: '先上场，再说话，最后退场。',
      hints: ['观众要先看到角色。', '“从左边上场”要放在说话前面。', '顺序：字幕 → 上场 → 说话 → 退场。'],
      allowedBlocks: DIALOGUE_BLOCKS,
      sayChoices: [
        { id: 'rabbit-hello', text: '兔子：大家好，我是森林剧场的演员。' },
        { id: 'opening-caption', text: '第一场：兔子登场。' },
        { id: 'dialogue-fixed', text: '对白顺序已修复！' },
      ],
      starterBlocks: [
        start, subtitle('opening-caption'), say('rabbit-hello'), enter('left'), exitBlock('right'),
      ],
      goal: {
        checks: [subtitleBeforeFirstSay(), enterBeforeSayBeforeExit('rabbit', 'left', 'right')],
      },
    },
    {
      id: 'order-guided',
      kind: 'guided',
      title: '引导：把台词放回中间',
      instruction: '上场和退场已经放好。补一句台词，并放到中间。',
      taskCard: '字幕 → 上场 → 说话 → 退场。',
      goalText: '兔子在舞台上说台词。',
      hints: ['先加“说话”。', '新积木会加到末尾，要往上移动一块。', '台词选“大家好”。'],
      allowedBlocks: DIALOGUE_BLOCKS,
      sayChoices: [
        { id: 'rabbit-hello', text: '兔子：大家好，我是森林剧场的演员。' },
        { id: 'opening-caption', text: '第一场：兔子登场。' },
        { id: 'dialogue-fixed', text: '对白顺序已修复！' },
      ],
      starterBlocks: [start, subtitle('opening-caption'), enter('left'), exitBlock('right')],
      goal: {
        checks: [subtitleBeforeFirstSay(), enterBeforeSayBeforeExit('rabbit', 'left', 'right')],
      },
    },
    {
      id: 'order-practice',
      kind: 'practice',
      title: '独立练习：自己排一段登场',
      instruction: '从空白开始，安排片头字幕、上场、一句台词和退场。',
      taskCard: '四块积木按顺序排好。',
      goalText: '字幕在最前，角色先上场再说话。',
      hints: ['第一块是片头字幕。', '然后让兔子上场。', '说完台词再退场。'],
      allowedBlocks: DIALOGUE_BLOCKS,
      sayChoices: [
        { id: 'rabbit-hello', text: '兔子：大家好，我是森林剧场的演员。' },
        { id: 'opening-caption', text: '第一场：兔子登场。' },
        { id: 'dialogue-fixed', text: '对白顺序已修复！' },
      ],
      starterBlocks: [start],
      goal: {
        checks: [subtitleBeforeFirstSay(), enterBeforeSayBeforeExit('rabbit', 'left', 'right')],
      },
    },
    {
      id: 'order-creative',
      kind: 'creative',
      title: '创意：修复完成播报',
      instruction: '顺序已经正确。最后播报“对白顺序已修复”。',
      taskCard: '正确登场对白 + 修复播报。',
      goalText: '顺序正确，并播报修复结果。',
      hints: ['播报放在退场后。', '台词选“对白顺序已修复”。', '不要改变字幕、上场、说话、退场的顺序。'],
      allowedBlocks: DIALOGUE_BLOCKS,
      sayChoices: [
        { id: 'rabbit-hello', text: '兔子：大家好，我是森林剧场的演员。' },
        { id: 'opening-caption', text: '第一场：兔子登场。' },
        { id: 'dialogue-fixed', text: '对白顺序已修复！' },
      ],
      starterBlocks: [
        start, subtitle('opening-caption'), enter('left'), say('rabbit-hello'), exitBlock('right'),
      ],
      goal: {
        checks: [subtitleBeforeFirstSay(), enterBeforeSayBeforeExit('rabbit', 'left', 'right')],
        extension: atLeast('announce', 1, '修复播报'),
      },
    },
    reviewStep('order-review', '为什么角色要先上场再说话？', '因为观众要先在舞台上看到角色，台词才有明确的说话人。'),
  ],
}

const L05: StoryLesson = {
  id: 'G1-U4-L05',
  unit: 'G1-U4',
  order: 5,
  title: '邀请朋友试玩',
  story: '试玩时朋友发现：比赛结果比兔子到达还早公布。',
  objective: '把结果播报放到移动和等待之后，让试玩流程真实走完。',
  extension: '加一张“朋友试玩记录”字幕；朋友的真实反馈由课堂人工记录，不由程序伪造。',
  startScene: 'forest',
  actors: [{ id: 'rabbit', name: '兔子', x: 0, y: 20 }],
  props: [],
  steps: [
    {
      id: 'playtest-error',
      kind: 'error',
      title: '错误实验：结果公布太早',
      instruction: '原样运行：兔子还没跑到终点，结果已经公布了。',
      taskCard: '运行程序，找出结果播报的位置。',
      goalText: '先移动、等待，再公布结果。',
      hints: ['结果播报在第一块。', '要先让兔子跑起来。', '把“播报结果”移到移动和等待后面。'],
      allowedBlocks: PLAYTEST_BLOCKS,
      sayChoices: [
        { id: 'playtest-start', text: '试玩开始：兔子准备出发！' },
        { id: 'playtest-result', text: '试玩结果：兔子到达终点。' },
        { id: 'friend-note', text: '朋友试玩记录：结果要等兔子到达后再公布。' },
      ],
      starterBlocks: [start, announce('playtest-result'), move(40), wait(500)],
      goal: {
        checks: [announcementAfterLastMove('playtest-result'), waitedAtLeast(500), reachedAtLeastX('rabbit', 40)],
      },
    },
    {
      id: 'playtest-guided',
      kind: 'guided',
      title: '引导：补上结果播报',
      instruction: '兔子已经跑完并等待了。补上最后的试玩结果。',
      taskCard: '移动 → 等待 → 播报结果。',
      goalText: '到达终点后才公布结果。',
      hints: ['在最后加“播报结果”。', '台词选“试玩结果”。', '播报必须在移动后面。'],
      allowedBlocks: PLAYTEST_BLOCKS,
      sayChoices: [
        { id: 'playtest-start', text: '试玩开始：兔子准备出发！' },
        { id: 'playtest-result', text: '试玩结果：兔子到达终点。' },
        { id: 'friend-note', text: '朋友试玩记录：结果要等兔子到达后再公布。' },
      ],
      starterBlocks: [start, move(40), wait(500)],
      goal: {
        checks: [announcementAfterLastMove('playtest-result'), waitedAtLeast(500), reachedAtLeastX('rabbit', 40)],
      },
    },
    {
      id: 'playtest-practice',
      kind: 'practice',
      title: '独立练习：自己排试玩流程',
      instruction: '从只有等待的程序出发，补上移动和结果播报。',
      taskCard: '移动 → 等待 → 播报结果。',
      goalText: '兔子真实到达，再公布结果。',
      hints: ['先加“向前移动”。', '等待已经放好。', '最后加播报并选“试玩结果”。'],
      allowedBlocks: PLAYTEST_BLOCKS,
      sayChoices: [
        { id: 'playtest-start', text: '试玩开始：兔子准备出发！' },
        { id: 'playtest-result', text: '试玩结果：兔子到达终点。' },
        { id: 'friend-note', text: '朋友试玩记录：结果要等兔子到达后再公布。' },
      ],
      starterBlocks: [start, wait(500)],
      goal: {
        checks: [announcementAfterLastMove('playtest-result'), waitedAtLeast(500), reachedAtLeastX('rabbit', 40)],
      },
    },
    {
      id: 'playtest-creative',
      kind: 'creative',
      title: '创意：写下试玩记录',
      instruction: '试玩流程已经正确。加一张朋友试玩记录字幕。',
      taskCard: '正确试玩流程 + 试玩记录字幕。',
      goalText: '流程正确，并出现试玩记录。',
      hints: ['字幕放在最后。', '台词选“朋友试玩记录”。', '真实的同伴反馈由你们在课堂上记录，不要把猜测写成事实。'],
      allowedBlocks: PLAYTEST_BLOCKS,
      sayChoices: [
        { id: 'playtest-start', text: '试玩开始：兔子准备出发！' },
        { id: 'playtest-result', text: '试玩结果：兔子到达终点。' },
        { id: 'friend-note', text: '朋友试玩记录：结果要等兔子到达后再公布。' },
      ],
      starterBlocks: [start, move(40), wait(500), announce('playtest-result')],
      goal: {
        checks: [announcementAfterLastMove('playtest-result'), waitedAtLeast(500), reachedAtLeastX('rabbit', 40)],
        extension: atLeast('subtitle', 1, '试玩记录字幕'),
      },
    },
    reviewStep('playtest-review', '为什么结果要等角色到达后再公布？', '因为试玩要看真实过程；提前公布等于跳过了兔子奔跑和等待，观众看不到结果是怎么来的。'),
  ],
}

const L06: StoryLesson = {
  id: 'G1-U4-L06',
  unit: 'G1-U4',
  order: 6,
  title: '森林剧场首映',
  story: '森林剧场迎来首映：三幕、两位演员、完整结尾。',
  objective: '完成三幕首映：片头字幕、狐狸开场、兔子发展、河边结尾与结束播报。',
  extension: '加一张“导演的话”字幕，说明这次创作的选择。',
  startScene: 'forest',
  actors: [
    { id: 'fox', name: '狐狸', x: -60, y: 20 },
    { id: 'rabbit', name: '兔子', x: 40, y: 20 },
  ],
  props: [],
  steps: [
    {
      id: 'premiere-error',
      kind: 'error',
      title: '错误实验：首映没有结尾',
      instruction: '原样运行：故事停在树屋，河边结尾还没有出现。',
      taskCard: '运行程序，找出缺少的第三幕和结束播报。',
      // OPS-078: the old text stopped at “最后停在河边”, but the checks
      // (fourPartStory) also require the ending announcement after the
      // treehouse scene — the lesson objective, task card and hints all
      // say so. The goal text was the wrong side, not the check.
      goalText: '三幕完整，两位演员都开口，最后停在河边并播报结束。',
      hints: ['第三幕在河边。', '第二幕之后要切到河边。', '最后补“首映完成”播报。'],
      allowedBlocks: PREMIERE_BLOCKS,
      sayChoices: [
        { id: 'title-card', text: '森林剧场首映：地图与树屋。' },
        { id: 'premiere-act1', text: '狐狸：首映开始，我们去找地图。' },
        { id: 'premiere-act2', text: '兔子：树屋里有新的线索。' },
        { id: 'premiere-final', text: '首映完成！谢谢观看。' },
        { id: 'director-note', text: '导演的话：我们把结尾放在河边，让故事回到朋友身边。' },
      ],
      starterBlocks: [
        start, subtitle('title-card'), scene('forest'), say('premiere-act1'),
        switchActor, say('premiere-act2'), scene('treehouse'),
      ],
      goal: {
        checks: [
          threeActs('forest', 'treehouse', 'riverbank'),
          fourPartStory('forest', 'treehouse'),
          finalScene('riverbank'),
          subtitleBeforeFirstSay(),
        ],
      },
    },
    {
      id: 'premiere-guided',
      kind: 'guided',
      title: '引导：补上河边结尾',
      instruction: '前两幕和两位演员已经就位。补第三幕和结束播报。',
      taskCard: '切到河边 → 播报“首映完成”。',
      goalText: '三幕完整，首映有结尾。',
      hints: ['先加“切换背景”，选河边。', '再加“播报结果”，选“首映完成”。', '播报放在最后。'],
      allowedBlocks: PREMIERE_BLOCKS,
      sayChoices: [
        { id: 'title-card', text: '森林剧场首映：地图与树屋。' },
        { id: 'premiere-act1', text: '狐狸：首映开始，我们去找地图。' },
        { id: 'premiere-act2', text: '兔子：树屋里有新的线索。' },
        { id: 'premiere-final', text: '首映完成！谢谢观看。' },
        { id: 'director-note', text: '导演的话：我们把结尾放在河边，让故事回到朋友身边。' },
      ],
      starterBlocks: [
        start, subtitle('title-card'), scene('forest'), say('premiere-act1'),
        switchActor, say('premiere-act2'), scene('treehouse'),
      ],
      goal: {
        checks: [
          threeActs('forest', 'treehouse', 'riverbank'),
          fourPartStory('forest', 'treehouse'),
          finalScene('riverbank'),
          subtitleBeforeFirstSay(),
        ],
      },
    },
    {
      id: 'premiere-practice',
      kind: 'practice',
      title: '独立练习：自己完成首映',
      instruction: '从空白开始，搭出三幕、两位演员和结束播报。',
      taskCard: '字幕 → 三幕 → 两位演员 → 结束播报。',
      goalText: '首映完整，顺序正确。',
      hints: ['先放片头和第一幕。', '用“换角色”让兔子说第二幕。', '第三幕在河边，最后播报结束。'],
      allowedBlocks: PREMIERE_BLOCKS,
      sayChoices: [
        { id: 'title-card', text: '森林剧场首映：地图与树屋。' },
        { id: 'premiere-act1', text: '狐狸：首映开始，我们去找地图。' },
        { id: 'premiere-act2', text: '兔子：树屋里有新的线索。' },
        { id: 'premiere-final', text: '首映完成！谢谢观看。' },
        { id: 'director-note', text: '导演的话：我们把结尾放在河边，让故事回到朋友身边。' },
      ],
      starterBlocks: [start],
      goal: {
        checks: [
          threeActs('forest', 'treehouse', 'riverbank'),
          fourPartStory('forest', 'treehouse'),
          finalScene('riverbank'),
          subtitleBeforeFirstSay(),
        ],
      },
    },
    {
      id: 'premiere-creative',
      kind: 'creative',
      title: '创意：导演的话',
      instruction: '首映已经完整。加一张“导演的话”字幕，说出你们为什么这样结尾。',
      taskCard: '完整首映 + 导演的话。',
      goalText: '首映完整，并出现创作说明。',
      hints: ['字幕放在最后。', '台词选“导演的话”。', '这句话应由你们自己决定内容，不要交给程序编造。'],
      allowedBlocks: PREMIERE_BLOCKS,
      sayChoices: [
        { id: 'title-card', text: '森林剧场首映：地图与树屋。' },
        { id: 'premiere-act1', text: '狐狸：首映开始，我们去找地图。' },
        { id: 'premiere-act2', text: '兔子：树屋里有新的线索。' },
        { id: 'premiere-final', text: '首映完成！谢谢观看。' },
        { id: 'director-note', text: '导演的话：我们把结尾放在河边，让故事回到朋友身边。' },
      ],
      starterBlocks: [
        start, subtitle('title-card'), scene('forest'), say('premiere-act1'),
        switchActor, say('premiere-act2'), scene('treehouse'),
        scene('riverbank'), announce('premiere-final'),
      ],
      goal: {
        checks: [
          threeActs('forest', 'treehouse', 'riverbank'),
          fourPartStory('forest', 'treehouse'),
          finalScene('riverbank'),
        ],
        extension: atLeast('subtitle', 2, '导演的话'),
      },
    },
    reviewStep('premiere-review', '为什么首映要把结尾放在河边？', '这是创作选择：结尾地点要和故事冲突的解决对应；我们的选择由人决定，程序只负责按积木真实演出。'),
  ],
}

export const G1_U4_LESSONS: StoryLesson[] = [L01, L02, L03, L04, L05, L06]
