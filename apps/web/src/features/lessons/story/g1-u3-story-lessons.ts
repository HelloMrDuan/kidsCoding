/**
 * RELEASE-105 G1-U3 L01–L06 course data（事件、条件与变量）.
 *
 * Sprites are clicked on the real stage, variables/booleans are set and read
 * by the runtime, collision stops movement, and if/else picks a real branch.
 * Levels with a two-click toggle declare `requiredClicks` so the adapter waits
 * for both real clicks before judging.
 */
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import type { StoryLesson, StoryStep } from './story-model'
import {
  atLeast,
  branchTaken,
  check,
  chestOpenedOnce,
  clickedProp,
  collisionStopped,
  doorOpenedAfterKey,
  finalScene,
  scoreAtLeast,
  variableIs,
} from './story-goals'

const start = { type: 'when_start' }
const clicked = { type: 'when_clicked' }
const openChest = { type: 'story_open_chest' }
const pickKey = { type: 'story_pick_key' }
const openDoor = { type: 'story_open_door' }
const pickStar = { type: 'story_pick_star' }
const applyMode = { type: 'story_apply_scene_mode' }
const changeX = (dx: number): ProgramBlock => ({ type: 'story_change_x', fields: { DX: String(dx) } })
const setRotation = (deg: number): ProgramBlock => ({ type: 'story_set_rotation', fields: { DEG: String(deg) } })
const move = (steps: number): ProgramBlock => ({ type: 'story_move_forward', fields: { STEPS: String(steps) } })
const setVar = (name: string, value: string): ProgramBlock =>
  ({ type: 'story_set_var', fields: { VAR: name, VALUE: value } })
const say = (line: string): ProgramBlock => ({ type: 'say_line', line })
const scene = (id: string): ProgramBlock => ({ type: 'story_switch_scene', fields: { SCENE: id } })
const branch = (
  condition: string,
  body: ProgramBlock[],
  elseBody: ProgramBlock[],
): ProgramBlock => ({ type: 'story_if', fields: { CONDITION: condition }, body, elseBody })

