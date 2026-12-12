/**
 * G1 课后练习（G1-U1-L02～G1-U4-L06）与四个单元项目。
 *
 * 复用已合并的真实故事课堂数据与共享故事引擎：
 * - G1-U1-L01 保留在 g1-u1-practice.ts（课堂自有 judge + 练习指标）。
 * - G1-U1-L02 复用 judgeTurnTakingProgram，只改练习期望序列与句数要求。
 * - G1-U1-L03 起复用 features/lessons/story 的 StoryLesson / StoryStep /
 *   judgeStory：练习关卡是同一份课程数据上的新检查组合，不复制课程、
 *   不新建编辑器或运行时。
 *
 * 练习判定不直接复述课堂任务：基础换目标或换条件，进阶先制造/修复一个
 * 真实错误，创作只保留客观必要约束。所有通过路径都由单测真实执行。
 */
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'
import { judgeTurnTakingProgram, type TurnTakingJudgeResult } from '@/features/lessons/story/g1-u1-l02-judging'
import {
  announcement,
  announcementAfterLastMove,
  announcementBeforeFirstMove,
  atLeast,
  branchTaken,
  check,
  chestOpenedOnce,
  clickedProp,
  collisionStopped,
  doorOpenedAfterKey,
  enterBeforeSayBeforeExit,
  finalHeading,
  finalPosition,
  finalScene,
  fourPartStory,
  hasOrder,
  linesInOrder,
  passesPoints,
  raceWonBy,
  reachedAtLeastX,
  rotationSequence,
  saidBy,
  sceneAfterLastMove,
  sceneAtStart,
  sceneSequence,
  scenesInOrder,
  scoreAtLeast,
  speedDifference,
  subtitleBeforeFirstSay,
  subtitleBeforeScene,
  subtitleThenNarration,
  variableIs,
  waitedAtLeast,
  judgeStory,
} from '@/features/lessons/story/story-goals'
import type { StoryEvent, StoryJudgment, StoryLesson, StoryStep } from '@/features/lessons/story/story-model'
import { getStoryLesson } from '@/features/lessons/story/story-registry'

import type {
  PracticeKind,
  StoryPracticeExercise,
  StoryPracticeLevel,
  UnitPracticeProject,
} from './practice-model'

// ---------------------------------------------------------------------------
// Blocks used by the practice data (same program tree as the classroom).
// ---------------------------------------------------------------------------
const start = { type: 'when_start' }
const onChest = { type: 'when_clicked' }
const openChest = { type: 'story_open_chest' }
const pickKey = { type: 'story_pick_key' }
const openDoor = { type: 'story_open_door' }
const pickStar = { type: 'story_pick_star' }
const applyMode = { type: 'story_apply_scene_mode' }
const sw = { type: 'switch_character' }
const say = (line: string): ProgramBlock => ({ type: 'say_line', line })
const sub = (line: string): ProgramBlock => ({ type: 'story_subtitle', line })
const narr = (line: string): ProgramBlock => ({ type: 'story_narrate', line })
const ann = (line: string): ProgramBlock => ({ type: 'story_announce', line })
const scene = (id: string): ProgramBlock => ({ type: 'story_switch_scene', fields: { SCENE: id } })
const enter = (side: 'left' | 'right' = 'left'): ProgramBlock => ({ type: 'story_enter', fields: { SIDE: side } })
const exitBlock = (side: 'left' | 'right' = 'right'): ProgramBlock => ({ type: 'story_exit', fields: { SIDE: side } })
const move = (steps: number): ProgramBlock => ({ type: 'story_move_forward', fields: { STEPS: String(steps) } })
const wait = (ms: number): ProgramBlock => ({ type: 'story_wait', fields: { MS: String(ms) } })
const setX = (x: number): ProgramBlock => ({ type: 'story_set_x', fields: { X: String(x) } })
const setY = (y: number): ProgramBlock => ({ type: 'story_set_y', fields: { Y: String(y) } })
const changeX = (dx: number): ProgramBlock => ({ type: 'story_change_x', fields: { DX: String(dx) } })
const changeY = (dy: number): ProgramBlock => ({ type: 'story_change_y', fields: { DY: String(dy) } })
const turn = (deg: 90 | -90): ProgramBlock => ({ type: 'story_turn', fields: { DEG: String(deg) } })
const setRotation = (deg: number): ProgramBlock => ({ type: 'story_set_rotation', fields: { DEG: String(deg) } })
const speed = (value: number): ProgramBlock => ({ type: 'story_set_speed', fields: { SPEED: String(value) } })
const setVar = (name: string, value: string): ProgramBlock => ({ type: 'story_set_var', fields: { VAR: name, VALUE: value } })
const branch = (condition: string, body: ProgramBlock[], elseBody: ProgramBlock[]): ProgramBlock =>
  ({ type: 'story_if', fields: { CONDITION: condition }, body, elseBody })
const parallel = (body: ProgramBlock[], bodyB: ProgramBlock[]): ProgramBlock =>
  ({ type: 'story_parallel', body, bodyB })
const P = (...blocks: ProgramBlock[]): ProgramBlock[] => blocks

const STORY_BLOCKS = [
  'when_start', 'story_switch_scene', 'story_enter', 'story_exit',
  'say_line', 'story_subtitle', 'story_narrate', 'story_announce',
  'story_move_forward', 'story_wait', 'switch_character',
]
const COORD_BLOCKS = ['when_start', 'story_set_x', 'story_set_y', 'story_change_x', 'story_change_y', 'story_announce', 'story_subtitle']
const MOVE_TURN_BLOCKS = ['when_start', 'story_move_forward', 'story_turn', 'story_set_rotation', 'story_announce', 'story_subtitle']
const SPEED_BLOCKS = ['when_start', 'story_set_speed', 'story_move_forward', 'story_parallel', 'story_announce', 'story_subtitle']
const RACE_BLOCKS = ['when_start', 'story_move_forward', 'story_wait', 'story_set_speed', 'story_announce', 'story_subtitle']
const CLICK_BLOCKS = ['when_clicked', 'story_open_chest', 'story_announce', 'story_subtitle']
const KEY_BLOCKS = ['when_start', 'story_pick_key', 'story_open_door', 'story_announce', 'story_subtitle']
const STAR_BLOCKS = ['when_start', 'story_pick_star', 'story_change_x', 'story_change_y', 'story_set_x', 'story_set_y', 'story_announce', 'story_subtitle']
const COLLISION_BLOCKS = ['when_start', 'story_set_rotation', 'story_move_forward', 'story_announce', 'story_subtitle']
const TOGGLE_BLOCKS = ['when_clicked', 'story_if', 'story_set_var', 'story_apply_scene_mode', 'story_announce', 'story_subtitle']
const BRANCH_BLOCKS = ['when_start', 'story_set_var', 'story_if', 'story_switch_scene', 'say_line', 'story_announce', 'story_subtitle']
const ACTOR_BLOCKS = ['when_start', 'say_line', 'switch_character', 'story_subtitle', 'story_announce']
const DIALOGUE_BLOCKS = ['when_start', 'story_enter', 'story_exit', 'say_line', 'story_subtitle', 'story_announce']

// ---------------------------------------------------------------------------
// Practice-only checks composed from the real event log / stage frames.
// ---------------------------------------------------------------------------
const toggledNight = check('toggled_night', '中途真的变成夜晚', 'never_night',
  '第一次点击要切到夜晚，第二次再回到白天。',
  (sim) => sim.events.some((event) => event.type === 'scene_mode' && event.value === 'night_forest'))

const twoEndings = check('two_endings', '两个不同结局', 'one_ending_only',
  '再播报一句不同的结局，两个结局都要真实出现。',
  (sim) => new Set(sim.events.filter((event) => event.type === 'announce').map((event) => event.value)).size >= 2)

const doorOpens = check('door_opened', '门真的打开', 'door_not_open',
  '拿到钥匙后要用“开门”积木把门真的打开。',
  (sim) => sim.final.doorOpen === true)

const saidAtLeast = (count: number): ReturnType<typeof check> => atLeast('say', count, '台词')

/** Practice-only ordering check over the real event log. */
function orderedCheck(
  id: string,
  label: string,
  failure: string,
  detail: string,
  predicates: Array<(event: StoryEvent, index: number) => boolean>,
): ReturnType<typeof check> {
  return check(id, label, failure, detail, (sim) => hasOrder(sim, predicates))
}