const CLICK_BLOCKS = ['when_clicked', 'story_open_chest', 'story_announce', 'story_subtitle']
const KEY_BLOCKS = ['when_start', 'story_pick_key', 'story_open_door', 'story_announce', 'story_subtitle']
const STAR_BLOCKS = [
  'when_start', 'story_pick_star', 'story_change_x', 'story_change_y', 'story_set_x', 'story_set_y',
  'story_announce', 'story_subtitle',
]
const COLLISION_BLOCKS = [
  'when_start', 'story_set_rotation', 'story_move_forward', 'story_announce', 'story_subtitle',
]
const TOGGLE_BLOCKS = [
  'when_clicked', 'story_if', 'story_set_var', 'story_apply_scene_mode', 'story_announce', 'story_subtitle',
]
const BRANCH_BLOCKS = [
  'when_start', 'story_set_var', 'story_if', 'story_switch_scene', 'say_line',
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
    hints: ['先回想运行时的舞台变化。', hint, '排除只描述“好看”而不解释事件/条件的选项。'],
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

const chestOpen = check('chest_open', '宝箱最终是打开的', 'chest_not_open',
  '点击后宝箱要保持打开；检查“打开宝箱”积木是否真的执行。',
  (sim) => sim.final.chestOpen)

const doorOpen = check('door_open', '门最终打开了', 'door_not_open',
  '先拿钥匙再开门；门要在运行结束时保持打开。',
  (sim) => sim.final.doorOpen)

const L01: StoryLesson = {
  id: 'G1-U3-L01',
  unit: 'G1-U3',
  order: 1,
  title: '点击打开宝箱',
  story: '宝箱封着一张奖励卡，要点箱子才能打开。',
  objective: '把打开宝箱接到“当宝箱被点击”事件上，点击一次才打开。',
  extension: '打开宝箱后播报奖励卡的内容。',
  startScene: 'forest',
  actors: [{ id: 'fox', name: '狐狸', x: -60, y: 20 }],
  props: [{ id: 'chest-main', kind: 'chest', x: 40, y: 20, label: '宝箱' }],
  steps: [
    {
      id: 'click-error',
      kind: 'error',
      title: '错误实验：点一次开了两次',
      instruction: '运行后点一下宝箱，看看宝箱被打开了几次。',
      taskCard: '运行程序，真实点击宝箱，数一数打开事件。',
      goalText: '点击一次，宝箱只打开一次。',
      hints: ['点击事件下面有两块“打开宝箱”。', '宝箱第一次打开后不应再次触发。', '删掉多出来的那块“打开宝箱”。'],
      allowedBlocks: CLICK_BLOCKS,
      sayChoices: [],
      starterBlocks: [clicked, openChest, openChest],
      goal: { checks: [clickedProp('chest-main'), chestOpenedOnce(), chestOpen] },
    },
    {
      id: 'click-guided',
      kind: 'guided',
      title: '引导：把打开宝箱接在点击上',
      instruction: '点击事件已经放好。补一块“打开宝箱”，运行后点击宝箱。',
      taskCard: '当宝箱被点击 → 打开宝箱。',
      goalText: '只有真实点击后宝箱才打开。',
      hints: ['点“添加积木：打开宝箱”。', '运行后去舞台点一下宝箱。', '没点击时宝箱应保持关闭。'],
      allowedBlocks: CLICK_BLOCKS,
      sayChoices: [],
      starterBlocks: [clicked],
      goal: { checks: [clickedProp('chest-main'), chestOpenedOnce(), chestOpen] },
    },
    {
      id: 'click-practice',
      kind: 'practice',
      title: '独立练习：从自动打开改成点击打开',
      instruction: '现在程序一运行就打开宝箱。清空积木，重拼成“点击才打开”。',
      taskCard: '清空后自己搭：当宝箱被点击 → 打开宝箱。',
      goalText: '程序等待真实点击，且只打开一次。',
      hints: ['先用“清空积木重拼”。', '第一块要用“当宝箱被点击”。', '下面只放一块“打开宝箱”。'],
      allowedBlocks: CLICK_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, openChest],
      goal: { checks: [clickedProp('chest-main'), chestOpenedOnce(), chestOpen] },
    },
    {
      id: 'click-creative',
      kind: 'creative',
      title: '创意：打开后播报奖励',
      instruction: '保留“点击打开宝箱”，再在打开后播报奖励卡内容。',
      taskCard: '真实点击 → 打开一次 → 播报奖励。',
      goalText: '宝箱按点击打开，并播报奖励。',
      hints: ['先改成点击触发。', '在打开宝箱后面加“播报结果”。', '播报台词选“奖励卡”。'],
      allowedBlocks: CLICK_BLOCKS,
      sayChoices: [{ id: 'reward-card', text: '奖励卡：你获得了森林勇气徽章！' }],
      starterBlocks: [start, openChest],
      goal: {
        checks: [clickedProp('chest-main'), chestOpenedOnce()],
        extension: atLeast('announce', 1, '奖励播报'),
      },
    },
    reviewStep('click-review', '为什么“打开宝箱”要放在“当宝箱被点击”下面？', '因为事件积木决定什么时候执行：放在点击事件下面，程序才会等真实点击，而不是一运行就打开。'),
  ],
}

const L02: StoryLesson = {
  id: 'G1-U3-L02',
  unit: 'G1-U3',
  order: 2,
  title: '判断是否拿钥匙',
  story: '森林钥匙门设置了门卫，没钥匙不能通过。',
  objective: '先拿钥匙把 hasKey 设为真，再开门。',
  extension: '开门后播报“通行”并用字幕说明原因。',
  startScene: 'forest',
  actors: [{ id: 'fox', name: '狐狸', x: 0, y: 20 }],
  props: [
    { id: 'key-main', kind: 'key', x: 0, y: 20, label: '钥匙' },
    { id: 'door-main', kind: 'door', x: 80, y: 20, label: '钥匙门' },
  ],
  steps: [
    {
      id: 'key-error',
      kind: 'error',
      title: '错误实验：先开门再拿钥匙',
      instruction: '原样运行：门卫说没有钥匙。看看两块积木的顺序。',
      taskCard: '运行错误程序，找出拿钥匙和开门的先后。',
      goalText: '先拿钥匙（hasKey=true），再开门。',
      hints: ['门卫检查的是 hasKey。', '拿钥匙积木要放在开门前面。', '顺序：开始 → 拿起钥匙 → 用钥匙开门。'],
      allowedBlocks: KEY_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, openDoor, pickKey],
      goal: { checks: [doorOpenedAfterKey(), doorOpen, variableIs('hasKey', true)] },
    },
    {
      id: 'key-guided',
      kind: 'guided',
      title: '引导：拿钥匙后开门',
      instruction: '先拿钥匙已经好了。补一块“用钥匙开门”。',
      taskCard: '拿起钥匙 → 用钥匙开门。',
      goalText: 'hasKey 为真时门才打开。',
      hints: ['钥匙在狐狸脚下。', '开门积木要放在拿钥匙后面。', '运行后看门的 data 状态。'],
      allowedBlocks: KEY_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, pickKey],
      goal: { checks: [doorOpenedAfterKey(), doorOpen, variableIs('hasKey', true)] },
    },
    {
      id: 'key-practice',
      kind: 'practice',
      title: '独立练习：自己调整通行顺序',
      instruction: '程序现在直接开门失败。补上拿钥匙，并把它移到开门前面。',
      taskCard: '让“拿起钥匙”排在“用钥匙开门”前。',
      goalText: '门卫看到钥匙后才放行。',
      hints: ['点添加“拿起钥匙”。', '新积木会加到末尾，需要用 ↑ 移到开门前面。', '顺序：开始 → 拿钥匙 → 开门。'],
      allowedBlocks: KEY_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, openDoor],
      goal: { checks: [doorOpenedAfterKey(), doorOpen, variableIs('hasKey', true)] },
    },
    {
      id: 'key-creative',
      kind: 'creative',
      title: '创意：通行后的播报',
      instruction: '先拿钥匙再开门，最后播报“通行”。',
      taskCard: '拿钥匙 → 开门 → 播报通行。',
      goalText: '门打开，并真的播报通行结果。',
      hints: ['顺序不能反。', '播报放在开门后面。', '台词选“通行”。'],
      allowedBlocks: KEY_BLOCKS,
      sayChoices: [{ id: 'key-pass', text: '通行！狐狸带着钥匙进了森林。' }],
      starterBlocks: [start, pickKey, openDoor],
      goal: {
        checks: [doorOpenedAfterKey(), doorOpen],
        extension: atLeast('announce', 1, '通行播报'),
      },
    },
    reviewStep('key-review', '为什么没钥匙时开门会失败？', '因为 hasKey 还是假；条件不成立时门卫不允许开门，必须先改变变量。'),
  ],
}