/** Three named acts in order; same semantics as the classroom U4 check. */
function threeActsCheck(first: string, second: string, third: string): ReturnType<typeof check> {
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

type ExerciseSpec = Omit<StoryPracticeExercise, 'id' | 'lessonId' | 'unitId' | 'track' | 'kind' | 'engine' | 'sourceLessonId' | 'minutes' | 'hints' | 'allowedBlocks' | 'starterBlocks'> & {
  minutes: [number, number]
  hints: [string, string, string]
  allowedBlocks: string[]
  starterBlocks: ProgramBlock[]
}

function exercise(lessonId: string, kind: PracticeKind, spec: ExerciseSpec): StoryPracticeExercise {
  return {
    id: `${lessonId}/${kind}`,
    lessonId,
    unitId: lessonId.split('-').slice(0, 2).join('-'),
    track: 'G1',
    kind,
    engine: 'story',
    sourceLessonId: lessonId,
    ...spec,
  }
}

function level(lessonId: string, unitId: string, exercises: [StoryPracticeExercise, StoryPracticeExercise, StoryPracticeExercise]): StoryPracticeLevel {
  return { lessonId, unitId, track: 'G1', exercises }
}

// ---------------------------------------------------------------------------
// G1-U1-L02: turn-taking, using the original lesson's real dialogue judge.
// ---------------------------------------------------------------------------
const U1_L02_BASIC = exercise('G1-U1-L02', 'basic', {
  title: '兔子先问好',
  scenario: '这次兔子是主人：它先向狐狸问好，狐狸再回应。',
  goal: '兔子先说“你好”，切换角色后狐狸说“很高兴见到你”。',
  minutes: [5, 10],
  hints: ['第一句之前先切换角色，让兔子成为说话人。', '兔子说“你好”。', '再切换一次，让狐狸说“很高兴见到你”。'],
  allowedBlocks: ['when_start', 'say_line', 'switch_character'],
  sayChoices: [
    { id: 'hello', text: '你好' },
    { id: 'glad', text: '很高兴见到你' },
  ],
  starterBlocks: P(start),
  transfer: '课堂要求狐狸先说；练习把主人换成兔子，顺序和角色都要重新安排。',
  sourceStepId: 'build-turn-taking',
  dialogueExpected: [
    { actor: 'rabbit', text: '你好' },
    { actor: 'fox', text: '很高兴见到你' },
  ],
  successText: '兔子先问好，狐狸再回应，两句由不同角色按顺序说出。',
  solutions: [
    P(start, sw, say('hello'), sw, say('glad')),
  ],
  counterExamples: [
    { program: P(start, say('hello'), sw, say('glad')), failure: 'wrong_actor' },
    { program: P(start, sw, say('glad'), sw, say('hello')), failure: 'wrong_text' },
  ],
  diagnoses: {
    wrong_actor: '第一句应该是兔子说的：先切换角色再问好。',
    wrong_text: '兔子先说“你好”，狐狸再回应“很高兴见到你”。',
  },
})

const U1_L02_ADVANCED = exercise('G1-U1-L02', 'advanced', {
  title: '补上第三句',
  scenario: '前两句已经轮流说好了，但谈话还没结束：狐狸要再补一句。',
  goal: '狐狸说“你好”→兔子回应→切换回狐狸，再说第三句。',
  minutes: [10, 15],
  hints: ['先把前两句顺序搭对。', '第三句之前要再切换一次角色。', '第三句由狐狸说出，任何已选台词都可以。'],
  allowedBlocks: ['when_start', 'say_line', 'switch_character'],
  sayChoices: [
    { id: 'hello', text: '你好' },
    { id: 'glad', text: '很高兴见到你' },
  ],
  starterBlocks: P(start, say('hello'), sw, say('glad')),
  transfer: '课堂前两句就结束；练习要求补第三句，并让第三句回到狐狸口中。',
  sourceStepId: 'creative-farewell',
  dialogueExpected: [
    { actor: 'fox', text: '你好' },
    { actor: 'rabbit', text: '很高兴见到你' },
  ],
  minLines: 3,
  thirdActor: 'fox',
  successText: '两句必修对白之后，狐狸又补了一句，三个人物节拍都真实出现。',
  solutions: [
    P(start, say('hello'), sw, say('glad'), sw, say('hello')),
  ],
  counterExamples: [
    { program: P(start, say('hello'), sw, say('glad')), failure: 'third_line_missing' },
    { program: P(start, say('hello'), sw, say('glad'), say('glad')), failure: 'third_line_wrong_actor' },
  ],
  diagnoses: {
    third_line_missing: '还差第三句：两句之后再加一句。',
    third_line_wrong_actor: '第三句由狐狸说：先切换回狐狸。',
  },
})

const U1_L02_CREATIVE = exercise('G1-U1-L02', 'creative', {
  title: '兔子的双人对话',
  scenario: '兔子当主持人，要和狐狸聊满四个来回，每人至少说两句。',
  goal: '兔子先说“你好”，狐狸回应；之后两人轮流各再说一句，共至少四句。',
  minutes: [15, 30],
  hints: ['开头固定：兔子“你好”，狐狸“很高兴见到你”。', '之后每说一句都切换角色。', '数一数，狐狸和兔子都要至少说两句。'],
  allowedBlocks: ['when_start', 'say_line', 'switch_character'],
  sayChoices: [
    { id: 'hello', text: '你好' },
    { id: 'glad', text: '很高兴见到你' },
  ],
  starterBlocks: P(start, sw),
  transfer: '课堂是固定两句；练习让孩子自己延长对话，但保留真实轮流顺序与人数下限。',
  sourceStepId: 'creative-farewell',
  dialogueExpected: [
    { actor: 'rabbit', text: '你好' },
    { actor: 'fox', text: '很高兴见到你' },
  ],
  minLines: 4,
  minActorLines: { fox: 2, rabbit: 2 },
  successText: '四句对白真实轮流出场，两位角色都至少说了两句。',
  solutions: [
    P(start, sw, say('hello'), sw, say('glad'), sw, say('hello'), sw, say('glad')),
  ],
  counterExamples: [
    { program: P(start, sw, say('hello'), sw, say('glad')), failure: 'too_few_lines' },
    { program: P(start, sw, say('hello'), sw, say('glad'), sw, say('hello')), failure: 'too_few_lines' },
  ],
  diagnoses: {
    too_few_lines: '对话还不够长：狐狸和兔子都要至少说两句。',
  },
})

// ---------------------------------------------------------------------------
// G1-U1-L03: scenes (shared lesson runtime).
// ---------------------------------------------------------------------------
const U1_L03_BASIC = exercise('G1-U1-L03', 'basic', {
  title: '走进树屋再换景',
  scenario: '狐狸在白天森林里走了一段路，然后进入树屋。',
  goal: '森林开场 → 狐狸移动 → 切到树屋；结束时停在树屋。',
  minutes: [5, 10],
  hints: ['开场已经是森林。', '先放一块“向前移动”。', '移动之后再切到树屋。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start),
  transfer: '课堂是森林→夜晚；练习把转场目标换成树屋，检查的是同一套顺序判定。',
  sourceStepId: 'scene-guided',
  practiceGoal: {
    checks: [sceneAtStart('forest'), atLeast('move', 1), sceneAfterLastMove('treehouse'), finalScene('treehouse')],
  },
  successText: '狐狸先在森林里走动，之后真实切到树屋并停在那里。',
  solutions: [P(start, move(40), scene('treehouse'))],
  counterExamples: [
    { program: P(start, scene('treehouse'), move(40)), failure: 'wrong_start_scene' },
    { program: P(start, move(40)), failure: 'scene_not_after_move' },
  ],
})

const U1_L03_ADVANCED = exercise('G1-U1-L03', 'advanced', {
  title: '修好转场顺序',
  scenario: '这段程序一开场就切到了雪山，走完才回到森林，顺序反了。',
  goal: '开场森林 → 移动 → 切到雪山；结束时停在雪山。',
  minutes: [10, 15],
  hints: ['先运行看看第一帧的背景。', '把“切到雪山”移到移动后面。', '森林开场不用改。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start, scene('snow_mountain'), move(40), scene('forest')),
  transfer: '课堂错误实验是“先夜晚后走动”；练习让孩子自己修一个雪山顺序错误。',
  sourceStepId: 'scene-error',
  practiceGoal: {
    checks: [sceneAtStart('forest'), atLeast('move', 1), sceneAfterLastMove('snow_mountain'), finalScene('snow_mountain')],
  },
  successText: '狐狸在森林开场后走动，最后才切到雪山。',
  solutions: [P(start, move(40), scene('snow_mountain'))],
  counterExamples: [
    { program: P(start, scene('snow_mountain'), move(40), scene('forest')), failure: 'wrong_start_scene' },
    { program: P(start, move(40), scene('snow_mountain'), scene('forest')), failure: 'wrong_final_scene' },
  ],
})

const U1_L03_CREATIVE = exercise('G1-U1-L03', 'creative', {
  title: '三段旅行',
  scenario: '给狐狸安排一段三段旅行，并让字幕说明其中一段。',
  goal: '森林开场，经过河边，最后到山洞；至少移动两次，并有一句字幕。',
  minutes: [15, 30],
  hints: ['每次转场前先移动。', '顺序是森林 → 河边 → 山洞。', '字幕可以写“狐狸沿着河边走”。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'sub-river', text: '狐狸沿着河边走。' },
  ],
  starterBlocks: P(start),
  transfer: '课堂只做一次转场；练习让孩子自己排三段路线，机器只检查顺序与真实移动。',
  sourceStepId: 'scene-creative',
  practiceGoal: {
    checks: [
      sceneAtStart('forest'),
      scenesInOrder(['forest', 'riverbank', 'cave']),
      atLeast('move', 2),
      atLeast('subtitle', 1, '字幕'),
      finalScene('cave'),
    ],
  },
  successText: '三段背景按顺序真实出现，狐狸至少移动两次，字幕也出现在舞台上。',
  solutions: [
    P(start, sub('sub-river'), move(40), scene('riverbank'), move(40), scene('cave')),
    P(start, move(40), scene('riverbank'), sub('sub-river'), move(40), scene('cave')),
  ],
  counterExamples: [
    { program: P(start, move(40), scene('cave'), move(40), scene('riverbank')), failure: 'wrong_scene_order' },
    { program: P(start, move(40), scene('riverbank'), scene('cave')), failure: 'too_few_move' },
  ],
})

// ---------------------------------------------------------------------------
// G1-U1-L04: enter / say / exit.
// ---------------------------------------------------------------------------
const U1_L04_BASIC = exercise('G1-U1-L04', 'basic', {
  title: '狐狸从右边登台',
  scenario: '这次狐狸从舞台右边上场，打完招呼从左边离开。',
  goal: '狐狸从右边上场 → 说“大家好，我是狐狸！”→ 从左边退场。',
  minutes: [5, 10],
  hints: ['第一块是开始事件。', '上场方向选右边。', '说完话再选向左边退场。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [{ id: 'fox-hello', text: '大家好，我是狐狸！' }],
  starterBlocks: P(start),
  transfer: '课堂是左进右出；练习把方向整体调换，顺序要求不变。',
  sourceStepId: 'enter-guided',
  practiceGoal: {
    checks: [enterBeforeSayBeforeExit('fox', 'right', 'left'), atLeast('say', 1, '台词')],
  },
  successText: '狐狸从右边真实上场，说话后从左边退场。',
  solutions: [P(start, enter('right'), say('fox-hello'), exitBlock('left'))],
  counterExamples: [
    { program: P(start, say('fox-hello'), enter('right'), exitBlock('left')), failure: 'wrong_enter_exit_order' },
    { program: P(start, enter('left'), say('fox-hello'), exitBlock('right')), failure: 'wrong_enter_exit_order' },
  ],
})

const U1_L04_ADVANCED = exercise('G1-U1-L04', 'advanced', {
  title: '修好兔子的登场',
  scenario: '兔子还没上场就先说话了，而且忘了退场。',
  goal: '兔子从左边上场 → 说“你们好，我是兔子！”→ 从右边退场。',
  minutes: [10, 15],
  hints: ['先切换到兔子。', '上场积木要在说话之前。', '最后补一块向右边退场。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [{ id: 'rabbit-hi', text: '你们好，我是兔子！' }],
  starterBlocks: P(start, sw, say('rabbit-hi'), enter('left')),
  transfer: '课堂错误实验是狐狸先说话；练习让孩子修兔子的登场与退场。',
  sourceStepId: 'enter-error',
  practiceGoal: {
    checks: [enterBeforeSayBeforeExit('rabbit', 'left', 'right'), atLeast('say', 1, '台词')],
  },
  successText: '兔子先上场再说话，最后从右边退场。',
  solutions: [P(start, sw, enter('left'), say('rabbit-hi'), exitBlock('right'))],
  counterExamples: [
    { program: P(start, sw, say('rabbit-hi'), enter('left'), exitBlock('right')), failure: 'wrong_enter_exit_order' },
    { program: P(start, sw, enter('left'), say('rabbit-hi')), failure: 'wrong_enter_exit_order' },
  ],
})

const U1_L04_CREATIVE = exercise('G1-U1-L04', 'creative', {
  title: '两人接力谢幕',
  scenario: '谢幕由两位朋友接力完成，再让字幕说明谢幕结束。',
  goal: '狐狸左进右出、兔子右进左出，两人都完整登场说话，并出现一句谢幕字幕。',
  minutes: [15, 30],
  hints: ['一位演完再切换另一位。', '两边的方向相反。', '最后加一块“显示字幕”。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'fox-hello', text: '大家好，我是狐狸！' },
    { id: 'rabbit-hi', text: '你们好，我是兔子！' },
    { id: 'curtain', text: '谢幕结束，谢谢观看！' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意允许自定方向；练习要求方向交叉且各有一位完整登场，再加字幕。',
  sourceStepId: 'enter-creative',
  practiceGoal: {
    checks: [
      enterBeforeSayBeforeExit('fox', 'left', 'right'),
      enterBeforeSayBeforeExit('rabbit', 'right', 'left'),
      atLeast('subtitle', 1, '谢幕字幕'),
    ],
  },
  successText: '两位朋友各自完整登场、说话、退场，并出现谢幕字幕。',
  solutions: [
    P(start, enter('left'), say('fox-hello'), exitBlock('right'), sw, enter('right'), say('rabbit-hi'), exitBlock('left'), sub('curtain')),
  ],
  counterExamples: [
    { program: P(start, enter('left'), say('fox-hello'), exitBlock('right'), sw, enter('right'), say('rabbit-hi')), failure: 'wrong_enter_exit_order' },
    { program: P(start, enter('left'), say('fox-hello'), exitBlock('right'), sub('curtain')), failure: 'wrong_enter_exit_order' },
  ],
})

// ---------------------------------------------------------------------------
// G1-U1-L05: subtitle / narration.
// ---------------------------------------------------------------------------
const U1_L05_BASIC = exercise('G1-U1-L05', 'basic', {
  title: '先字幕，再对白，后旁白',
  scenario: '片头字幕先出现，狐狸说完欢迎词后，旁白补充画面外的信息。',
  goal: '显示片头字幕 → 狐狸说话 → 说一句旁白。',
  minutes: [5, 10],
  hints: ['字幕必须是第一块内容。', '对白在字幕后面。', '旁白最后再出现。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'title-forest', text: '森林剧场 · 第 1 幕' },
    { id: 'fox-welcome', text: '欢迎来到森林剧场！' },
    { id: 'narr-morning', text: '清晨，森林里传来脚步声。' },
  ],
  starterBlocks: P(start, sub('title-forest')),
  transfer: '课堂是“字幕 → 旁白 → 对白”；练习换成“字幕 → 对白 → 旁白”，三种文本都要真实出场。',
  sourceStepId: 'text-guided',
  practiceGoal: {
    checks: [
      subtitleBeforeFirstSay(),
      orderedCheck('title_first', '字幕 → 对白 → 旁白', 'text_order',
        '顺序应该是：片头字幕、狐狸对白、最后旁白。', [
          (event) => event.type === 'subtitle',
          (event) => event.type === 'say',
          (event) => event.type === 'narrate',
        ]),
      atLeast('narrate', 1, '旁白'),
    ],
  },
  successText: '字幕、对白、旁白按新顺序真实出现。',
  solutions: [P(start, sub('title-forest'), say('fox-welcome'), narr('narr-morning'))],
  counterExamples: [
    { program: P(start, sub('title-forest'), narr('narr-morning'), say('fox-welcome')), failure: 'text_order' },
    { program: P(start, say('fox-welcome'), sub('title-forest'), narr('narr-morning')), failure: 'subtitle_after_dialogue' },
  ],
})

const U1_L05_ADVANCED = exercise('G1-U1-L05', 'advanced', {
  title: '修好片头顺序',
  scenario: '片头程序把对白放在了字幕前面，旁白也来得太早。',
  goal: '片头字幕先出现，再让狐狸说话，最后补一句旁白。',
  minutes: [10, 15],
  hints: ['先看第一块是不是字幕。', '把字幕移到对白前面。', '旁白放在最后。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'title-forest', text: '森林剧场 · 第 1 幕' },
    { id: 'fox-welcome', text: '欢迎来到森林剧场！' },
    { id: 'narr-morning', text: '清晨，森林里传来脚步声。' },
  ],
  starterBlocks: P(start, say('fox-welcome'), sub('title-forest'), narr('narr-morning')),
  transfer: '课堂错误实验只修字幕位置；练习还要求旁白最后出现，三种文本顺序都要正确。',
  sourceStepId: 'text-error',
  practiceGoal: {
    checks: [subtitleBeforeFirstSay(), atLeast('say', 1, '对白'), atLeast('narrate', 1, '旁白')],
  },
  successText: '字幕先出现，对白接着出现，旁白最后补充。',
  solutions: [P(start, sub('title-forest'), say('fox-welcome'), narr('narr-morning'))],
  counterExamples: [
    { program: P(start, say('fox-welcome'), sub('title-forest'), narr('narr-morning')), failure: 'subtitle_after_dialogue' },
    { program: P(start, sub('title-forest'), say('fox-welcome')), failure: 'too_few_narrate' },
  ],
})

const U1_L05_CREATIVE = exercise('G1-U1-L05', 'creative', {
  title: '无障碍双字幕',
  scenario: '为了让听不到声音的观众也看懂，需要两句说明字幕和一句旁白。',
  goal: '字幕先出现，旁白补充剧情，再让狐狸说话；全片至少两句字幕。',
  minutes: [15, 30],
  hints: ['第一块是字幕。', '第二句字幕可以说明角色动作。', '旁白放在字幕与对白之间。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'title-forest', text: '森林剧场 · 第 1 幕' },
    { id: 'narr-morning', text: '清晨，森林里传来脚步声。' },
    { id: 'sub-access', text: '狐狸从左边走上舞台，向观众挥手。' },
    { id: 'fox-welcome', text: '欢迎来到森林剧场！' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意只要求第二句说明；练习把两句字幕、旁白与第一句对白的先后都交给孩子自己安排。',
  sourceStepId: 'text-creative',
  practiceGoal: {
    checks: [subtitleBeforeFirstSay(), subtitleThenNarration(), atLeast('subtitle', 2, '说明字幕'), atLeast('say', 1, '对白')],
  },
  successText: '两句字幕、一句旁白和一句对白都真实出现，字幕仍在最前。',
  solutions: [
    P(start, sub('title-forest'), narr('narr-morning'), sub('sub-access'), say('fox-welcome')),
    P(start, sub('title-forest'), sub('sub-access'), narr('narr-morning'), say('fox-welcome')),
  ],
  counterExamples: [
    { program: P(start, sub('title-forest'), narr('narr-morning'), say('fox-welcome')), failure: 'too_few_subtitle' },
    { program: P(start, narr('narr-morning'), sub('title-forest'), say('fox-welcome')), failure: 'narration_order' },
  ],
})

// ---------------------------------------------------------------------------
// G1-U1-L06: four-part story.
// ---------------------------------------------------------------------------
const U1_L06_BASIC = exercise('G1-U1-L06', 'basic', {
  title: '河边的完整故事',
  scenario: '这次冲突发生在河边：狐狸找到兔子后，两人在河边迎来结局。',
  goal: '森林开场 → 狐狸说话 → 兔子相遇 → 切到河边 → 结尾台词。',
  minutes: [5, 10],
  hints: ['开场由狐狸说。', '切换角色后兔子才开口。', '相遇后切到河边，再说结尾。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'fox-open', text: '欢迎来到森林剧场！' },
    { id: 'rabbit-meet', text: '狐狸，我终于找到你了！' },
    { id: 'end-happy', text: '他们一起迎来了森林的夜晚。' },
  ],
  starterBlocks: P(start, say('fox-open')),
  transfer: '课堂冲突在夜晚森林；练习把冲突搬到河边，四部分结构仍是同一判定。',
  sourceStepId: 'story-guided',
  practiceGoal: {
    checks: [fourPartStory('forest', 'riverbank'), finalScene('riverbank'), saidAtLeast(3)],
  },
  successText: '开场、相遇、冲突、结尾四部分都真实出现，故事停在河边。',
  solutions: [P(start, say('fox-open'), sw, say('rabbit-meet'), scene('riverbank'), say('end-happy'))],
  counterExamples: [
    { program: P(start, say('fox-open'), sw, say('rabbit-meet'), scene('riverbank')), failure: 'incomplete_story' },
    { program: P(start, say('fox-open'), scene('riverbank'), say('end-happy')), failure: 'incomplete_story' },
  ],
})

const U1_L06_ADVANCED = exercise('G1-U1-L06', 'advanced', {
  title: '补上树屋冲突',
  scenario: '故事只有开场和相遇，树屋里的冲突与结局还没有出现。',
  goal: '在相遇之后切到树屋，并用结局播报收尾。',
  minutes: [10, 15],
  hints: ['先保留已有的开场和相遇。', '相遇后切到树屋。', '最后用“播报结果”选结局台词。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'fox-open', text: '欢迎来到森林剧场！' },
    { id: 'rabbit-meet', text: '狐狸，我终于找到你了！' },
    { id: 'end-sad', text: '狐狸转身离开，森林安静下来。' },
  ],
  starterBlocks: P(start, say('fox-open'), sw, say('rabbit-meet')),
  transfer: '课堂错误实验缺夜晚转场；练习改在树屋补齐冲突与播报，诊断的是故事结构。',
  sourceStepId: 'story-error',
  practiceGoal: {
    checks: [fourPartStory('forest', 'treehouse'), announcement('end-sad'), finalScene('treehouse')],
  },
  successText: '四部分补齐，冲突发生在树屋，结局用真实播报出现。',
  solutions: [P(start, say('fox-open'), sw, say('rabbit-meet'), scene('treehouse'), ann('end-sad'))],
  counterExamples: [
    { program: P(start, say('fox-open'), sw, say('rabbit-meet'), scene('treehouse'), say('fox-open')), failure: 'no_announcement' },
    { program: P(start, say('fox-open'), sw, say('rabbit-meet')), failure: 'incomplete_story' },
  ],
})

const U1_L06_CREATIVE = exercise('G1-U1-L06', 'creative', {
  title: '山洞里的两个结局',
  scenario: '故事在山洞迎来冲突，你要给观众留下两个不同的结局。',
  goal: '完整四部分故事，地点在山洞；至少三句对白，并播出两个不同结局。',
  minutes: [15, 30],
  hints: ['开场、相遇、冲突、结尾都要真实运行。', '冲突用切到山洞表示。', '两块播报要选不同台词。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'fox-open', text: '欢迎来到森林剧场！' },
    { id: 'rabbit-meet', text: '狐狸，我终于找到你了！' },
    { id: 'end-happy', text: '他们一起迎来了森林的夜晚。' },
    { id: 'end-sad', text: '狐狸转身离开，森林安静下来。' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意在地点固定时要求两个结局；练习把冲突地点换成山洞，结构要求不变。',
  sourceStepId: 'story-creative',
  practiceGoal: {
    checks: [fourPartStory('forest', 'cave'), finalScene('cave'), saidAtLeast(3), twoEndings],
  },
  successText: '四部分完整，冲突在山洞，两个不同结局都真实播出。',
  solutions: [
    P(start, say('fox-open'), sw, say('rabbit-meet'), scene('cave'), say('end-happy'), ann('end-happy'), ann('end-sad')),
  ],
  counterExamples: [
    { program: P(start, say('fox-open'), sw, say('rabbit-meet'), scene('cave'), say('end-happy'), ann('end-happy')), failure: 'one_ending_only' },
    { program: P(start, say('fox-open'), sw, say('rabbit-meet'), ann('end-sad')), failure: 'incomplete_story' },
  ],
})

// ---------------------------------------------------------------------------
// G1-U2: coordinates, routes, speed, rotation, race.
// ---------------------------------------------------------------------------
const U2_L01_BASIC = exercise('G1-U2-L01', 'basic', {
  title: '走到左上角的点',
  scenario: '导演把新的站位标在网格左上：(-60, 40)。',
  goal: '狐狸先到 (-60, 0)，再到 (-60, 40)。',
  minutes: [5, 10],
  hints: ['x 先改成 -60。', '保持 y=0 经过 (-60, 0)。', '再把 y 改成 40。'],
  allowedBlocks: COORD_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start, setX(-60)),
  transfer: '课堂目标是 (60,40)；练习换到左上方，仍然要求先 x 后 y。',
  sourceStepId: 'coordinate-guided',
  practiceGoal: {
    checks: [passesPoints('fox', [[-60, 0], [-60, 40]]), finalPosition('fox', -60, 40)],
  },
  successText: '狐狸经过 (-60,0) 并停在 (-60,40)。',
  solutions: [P(start, setX(-60), setY(40))],
  counterExamples: [
    { program: P(start, setX(-60)), failure: 'wrong_path' },
    { program: P(start, setY(40), setX(-60)), failure: 'wrong_path' },
  ],
})

const U2_L01_ADVANCED = exercise('G1-U2-L01', 'advanced', {
  title: '先向左再向上',
  scenario: '程序先向上改 y，结果没有经过左边的目标点。',
  goal: '狐狸沿 x 轴先到 (-80, 0)，再向上到 (-80, 40)。',
  minutes: [10, 15],
  hints: ['先改 x，保持 y=0。', '再改 y。', '顺序反了就会漏掉 (-80,0)。'],
  allowedBlocks: COORD_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start, setY(40), setX(-80)),
  transfer: '课堂错误实验是先 y 后 x；练习把方向换到左边，修的是同一个顺序问题。',
  sourceStepId: 'coordinate-error',
  practiceGoal: {
    checks: [finalPosition('fox', -80, 40), passesPoints('fox', [[-80, 0], [-80, 40]])],
  },
  successText: '狐狸先到 (-80,0)，再向上到 (-80,40)。',
  solutions: [P(start, setX(-80), setY(40))],
  counterExamples: [
    { program: P(start, setY(40), setX(-80)), failure: 'wrong_path' },
    { program: P(start, setX(-80)), failure: 'wrong_position' },
  ],
})

const U2_L01_CREATIVE = exercise('G1-U2-L01', 'creative', {
  title: '画一个 L 形',
  scenario: '给狐狸设计一条 L 形路线，并播报它到达的坐标。',
  goal: '狐狸先到 (40, 0)，再到 (40, 60)，最后播报坐标。',
  minutes: [15, 30],
  hints: ['先 x=40，y 保持 0。', '再 y=60。', '最后用“播报结果”选坐标台词。'],
  allowedBlocks: COORD_BLOCKS,
  sayChoices: [{ id: 'grid-done', text: '狐狸到达坐标 (40, 60)。' }],
  starterBlocks: P(start),
  transfer: '课堂创意是 (80,60)；练习改成 L 形路线并要求真实坐标播报。',
  sourceStepId: 'coordinate-creative',
  practiceGoal: {
    checks: [passesPoints('fox', [[40, 0], [40, 60]]), finalPosition('fox', 40, 60), announcement('grid-done')],
  },
  successText: 'L 形路线真实经过两个点，并播出坐标准确的台词。',
  solutions: [P(start, setX(40), setY(60), ann('grid-done'))],
  counterExamples: [
    { program: P(start, setX(40), setY(60)), failure: 'no_announcement' },
    { program: P(start, setY(60), setX(40)), failure: 'wrong_path' },
  ],
})

const U2_L02_BASIC = exercise('G1-U2-L02', 'basic', {
  title: '把兔子送到右上',
  scenario: '藏宝图这次标在 (40, 80)，兔子要从原点出发。',
  goal: '兔子先到 (40, 0)，再到 (40, 80)。',
  minutes: [5, 10],
  hints: ['先设 x=40。', 'y 仍然保持 0。', '最后把 y 设为 80。'],
  allowedBlocks: COORD_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start, setX(40)),
  transfer: '课堂藏宝点在左上方；练习换到右上方，仍然是同一套最终位置与经过点判定。',
  sourceStepId: 'target-guided',
  practiceGoal: {
    checks: [finalPosition('rabbit', 40, 80), passesPoints('rabbit', [[40, 0], [40, 80]])],
  },
  successText: '兔子先向右再向上，停在 (40,80)。',
  solutions: [P(start, setX(40), setY(80))],
  counterExamples: [
    { program: P(start, setX(40)), failure: 'wrong_position' },
    { program: P(start, setY(80), setX(40)), failure: 'wrong_path' },
  ],
})

const U2_L02_ADVANCED = exercise('G1-U2-L02', 'advanced', {
  title: '修好地图方向',
  scenario: '藏宝点其实在左边 (-40, 60)，程序却把兔子送去了右边。',
  goal: '兔子先到 (-40, 0)，再到 (-40, 60)。',
  minutes: [10, 15],
  hints: ['左边是负数。', '把 x 改成 -40。', '先经过 (-40,0)，再改 y。'],
  allowedBlocks: COORD_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start, setX(40), setY(60)),
  transfer: '课堂错误实验是正负号写反；练习改到一个新藏宝点，仍需真实经过两个点。',
  sourceStepId: 'target-error',
  practiceGoal: {
    checks: [finalPosition('rabbit', -40, 60), passesPoints('rabbit', [[-40, 0], [-40, 60]])],
  },
  successText: '兔子先到 (-40,0)，再向上到 (-40,60)。',
  solutions: [P(start, setX(-40), setY(60))],
  counterExamples: [
    { program: P(start, setX(40), setY(60)), failure: 'wrong_position' },
    { program: P(start, setY(60), setX(-40)), failure: 'wrong_path' },
  ],
})

const U2_L02_CREATIVE = exercise('G1-U2-L02', 'creative', {
  title: '两个藏宝点',
  scenario: '兔子要连续找到两个藏宝点：先左上，再右上，并用字幕标出终点。',
  goal: '兔子经过 (-80, 20)，再到 (80, 20)，最后到 (80, 60)，并用字幕说明位置。',
  minutes: [15, 30],
  hints: ['第一个点 x=-80、y=20。', '保持 y=20，把 x 改成 80。', '最后把 y 改成 60，并加字幕。'],
  allowedBlocks: COORD_BLOCKS,
  sayChoices: [{ id: 'map-found', text: '宝藏就在坐标 (80, 60)。' }],
  starterBlocks: P(start),
  transfer: '课堂只有一个藏宝点；练习要求真实经过三个点并说明终点。',
  sourceStepId: 'target-creative',
  practiceGoal: {
    checks: [
      passesPoints('rabbit', [[-80, 20], [80, 20], [80, 60]]),
      finalPosition('rabbit', 80, 60),
      atLeast('subtitle', 1, '坐标字幕'),
    ],
  },
  successText: '兔子连续经过两个藏宝点，停在右上并用字幕说明。',
  solutions: [P(start, setX(-80), setY(20), setX(80), setY(60), sub('map-found'))],
  counterExamples: [
    { program: P(start, setX(-80), setY(20), setX(80), setY(60)), failure: 'too_few_subtitle' },
    { program: P(start, setX(80), setY(60), setX(-80), setY(20)), failure: 'wrong_path' },
  ],
})

const U2_L03_BASIC = exercise('G1-U2-L03', 'basic', {
  title: '三段送到邮筒',
  scenario: '邮差这次要走一条新路线：向右 40、向上 40、再向右 20。',
  goal: '狐狸依次经过 (40,0)、(40,40)、(60,40)。',
  minutes: [5, 10],
  hints: ['第一段用 x 增加 40。', '第二段用 y 增加 40。', '最后再 x 增加 20。'],
  allowedBlocks: COORD_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start, changeX(40), changeX(20)),
  transfer: '课堂路线是 80/40/20；练习换成 40/40/20，检查每段真实位移。',
  sourceStepId: 'route-guided',
  practiceGoal: {
    checks: [passesPoints('fox', [[40, 0], [40, 40], [60, 40]]), finalPosition('fox', 60, 40)],
  },
  successText: '狐狸按三段位移真实经过三个点。',
  solutions: [P(start, changeX(40), changeY(40), changeX(20))],
  counterExamples: [
    { program: P(start, changeX(40), changeX(20)), failure: 'wrong_path' },
    { program: P(start, changeY(40), changeX(40)), failure: 'wrong_path' },
  ],
})

const U2_L03_ADVANCED = exercise('G1-U2-L03', 'advanced', {
  title: '修好送信顺序',
  scenario: '程序先向上再向右，结果绕过了 (80,0)。',
  goal: '向右 80 → 向上 40，依次经过 (80,0) 和 (80,40)。',
  minutes: [10, 15],
  hints: ['第一段应该向右。', '把 x 增加 80 放到前面。', '再补 y 增加 40。'],
  allowedBlocks: COORD_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start, changeY(40), changeX(80)),
  transfer: '课堂错误实验是三段顺序错位；练习缩成两段，修的是同一个顺序问题。',
  sourceStepId: 'route-error',
  practiceGoal: {
    checks: [finalPosition('fox', 80, 40), passesPoints('fox', [[80, 0], [80, 40]])],
  },
  successText: '狐狸先向右再向上，真实经过两个目标点。',
  solutions: [P(start, changeX(80), changeY(40))],
  counterExamples: [
    { program: P(start, changeY(40), changeX(80)), failure: 'wrong_path' },
    { program: P(start, changeX(80)), failure: 'wrong_position' },
  ],
})

const U2_L03_CREATIVE = exercise('G1-U2-L03', 'creative', {
  title: '四段折线路线',
  scenario: '设计一条四段折线，把狐狸送到舞台右上角，并用字幕说明终点。',
  goal: '依次经过 (20,0)、(20,60)、(80,60)、(80,80)，并有一句终点字幕。',
  minutes: [15, 30],
  hints: ['四段方向：右、上、右、上。', '每段数值分别是 20、60、60、20。', '字幕放在最后。'],
  allowedBlocks: COORD_BLOCKS,
  sayChoices: [{ id: 'route-done', text: '邮差到达终点 (80, 80)。' }],
  starterBlocks: P(start),
  transfer: '课堂创意是三段；练习要求孩子自己排四段折线和终点字幕。',
  sourceStepId: 'route-creative',
  practiceGoal: {
    checks: [
      passesPoints('fox', [[20, 0], [20, 60], [80, 60], [80, 80]]),
      finalPosition('fox', 80, 80),
      atLeast('subtitle', 1, '终点字幕'),
    ],
  },
  successText: '四段路线真实经过每个拐点，并出现终点字幕。',
  solutions: [P(start, changeX(20), changeY(60), changeX(60), changeY(20), sub('route-done'))],
  counterExamples: [
    { program: P(start, changeX(20), changeY(60), changeX(60), changeY(20)), failure: 'too_few_subtitle' },
    { program: P(start, changeX(60), changeY(60), changeX(20), changeY(20)), failure: 'wrong_path' },
  ],
})

const U2_L04_BASIC = exercise('G1-U2-L04', 'basic', {
  title: '狐狸四比三先到',
  scenario: '同一段 80 步赛道，狐狸速度 4、兔子速度 3，同时出发。',
  goal: '两人同时移动 80 步，狐狸先到，并真实播报结果。',
  minutes: [5, 10],
  hints: ['两条路线都放进“同时开始”。', '狐狸速度设 4，兔子速度设 3。', '播报结果要等移动结束。'],
  allowedBlocks: SPEED_BLOCKS,
  sayChoices: [{ id: 'race-result', text: '狐狸先到河边，赢得比赛！' }],
  starterBlocks: P(start, parallel([speed(2), move(80)], [speed(2), move(80)]), ann('race-result')),
  transfer: '课堂是 4 比 2；练习换成 4 比 3，仍然由真实计时判定谁先到。',
  sourceStepId: 'speed-guided',
  practiceGoal: {
    checks: [speedDifference('rabbit', 'fox'), raceWonBy('fox', 0), announcementAfterLastMove('race-result')],
  },
  successText: '狐狸速度更快，真实先到终点，结果在移动后播报。',
  solutions: [P(start, parallel([speed(4), move(80)], [speed(3), move(80)]), ann('race-result'))],
  counterExamples: [
    { program: P(start, parallel([speed(2), move(80)], [speed(2), move(80)]), ann('race-result')), failure: 'same_speed' },
    { program: P(start, parallel([speed(2), move(80)], [speed(4), move(80)]), ann('race-result')), failure: 'same_speed' },
  ],
})

const U2_L04_ADVANCED = exercise('G1-U2-L04', 'advanced', {
  title: '修好反超的比赛',
  scenario: '程序里兔子比狐狸快，可练习要求狐狸先到。',
  goal: '狐狸速度 4、兔子速度 2，同时跑 80 步，并在终点后播报。',
  minutes: [10, 15],
  hints: ['先看每条路线的速度。', '把狐狸那条路的速度改成 4。', '播报保持在移动后面。'],
  allowedBlocks: SPEED_BLOCKS,
  sayChoices: [{ id: 'race-result', text: '狐狸先到河边，赢得比赛！' }],
  starterBlocks: P(start, parallel([speed(2), move(80)], [speed(4), move(80)]), ann('race-result')),
  transfer: '课堂错误实验是两人一样快；练习让孩子修一条被兔子反超的路线。',
  sourceStepId: 'speed-error',
  practiceGoal: {
    checks: [raceWonBy('fox', 0), speedDifference('rabbit', 'fox'), announcementAfterLastMove('race-result')],
  },
  successText: '狐狸反超成功，结果在真实到达后播报。',
  solutions: [P(start, parallel([speed(4), move(80)], [speed(2), move(80)]), ann('race-result'))],
  counterExamples: [
    { program: P(start, parallel([speed(2), move(80)], [speed(4), move(80)]), ann('race-result')), failure: 'wrong_race_winner' },
    { program: P(start, parallel([speed(4), move(80)], [speed(4), move(80)]), ann('race-result')), failure: 'wrong_race_winner' },
  ],
})

const U2_L04_CREATIVE = exercise('G1-U2-L04', 'creative', {
  title: '兔子四比一冲刺',
  scenario: '让兔子用速度 4、狐狸用速度 1，同时出发，并给赛道加一句字幕。',
  goal: '兔子先到终点，两人速度不同，并有一句赛道字幕。',
  minutes: [15, 30],
  hints: ['兔子速度 4，狐狸速度 1。', '两条路线都要真实移动 80 步。', '最后加一块“显示字幕”。'],
  allowedBlocks: SPEED_BLOCKS,
  sayChoices: [{ id: 'race-track', text: '同一条赛道，不同速度。' }],
  starterBlocks: P(start, parallel([speed(2), move(80)], [speed(2), move(80)])),
  transfer: '课堂创意让狐狸赢；练习反过来让兔子大幅领先，并检查字幕。',
  sourceStepId: 'speed-creative',
  practiceGoal: {
    checks: [speedDifference('fox', 'rabbit'), raceWonBy('rabbit', 0), atLeast('subtitle', 1, '赛道字幕')],
  },
  successText: '兔子以真实速度优势先到，赛道字幕出现。',
  solutions: [P(start, parallel([speed(1), move(80)], [speed(4), move(80)]), sub('race-track'))],
  counterExamples: [
    { program: P(start, parallel([speed(1), move(80)], [speed(4), move(80)])), failure: 'too_few_subtitle' },
    { program: P(start, parallel([speed(4), move(80)], [speed(1), move(80)]), sub('race-track')), failure: 'same_speed' },
  ],
})

const U2_L05_BASIC = exercise('G1-U2-L05', 'basic', {
  title: '两条边走到底',
  scenario: '兔子先向东走 40 步，再转向北走 40 步。',
  goal: '兔子经过 (40,20) 和 (40,60)，最后面向北。',
  minutes: [5, 10],
  hints: ['先移动 40 步。', '旋转 90° 后再移动 40 步。', '最后面向就是 90°。'],
  allowedBlocks: MOVE_TURN_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start, move(40)),
  transfer: '课堂要求走完整正方形；练习只走两条边，检查真实路径和最终朝向。',
  sourceStepId: 'turn-guided',
  practiceGoal: {
    checks: [passesPoints('rabbit', [[40, 20], [40, 60]]), finalPosition('rabbit', 40, 60), finalHeading('rabbit', 90)],
  },
  successText: '兔子先向右再向上，停在 (40,60) 并面向北。',
  solutions: [P(start, move(40), turn(90), move(40))],
  counterExamples: [
    { program: P(start, move(40)), failure: 'wrong_path' },
    { program: P(start, turn(90), move(40)), failure: 'wrong_path' },
  ],
})

const U2_L05_ADVANCED = exercise('G1-U2-L05', 'advanced', {
  title: '补完大正方形',
  scenario: '兔子走了三条边，最后一步和回正朝向还没有完成。',
  goal: '走完边长 60 的正方形，最后再转一次回到东方。',
  minutes: [10, 15],
  hints: ['正方形有四条边。', '补最后一条向下走的边。', '最后再转 90° 回到东。'],
  allowedBlocks: MOVE_TURN_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start, move(60), turn(90), move(60), turn(90), move(60)),
  transfer: '课堂错误实验缺最后一次转向；练习换成边长 60，并要求完整路径与朝向。',
  sourceStepId: 'turn-error',
  practiceGoal: {
    checks: [
      rotationSequence('rabbit', [90, 180, 270, 0]),
      finalHeading('rabbit', 0),
      passesPoints('rabbit', [[60, 20], [60, 80], [0, 80], [0, 20]]),
      atLeast('turn', 4, '转向'),
    ],
  },
  successText: '四条边与四次转向都真实完成，兔子回到起点朝向。',
  solutions: [P(start, move(60), turn(90), move(60), turn(90), move(60), turn(90), move(60), turn(90))],
  counterExamples: [
    { program: P(start, move(60), turn(90), move(60), turn(90), move(60)), failure: 'wrong_rotation' },
    { program: P(start, move(60), turn(90), move(60), turn(90), move(60), turn(90), move(60)), failure: 'wrong_rotation' },
  ],
})

const U2_L05_CREATIVE = exercise('G1-U2-L05', 'creative', {
  title: '正方形加转圈说明',
  scenario: '保留完整正方形路线，再用字幕说明“转四次回到东方”。',
  goal: '兔子走完边长 40 的正方形，真实转四次，并有一句转向字幕。',
  minutes: [15, 30],
  hints: ['四次移动都要 40 步。', '每次移动前先转向。', '字幕放在最后。'],
  allowedBlocks: MOVE_TURN_BLOCKS,
  sayChoices: [{ id: 'turning-done', text: '转四次，兔子又面向东方。' }],
  starterBlocks: P(start),
  transfer: '课堂创意固定正方形并加字幕；练习允许孩子自己排四段，但四次转向必须真实发生。',
  sourceStepId: 'turn-creative',
  practiceGoal: {
    checks: [
      rotationSequence('rabbit', [90, 180, 270, 0]),
      finalHeading('rabbit', 0),
      passesPoints('rabbit', [[40, 20], [40, 60], [0, 60], [0, 20]]),
      atLeast('turn', 4, '转向'),
      atLeast('subtitle', 1, '转向字幕'),
    ],
  },
  successText: '正方形路线完整，四次转向真实发生，字幕说明转圈结果。',
  solutions: [P(start, move(40), turn(90), move(40), turn(90), move(40), turn(90), move(40), turn(90), sub('turning-done'))],
  counterExamples: [
    { program: P(start, move(40), turn(90), move(40), turn(90), move(40), turn(90), move(40), turn(90)), failure: 'too_few_subtitle' },
    { program: P(start, move(40), turn(90), move(40), turn(90), move(40), turn(90), move(40)), failure: 'wrong_rotation' },
  ],
})

const U2_L06_BASIC = exercise('G1-U2-L06', 'basic', {
  title: '三段计时赛跑',
  scenario: '兔子要分三段跑完 60 步，每段之间都真实计时。',
  goal: '出发播报 → 跑 20 → 等待 → 跑 20 → 等待 → 跑 20 → 结果播报。',
  minutes: [5, 10],
  hints: ['先播报出发口令。', '三段各跑 20 步，中间各等 500 毫秒。', '最后再播报结果。'],
  allowedBlocks: RACE_BLOCKS,
  sayChoices: [
    { id: 'race-start', text: '各就各位，比赛开始！' },
    { id: 'race-result', text: '兔子到达终点，赢得比赛！' },
  ],
  starterBlocks: P(start, ann('race-start'), move(40)),
  transfer: '课堂是两段跑；练习改成三段，仍然检查出发、计时、终点和结果顺序。',
  sourceStepId: 'race-guided',
  practiceGoal: {
    checks: [
      announcementBeforeFirstMove('race-start'),
      announcementAfterLastMove('race-result'),
      waitedAtLeast(500),
      reachedAtLeastX('rabbit', 60),
      atLeast('move', 2, '奔跑'),
    ],
  },
  successText: '三段计时跑真实完成，结果最后才播报。',
  solutions: [P(start, ann('race-start'), move(20), wait(500), move(20), wait(500), move(20), ann('race-result'))],
  counterExamples: [
    { program: P(start, ann('race-start'), move(40)), failure: 'result_before_finish' },
    { program: P(start, move(20), move(20), move(20), ann('race-result')), failure: 'start_announcement_missing' },
  ],
})

const U2_L06_ADVANCED = exercise('G1-U2-L06', 'advanced', {
  title: '修好提前公布的结果',
  scenario: '结果在兔子出发前就播报了，比赛过程被跳过。',
  goal: '先播报出发，再跑、等待、跑到终点，最后才播报结果。',
  minutes: [10, 15],
  hints: ['结果播报要移动到最末尾。', '出发播报要放在第一段跑之前。', '等待保留在两段跑之间。'],
  allowedBlocks: RACE_BLOCKS,
  sayChoices: [
    { id: 'race-start', text: '各就各位，比赛开始！' },
    { id: 'race-result', text: '兔子到达终点，赢得比赛！' },
  ],
  starterBlocks: P(start, ann('race-result'), move(40), wait(500), move(40)),
  transfer: '课堂错误实验把结果放在中间；练习把它放在最前，让孩子重排完整流程。',
  sourceStepId: 'race-error',
  practiceGoal: {
    checks: [
      announcementBeforeFirstMove('race-start'),
      announcementAfterLastMove('race-result'),
      waitedAtLeast(500),
      reachedAtLeastX('rabbit', 60),
      atLeast('move', 2, '奔跑'),
    ],
  },
  successText: '出发、跑、计时、终点、结果按真实顺序出现。',
  solutions: [P(start, ann('race-start'), move(40), wait(500), move(40), ann('race-result'))],
  counterExamples: [
    { program: P(start, ann('race-result'), move(40), wait(500), move(40)), failure: 'start_announcement_missing' },
    { program: P(start, ann('race-start'), move(40), wait(500), move(40)), failure: 'result_before_finish' },
  ],
})

const U2_L06_CREATIVE = exercise('G1-U2-L06', 'creative', {
  title: '两秒计时运动会',
  scenario: '运动会转播要等满两秒再公布结果，还要用字幕介绍比赛项目。',
  goal: '出发播报 → 跑满 80 步 → 至少等 2 秒 → 结果播报 → 项目字幕。',
  minutes: [15, 30],
  hints: ['第一块是出发播报。', '两段跑之间把等待调到 2000 毫秒。', '字幕可以写“项目：赛跑和跳跃”。'],
  allowedBlocks: RACE_BLOCKS,
  sayChoices: [
    { id: 'race-start', text: '各就各位，比赛开始！' },
    { id: 'race-result', text: '兔子到达终点，赢得比赛！' },
    { id: 'race-event', text: '比赛项目：赛跑和跳跃。' },
  ],
  starterBlocks: P(start, ann('race-start'), move(40)),
  transfer: '课堂创意只等 2 秒；练习还要求终点更远并加项目字幕，计时与顺序都要真实成立。',
  sourceStepId: 'race-creative',
  practiceGoal: {
    checks: [
      announcementBeforeFirstMove('race-start'),
      announcementAfterLastMove('race-result'),
      waitedAtLeast(2000),
      reachedAtLeastX('rabbit', 80),
      atLeast('subtitle', 1, '项目字幕'),
    ],
  },
  successText: '两秒计时真实生效，兔子跑到 80 步外，结果与项目字幕都出现。',
  solutions: [P(start, ann('race-start'), move(40), wait(2000), move(40), sub('race-event'), ann('race-result'))],
  counterExamples: [
    { program: P(start, ann('race-start'), move(40), wait(500), move(40), sub('race-event'), ann('race-result')), failure: 'wait_not_long_enough' },
    { program: P(start, ann('race-start'), move(40), wait(2000), sub('race-event'), ann('race-result')), failure: 'not_at_finish' },
  ],
})

// ---------------------------------------------------------------------------
// G1-U3: events, conditions, variables.
// ---------------------------------------------------------------------------
const U3_L01_BASIC = exercise('G1-U3-L01', 'basic', {
  title: '先说明再开箱',
  scenario: '宝箱上贴着规则：点击后先显示箱子说明，再真正打开。',
  goal: '真实点击宝箱 → 出现一句字幕 → 宝箱只打开一次。',
  minutes: [5, 10],
  hints: ['第一块用“当宝箱被点击”。', '先放一块显示字幕。', '最后放一块“打开宝箱”。'],
  allowedBlocks: CLICK_BLOCKS,
  sayChoices: [{ id: 'sub-reward', text: '宝箱里有一张奖励卡。' }],
  starterBlocks: P(onChest),
  transfer: '课堂只要求点击打开；练习要求在打开前先出现说明字幕，检查的事件顺序更多。',
  sourceStepId: 'click-guided',
  requiredClicks: 1,
  practiceGoal: {
    checks: [
      clickedProp('chest-main'),
      orderedCheck('click_sub_chest', '点击 → 字幕 → 开箱', 'wrong_click_order',
        '先真实点击宝箱，再显示字幕，最后才打开宝箱。', [
          (event) => event.type === 'click',
          (event) => event.type === 'subtitle',
          (event) => event.type === 'chest',
        ]),
      chestOpenedOnce(),
    ],
  },
  successText: '点击、字幕、开箱按真实顺序出现，宝箱只开一次。',
  solutions: [P(onChest, sub('sub-reward'), openChest)],
  counterExamples: [
    { program: P(onChest, openChest, sub('sub-reward')), failure: 'wrong_click_order' },
    { program: P(onChest, sub('sub-reward'), openChest, openChest), failure: 'chest_reopened' },
  ],
})

const U3_L01_ADVANCED = exercise('G1-U3-L01', 'advanced', {
  title: '修好重复开箱',
  scenario: '程序点一次会打开两次宝箱，还忘了播报奖励。',
  goal: '真实点击 → 宝箱只打开一次 → 播报奖励卡。',
  minutes: [10, 15],
  hints: ['删掉多出来的那块“打开宝箱”。', '保留“当宝箱被点击”。', '最后加“播报结果”选奖励台词。'],
  allowedBlocks: CLICK_BLOCKS,
  sayChoices: [{ id: 'reward-card', text: '奖励卡：你获得了森林勇气徽章！' }],
  starterBlocks: P(onChest, openChest, openChest),
  transfer: '课堂错误实验只检查重复开箱；练习还要求真实点击与奖励播报同时成立。',
  sourceStepId: 'click-error',
  requiredClicks: 1,
  practiceGoal: {
    checks: [clickedProp('chest-main'), chestOpenedOnce(), atLeast('announce', 1, '奖励播报')],
  },
  successText: '点击一次只打开一次，并真实播出奖励卡。',
  solutions: [P(onChest, openChest, ann('reward-card'))],
  counterExamples: [
    { program: P(onChest, openChest, openChest, ann('reward-card')), failure: 'chest_reopened' },
    { program: P(onChest, openChest), failure: 'too_few_announce' },
  ],
})

const U3_L01_CREATIVE = exercise('G1-U3-L01', 'creative', {
  title: '先播报再开箱',
  scenario: '这次演出反过来：点击后先播报奖励，再打开宝箱。',
  goal: '真实点击 → 播报奖励 → 宝箱只打开一次。',
  minutes: [15, 30],
  hints: ['播报积木放在开箱前。', '只保留一块“打开宝箱”。', '第一块仍然是“当宝箱被点击”。'],
  allowedBlocks: CLICK_BLOCKS,
  sayChoices: [{ id: 'reward-card', text: '奖励卡：你获得了森林勇气徽章！' }],
  starterBlocks: P(onChest),
  transfer: '课堂创意是打开后播报；练习把播报与开箱顺序对调，仍由真实事件判定。',
  sourceStepId: 'click-creative',
  requiredClicks: 1,
  practiceGoal: {
    checks: [
      clickedProp('chest-main'),
      orderedCheck('click_ann_chest', '点击 → 播报 → 开箱', 'wrong_click_order',
        '先真实点击，再播报奖励，最后才打开宝箱。', [
          (event) => event.type === 'click',
          (event) => event.type === 'announce',
          (event) => event.type === 'chest',
        ]),
      chestOpenedOnce(),
    ],
  },
  successText: '点击后先听到奖励播报，再看到宝箱打开，且只开一次。',
  solutions: [P(onChest, ann('reward-card'), openChest)],
  counterExamples: [
    { program: P(onChest, openChest, ann('reward-card')), failure: 'wrong_click_order' },
    { program: P(onChest, openChest), failure: 'wrong_click_order' },
  ],
})

const U3_L02_BASIC = exercise('G1-U3-L02', 'basic', {
  title: '拿钥匙前先说明',
  scenario: '门卫要求在开门前，先显示一句通行说明。',
  goal: '拿起钥匙 → 显示说明字幕 → 用钥匙开门。',
  minutes: [5, 10],
  hints: ['拿钥匙在开门前面。', '字幕放在两者之间。', '顺序：拿钥匙 → 字幕 → 开门。'],
  allowedBlocks: KEY_BLOCKS,
  sayChoices: [{ id: 'key-note', text: '好消息：我们找到森林钥匙了。' }],
  starterBlocks: P(start, pickKey),
  transfer: '课堂只要求先拿钥匙再开门；练习在中间加一条真实字幕事件。',
  sourceStepId: 'key-guided',
  practiceGoal: {
    checks: [doorOpenedAfterKey(), doorOpens, atLeast('subtitle', 1, '通行说明')],
  },
  successText: '钥匙、字幕、开门按顺序真实发生。',
  solutions: [P(start, pickKey, sub('key-note'), openDoor)],
  counterExamples: [
    { program: P(start, pickKey, openDoor), failure: 'too_few_subtitle' },
    { program: P(start, openDoor, pickKey, sub('key-note')), failure: 'door_before_key' },
  ],
})

const U3_L02_ADVANCED = exercise('G1-U3-L02', 'advanced', {
  title: '修好先开门',
  scenario: '程序先开门再拿钥匙，门卫一直不放行。',
  goal: '拿钥匙 → 开门 → 播报“通行”。',
  minutes: [10, 15],
  hints: ['把拿钥匙移到开门前面。', '门打开后再播报。', '台词选“通行”。'],
  allowedBlocks: KEY_BLOCKS,
  sayChoices: [{ id: 'key-pass', text: '通行！狐狸带着钥匙进了森林。' }],
  starterBlocks: P(start, openDoor, pickKey),
  transfer: '课堂错误实验只修顺序；练习还要求真实通行播报。',
  sourceStepId: 'key-error',
  practiceGoal: {
    checks: [doorOpenedAfterKey(), doorOpens, atLeast('announce', 1, '通行播报')],
  },
  successText: '钥匙在门前拿到，门打开，并真实播出通行结果。',
  solutions: [P(start, pickKey, openDoor, ann('key-pass'))],
  counterExamples: [
    { program: P(start, openDoor, pickKey, ann('key-pass')), failure: 'door_before_key' },
    { program: P(start, pickKey, openDoor), failure: 'too_few_announce' },
  ],
})

const U3_L02_CREATIVE = exercise('G1-U3-L02', 'creative', {
  title: '通行四步',
  scenario: '给通过钥匙门的时刻排一个完整四步：拿钥匙、开门、播报、说明。',
  goal: '拿钥匙 → 开门 → 播报通行 → 字幕说明原因。',
  minutes: [15, 30],
  hints: ['钥匙必须在开门前。', '播报跟在开门后。', '字幕说明为什么能通行。'],
  allowedBlocks: KEY_BLOCKS,
  sayChoices: [
    { id: 'key-pass', text: '通行！狐狸带着钥匙进了森林。' },
    { id: 'key-note', text: '好消息：我们找到森林钥匙了。' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意只加通行播报；练习还要求字幕与四步顺序，机器只验证真实顺序。',
  sourceStepId: 'key-creative',
  practiceGoal: {
    checks: [
      doorOpenedAfterKey(),
      doorOpens,
      atLeast('announce', 1, '通行播报'),
      atLeast('subtitle', 1, '通行说明'),
      orderedCheck('key_door_announce', '钥匙 → 开门 → 播报', 'door_before_key',
        '先拿钥匙，再开门，最后播报。', [
          (event) => event.type === 'key',
          (event) => event.type === 'door',
          (event) => event.type === 'announce',
        ]),
    ],
  },
  successText: '钥匙、开门、播报与字幕四个真实事件按顺序出现。',
  solutions: [P(start, pickKey, openDoor, ann('key-pass'), sub('key-note'))],
  counterExamples: [
    { program: P(start, openDoor, pickKey, ann('key-pass'), sub('key-note')), failure: 'door_before_key' },
    { program: P(start, pickKey, openDoor, ann('key-pass')), failure: 'too_few_subtitle' },
  ],
})

const U3_L03_BASIC = exercise('G1-U3-L03', 'basic', {
  title: '往返收集三颗星',
  scenario: '这次先向右收一颗，再折回起点收第二颗，最后去最右边收第三颗。',
  goal: '三颗星星都收集一次，结束停在 x=80。',
  minutes: [5, 10],
  hints: ['起点就有一颗星星。', '先向右 40，再向左 40 回到起点。', '最后向右 80 收第三颗。'],
  allowedBlocks: STAR_BLOCKS,
  sayChoices: [],
  starterBlocks: P(start, pickStar),
  transfer: '课堂是一路向右收集；练习要求折返，仍由真实收集事件累计分数。',
  sourceStepId: 'score-guided',
  practiceGoal: {
    checks: [scoreAtLeast(3), atLeast('pickup', 3, '收集星星'), finalPosition('fox', 80, 0)],
  },
  successText: '三次真实收集让分数到 3，狐狸停在最右边。',
  solutions: [P(start, changeX(40), pickStar, changeX(-40), pickStar, changeX(80), pickStar)],
  counterExamples: [
    { program: P(start, changeX(40), pickStar, changeX(-40), pickStar), failure: 'score_not_enough' },
    { program: P(start, changeX(40), pickStar, changeX(-40), pickStar, changeX(80)), failure: 'score_not_enough' },
  ],
})

const U3_L03_ADVANCED = exercise('G1-U3-L03', 'advanced', {
  title: '补上最后一颗并播报',
  scenario: '程序只收集了两颗星星，记分板停在 2。',
  goal: '收集全部三颗星星，并播报最终分数。',
  minutes: [10, 15],
  hints: ['第三颗在最右边。', '补一次右移和收集。', '最后播报“三颗星星”。'],
  allowedBlocks: STAR_BLOCKS,
  sayChoices: [{ id: 'score-three', text: '记分板：小狐狸收集了 3 颗星星！' }],
  starterBlocks: P(start, pickStar, changeX(40), pickStar),
  transfer: '课堂错误实验只补收集；练习还要求用真实分数播报收尾。',
  sourceStepId: 'score-error',
  practiceGoal: {
    checks: [scoreAtLeast(3), atLeast('pickup', 3, '收集星星'), announcement('score-three')],
  },
  successText: '三颗星星真实收集完成，最终分数被播报。',
  solutions: [P(start, pickStar, changeX(40), pickStar, changeX(40), pickStar, ann('score-three'))],
  counterExamples: [
    { program: P(start, pickStar, changeX(40), pickStar, ann('score-three')), failure: 'score_not_enough' },
    { program: P(start, pickStar, changeX(40), pickStar, changeX(40), pickStar), failure: 'no_announcement' },
  ],
})

const U3_L03_CREATIVE = exercise('G1-U3-L03', 'creative', {
  title: '收集与说明',
  scenario: '收集三颗星星后，既要播报分数，也要用字幕说明记分规则。',
  goal: '三颗星星收集完，播报最终分数，并出现一句记分说明字幕。',
  minutes: [15, 30],
  hints: ['收集顺序由你决定。', '播报用“三颗星星”。', '字幕说明“每颗星星加 1 分”。'],
  allowedBlocks: STAR_BLOCKS,
  sayChoices: [
    { id: 'score-three', text: '记分板：小狐狸收集了 3 颗星星！' },
    { id: 'score-note', text: '记分规则：每颗星星加 1 分。' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意只要求播报；练习还要求字幕解释规则，机器只验证真实事件与分数。',
  sourceStepId: 'score-creative',
  practiceGoal: {
    checks: [scoreAtLeast(3), atLeast('pickup', 3, '收集星星'), atLeast('announce', 1, '分数播报'), atLeast('subtitle', 1, '记分说明')],
  },
  successText: '三颗星星真实收集，分数被播报，记分规则也出现在舞台上。',
  solutions: [P(start, pickStar, changeX(40), pickStar, changeX(40), pickStar, ann('score-three'), sub('score-note'))],
  counterExamples: [
    { program: P(start, pickStar, changeX(40), pickStar, changeX(40), pickStar, ann('score-three')), failure: 'too_few_subtitle' },
    { program: P(start, pickStar, changeX(40), pickStar, ann('score-three'), sub('score-note')), failure: 'score_not_enough' },
  ],
})

const U3_L04_BASIC = exercise('G1-U3-L04', 'basic', {
  title: '碰撞后播报警告',
  scenario: '狐狸朝东走，撞到石头后要立刻播报警告。',
  goal: '面向东分两段走向石头，碰撞停下后播报警告。',
  minutes: [5, 10],
  hints: ['先面向东（0°）。', '连续两段各走 20 步。', '碰撞后再播报警告。'],
  allowedBlocks: COLLISION_BLOCKS,
  sayChoices: [{ id: 'rock-warning', text: '警告：狐狸撞到石头，已经停下！' }],
  starterBlocks: P(start, setRotation(0), move(20)),
  transfer: '课堂只要求碰撞停下；练习要求在真实碰撞之后补一条警告播报。',
  sourceStepId: 'collide-guided',
  practiceGoal: {
    checks: [collisionStopped(), atLeast('collide', 1, '碰撞'), atLeast('announce', 1, '碰撞警告')],
  },
  successText: '狐狸真实撞到石头并停下，之后播报警告。',
  solutions: [P(start, setRotation(0), move(20), move(20), ann('rock-warning'))],
  counterExamples: [
    { program: P(start, setRotation(0), move(20)), failure: 'did_not_stop' },
    { program: P(start, setRotation(0), move(20), move(20)), failure: 'too_few_announce' },
  ],
})

const U3_L04_ADVANCED = exercise('G1-U3-L04', 'advanced', {
  title: '修好走偏的方向',
  scenario: '狐狸朝上走，根本没有碰到右边的石头。',
  goal: '把朝向改成东，走到石头前真实停下，并加一句碰撞字幕。',
  minutes: [10, 15],
  hints: ['石头在右边。', '把朝向改成 0°。', '碰撞后加一块显示字幕。'],
  allowedBlocks: COLLISION_BLOCKS,
  sayChoices: [{ id: 'rock-note', text: '狐狸在小径上停下，等待同伴。' }],
  starterBlocks: P(start, setRotation(90), move(20)),
  transfer: '课堂错误实验是方向走偏；练习还要求真实修正后补字幕说明。',
  sourceStepId: 'collide-error',
  practiceGoal: {
    checks: [collisionStopped(), atLeast('collide', 1, '碰撞'), atLeast('subtitle', 1, '碰撞字幕')],
  },
  successText: '朝东的真实碰撞让狐狸停下，字幕说明停下的状态。',
  solutions: [P(start, setRotation(0), move(20), move(20), sub('rock-note'))],
  counterExamples: [
    { program: P(start, setRotation(90), move(20), move(20), sub('rock-note')), failure: 'did_not_stop' },
    { program: P(start, setRotation(0), move(20), move(20)), failure: 'too_few_subtitle' },
  ],
})

const U3_L04_CREATIVE = exercise('G1-U3-L04', 'creative', {
  title: '碰撞、警告与说明',
  scenario: '给碰撞时刻排一段完整反馈：先停下，再警告，最后说明。',
  goal: '真实碰撞停下 → 播报警告 → 显示说明字幕。',
  minutes: [15, 30],
  hints: ['朝向保持东。', '两段移动都要保留。', '播报和字幕放在碰撞之后。'],
  allowedBlocks: COLLISION_BLOCKS,
  sayChoices: [
    { id: 'rock-warning', text: '警告：狐狸撞到石头，已经停下！' },
    { id: 'rock-note', text: '狐狸在小径上停下，等待同伴。' },
  ],
  starterBlocks: P(start, setRotation(0)),
  transfer: '课堂创意只要求警告；练习还要求字幕，并检查真实事件顺序。',
  sourceStepId: 'collide-creative',
  practiceGoal: {
    checks: [
      collisionStopped(),
      atLeast('announce', 1, '碰撞警告'),
      atLeast('subtitle', 1, '碰撞说明'),
      orderedCheck('collide_ann_sub', '碰撞 → 警告 → 说明', 'wrong_collision_order',
        '先真实碰到石头，再播报警告，最后显示说明字幕。', [
          (event) => event.type === 'collide',
          (event) => event.type === 'announce',
          (event) => event.type === 'subtitle',
        ]),
    ],
  },
  successText: '碰撞、警告、说明三个真实事件按顺序出现，狐狸停下。',
  solutions: [P(start, setRotation(0), move(20), move(20), ann('rock-warning'), sub('rock-note'))],
  counterExamples: [
    { program: P(start, setRotation(0), move(20), move(20), sub('rock-note'), ann('rock-warning')), failure: 'wrong_collision_order' },
    { program: P(start, setRotation(0), move(20), move(20), ann('rock-warning')), failure: 'too_few_subtitle' },
  ],
})

const U3_L05_BASIC = exercise('G1-U3-L05', 'basic', {
  title: '两次点击后播报灯光',
  scenario: '灯光按钮点两次会先变夜再回白天，最后播报切换完成。',
  goal: '真实点击两次 → 中途变成夜晚 → 回到白天 → 播报灯光完成。',
  minutes: [5, 10],
  hints: ['两个分支不能设成同一个值。', '“就”分支设白天，“否则”设夜晚。', '最后加播报。'],
  allowedBlocks: TOGGLE_BLOCKS,
  sayChoices: [{ id: 'light-done', text: '灯光切换完成：夜晚 → 白天。' }],
  starterBlocks: P(onChest, branch('scene_night', [setVar('sceneMode', 'day')], [setVar('sceneMode', 'night')]), applyMode),
  transfer: '课堂只要求点击两次回到白天；练习还要求真实播报灯光结果。',
  sourceStepId: 'toggle-guided',
  requiredClicks: 2,
  practiceGoal: {
    checks: [
      clickedProp('button-main'),
      variableIs('sceneMode', 'day'),
      finalScene('forest'),
      toggledNight,
      atLeast('announce', 1, '灯光播报'),
    ],
  },
  successText: '两次真实点击完成夜→昼切换，并播出灯光结果。',
  solutions: [P(onChest, branch('scene_night', [setVar('sceneMode', 'day')], [setVar('sceneMode', 'night')]), applyMode, ann('light-done'))],
  counterExamples: [
    { program: P(onChest, branch('scene_night', [setVar('sceneMode', 'day')], [setVar('sceneMode', 'night')]), applyMode), failure: 'too_few_announce' },
    { program: P(onChest, branch('scene_night', [setVar('sceneMode', 'night')], [setVar('sceneMode', 'night')]), applyMode, ann('light-done')), failure: 'wrong_variable' },
  ],
})

const U3_L05_ADVANCED = exercise('G1-U3-L05', 'advanced', {
  title: '修好一直黑着的灯',
  scenario: '两个分支都设成夜晚，点两次后灯光还是黑的。',
  goal: '修好分支，让第一次变夜、第二次回白天，并加一句灯光字幕。',
  minutes: [10, 15],
  hints: ['“否则”分支的值错了。', '把“否则”改成夜晚。', '最后加一块显示字幕。'],
  allowedBlocks: TOGGLE_BLOCKS,
  sayChoices: [{ id: 'light-note', text: '灯光：夜晚 → 白天。' }],
  starterBlocks: P(onChest, branch('scene_night', [setVar('sceneMode', 'night')], [setVar('sceneMode', 'night')]), applyMode),
  transfer: '课堂错误实验是两分支都白天；练习反过来让孩子修两个都夜晚的分支。',
  sourceStepId: 'toggle-error',
  requiredClicks: 2,
  practiceGoal: {
    checks: [
      clickedProp('button-main'),
      variableIs('sceneMode', 'day'),
      finalScene('forest'),
      atLeast('subtitle', 1, '灯光字幕'),
    ],
  },
  successText: '两个分支分别生效，第二次点击回到白天，灯光字幕出现。',
  solutions: [P(onChest, branch('scene_night', [setVar('sceneMode', 'day')], [setVar('sceneMode', 'night')]), applyMode, sub('light-note'))],
  counterExamples: [
    { program: P(onChest, branch('scene_night', [setVar('sceneMode', 'night')], [setVar('sceneMode', 'night')]), applyMode, sub('light-note')), failure: 'wrong_variable' },
    { program: P(onChest, branch('scene_night', [setVar('sceneMode', 'day')], [setVar('sceneMode', 'night')]), applyMode), failure: 'too_few_subtitle' },
  ],
})

const U3_L05_CREATIVE = exercise('G1-U3-L05', 'creative', {
  title: '灯光转播',
  scenario: '给灯光切换做一次完整转播：两次点击、播报结果、再说明过程。',
  goal: '点击两次完成夜→昼切换，播报结果，并显示灯光说明字幕。',
  minutes: [15, 30],
  hints: ['两个分支一个白天一个夜晚。', '播报放在最后。', '字幕说明“夜晚 → 白天”。'],
  allowedBlocks: TOGGLE_BLOCKS,
  sayChoices: [
    { id: 'light-done', text: '灯光切换完成：夜晚 → 白天。' },
    { id: 'light-note', text: '灯光：夜晚 → 白天。' },
  ],
  starterBlocks: P(onChest, branch('scene_night', [setVar('sceneMode', 'night')], [setVar('sceneMode', 'night')]), applyMode),
  transfer: '课堂创意只加字幕；练习还要求真实播报和双向切换同时成立。',
  sourceStepId: 'toggle-creative',
  requiredClicks: 2,
  practiceGoal: {
    checks: [
      clickedProp('button-main'),
      variableIs('sceneMode', 'day'),
      finalScene('forest'),
      toggledNight,
      atLeast('announce', 1, '灯光播报'),
      atLeast('subtitle', 1, '灯光说明'),
    ],
  },
  successText: '两次点击真实完成往返切换，播报与字幕都出现。',
  solutions: [P(onChest, branch('scene_night', [setVar('sceneMode', 'day')], [setVar('sceneMode', 'night')]), applyMode, ann('light-done'), sub('light-note'))],
  counterExamples: [
    { program: P(onChest, branch('scene_night', [setVar('sceneMode', 'day')], [setVar('sceneMode', 'night')]), applyMode, ann('light-done')), failure: 'too_few_subtitle' },
    { program: P(onChest, branch('scene_night', [setVar('sceneMode', 'night')], [setVar('sceneMode', 'night')]), applyMode, ann('light-done'), sub('light-note')), failure: 'wrong_variable' },
  ],
})

const U3_L06_BASIC = exercise('G1-U3-L06', 'basic', {
  title: '读者选择山坡',
  scenario: '这次读者选择去山坡，故事应该进入山洞分支并说明选择。',
  goal: '设置 choice 让条件为假，走“否则”分支进入山洞，并显示选择字幕。',
  minutes: [5, 10],
  hints: ['条件检查 choice 是不是 river。', '把变量改成 hill 就能走“否则”。', '最后加一块字幕。'],
  allowedBlocks: BRANCH_BLOCKS,
  sayChoices: [
    { id: 'river-line', text: '狐狸沿着河边走，发现了小船。' },
    { id: 'hill-line', text: '狐狸爬上山坡，看见了山洞。' },
    { id: 'choice-done', text: '读者选择了山坡路线。' },
  ],
  starterBlocks: P(start, setVar('choice', 'river'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')])),
  transfer: '课堂练习也走山坡，但只检查分支；练习还要求真实字幕说明读者的选择。',
  sourceStepId: 'branch-practice',
  practiceGoal: {
    checks: [branchTaken('choice_river', 'else'), finalScene('cave'), atLeast('subtitle', 1, '选择说明')],
  },
  successText: 'choice 不为 river 时真实走山洞分支，字幕说明选择。',
  solutions: [P(start, setVar('choice', 'hill'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')]), sub('choice-done'))],
  counterExamples: [
    { program: P(start, setVar('choice', 'river'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')]), sub('choice-done')), failure: 'branch_not_taken' },
    { program: P(start, setVar('choice', 'hill'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')])), failure: 'too_few_subtitle' },
  ],
})

const U3_L06_ADVANCED = exercise('G1-U3-L06', 'advanced', {
  title: '补上选择变量',
  scenario: '分支已经放好，却忘记设置 choice，故事永远走“否则”。',
  goal: '在判断前设置 choice=river，走进河边分支，并播报选择结果。',
  minutes: [10, 15],
  hints: ['变量要放在判断前面。', 'choice 选 river。', '分支后加一块播报。'],
  allowedBlocks: BRANCH_BLOCKS,
  sayChoices: [
    { id: 'river-line', text: '狐狸沿着河边走，发现了小船。' },
    { id: 'hill-line', text: '狐狸爬上山坡，看见了山洞。' },
    { id: 'choice-done', text: '读者选择了河边路线。' },
  ],
  starterBlocks: P(start, branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')])),
  transfer: '课堂引导也是在判断前补变量；练习还要求真实播报选择结果。',
  sourceStepId: 'branch-guided',
  practiceGoal: {
    checks: [branchTaken('choice_river', 'then'), finalScene('riverbank'), atLeast('announce', 1, '选择播报')],
  },
  successText: '变量在判断前生效，故事走河边分支，并播出选择结果。',
  solutions: [P(start, setVar('choice', 'river'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')]), ann('choice-done'))],
  counterExamples: [
    { program: P(start, branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')]), ann('choice-done')), failure: 'branch_not_taken' },
    { program: P(start, setVar('choice', 'river'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')])), failure: 'too_few_announce' },
  ],
})

const U3_L06_CREATIVE = exercise('G1-U3-L06', 'creative', {
  title: '自选分支的完整结局',
  scenario: '由你决定读者会去哪里，但故事必须真实走进一个分支，并说明选择。',
  goal: '设置 choice 走一个分支，终点与分支一致；至少一句台词、一句播报和一句字幕。',
  minutes: [15, 30],
  hints: ['先设置 choice，再判断。', '两个分支的终点不同。', '播报和字幕说出读者选了什么。'],
  allowedBlocks: BRANCH_BLOCKS,
  sayChoices: [
    { id: 'river-line', text: '狐狸沿着河边走，发现了小船。' },
    { id: 'hill-line', text: '狐狸爬上山坡，看见了山洞。' },
    { id: 'choice-done', text: '读者选择了山坡路线。' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意固定河边；练习允许孩子选择目的地，机器只验证分支、终点与说明一致。',
  sourceStepId: 'branch-creative',
  practiceGoal: {
    checks: [
      branchTaken('choice_river', 'else'),
      finalScene('cave'),
      atLeast('say', 1, '台词'),
      atLeast('announce', 1, '选择播报'),
      atLeast('subtitle', 1, '选择说明'),
    ],
  },
  successText: '故事真实走山洞分支，终点、台词、播报与字幕一致。',
  solutions: [P(start, setVar('choice', 'hill'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')]), ann('choice-done'), sub('choice-done'))],
  counterExamples: [
    { program: P(start, setVar('choice', 'river'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')]), ann('choice-done'), sub('choice-done')), failure: 'branch_not_taken' },
    { program: P(start, setVar('choice', 'hill'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')])), failure: 'too_few_announce' },
  ],
})

// ---------------------------------------------------------------------------
// G1-U4: story creation.
// ---------------------------------------------------------------------------
const U4_L01_BASIC = exercise('G1-U4-L01', 'basic', {
  title: '河边的三幕',
  scenario: '这次三幕剧的第二幕改在河边，第三幕再回到森林。',
  goal: '按“森林 → 河边 → 森林”安排三幕，每幕一句台词，最后停在森林。',
  minutes: [5, 10],
  hints: ['第一幕已经放好。', '第二幕先切到河边再说台词。', '第三幕回到森林说结尾。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'act1-line', text: '第一幕：狐狸在森林里发现了一张地图。' },
    { id: 'act2-line', text: '第二幕：树屋里传来奇怪的声音。' },
    { id: 'act3-line', text: '第三幕：狐狸回到森林，和朋友们一起出发。' },
  ],
  starterBlocks: P(start, sub('act1-line'), scene('forest'), say('act1-line')),
  transfer: '课堂第二幕在树屋；练习换到河边，三幕顺序与台词顺序仍由真实事件判断。',
  sourceStepId: 'acts-guided',
  practiceGoal: {
    checks: [threeActsCheck('forest', 'riverbank', 'forest'), linesInOrder(['act1-line', 'act2-line', 'act3-line']), atLeast('say', 3, '台词'), finalScene('forest')],
  },
  successText: '河边三幕真实出现，台词按顺序说完，最后回到森林。',
  solutions: [P(start, sub('act1-line'), scene('forest'), say('act1-line'), scene('riverbank'), say('act2-line'), scene('forest'), say('act3-line'))],
  counterExamples: [
    { program: P(start, sub('act1-line'), scene('forest'), say('act1-line'), scene('riverbank'), say('act2-line')), failure: 'incomplete_acts' },
    { program: P(start, sub('act1-line'), scene('forest'), say('act2-line'), scene('riverbank'), say('act1-line'), scene('forest'), say('act3-line')), failure: 'wrong_line_order' },
  ],
})

const U4_L01_ADVANCED = exercise('G1-U4-L01', 'advanced', {
  title: '补上第三幕',
  scenario: '三幕剧停在树屋，第三幕还没有出现。',
  goal: '补上“切到山洞 + 第三幕台词”，让三幕完整停在山洞。',
  minutes: [10, 15],
  hints: ['第二幕已经停在树屋。', '第三幕切到山洞。', '最后补第三幕台词。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'act1-line', text: '第一幕：狐狸在森林里发现了一张地图。' },
    { id: 'act2-line', text: '第二幕：树屋里传来奇怪的声音。' },
    { id: 'act3-line', text: '第三幕：狐狸回到森林，和朋友们一起出发。' },
  ],
  starterBlocks: P(start, sub('act1-line'), scene('forest'), say('act1-line'), scene('treehouse'), say('act2-line')),
  transfer: '课堂错误实验缺第三幕；练习把第三幕地点换成山洞，检查完整三幕与台词顺序。',
  sourceStepId: 'acts-error',
  practiceGoal: {
    checks: [threeActsCheck('forest', 'treehouse', 'cave'), linesInOrder(['act1-line', 'act2-line', 'act3-line']), finalScene('cave')],
  },
  successText: '三幕补全，第三幕在山洞出现，三句台词按顺序说完。',
  solutions: [P(start, sub('act1-line'), scene('forest'), say('act1-line'), scene('treehouse'), say('act2-line'), scene('cave'), say('act3-line'))],
  counterExamples: [
    { program: P(start, sub('act1-line'), scene('forest'), say('act1-line'), scene('treehouse'), say('act2-line')), failure: 'incomplete_acts' },
    { program: P(start, sub('act1-line'), scene('forest'), say('act1-line'), scene('treehouse'), say('act2-line'), scene('cave')), failure: 'wrong_line_order' },
  ],
})

const U4_L01_CREATIVE = exercise('G1-U4-L01', 'creative', {
  title: '三幕加两行字幕',
  scenario: '给三幕剧配上两张分镜字幕，并在结尾播报演出完成。',
  goal: '森林 → 树屋 → 河边三幕完整，至少两句字幕和一次结束播报。',
  minutes: [15, 30],
  hints: ['每一幕先写字幕再换景。', '第三幕在河边。', '最后播报“三幕演出完成”。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'act1-line', text: '第一幕：狐狸在森林里发现了一张地图。' },
    { id: 'act2-line', text: '第二幕：树屋里传来奇怪的声音。' },
    { id: 'act3-line', text: '第三幕：狐狸回到森林，和朋友们一起出发。' },
    { id: 'acts-done', text: '三幕演出完成！' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意只要求结束播报；练习还要求两张字幕与三幕台词同时真实出现。',
  sourceStepId: 'acts-creative',
  practiceGoal: {
    checks: [
      threeActsCheck('forest', 'treehouse', 'riverbank'),
      linesInOrder(['act1-line', 'act2-line', 'act3-line']),
      atLeast('subtitle', 2, '分镜字幕'),
      announcement('acts-done'),
      finalScene('riverbank'),
    ],
  },
  successText: '三幕、三句台词、两张字幕和结束播报都真实出现。',
  solutions: [
    P(start, sub('act1-line'), scene('forest'), say('act1-line'), sub('act2-line'), scene('treehouse'), say('act2-line'), sub('act3-line'), scene('riverbank'), say('act3-line'), ann('acts-done')),
  ],
  counterExamples: [
    { program: P(start, sub('act1-line'), scene('forest'), say('act1-line'), scene('treehouse'), say('act2-line'), scene('riverbank'), say('act3-line'), ann('acts-done')), failure: 'too_few_subtitle' },
    { program: P(start, sub('act1-line'), scene('forest'), say('act1-line'), sub('act2-line'), scene('treehouse'), say('act2-line'), sub('act3-line'), scene('riverbank'), say('act3-line')), failure: 'no_announcement' },
  ],
})

const U4_L02_BASIC = exercise('G1-U4-L02', 'basic', {
  title: '两张分镜',
  scenario: '分镜师先写两张草图：森林和树屋，字幕要出现在换景之前。',
  goal: '两场都有字幕，字幕在换景之前出现，最后停在树屋。',
  minutes: [5, 10],
  hints: ['第一场先写字幕再切森林。', '第二场也先写字幕。', '最后切到树屋。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'sketch-1', text: '分镜一：森林，狐狸发现地图。' },
    { id: 'sketch-2', text: '分镜二：树屋，神秘声音传来。' },
  ],
  starterBlocks: P(start, sub('sketch-1'), scene('forest')),
  transfer: '课堂是三张分镜；练习缩成两张，检查字幕与换景的真实先后。',
  sourceStepId: 'storyboard-guided',
  practiceGoal: {
    checks: [
      scenesInOrder(['forest', 'treehouse']),
      subtitleBeforeScene('forest'),
      subtitleBeforeScene('treehouse'),
      atLeast('subtitle', 2, '分镜字幕'),
      finalScene('treehouse'),
    ],
  },
  successText: '两张分镜的字幕都在换景前出现，故事停在树屋。',
  solutions: [P(start, sub('sketch-1'), scene('forest'), sub('sketch-2'), scene('treehouse'))],
  counterExamples: [
    { program: P(start, scene('forest'), scene('treehouse'), sub('sketch-1'), sub('sketch-2')), failure: 'caption_after_scene' },
    { program: P(start, scene('forest'), sub('sketch-1'), sub('sketch-2'), scene('treehouse')), failure: 'caption_after_scene' },
  ],
})

const U4_L02_ADVANCED = exercise('G1-U4-L02', 'advanced', {
  title: '修好第二张草图',
  scenario: '第二张草图写晚了：背景已经换了，字幕才出现。',
  goal: '三场分镜的字幕都在换景前出现，最后停在山洞。',
  minutes: [10, 15],
  hints: ['第二场字幕要移到换景前面。', '第三场也要先写字幕。', '最后切到山洞。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'sketch-1', text: '分镜一：森林，狐狸发现地图。' },
    { id: 'sketch-2', text: '分镜二：树屋，神秘声音传来。' },
    { id: 'sketch-3', text: '分镜三：河边，朋友们集合。' },
    { id: 'sketch-4', text: '分镜四：山洞，终点揭晓。' },
  ],
  starterBlocks: P(start, sub('sketch-1'), scene('forest'), scene('treehouse'), sub('sketch-2')),
  transfer: '课堂错误实验是第二场背景选错；练习让孩子修字幕晚到的顺序问题，并补第三场。',
  sourceStepId: 'storyboard-error',
  practiceGoal: {
    checks: [
      scenesInOrder(['forest', 'treehouse', 'cave']),
      subtitleBeforeScene('treehouse'),
      subtitleBeforeScene('cave'),
      atLeast('subtitle', 3, '分镜字幕'),
      finalScene('cave'),
    ],
  },
  successText: '三张分镜的字幕都在换景前出现，最后停在山洞。',
  solutions: [P(start, sub('sketch-1'), scene('forest'), sub('sketch-2'), scene('treehouse'), sub('sketch-4'), scene('cave'))],
  counterExamples: [
    { program: P(start, scene('forest'), scene('treehouse'), scene('cave'), sub('sketch-1'), sub('sketch-2'), sub('sketch-4')), failure: 'caption_after_scene' },
    { program: P(start, sub('sketch-1'), scene('forest'), sub('sketch-2'), scene('treehouse'), sub('sketch-4')), failure: 'wrong_scene_order' },
  ],
})

const U4_L02_CREATIVE = exercise('G1-U4-L02', 'creative', {
  title: '四场分镜转播',
  scenario: '给四场分镜配字幕，并播报分镜完成。',
  goal: '森林 → 树屋 → 河边 → 山洞四场都有前置字幕，最后播报完成。',
  minutes: [15, 30],
  hints: ['每一场先写字幕。', '四场顺序固定。', '最后播报“分镜完成”。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'sketch-1', text: '分镜一：森林，狐狸发现地图。' },
    { id: 'sketch-2', text: '分镜二：树屋，神秘声音传来。' },
    { id: 'sketch-3', text: '分镜三：河边，朋友们集合。' },
    { id: 'sketch-4', text: '分镜四：山洞，终点揭晓。' },
    { id: 'storyboard-done', text: '分镜完成！' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意只有三张分镜；练习扩展到四场并要求结束播报。',
  sourceStepId: 'storyboard-creative',
  practiceGoal: {
    checks: [
      scenesInOrder(['forest', 'treehouse', 'riverbank', 'cave']),
      subtitleBeforeScene('forest'),
      subtitleBeforeScene('treehouse'),
      subtitleBeforeScene('riverbank'),
      subtitleBeforeScene('cave'),
      announcement('storyboard-done'),
    ],
  },
  successText: '四张分镜的字幕与换景顺序真实成立，并播出分镜完成。',
  solutions: [
    P(start, sub('sketch-1'), scene('forest'), sub('sketch-2'), scene('treehouse'), sub('sketch-3'), scene('riverbank'), sub('sketch-4'), scene('cave'), ann('storyboard-done')),
  ],
  counterExamples: [
    { program: P(start, scene('forest'), scene('treehouse'), scene('riverbank'), scene('cave'), sub('sketch-1'), sub('sketch-2'), sub('sketch-3'), ann('storyboard-done')), failure: 'caption_after_scene' },
    { program: P(start, sub('sketch-1'), scene('forest'), sub('sketch-2'), scene('treehouse'), sub('sketch-3'), scene('riverbank'), sub('sketch-4'), scene('cave')), failure: 'no_announcement' },
  ],
})

const U4_L03_BASIC = exercise('G1-U4-L03', 'basic', {
  title: '兔子开场，小鸟收尾',
  scenario: '导演把开场交给兔子，发展交给狐狸，结尾交给小鸟。',
  goal: '兔子先说，狐狸再说，最后小鸟说；三句都由不同角色真实说出。',
  minutes: [5, 10],
  hints: ['先切换到兔子。', '每次换角色后再放台词。', '顺序是兔子 → 狐狸 → 小鸟。'],
  allowedBlocks: ACTOR_BLOCKS,
  sayChoices: [
    { id: 'fox-intro', text: '狐狸：我来打开故事的大门。' },
    { id: 'rabbit-task', text: '兔子：我负责带大家穿过树屋。' },
    { id: 'bird-task', text: '小鸟：我飞到河边看看路。' },
  ],
  starterBlocks: P(start, sw, say('rabbit-task')),
  transfer: '课堂是狐狸开场；练习把开场交给兔子，角色顺序完全重排。',
  sourceStepId: 'role-guided',
  practiceGoal: {
    checks: [
      orderedCheck('role_rabbit_fox_bird', '兔子 → 狐狸 → 小鸟', 'wrong_role_order',
        '三句台词要按兔子、狐狸、小鸟的顺序分别说出。', [
          saidBy('rabbit'),
          saidBy('fox'),
          saidBy('bird'),
        ]),
      atLeast('say', 3, '台词'),
    ],
  },
  successText: '三句台词按兔子、狐狸、小鸟的顺序真实出现。',
  solutions: [P(start, sw, say('rabbit-task'), sw, sw, say('fox-intro'), sw, sw, say('bird-task'))],
  counterExamples: [
    { program: P(start, say('fox-intro'), sw, say('rabbit-task'), sw, say('bird-task')), failure: 'wrong_role_order' },
    { program: P(start, sw, say('rabbit-task'), sw, sw, say('fox-intro')), failure: 'wrong_role_order' },
  ],
})

const U4_L03_ADVANCED = exercise('G1-U4-L03', 'advanced', {
  title: '修好全由狐狸说的台词',
  scenario: '程序没有换角色，三句台词都由狐狸说出。',
  goal: '按兔子 → 小鸟 → 狐狸的顺序，让三位角色各说一句。',
  minutes: [10, 15],
  hints: ['每说一句后换角色。', '顺序改成兔子、小鸟、狐狸。', '三次切换都要真实发生。'],
  allowedBlocks: ACTOR_BLOCKS,
  sayChoices: [
    { id: 'fox-intro', text: '狐狸：我来打开故事的大门。' },
    { id: 'rabbit-task', text: '兔子：我负责带大家穿过树屋。' },
    { id: 'bird-task', text: '小鸟：我飞到河边看看路。' },
  ],
  starterBlocks: P(start, say('fox-intro'), sw, say('rabbit-task'), sw, say('bird-task')),
  transfer: '课堂错误实验缺换角色；练习要求完全不同的角色顺序，而不是照抄课堂答案。',
  sourceStepId: 'role-error',
  practiceGoal: {
    checks: [
      orderedCheck('role_rabbit_bird_fox', '兔子 → 小鸟 → 狐狸', 'wrong_role_order',
        '三句台词要按兔子、小鸟、狐狸的顺序分别说出。', [
          saidBy('rabbit'),
          saidBy('bird'),
          saidBy('fox'),
        ]),
      atLeast('say', 3, '台词'),
    ],
  },
  successText: '兔子、小鸟、狐狸按顺序各说一句。',
  solutions: [P(start, sw, say('rabbit-task'), sw, say('bird-task'), sw, say('fox-intro'))],
  counterExamples: [
    { program: P(start, say('fox-intro'), sw, say('rabbit-task'), sw, say('bird-task')), failure: 'wrong_role_order' },
    { program: P(start, sw, say('rabbit-task'), sw, say('bird-task')), failure: 'wrong_role_order' },
  ],
})

const U4_L03_CREATIVE = exercise('G1-U4-L03', 'creative', {
  title: '三句台词加角色表',
  scenario: '三位角色都分到台词，再加一张角色表字幕说明分工。',
  goal: '狐狸、兔子、小鸟按顺序至少各说一句（共四句），并出现角色表字幕。',
  minutes: [15, 30],
  hints: ['先让三位角色各说一句。', '第四句可以再由狐狸说。', '最后加“角色表”字幕。'],
  allowedBlocks: ACTOR_BLOCKS,
  sayChoices: [
    { id: 'fox-intro', text: '狐狸：我来打开故事的大门。' },
    { id: 'rabbit-task', text: '兔子：我负责带大家穿过树屋。' },
    { id: 'bird-task', text: '小鸟：我飞到河边看看路。' },
    { id: 'role-list', text: '角色表：狐狸开场，兔子带路，小鸟探路。' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意只加角色表；练习还要求第四句台词与四人次真实开口。',
  sourceStepId: 'role-creative',
  practiceGoal: {
    checks: [
      orderedCheck('role_fox_rabbit_bird', '狐狸 → 兔子 → 小鸟', 'wrong_role_order',
        '先按狐狸、兔子、小鸟的顺序各说一句。', [
          saidBy('fox'),
          saidBy('rabbit'),
          saidBy('bird'),
        ]),
      atLeast('say', 4, '台词'),
      atLeast('subtitle', 1, '角色表'),
    ],
  },
  successText: '三位角色按顺序开口，第四句也真实出现，角色表显示。',
  solutions: [P(start, say('fox-intro'), sw, say('rabbit-task'), sw, say('bird-task'), sw, say('fox-intro'), sub('role-list'))],
  counterExamples: [
    { program: P(start, say('fox-intro'), sw, say('rabbit-task'), sw, say('bird-task'), sw, say('fox-intro')), failure: 'too_few_subtitle' },
    { program: P(start, sw, say('rabbit-task'), sw, say('bird-task'), sw, say('fox-intro'), sub('role-list')), failure: 'wrong_role_order' },
  ],
})

const U4_L04_BASIC = exercise('G1-U4-L04', 'basic', {
  title: '先字幕，再登场',
  scenario: '兔子登场前要先显示片头字幕，退场后再播报已修复。',
  goal: '片头字幕 → 兔子左进 → 说话 → 右出 → 播报修复完成。',
  minutes: [5, 10],
  hints: ['字幕必须最先出现。', '上场在说话前。', '播报放在退场后。'],
  allowedBlocks: DIALOGUE_BLOCKS,
  sayChoices: [
    { id: 'rabbit-hello', text: '兔子：大家好，我是森林剧场的演员。' },
    { id: 'opening-caption', text: '第一场：兔子登场。' },
    { id: 'dialogue-fixed', text: '对白顺序已修复！' },
  ],
  starterBlocks: P(start, sub('opening-caption')),
  transfer: '课堂只要求字幕→上场→说话→退场；练习还要求退场后真实播报修复结果。',
  sourceStepId: 'order-guided',
  practiceGoal: {
    checks: [subtitleBeforeFirstSay(), enterBeforeSayBeforeExit('rabbit', 'left', 'right'), atLeast('announce', 1, '修复播报')],
  },
  successText: '字幕、登场、台词、退场、播报按真实顺序出现。',
  solutions: [P(start, sub('opening-caption'), enter('left'), say('rabbit-hello'), exitBlock('right'), ann('dialogue-fixed'))],
  counterExamples: [
    { program: P(start, enter('left'), say('rabbit-hello'), exitBlock('right'), ann('dialogue-fixed')), failure: 'subtitle_after_dialogue' },
    { program: P(start, sub('opening-caption'), say('rabbit-hello'), enter('left'), exitBlock('right'), ann('dialogue-fixed')), failure: 'wrong_enter_exit_order' },
  ],
})

const U4_L04_ADVANCED = exercise('G1-U4-L04', 'advanced', {
  title: '修好先说话再登场',
  scenario: '兔子还没上场就说话了，片头字幕也丢了。',
  goal: '字幕 → 兔子从右边上场 → 说话 → 从左边退场 → 播报修复。',
  minutes: [10, 15],
  hints: ['把上场移到说话前面。', '这次从右边上场。', '最后补字幕与播报。'],
  allowedBlocks: DIALOGUE_BLOCKS,
  sayChoices: [
    { id: 'rabbit-hello', text: '兔子：大家好，我是森林剧场的演员。' },
    { id: 'opening-caption', text: '第一场：兔子登场。' },
    { id: 'dialogue-fixed', text: '对白顺序已修复！' },
  ],
  starterBlocks: P(start, say('rabbit-hello'), enter('left'), exitBlock('right')),
  transfer: '课堂错误实验是左进右出；练习换成右进左出，并补字幕与播报。',
  sourceStepId: 'order-error',
  practiceGoal: {
    checks: [subtitleBeforeFirstSay(), enterBeforeSayBeforeExit('rabbit', 'right', 'left'), atLeast('announce', 1, '修复播报')],
  },
  successText: '修复后的登场顺序与方向都真实成立，字幕和播报齐全。',
  solutions: [P(start, sub('opening-caption'), enter('right'), say('rabbit-hello'), exitBlock('left'), ann('dialogue-fixed'))],
  counterExamples: [
    { program: P(start, sub('opening-caption'), enter('left'), say('rabbit-hello'), exitBlock('right'), ann('dialogue-fixed')), failure: 'wrong_enter_exit_order' },
    { program: P(start, enter('right'), say('rabbit-hello'), exitBlock('left'), ann('dialogue-fixed')), failure: 'subtitle_after_dialogue' },
  ],
})

const U4_L04_CREATIVE = exercise('G1-U4-L04', 'creative', {
  title: '完整登场转播',
  scenario: '给兔子的一次登场做完整转播：两张字幕、完整动作和播报。',
  goal: '字幕 → 上场 → 说话 → 退场 → 说明 → 播报，六步都要真实出现。',
  minutes: [15, 30],
  hints: ['片头字幕在最前。', '说完再退场。', '最后加说明字幕和播报。'],
  allowedBlocks: DIALOGUE_BLOCKS,
  sayChoices: [
    { id: 'rabbit-hello', text: '兔子：大家好，我是森林剧场的演员。' },
    { id: 'opening-caption', text: '第一场：兔子登场。' },
    { id: 'dialogue-fixed', text: '对白顺序已修复！' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意只加播报；练习还要求第二张字幕与完整事件顺序。',
  sourceStepId: 'order-creative',
  practiceGoal: {
    checks: [
      enterBeforeSayBeforeExit('rabbit', 'left', 'right'),
      subtitleBeforeFirstSay(),
      atLeast('subtitle', 2, '字幕'),
      atLeast('announce', 1, '修复播报'),
      orderedCheck('sub_enter_say_exit_ann', '字幕 → 上场 → 说话 → 退场 → 播报', 'wrong_scene_order',
        '按“字幕、上场、说话、退场、播报”的真实顺序完成。', [
          (event) => event.type === 'subtitle',
          (event) => event.type === 'enter',
          (event) => event.type === 'say',
          (event) => event.type === 'exit',
          (event) => event.type === 'announce',
        ]),
    ],
  },
  successText: '两次字幕、完整登场与播报按真实顺序出现。',
  solutions: [
    P(start, sub('opening-caption'), enter('left'), say('rabbit-hello'), exitBlock('right'), sub('dialogue-fixed'), ann('dialogue-fixed')),
  ],
  counterExamples: [
    { program: P(start, sub('opening-caption'), enter('left'), say('rabbit-hello'), exitBlock('right'), ann('dialogue-fixed')), failure: 'too_few_subtitle' },
    { program: P(start, sub('opening-caption'), say('rabbit-hello'), enter('left'), exitBlock('right'), sub('dialogue-fixed'), ann('dialogue-fixed')), failure: 'wrong_enter_exit_order' },
  ],
})

const U4_L05_BASIC = exercise('G1-U4-L05', 'basic', {
  title: '先出发，再公布结果',
  scenario: '试玩开始要先播报出发，兔子跑完并等待后才公布结果。',
  goal: '出发播报 → 跑 40 步 → 等 500 毫秒 → 结果播报。',
  minutes: [5, 10],
  hints: ['出发播报放在第一段跑前面。', '等待保留在移动之后。', '结果最后才播报。'],
  allowedBlocks: RACE_BLOCKS,
  sayChoices: [
    { id: 'playtest-start', text: '试玩开始：兔子准备出发！' },
    { id: 'playtest-result', text: '试玩结果：兔子到达终点。' },
  ],
  starterBlocks: P(start, move(40)),
  transfer: '课堂只要求结果晚于移动；练习还要求出发播报先于移动，检查完整试玩流程。',
  sourceStepId: 'playtest-guided',
  practiceGoal: {
    checks: [
      announcementBeforeFirstMove('playtest-start'),
      announcementAfterLastMove('playtest-result'),
      waitedAtLeast(500),
      reachedAtLeastX('rabbit', 40),
    ],
  },
  successText: '出发、移动、等待、结果按真实顺序出现。',
  solutions: [P(start, ann('playtest-start'), move(40), wait(500), ann('playtest-result'))],
  counterExamples: [
    { program: P(start, move(40), wait(500), ann('playtest-result')), failure: 'start_announcement_missing' },
    { program: P(start, ann('playtest-start'), ann('playtest-result'), move(40), wait(500)), failure: 'result_before_finish' },
  ],
})

const U4_L05_ADVANCED = exercise('G1-U4-L05', 'advanced', {
  title: '修好提前公布的结果',
  scenario: '试玩一开始就公布了结果，兔子还没跑。',
  goal: '出发播报 → 跑 40 步 → 等待 → 结果播报 → 试玩记录字幕。',
  minutes: [10, 15],
  hints: ['结果播报移到最末尾。', '出发播报放到移动前。', '最后补一句试玩记录字幕。'],
  allowedBlocks: RACE_BLOCKS,
  sayChoices: [
    { id: 'playtest-start', text: '试玩开始：兔子准备出发！' },
    { id: 'playtest-result', text: '试玩结果：兔子到达终点。' },
    { id: 'friend-note', text: '朋友试玩记录：结果要等兔子到达后再公布。' },
  ],
  starterBlocks: P(start, ann('playtest-result'), move(40), wait(500)),
  transfer: '课堂错误实验把结果放在第一块；练习还要求出发播报与试玩记录字幕。',
  sourceStepId: 'playtest-error',
  practiceGoal: {
    checks: [
      announcementBeforeFirstMove('playtest-start'),
      announcementAfterLastMove('playtest-result'),
      waitedAtLeast(500),
      reachedAtLeastX('rabbit', 40),
      atLeast('subtitle', 1, '试玩记录'),
    ],
  },
  successText: '修正后的试玩流程真实走完，结果与记录字幕都出现。',
  solutions: [P(start, ann('playtest-start'), move(40), wait(500), ann('playtest-result'), sub('friend-note'))],
  counterExamples: [
    { program: P(start, ann('playtest-result'), move(40), wait(500), sub('friend-note')), failure: 'start_announcement_missing' },
    { program: P(start, ann('playtest-start'), move(40), wait(500), ann('playtest-result')), failure: 'too_few_subtitle' },
  ],
})

const U4_L05_CREATIVE = exercise('G1-U4-L05', 'creative', {
  title: '两秒试玩记录',
  scenario: '试玩要跑满 60 步并等满两秒，最后写下记录字幕。',
  goal: '出发播报 → 移动 60 步 → 至少等 2 秒 → 结果播报 → 试玩记录字幕。',
  minutes: [15, 30],
  hints: ['等待调到 2000 毫秒。', '两段移动加起来 60 步。', '记录字幕选“朋友试玩记录”。'],
  allowedBlocks: RACE_BLOCKS,
  sayChoices: [
    { id: 'playtest-start', text: '试玩开始：兔子准备出发！' },
    { id: 'playtest-result', text: '试玩结果：兔子到达终点。' },
    { id: 'friend-note', text: '朋友试玩记录：结果要等兔子到达后再公布。' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意只加记录字幕；练习把计时延长到 2 秒并把终点移到 60 步。',
  sourceStepId: 'playtest-creative',
  practiceGoal: {
    checks: [
      announcementBeforeFirstMove('playtest-start'),
      announcementAfterLastMove('playtest-result'),
      waitedAtLeast(2000),
      reachedAtLeastX('rabbit', 60),
      atLeast('subtitle', 1, '试玩记录'),
    ],
  },
  successText: '两秒计时与 60 步终点真实成立，结果和记录字幕都出现。',
  solutions: [P(start, ann('playtest-start'), move(40), wait(2000), move(20), sub('friend-note'), ann('playtest-result'))],
  counterExamples: [
    { program: P(start, ann('playtest-start'), move(40), wait(500), move(20), sub('friend-note'), ann('playtest-result')), failure: 'wait_not_long_enough' },
    { program: P(start, ann('playtest-start'), move(40), wait(2000), sub('friend-note'), ann('playtest-result')), failure: 'not_at_finish' },
  ],
})

const U4_L06_BASIC = exercise('G1-U4-L06', 'basic', {
  title: '首映加导演的话',
  scenario: '首映需要片头字幕、三幕、两位演员和导演说明。',
  goal: '三幕完整（森林 → 树屋 → 河边），两位演员开口，至少两张字幕。',
  minutes: [5, 10],
  hints: ['片头字幕放在最前。', '第三幕切到河边。', '最后加“导演的话”字幕。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'title-card', text: '森林剧场首映：地图与树屋。' },
    { id: 'premiere-act1', text: '狐狸：首映开始，我们去找地图。' },
    { id: 'premiere-act2', text: '兔子：树屋里有新的线索。' },
    { id: 'premiere-final', text: '首映完成！谢谢观看。' },
    { id: 'director-note', text: '导演的话：我们把结尾放在河边，让故事回到朋友身边。' },
  ],
  starterBlocks: P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2')),
  transfer: '课堂首映已有完整流程；练习要求补足三幕、结尾播报和导演说明。',
  sourceStepId: 'premiere-guided',
  practiceGoal: {
    checks: [
      threeActsCheck('forest', 'treehouse', 'riverbank'),
      fourPartStory('forest', 'treehouse'),
      finalScene('riverbank'),
      subtitleBeforeFirstSay(),
      atLeast('subtitle', 2, '首映字幕'),
    ],
  },
  successText: '三幕、两位演员、首映结束与导演说明都真实出现。',
  solutions: [P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2'), scene('treehouse'), scene('riverbank'), ann('premiere-final'), sub('director-note'))],
  counterExamples: [
    { program: P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2'), scene('treehouse'), ann('premiere-final'), sub('director-note')), failure: 'incomplete_acts' },
    { program: P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2'), scene('treehouse'), scene('riverbank'), ann('premiere-final')), failure: 'too_few_subtitle' },
  ],
})

const U4_L06_ADVANCED = exercise('G1-U4-L06', 'advanced', {
  title: '补上河边结尾',
  scenario: '首映停在树屋，河边结尾和结束播报还没有出现。',
  goal: '切到河边，播报“首映完成”，让三幕首映完整收尾。',
  minutes: [10, 15],
  hints: ['第三幕在河边。', '先切场景再播报。', '片头字幕保持不变。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'title-card', text: '森林剧场首映：地图与树屋。' },
    { id: 'premiere-act1', text: '狐狸：首映开始，我们去找地图。' },
    { id: 'premiere-act2', text: '兔子：树屋里有新的线索。' },
    { id: 'premiere-final', text: '首映完成！谢谢观看。' },
    { id: 'director-note', text: '导演的话：我们把结尾放在河边，让故事回到朋友身边。' },
  ],
  starterBlocks: P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2'), scene('treehouse')),
  transfer: '课堂错误实验缺第三幕；练习要求在补齐河边结尾的同时真实播报首映完成。',
  sourceStepId: 'premiere-error',
  practiceGoal: {
    checks: [
      threeActsCheck('forest', 'treehouse', 'riverbank'),
      fourPartStory('forest', 'treehouse'),
      finalScene('riverbank'),
      subtitleBeforeFirstSay(),
      atLeast('announce', 1, '结束播报'),
    ],
  },
  successText: '三幕补齐到河边，首映完成播报真实出现。',
  solutions: [P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2'), scene('treehouse'), scene('riverbank'), ann('premiere-final'))],
  counterExamples: [
    { program: P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2'), scene('treehouse'), ann('premiere-final')), failure: 'incomplete_acts' },
    { program: P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2'), scene('treehouse'), scene('riverbank')), failure: 'incomplete_story' },
  ],
})

const U4_L06_CREATIVE = exercise('G1-U4-L06', 'creative', {
  title: '三张字幕的首映',
  scenario: '给三幕首映配三张字幕，并真实播报首映完成。',
  goal: '三幕完整、两位演员开口、至少三张字幕和一次结束播报。',
  minutes: [15, 30],
  hints: ['片头、第二幕前、导演的话都可以做字幕。', '两位演员用“换角色”分开。', '最后播报首映完成。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'title-card', text: '森林剧场首映：地图与树屋。' },
    { id: 'premiere-act1', text: '狐狸：首映开始，我们去找地图。' },
    { id: 'premiere-act2', text: '兔子：树屋里有新的线索。' },
    { id: 'premiere-final', text: '首映完成！谢谢观看。' },
    { id: 'director-note', text: '导演的话：我们把结尾放在河边，让故事回到朋友身边。' },
  ],
  starterBlocks: P(start),
  transfer: '课堂创意只加一张导演字幕；练习要求三张字幕与结束播报，机器只验证真实事件。',
  sourceStepId: 'premiere-creative',
  practiceGoal: {
    checks: [
      threeActsCheck('forest', 'treehouse', 'riverbank'),
      fourPartStory('forest', 'treehouse'),
      finalScene('riverbank'),
      atLeast('subtitle', 3, '首映字幕'),
      atLeast('announce', 1, '结束播报'),
    ],
  },
  successText: '三幕、两位演员、三张字幕和结束播报全部真实出现。',
  solutions: [
    P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sub('premiere-act2'), sw, say('premiere-act2'), scene('treehouse'), sub('director-note'), scene('riverbank'), ann('premiere-final')),
  ],
  counterExamples: [
    { program: P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sub('premiere-act2'), sw, say('premiere-act2'), scene('treehouse'), scene('riverbank'), ann('premiere-final')), failure: 'too_few_subtitle' },
    { program: P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sub('premiere-act2'), sw, say('premiere-act2'), scene('treehouse'), sub('director-note'), scene('riverbank')), failure: 'incomplete_story' },
  ],
})

// ---------------------------------------------------------------------------
// Unit projects: one real story exercise per unit, saved as a portfolio work.
// ---------------------------------------------------------------------------
type ProjectExerciseSpec = ExerciseSpec & { sourceLessonId: string }

function projectExercise(unitId: string, spec: ProjectExerciseSpec): StoryPracticeExercise {
  return {
    id: `${unitId}/project`,
    lessonId: unitId,
    unitId,
    track: 'G1',
    kind: 'creative',
    engine: 'story',
    ...spec,
  }
}

function storyProject(
  unitId: string,
  meta: Omit<UnitPracticeProject, 'id' | 'unitId' | 'track' | 'engine' | 'storyExercise' | 'allowedBlocks'>,
  storyExercise: StoryPracticeExercise,
): UnitPracticeProject {
  return {
    id: `${unitId}/project`,
    unitId,
    track: 'G1',
    engine: 'story',
    allowedBlocks: storyExercise.allowedBlocks,
    ...meta,
    storyExercise,
  }
}

const U1_PROJECT = storyProject('G1-U1', {
  title: '森林剧场综合演出',
  theme: '把开场、相遇、冲突和结局连成一场完整演出，地点由你安排，字幕和结局播报要真实出现。',
  knowledge: ['开场与相遇', '切换角色', '换景与结局', '字幕与播报'],
  goals: ['狐狸先开场，兔子再相遇', '冲突发生在河边', '至少三句台词、一张字幕和一次结局播报（播“他们一起迎来了森林的夜晚。”）'],
  suggestions: [
    '先用“开始”接开场台词，再用“换角色”让兔子相遇。',
    '相遇之后切到河边，让冲突真的发生。',
    '最后用“播报结果”播“他们一起迎来了森林的夜晚。”，再加一张演出字幕。',
  ],
  objectiveAcceptance: ['真实运行出现四部分结构', '故事停在河边', '字幕与结局播报（“他们一起迎来了森林的夜晚。”）各至少一次'],
  creativeExtensions: ['换一个结局台词', '加第二张字幕介绍演员', '把结局改成两个版本'],
  showcase: '保存后出现在“我的作品”里，可以重新打开继续改。',
  starterBlocks: P(start),
}, projectExercise('G1-U1', {
  title: '森林剧场综合演出',
  scenario: '把本单元的开场、相遇、换景和结局组合成一场完整演出。',
  goal: '开场 → 相遇 → 河边冲突 → 结局，四部分都要真实运行出来。',
  minutes: [20, 40],
  hints: ['先让狐狸开场，再切换角色让兔子相遇。', '相遇之后切到河边。', '最后用“播报结果”播“他们一起迎来了森林的夜晚。”，再加一张演出字幕。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'fox-open', text: '欢迎来到森林剧场！' },
    { id: 'rabbit-meet', text: '狐狸，我终于找到你了！' },
    { id: 'end-happy', text: '他们一起迎来了森林的夜晚。' },
    { id: 'finale-caption', text: '演出字幕：完整故事，河边结尾。' },
  ],
  starterBlocks: P(start),
  transfer: '单元项目把本单元的故事结构组合起来，不止复述某一课的任务。',
  sourceLessonId: 'G1-U1-L06',
  sourceStepId: 'story-creative',
  successText: '四部分结构、河边结尾、字幕和结局播报都真实出现。',
  practiceGoal: {
    checks: [fourPartStory('forest', 'riverbank'), finalScene('riverbank'), atLeast('say', 3, '台词'), atLeast('subtitle', 1, '演出字幕'), {
      // OPS-069：失败提示只给孩子看中文台词，不露内部枚举 id；判定（id / failure / test）原样不动。
      ...announcement('end-happy'),
      label: '播报“他们一起迎来了森林的夜晚。”',
      detail: '结尾要真的播报“他们一起迎来了森林的夜晚。”。',
    }],
  },
  solutions: [
    P(start, sub('finale-caption'), say('fox-open'), sw, say('rabbit-meet'), scene('riverbank'), say('end-happy'), ann('end-happy')),
  ],
  counterExamples: [
    { program: P(start, say('fox-open'), sw, say('rabbit-meet'), scene('riverbank')), failure: 'incomplete_story' },
  ],
}))

const U2_PROJECT = storyProject('G1-U2', {
  title: '森林邮差路线设计',
  theme: '给邮差设计一条三段路线，经过两个检查点后把包裹送到终点，并用字幕说明路线。',
  knowledge: ['坐标与位移', '按顺序经过检查点', '终点判定', '路线字幕'],
  goals: ['向右、向上、再向右走三段', '真实经过两个检查点', '停在终点并显示路线字幕'],
  suggestions: [
    '把路线拆成“向右 60、向上 40、向右 40”三段。',
    '每一段用一块“x 增加 / y 增加”表达。',
    '到达后加一张字幕说明包裹已送达。',
  ],
  objectiveAcceptance: ['真实经过 (60,0) 与 (60,40)', '最后停在 (100,40)', '出现路线字幕'],
  creativeExtensions: ['改一条经过更多检查点的路线', '加第二张字幕说明收件人', '给邮差设计返程路线'],
  showcase: '保存后出现在“我的作品”里，可以重新打开继续改。',
  starterBlocks: P(start),
}, projectExercise('G1-U2', {
  title: '森林邮差路线设计',
  scenario: '设计一条三段路线，经过两个检查点后把包裹送到终点。',
  goal: '向右 60 → 向上 40 → 向右 40，到达 (100,40) 并显示路线字幕。',
  minutes: [20, 40],
  hints: ['第一段是 x 增加 60。', '第二段是 y 增加 40。', '最后一段还是 x 增加 40，再加字幕。'],
  allowedBlocks: COORD_BLOCKS,
  sayChoices: [{ id: 'parcel-caption', text: '邮差经过两个检查点，成功送达包裹。' }],
  starterBlocks: P(start),
  transfer: '单元项目组合坐标、检查点和字幕，不是课堂路线题的重复。',
  sourceLessonId: 'G1-U2-L03',
  sourceStepId: 'route-creative',
  successText: '路线真实经过两个检查点，停在终点并出现路线字幕。',
  practiceGoal: {
    checks: [passesPoints('fox', [[60, 0], [60, 40], [100, 40]]), finalPosition('fox', 100, 40), atLeast('subtitle', 1, '路线字幕')],
  },
  solutions: [P(start, changeX(60), changeY(40), changeX(40), sub('parcel-caption'))],
  counterExamples: [
    { program: P(start, changeX(60), changeX(40), changeY(40), sub('parcel-caption')), failure: 'wrong_path' },
  ],
}))

const U3_PROJECT = storyProject('G1-U3', {
  title: '互动故事书分支',
  theme: '让读者选择河边路线，程序用变量和条件分支走进河边，再补一张字幕和结束播报。',
  knowledge: ['变量选择', '条件分支', '分支后的场景', '字幕与播报'],
  goals: ['设置 choice=river', '条件分支真的走进河边', '补一张选择说明字幕和结束播报'],
  suggestions: [
    '先把变量 choice 设为 river。',
    '变量要放在“如果”判断前面。',
    '分支后再加字幕与播报，说明读者的选择。',
  ],
  objectiveAcceptance: ['真实走进“就”分支', '最终背景是河边', '至少一句台词、一张字幕和一次播报'],
  creativeExtensions: ['给另一条分支也写完整结局', '让读者用两次选择决定路线', '给故事书加封面字幕'],
  showcase: '保存后出现在“我的作品”里，可以重新打开继续改。',
  starterBlocks: P(start, setVar('choice', 'hill'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')])),
}, projectExercise('G1-U3', {
  title: '互动故事书分支',
  scenario: '读者选择河边路线，程序要真的走进对应分支并说明选择。',
  goal: 'choice=river → 河边分支 → 一句台词 + 选择字幕 + 结束播报。',
  minutes: [20, 40],
  hints: ['变量要放在条件判断前面。', '条件检查 choice 是不是 river。', '分支后面补字幕和播报。'],
  allowedBlocks: BRANCH_BLOCKS,
  sayChoices: [
    { id: 'river-line', text: '狐狸沿着河边走，发现了小船。' },
    { id: 'hill-line', text: '狐狸爬上山坡，看见了山洞。' },
    { id: 'choice-done', text: '读者选择了河边路线。' },
    { id: 'storybook-done', text: '互动故事书演出完成！' },
  ],
  starterBlocks: P(start, setVar('choice', 'hill'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')])),
  transfer: '单元项目把变量、条件分支和演出说明组合起来，判定仍来自真实分支事件。',
  sourceLessonId: 'G1-U3-L06',
  sourceStepId: 'branch-creative',
  successText: '河边分支真实走进，台词、字幕和结束播报都出现。',
  practiceGoal: {
    checks: [
      branchTaken('choice_river', 'then'),
      finalScene('riverbank'),
      atLeast('say', 1, '台词'),
      atLeast('subtitle', 1, '选择字幕'),
      atLeast('announce', 1, '结束播报'),
    ],
  },
  solutions: [
    P(start, setVar('choice', 'river'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')]), sub('choice-done'), ann('storybook-done')),
  ],
  counterExamples: [
    { program: P(start, setVar('choice', 'hill'), branch('choice_river', [scene('riverbank'), say('river-line')], [scene('cave'), say('hill-line')]), sub('choice-done'), ann('storybook-done')), failure: 'branch_not_taken' },
  ],
}))

const U4_PROJECT = storyProject('G1-U4', {
  title: '森林剧场首映礼',
  theme: '策划一场完整首映：片头字幕、三幕、两位演员、导演说明和结束播报。',
  knowledge: ['三幕结构', '角色分工', '字幕与结尾播报', '首映说明'],
  goals: ['三幕按森林 → 树屋 → 河边完整出现', '两位演员各说台词', '至少三张字幕和一次结束播报'],
  suggestions: [
    '片头字幕和导演说明都是字幕，不要和台词混在一起。',
    '三幕顺序用一个场景顺序检查来验证。',
    '最后播报“首映完成”。',
  ],
  objectiveAcceptance: ['真实出现三幕顺序', '狐狸和兔子都开口', '字幕至少三张、结束播报至少一次'],
  creativeExtensions: ['把导演的话换成自己的结尾说明', '给首映加第二张演员表', '再写一个不同结局的版本'],
  showcase: '保存后出现在“我的作品”里，可以重新打开继续改。',
  starterBlocks: P(start),
}, projectExercise('G1-U4', {
  title: '森林剧场首映礼',
  scenario: '把本单元的导演、分镜和首映流程组合成一场完整首映。',
  goal: '片头 → 三幕 → 两位演员 → 导演说明 → 结束播报，全部真实出现。',
  minutes: [20, 40],
  hints: ['先放片头字幕，再切到森林。', '用“换角色”让两位演员都开口。', '最后补导演说明和“首映完成”播报。'],
  allowedBlocks: STORY_BLOCKS,
  sayChoices: [
    { id: 'title-card', text: '森林剧场首映：地图与树屋。' },
    { id: 'premiere-act1', text: '狐狸：首映开始，我们去找地图。' },
    { id: 'premiere-act2', text: '兔子：树屋里有新的线索。' },
    { id: 'also-premiere', text: '狐狸：最后我们还要回到河边。' },
    { id: 'act-caption', text: '第三幕：河边结尾。' },
    { id: 'premiere-final', text: '首映完成！谢谢观看。' },
    { id: 'director-note', text: '导演的话：我们把结尾放在河边，让故事回到朋友身边。' },
  ],
  starterBlocks: P(start),
  transfer: '单元项目把三幕、角色分工、字幕和播报组合成首映，不是重放课堂程序。',
  sourceLessonId: 'G1-U4-L06',
  sourceStepId: 'premiere-creative',
  successText: '三幕首映、两位演员、三张字幕和结束播报都真实出现。',
  practiceGoal: {
    checks: [
      threeActsCheck('forest', 'treehouse', 'riverbank'),
      fourPartStory('forest', 'treehouse'),
      finalScene('riverbank'),
      atLeast('say', 3, '台词'),
      atLeast('subtitle', 3, '首映字幕'),
      atLeast('announce', 1, '结束播报'),
    ],
  },
  solutions: [
    P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2'), say('also-premiere'), sub('act-caption'), scene('treehouse'), scene('riverbank'), sub('director-note'), ann('premiere-final')),
  ],
  counterExamples: [
    { program: P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2'), say('also-premiere'), sub('act-caption'), scene('treehouse'), sub('director-note'), ann('premiere-final')), failure: 'incomplete_acts' },
    { program: P(start, sub('title-card'), scene('forest'), say('premiere-act1'), sw, say('premiere-act2'), say('also-premiere'), sub('act-caption'), scene('treehouse'), scene('riverbank'), ann('premiere-final')), failure: 'too_few_subtitle' },
  ],
}))

// ---------------------------------------------------------------------------
// Real judging: dialogue lessons use the L02 judge; the rest run judgeStory
// on the source lesson with the practice goal substituted for the step goal.
// ---------------------------------------------------------------------------
export type G1StoryPracticeCheck = {
  passed: boolean
  failure: string | null
  message: string
  judgment: StoryJudgment | null
  dialogue: TurnTakingJudgeResult | null
}

export function sourceStepFor(exercise: StoryPracticeExercise): { lesson: StoryLesson; step: StoryStep } | null {
  const lesson = getStoryLesson(exercise.sourceLessonId)
  if (!lesson) return null
  const step = lesson.steps.find((item) => item.id === exercise.sourceStepId)
  return step ? { lesson, step } : null
}

/**
 * OPS-088：练习判定用的关卡 = 源关卡 + 练习目标 / 积木 / 台词 / 点击次数。
 * 练习判定（evaluateG1StoryPractice）与 V3 工作台的单关练习课共用这一个构造，
 * 两边送进 judgeStory 的 goal / requiredClicks / 运行素材始终是同一份。
 */
export function storyPracticeJudgeStep(
  exercise: StoryPracticeExercise,
  practiceGoal: NonNullable<StoryPracticeExercise['practiceGoal']>,
  step: StoryStep,
): StoryStep {
  return {
    ...step,
    allowedBlocks: exercise.allowedBlocks,
    starterBlocks: exercise.starterBlocks,
    sayChoices: [...(exercise.sayChoices ?? step.sayChoices)],
    goal: {
      checks: practiceGoal.checks,
      ...(practiceGoal.extension ? { extension: practiceGoal.extension } : {}),
    },
    ...(exercise.requiredClicks !== undefined ? { requiredClicks: exercise.requiredClicks } : {}),
  }
}

/**
 * OPS-088：对白练习（G1-U1-L02）的判定，原样取自 evaluateG1StoryPractice 的对白分支：
 * 课堂同一个 judgeTurnTakingProgram，换成练习的期望序列，再叠加第三句 / 句数 / 每人句数要求。
 * 旧共享运行器与 V3 对白工作台共用这一个函数。
 */
export function judgeDialoguePractice(
  exercise: StoryPracticeExercise,
  dialogueExpected: NonNullable<StoryPracticeExercise['dialogueExpected']>,
  blocks: ProgramBlock[],
): G1StoryPracticeCheck {
  {
    const result = judgeTurnTakingProgram(blocks, dialogueExpected)
    const fail = (failure: string, message = result.message): G1StoryPracticeCheck => ({
      passed: false,
      failure,
      message,
      judgment: null,
      dialogue: result,
    })
    if (!result.passed) return fail(result.failure ?? 'missing_line')
    if (exercise.thirdActor !== undefined) {
      const third = result.lines[2]
      if (!third) return fail('third_line_missing', '还差第三句：两句之后再加一句。')
      if (third.actor !== exercise.thirdActor) return fail('third_line_wrong_actor', `第三句必须由${exercise.thirdActor === 'fox' ? '狐狸' : '兔子'}说出。`)
    }
    if (exercise.minLines !== undefined && result.lines.length < exercise.minLines) {
      return fail('too_few_lines', `对话还不够长：至少要说 ${exercise.minLines} 句。`)
    }
    for (const [actor, count] of Object.entries(exercise.minActorLines ?? {})) {
      const said = result.lines.filter((line) => line.actor === actor).length
      if (said < Number(count)) return fail('too_few_lines', `${actor === 'fox' ? '狐狸' : '兔子'}还要多说一句。`)
    }
    return { passed: true, failure: null, message: exercise.successText, judgment: null, dialogue: result }
  }
}

export function evaluateG1StoryPractice(
  exercise: StoryPracticeExercise,
  blocks: ProgramBlock[],
  clicks: string[] = [],
): G1StoryPracticeCheck {
  if (exercise.dialogueExpected) return judgeDialoguePractice(exercise, exercise.dialogueExpected, blocks)

  const resolved = sourceStepFor(exercise)
  if (!resolved || !exercise.practiceGoal) {
    return { passed: false, failure: 'missing_lesson', message: '这道练习依赖的课堂关卡还没有集成。', judgment: null, dialogue: null }
  }
  const { lesson, step } = resolved
  const practiceStep = storyPracticeJudgeStep(exercise, exercise.practiceGoal, step)
  const judgment = judgeStory(lesson, practiceStep, blocks, { clicks })
  return {
    passed: judgment.passed,
    failure: judgment.failure,
    message: judgment.passed ? exercise.successText : judgment.message,
    judgment,
    dialogue: null,
  }
}

// ---------------------------------------------------------------------------
// Registered practice levels and unit projects.
// ---------------------------------------------------------------------------
export const G1_STORY_PRACTICE: Record<string, StoryPracticeLevel> = {
  'G1-U1-L02': level('G1-U1-L02', 'G1-U1', [U1_L02_BASIC, U1_L02_ADVANCED, U1_L02_CREATIVE]),
  'G1-U1-L03': level('G1-U1-L03', 'G1-U1', [U1_L03_BASIC, U1_L03_ADVANCED, U1_L03_CREATIVE]),
  'G1-U1-L04': level('G1-U1-L04', 'G1-U1', [U1_L04_BASIC, U1_L04_ADVANCED, U1_L04_CREATIVE]),
  'G1-U1-L05': level('G1-U1-L05', 'G1-U1', [U1_L05_BASIC, U1_L05_ADVANCED, U1_L05_CREATIVE]),
  'G1-U1-L06': level('G1-U1-L06', 'G1-U1', [U1_L06_BASIC, U1_L06_ADVANCED, U1_L06_CREATIVE]),
  'G1-U2-L01': level('G1-U2-L01', 'G1-U2', [U2_L01_BASIC, U2_L01_ADVANCED, U2_L01_CREATIVE]),
  'G1-U2-L02': level('G1-U2-L02', 'G1-U2', [U2_L02_BASIC, U2_L02_ADVANCED, U2_L02_CREATIVE]),
  'G1-U2-L03': level('G1-U2-L03', 'G1-U2', [U2_L03_BASIC, U2_L03_ADVANCED, U2_L03_CREATIVE]),
  'G1-U2-L04': level('G1-U2-L04', 'G1-U2', [U2_L04_BASIC, U2_L04_ADVANCED, U2_L04_CREATIVE]),
  'G1-U2-L05': level('G1-U2-L05', 'G1-U2', [U2_L05_BASIC, U2_L05_ADVANCED, U2_L05_CREATIVE]),
  'G1-U2-L06': level('G1-U2-L06', 'G1-U2', [U2_L06_BASIC, U2_L06_ADVANCED, U2_L06_CREATIVE]),
  'G1-U3-L01': level('G1-U3-L01', 'G1-U3', [U3_L01_BASIC, U3_L01_ADVANCED, U3_L01_CREATIVE]),
  'G1-U3-L02': level('G1-U3-L02', 'G1-U3', [U3_L02_BASIC, U3_L02_ADVANCED, U3_L02_CREATIVE]),
  'G1-U3-L03': level('G1-U3-L03', 'G1-U3', [U3_L03_BASIC, U3_L03_ADVANCED, U3_L03_CREATIVE]),
  'G1-U3-L04': level('G1-U3-L04', 'G1-U3', [U3_L04_BASIC, U3_L04_ADVANCED, U3_L04_CREATIVE]),
  'G1-U3-L05': level('G1-U3-L05', 'G1-U3', [U3_L05_BASIC, U3_L05_ADVANCED, U3_L05_CREATIVE]),
  'G1-U3-L06': level('G1-U3-L06', 'G1-U3', [U3_L06_BASIC, U3_L06_ADVANCED, U3_L06_CREATIVE]),
  'G1-U4-L01': level('G1-U4-L01', 'G1-U4', [U4_L01_BASIC, U4_L01_ADVANCED, U4_L01_CREATIVE]),
  'G1-U4-L02': level('G1-U4-L02', 'G1-U4', [U4_L02_BASIC, U4_L02_ADVANCED, U4_L02_CREATIVE]),
  'G1-U4-L03': level('G1-U4-L03', 'G1-U4', [U4_L03_BASIC, U4_L03_ADVANCED, U4_L03_CREATIVE]),
  'G1-U4-L04': level('G1-U4-L04', 'G1-U4', [U4_L04_BASIC, U4_L04_ADVANCED, U4_L04_CREATIVE]),
  'G1-U4-L05': level('G1-U4-L05', 'G1-U4', [U4_L05_BASIC, U4_L05_ADVANCED, U4_L05_CREATIVE]),
  'G1-U4-L06': level('G1-U4-L06', 'G1-U4', [U4_L06_BASIC, U4_L06_ADVANCED, U4_L06_CREATIVE]),
}

export const G1_STORY_PROJECTS: Record<string, UnitPracticeProject> = {
  'G1-U1': U1_PROJECT,
  'G1-U2': U2_PROJECT,
  'G1-U3': U3_PROJECT,
  'G1-U4': U4_PROJECT,
}