const L03: StoryLesson = {
  id: 'G1-U3-L03',
  unit: 'G1-U3',
  order: 3,
  title: '记录得到的星星',
  story: '小狐狸获得三颗星星，记分板应及时变化。',
  objective: '走到三颗不同的星星旁边各收集一次，score 变成 3。',
  extension: '收集完三颗星星后播报最终分数。',
  startScene: 'forest',
  actors: [{ id: 'fox', name: '狐狸', x: 0, y: 0 }],
  props: [
    { id: 'star-a', kind: 'star', x: 0, y: 0 },
    { id: 'star-b', kind: 'star', x: 40, y: 0 },
    { id: 'star-c', kind: 'star', x: 80, y: 0 },
  ],
  steps: [
    {
      id: 'score-error',
      kind: 'error',
      title: '错误实验：少走一段路',
      instruction: '原样运行：分数停在了 2。第三颗星星在哪里？',
      taskCard: '运行错误程序，找出漏掉的星星和移动距离。',
      goalText: '依次在 0、40、80 各收集一颗，score=3。',
      hints: ['每次收集后再向右移动 40。', '最后一颗在 x=80。', '在最后补“x 增加 40”和“收集星星”。'],
      allowedBlocks: STAR_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, pickStar, changeX(40), pickStar],
      goal: { checks: [scoreAtLeast(3), atLeast('pickup', 3, '收集星星')] },
    },
    {
      id: 'score-guided',
      kind: 'guided',
      title: '引导：走到星星旁边再收集',
      instruction: '第一颗已经收集。补上两段“向右 40 + 收集星星”。',
      taskCard: '收集 → 右移 40 → 收集 → 右移 40 → 收集。',
      goalText: '三颗星星都收集，score=3。',
      hints: ['收集只在脚边有星星时有效。', '每次移动后立刻收集。', '两块移动都改成 40。'],
      allowedBlocks: STAR_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, pickStar],
      goal: { checks: [scoreAtLeast(3), atLeast('pickup', 3, '收集星星')] },
    },
    {
      id: 'score-practice',
      kind: 'practice',
      title: '独立练习：自己搭记分流程',
      instruction: '从空白开始，让狐狸依次收集三颗星星，score 到 3。',
      taskCard: '收集和移动交替出现，不能只收集一次。',
      goalText: 'score 从 0 增加到 3。',
      hints: ['先放开始积木。', '每颗星星之间都要移动。', '最终分数要由真实的收集事件加出来。'],
      allowedBlocks: STAR_BLOCKS,
      sayChoices: [],
      starterBlocks: [start],
      goal: { checks: [scoreAtLeast(3), atLeast('pickup', 3, '收集星星')] },
    },
    {
      id: 'score-creative',
      kind: 'creative',
      title: '创意：播报最终分数',
      instruction: '收集三颗星星后，播报最终分数。',
      taskCard: '三颗星星 + 分数播报。',
      goalText: 'score=3，并播报结果。',
      hints: ['收集完再播报。', '播报台词选“三颗星星”。', '分数来自真实收集，不是写死的。'],
      allowedBlocks: STAR_BLOCKS,
      sayChoices: [{ id: 'score-three', text: '记分板：小狐狸收集了 3 颗星星！' }],
      starterBlocks: [start],
      goal: {
        checks: [scoreAtLeast(3), atLeast('pickup', 3, '收集星星')],
        extension: atLeast('announce', 1, '分数播报'),
      },
    },
    reviewStep('score-review', '为什么分数是 3，而不是一开始就写 3？', '因为分数要由每次真实收集加 1 得到；过程能对上三颗星星，才说明记分逻辑正确。'),
  ],
}

const L04: StoryLesson = {
  id: 'G1-U3-L04',
  unit: 'G1-U3',
  order: 4,
  title: '碰到障碍停下来',
  story: '乌龟在森林小径行走，碰到石头就必须停下。',
  objective: '朝东走向石头，碰撞后速度变为 0 并不再移动。',
  extension: '碰撞后播报警告，并加字幕说明哨兵已停下。',
  startScene: 'forest',
  showGrid: true,
  actors: [{ id: 'fox', name: '狐狸', x: 0, y: 20 }],
  props: [{ id: 'rock-main', kind: 'obstacle', x: 40, y: 20, label: '石头' }],
  steps: [
    {
      id: 'collide-error',
      kind: 'error',
      title: '错误实验：方向走偏了',
      instruction: '原样运行：狐狸向上走，根本没碰到石头。先改朝向。',
      taskCard: '运行错误程序，找出没有碰撞的原因。',
      goalText: '面向东走向石头，碰撞后停下。',
      hints: ['石头在右边。', '“面向”要先改成东（右）。', '碰撞后速度应为 0。'],
      allowedBlocks: COLLISION_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, setRotation(90), move(40)],
      goal: { checks: [collisionStopped(), atLeast('collide', 1, '碰撞')] },
    },
    {
      id: 'collide-guided',
      kind: 'guided',
      title: '引导：再向前走一段',
      instruction: '狐狸已经走了 20 步，还差一点碰到石头。补一段移动。',
      taskCard: '石头在 x=40，再向前走 20 步就会碰到。',
      goalText: '碰到石头后真实停下。',
      hints: ['再放一块“向前移动”。', '碰撞事件会代替普通移动。', '碰撞后速度变为 0。'],
      allowedBlocks: COLLISION_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, move(20)],
      goal: { checks: [collisionStopped(), atLeast('collide', 1, '碰撞')] },
    },
    {
      id: 'collide-practice',
      kind: 'practice',
      title: '独立练习：自己走到石头前',
      instruction: '从只有开始和朝向的程序出发，分两段走向石头并让它停下。',
      taskCard: '面向东 → 向前 20 步 → 再向前 20 步。',
      goalText: '碰撞后不再移动。',
      hints: ['朝向保持东。', '每次移动 20 步，接近后再走一次。', '运行后检查速度是否变成 0。'],
      allowedBlocks: COLLISION_BLOCKS,
      sayChoices: [],
      starterBlocks: [start, setRotation(0)],
      goal: { checks: [collisionStopped(), atLeast('collide', 1, '碰撞')] },
    },
    {
      id: 'collide-creative',
      kind: 'creative',
      title: '创意：碰撞后的警告',
      instruction: '碰到石头后播报警告，再说明狐狸已经停下。',
      taskCard: '碰撞停下 + 警告播报。',
      goalText: '碰撞后停下并播报警告。',
      hints: ['播报放在移动后面。', '碰撞会结束移动。', '台词选“撞到石头”。'],
      allowedBlocks: COLLISION_BLOCKS,
      sayChoices: [{ id: 'rock-warning', text: '警告：狐狸撞到石头，已经停下！' }],
      starterBlocks: [start, setRotation(0), move(40)],
      goal: {
        checks: [collisionStopped()],
        extension: atLeast('announce', 1, '碰撞警告'),
      },
    },
    reviewStep('collide-review', '为什么碰撞后速度要变成 0？', '因为条件“撞到障碍”成立后，继续移动就会穿过石头；把速度设为 0 才能真的停下来。'),
  ],
}

const L05: StoryLesson = {
  id: 'G1-U3-L05',
  unit: 'G1-U3',
  order: 5,
  title: '按钮切换白天黑夜',
  story: '森林剧院有白天和夜晚按钮，点击后切换灯光。',
  objective: '点击两次按钮，sceneMode 在 night 和 day 之间切换，最后回到白天。',
  extension: '切换后加字幕说明当前场景模式。',
  startScene: 'forest',
  actors: [{ id: 'fox', name: '狐狸', x: 0, y: 20 }],
  props: [{ id: 'button-main', kind: 'button', x: 60, y: 20, label: '灯光按钮' }],
  steps: [
    {
      id: 'toggle-error',
      kind: 'error',
      title: '错误实验：两个分支都设成白天',
      instruction: '运行后连续点击按钮两次，看看背景有没有真的变黑再变亮。',
      taskCard: '真实点击两次，观察 sceneMode 和背景。',
      goalText: '第一次切到夜晚，第二次回到白天。',
      hints: ['“否则”分支现在也设成白天。', '第一次点击应把 sceneMode 设为 night。', '把否则分支的值改成夜晚。'],
      allowedBlocks: TOGGLE_BLOCKS,
      sayChoices: [],
      requiredClicks: 2,
      starterBlocks: [
        clicked,
        branch('scene_night',
          [setVar('sceneMode', 'day')],
          [setVar('sceneMode', 'day')]),
        applyMode,
      ],
      goal: {
        checks: [
          clickedProp('button-main'),
          variableIs('sceneMode', 'day'),
          finalScene('forest'),
          check('toggled_night', '中途真的变成夜晚', 'never_night',
            '第一次点击要切到夜晚，第二次再回到白天。',
            (sim) => sim.events.some((event) =>
              (event.type === 'scene' || event.type === 'scene_mode') && event.value === 'night_forest')),
        ],
      },
    },
    {
      id: 'toggle-guided',
      kind: 'guided',
      title: '引导：修好“否则”分支',
      instruction: '“就”分支已经会设成白天。把“否则”分支改成夜晚，再点击两次。',
      taskCard: '否则 → sceneMode = night；点击两次回到白天。',
      goalText: '两次点击完成夜晚→白天切换。',
      hints: ['条件检查当前是不是夜晚。', '不是夜晚时走“否则”。', '把否则分支的变量值改成夜晚。'],
      allowedBlocks: TOGGLE_BLOCKS,
      sayChoices: [],
      requiredClicks: 2,
      starterBlocks: [
        clicked,
        branch('scene_night',
          [setVar('sceneMode', 'day')],
          [setVar('sceneMode', 'day')]),
        applyMode,
      ],
      goal: {
        checks: [
          clickedProp('button-main'),
          variableIs('sceneMode', 'day'),
          finalScene('forest'),
          check('toggled_night', '中途真的变成夜晚', 'never_night',
            '第一次点击要切到夜晚，第二次再回到白天。',
            (sim) => sim.events.some((event) =>
              (event.type === 'scene' || event.type === 'scene_mode') && event.value === 'night_forest')),
        ],
      },
    },
    {
      id: 'toggle-practice',
      kind: 'practice',
      title: '独立练习：让两次点击都生效',
      instruction: '把两个分支都设成夜晚，程序会一直黑。修好它，让第二次回到白天。',
      taskCard: '两个分支一个白天、一个夜晚。',
      goalText: '点击两次后回到白天。',
      hints: ['条件成立时走“就”分支。', '两个分支不能设成同一个值。', '“就”设白天，“否则”设夜晚。'],
      allowedBlocks: TOGGLE_BLOCKS,
      sayChoices: [],
      requiredClicks: 2,
      starterBlocks: [
        clicked,
        branch('scene_night',
          [setVar('sceneMode', 'night')],
          [setVar('sceneMode', 'night')]),
        applyMode,
      ],
      goal: {
        checks: [
          clickedProp('button-main'),
          variableIs('sceneMode', 'day'),
          finalScene('forest'),
          check('toggled_night', '中途真的变成夜晚', 'never_night',
            '第一次点击要切到夜晚，第二次再回到白天。',
            (sim) => sim.events.some((event) =>
              (event.type === 'scene' || event.type === 'scene_mode') && event.value === 'night_forest')),
        ],
      },
    },
    {
      id: 'toggle-creative',
      kind: 'creative',
      title: '创意：给灯光切换加字幕',
      instruction: '保留两次点击的灯光切换，再加字幕说明“灯光切换完成”。',
      taskCard: '两次点击切换 + 灯光字幕。',
      goalText: '切换正确，并出现灯光说明。',
      hints: ['先保证两次点击回到白天。', '字幕放在换背景之后。', '字幕可以写“灯光：夜晚 → 白天”。'],
      allowedBlocks: TOGGLE_BLOCKS,
      sayChoices: [{ id: 'light-done', text: '灯光切换完成：夜晚 → 白天。' }],
      requiredClicks: 2,
      starterBlocks: [
        clicked,
        branch('scene_night',
          [setVar('sceneMode', 'day')],
          [setVar('sceneMode', 'night')]),
        applyMode,
      ],
      goal: {
        checks: [
          clickedProp('button-main'),
          variableIs('sceneMode', 'day'),
          finalScene('forest'),
        ],
        extension: atLeast('subtitle', 1, '灯光字幕'),
      },
    },
    reviewStep('toggle-review', '为什么第二次点击能回到白天？', '第一次点击把 sceneMode 改成 night；第二次条件成立，走“就”分支设回 day，所以背景又亮起来。'),
  ],
}

const L06: StoryLesson = {
  id: 'G1-U3-L06',
  unit: 'G1-U3',
  order: 6,
  title: '互动故事分支',
  story: '故事书的读者可以选“去河边”或“去山坡”两条路。',
  objective: '设置 choice 变量，让故事走进河边或山洞的对应分支。',
  extension: '在所选分支后加一句字幕，说明读者选择了哪里。',
  startScene: 'forest',
  actors: [{ id: 'fox', name: '狐狸', x: -40, y: 20 }],
  props: [],
  steps: [
    {
      id: 'branch-error',
      kind: 'error',
      title: '错误实验：选择写成了山坡',
      instruction: '原样运行：程序走了“否则”分支。choice 应该是什么？',
      taskCard: '运行错误程序，找出错误的变量值。',
      goalText: 'choice=river 时走河边分支。',
      hints: ['条件检查 choice 是不是 river。', '当前变量值设置错了。', '把 choice 改成 river。'],
      allowedBlocks: BRANCH_BLOCKS,
      sayChoices: [
        { id: 'river-line', text: '狐狸沿着河边走，发现了小船。' },
        { id: 'hill-line', text: '狐狸爬上山坡，看见了山洞。' },
      ],
      starterBlocks: [
        start,
        setVar('choice', 'hill'),
        branch('choice_river',
          [scene('riverbank'), say('river-line')],
          [scene('cave'), say('hill-line')]),
      ],
      goal: {
        checks: [
          branchTaken('choice_river', 'then'),
          finalScene('riverbank'),
        ],
      },
    },
    {
      id: 'branch-guided',
      kind: 'guided',
      title: '引导：先设置选择再判断',
      instruction: '条件分支已经放好，但还没有设置 choice。补上变量积木，并移到判断前面。',
      taskCard: '设置 choice=river → 判断 choice_river。',
      goalText: '变量在判断之前生效，走河边分支。',
      hints: ['添加“把变量设为”。', '新积木会加到末尾，需要移到判断前面。', '变量选 choice，值选河边。'],
      allowedBlocks: BRANCH_BLOCKS,
      sayChoices: [
        { id: 'river-line', text: '狐狸沿着河边走，发现了小船。' },
        { id: 'hill-line', text: '狐狸爬上山坡，看见了山洞。' },
      ],
      starterBlocks: [
        start,
        branch('choice_river',
          [scene('riverbank'), say('river-line')],
          [scene('cave'), say('hill-line')]),
      ],
      goal: {
        checks: [
          branchTaken('choice_river', 'then'),
          finalScene('riverbank'),
        ],
      },
    },
    {
      id: 'branch-practice',
      kind: 'practice',
      title: '独立练习：改走山坡分支',
      instruction: '这次让读者选择山坡，程序应走“否则”分支并进入山洞。',
      taskCard: '把 choice 改成 hill，观察 else 分支。',
      goalText: 'choice 不是 river 时走“否则”。',
      hints: ['条件为假时执行“否则”。', 'choice 选山坡。', '最终背景应为山洞。'],
      allowedBlocks: BRANCH_BLOCKS,
      sayChoices: [
        { id: 'river-line', text: '狐狸沿着河边走，发现了小船。' },
        { id: 'hill-line', text: '狐狸爬上山坡，看见了山洞。' },
      ],
      starterBlocks: [
        start,
        setVar('choice', 'river'),
        branch('choice_river',
          [scene('riverbank'), say('river-line')],
          [scene('cave'), say('hill-line')]),
      ],
      goal: {
        checks: [
          branchTaken('choice_river', 'else'),
          finalScene('cave'),
        ],
      },
    },
    {
      id: 'branch-creative',
      kind: 'creative',
      title: '创意：给分支加选择说明',
      instruction: '选择河边路线，并在分支后加字幕说明读者选了什么。',
      taskCard: 'choice=river → 河边分支 → 字幕。',
      goalText: '走河边分支，并出现选择说明。',
      hints: ['先把 choice 设成 river。', '变量要放在判断前。', '字幕可以写“读者选择了河边”。'],
      allowedBlocks: BRANCH_BLOCKS,
      sayChoices: [
        { id: 'river-line', text: '狐狸沿着河边走，发现了小船。' },
        { id: 'hill-line', text: '狐狸爬上山坡，看见了山洞。' },
        { id: 'choice-done', text: '读者选择了河边路线。' },
      ],
      starterBlocks: [
        start,
        setVar('choice', 'hill'),
        branch('choice_river',
          [scene('riverbank'), say('river-line')],
          [scene('cave'), say('hill-line')]),
      ],
      goal: {
        checks: [
          branchTaken('choice_river', 'then'),
          finalScene('riverbank'),
        ],
        extension: atLeast('subtitle', 1, '选择说明'),
      },
    },
    reviewStep('branch-review', '为什么变量要在判断之前设置？', '因为“如果”读取的是当时的值；先判断再设置，分支已经走完，变量就来不及影响故事。'),
  ],
}

export const G1_U3_LESSONS: StoryLesson[] = [L01, L02, L03, L04, L05, L06]
