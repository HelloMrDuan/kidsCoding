/**
 * OPS-085: SYS-105 examples for the 23 G1 story lessons that now run on the
 * shared StoryGoldenClassroom.
 *
 * The snapshot gate requires every structured step to carry at least one
 * positive and one negative example. The examples here are not free text:
 * each pair is a real program that OPS-085's verification test runs through
 * the same `judgeStory` / `judgeTurnTakingProgram` the classroom uses, and the
 * negative must fail with exactly the documented failure code. The snapshot
 * strings below are rendered from those same programs, so the text cannot
 * drift away from the programs the tests actually execute.
 *
 * L02 keeps its own turn-taking judge and contributes its four judged steps;
 * the 22 new-model lessons contribute error / guided / practice / creative
 * (the review step has no goal checks and therefore no example row).
 */
import { L02_SAY_CHOICES } from '@/content/curriculum/g1-u1-story-lessons'
import { getKidsBlockLabel } from '@/features/lessons/blockly/block-labels'
import type { ProgramBlock } from '@/features/lessons/blockly/program-tree'

import type { StorySayChoice } from './story-model'
import { getOriginalLesson, getStoryLesson } from './story-registry'

export type G1MigratedStepModel = 'story' | 'turn-taking'

export type G1MigratedStoryCase = {
  lessonId: string
  stepId: string
  model: G1MigratedStepModel
  positive: ProgramBlock[]
  negative: ProgramBlock[]
  /** Failure code the negative program must report. */
  negativeFailure: string
  /** Goal text shown as the positive example's verdict. */
  goal: string
  /** Why the negative program fails, in child-facing Chinese. */
  negativeWhy: string
  /** Real stage clicks the classroom passes to the judge. */
  clicks?: string[]
}

export type G1MigratedSnapshotStep = {
  lessonId: string
  stepId: string
  positiveExamples: string[]
  negativeExamples: string[]
}

const start = (): ProgramBlock => ({ type: 'when_start' })
const clicked = (): ProgramBlock => ({ type: 'when_clicked' })
const switchActor = (): ProgramBlock => ({ type: 'switch_character' })
const say = (line: string): ProgramBlock => ({ type: 'say_line', line })
const subtitle = (line: string): ProgramBlock => ({ type: 'story_subtitle', line })
const narrate = (line: string): ProgramBlock => ({ type: 'story_narrate', line })
const announce = (line: string): ProgramBlock => ({ type: 'story_announce', line })
const scene = (SCENE: string): ProgramBlock => ({ type: 'story_switch_scene', fields: { SCENE } })
const enter = (SIDE: string): ProgramBlock => ({ type: 'story_enter', fields: { SIDE } })
const exitStage = (SIDE: string): ProgramBlock => ({ type: 'story_exit', fields: { SIDE } })
const move = (STEPS: number): ProgramBlock => ({ type: 'story_move_forward', fields: { STEPS: String(STEPS) } })
const wait = (MS: number): ProgramBlock => ({ type: 'story_wait', fields: { MS: String(MS) } })
const setX = (X: number): ProgramBlock => ({ type: 'story_set_x', fields: { X: String(X) } })
const setY = (Y: number): ProgramBlock => ({ type: 'story_set_y', fields: { Y: String(Y) } })
const changeX = (DX: number): ProgramBlock => ({ type: 'story_change_x', fields: { DX: String(DX) } })
const changeY = (DY: number): ProgramBlock => ({ type: 'story_change_y', fields: { DY: String(DY) } })
const setRotation = (DEG: number): ProgramBlock => ({ type: 'story_set_rotation', fields: { DEG: String(DEG) } })
const turn = (DEG: number): ProgramBlock => ({ type: 'story_turn', fields: { DEG: String(DEG) } })
const setSpeed = (SPEED: number): ProgramBlock => ({ type: 'story_set_speed', fields: { SPEED: String(SPEED) } })
const setVar = (VAR: string, VALUE: string): ProgramBlock => ({ type: 'story_set_var', fields: { VAR, VALUE } })
const ifBlock = (CONDITION: string, body: ProgramBlock[], elseBody: ProgramBlock[]): ProgramBlock => ({
  type: 'story_if',
  fields: { CONDITION },
  body,
  elseBody,
})
const parallel = (body: ProgramBlock[], bodyB: ProgramBlock[]): ProgramBlock => ({ type: 'story_parallel', body, bodyB })
const pickStar = (): ProgramBlock => ({ type: 'story_pick_star' })
const pickKey = (): ProgramBlock => ({ type: 'story_pick_key' })
const openDoor = (): ProgramBlock => ({ type: 'story_open_door' })
const openChest = (): ProgramBlock => ({ type: 'story_open_chest' })
const applySceneMode = (): ProgramBlock => ({ type: 'story_apply_scene_mode' })

// L02's correct and reversed turn-taking programs (the classroom's own
// starters, reconstructed here because the content module keeps them private).
const TURN_TAKING_CORRECT: ProgramBlock[] = [start(), say('hello'), switchActor(), say('glad')]
const TURN_TAKING_REVERSED: ProgramBlock[] = [
  start(),
  switchActor(),
  say('glad'),
  switchActor(),
  say('hello'),
]

const NIGHT_TOGGLE = ifBlock('scene_night', [setVar('sceneMode', 'day')], [setVar('sceneMode', 'night')])
const DAY_DAY_TOGGLE = ifBlock('scene_night', [setVar('sceneMode', 'day')], [setVar('sceneMode', 'day')])
const NIGHT_NIGHT_TOGGLE = ifBlock('scene_night', [setVar('sceneMode', 'night')], [setVar('sceneMode', 'night')])

const CHOICE_BRANCH = ifBlock(
  'choice_river',
  [scene('riverbank'), say('river-line')],
  [scene('cave'), say('hill-line')],
)

const COLLISION_PATH = [setRotation(0), move(20), move(20)]
const FOUR_TURNS = [
  move(40), turn(90),
  move(40), turn(90),
  move(40), turn(90),
  move(40), turn(90),
]
const THREE_ACTS_STORY = [
  scene('forest'), say('act1-line'),
  scene('treehouse'), say('act2-line'),
  scene('forest'), say('act3-line'),
]
const STORYBOARD = [
  subtitle('sketch-1'), scene('forest'),
  subtitle('sketch-2'), scene('treehouse'),
  subtitle('sketch-3'), scene('riverbank'),
]
const ROLE_PROGRAM = [say('fox-intro'), switchActor(), say('rabbit-task'), switchActor(), say('bird-task')]
const PREMIERE_PROGRAM = [
  subtitle('title-card'),
  scene('forest'), say('premiere-act1'),
  switchActor(), say('premiere-act2'),
  scene('treehouse'), scene('riverbank'),
  announce('premiere-final'),
]

export const G1_MIGRATED_STORY_CASES: G1MigratedStoryCase[] = [
  // ---------------------------------------------------------------- L02 (turn-taking judge)
  {
    lessonId: 'G1-U1-L02',
    stepId: 'build-turn-taking',
    model: 'turn-taking',
    positive: TURN_TAKING_CORRECT,
    negative: [start()],
    negativeFailure: 'missing_line',
    goal: '狐狸先说“你好”，切换角色后兔子回应“很高兴见到你”',
    negativeWhy: '只有开始事件，没有说出任何一句必修对白。',
  },
  {
    lessonId: 'G1-U1-L02',
    stepId: 'run-verify',
    model: 'turn-taking',
    positive: TURN_TAKING_CORRECT,
    negative: TURN_TAKING_REVERSED,
    negativeFailure: 'reversed_order',
    goal: '两句对白按狐狸→兔子的顺序出现',
    negativeWhy: '兔子先说了第二句，狐狸后说“你好”，顺序颠倒。',
  },
  {
    lessonId: 'G1-U1-L02',
    stepId: 'error-lab',
    model: 'turn-taking',
    positive: TURN_TAKING_CORRECT,
    negative: TURN_TAKING_REVERSED,
    negativeFailure: 'reversed_order',
    goal: '原样运行错误程序后再把它修成狐狸→兔子的顺序',
    negativeWhy: '错误实验的起始程序本来就是兔子先说，判定必须如实报顺序颠倒。',
  },
  {
    lessonId: 'G1-U1-L02',
    stepId: 'creative-farewell',
    model: 'turn-taking',
    positive: [...TURN_TAKING_CORRECT, switchActor(), say('hello')],
    negative: TURN_TAKING_CORRECT,
    negativeFailure: 'no_extension',
    goal: '前两句正确后再追加第三句告别台词',
    negativeWhy: '两句必修对白已通过，但没有第三句拓展台词。',
  },

  // ---------------------------------------------------------------- U1-L03 背景切换
  {
    lessonId: 'G1-U1-L03',
    stepId: 'scene-error',
    model: 'story',
    positive: [start(), scene('forest'), move(40), scene('night_forest')],
    negative: [start(), scene('night_forest'), move(40)],
    negativeFailure: 'wrong_start_scene',
    goal: '开场是白天森林，移动后切到夜晚森林',
    negativeWhy: '一开场就切到夜晚森林，开场背景不是森林。',
  },
  {
    lessonId: 'G1-U1-L03',
    stepId: 'scene-guided',
    model: 'story',
    positive: [start(), scene('forest'), move(40), scene('night_forest')],
    negative: [start(), scene('forest'), move(40)],
    negativeFailure: 'scene_not_after_move',
    goal: '开场是白天森林，移动后切到夜晚森林',
    negativeWhy: '走动之后没有切换背景，夜晚森林没有出现。',
  },
  {
    lessonId: 'G1-U1-L03',
    stepId: 'scene-practice',
    model: 'story',
    positive: [start(), scene('snow_mountain'), move(40), scene('forest')],
    negative: [start(), scene('snow_mountain'), move(40)],
    negativeFailure: 'wrong_scene_order',
    goal: '从雪山出发，移动后切到白天森林',
    negativeWhy: '背景顺序只有雪山，缺少雪山→森林的第二步。',
  },
  {
    lessonId: 'G1-U1-L03',
    stepId: 'scene-creative',
    model: 'story',
    positive: [start(), scene('forest'), move(40), scene('night_forest'), subtitle('sub-nightfall')],
    negative: [start(), scene('forest'), move(40), scene('night_forest')],
    negativeFailure: 'no_extension',
    goal: '开场森林、移动后切夜晚森林，并加一句转场字幕',
    negativeWhy: '背景切换都正确，但没有拓展要求的转场字幕。',
  },

  // ---------------------------------------------------------------- U1-L04 出场/说话/退场
  {
    lessonId: 'G1-U1-L04',
    stepId: 'enter-error',
    model: 'story',
    positive: [start(), enter('left'), say('fox-hello'), exitStage('right')],
    negative: [start(), say('fox-hello'), enter('left'), exitStage('right')],
    negativeFailure: 'wrong_enter_exit_order',
    goal: '狐狸从左上场 → 打招呼 → 向右退场',
    negativeWhy: '还没上场就说话了，出场在说话之后。',
  },
  {
    lessonId: 'G1-U1-L04',
    stepId: 'enter-guided',
    model: 'story',
    positive: [start(), enter('left'), say('fox-hello'), exitStage('right')],
    negative: [start(), enter('left')],
    negativeFailure: 'wrong_enter_exit_order',
    goal: '狐狸从左上场 → 打招呼 → 向右退场',
    negativeWhy: '只有上场，没有打招呼和退场。',
  },
  {
    lessonId: 'G1-U1-L04',
    stepId: 'enter-practice',
    model: 'story',
    positive: [start(), switchActor(), enter('right'), say('rabbit-hi'), exitStage('left')],
    negative: [start(), switchActor()],
    negativeFailure: 'no_run',
    goal: '兔子从右上场 → 打招呼 → 向左退场',
    negativeWhy: '切换角色本身不产生舞台事件，程序没有可观察结果。',
  },
  {
    lessonId: 'G1-U1-L04',
    stepId: 'enter-creative',
    model: 'story',
    positive: [
      start(), enter('left'), say('fox-hello'), exitStage('right'),
      switchActor(), enter('right'), say('rabbit-hi'), exitStage('left'),
    ],
    negative: [start(), enter('left'), say('fox-hello'), exitStage('right')],
    negativeFailure: 'wrong_enter_exit_order',
    goal: '狐狸和兔子都完成出场、说话、退场',
    negativeWhy: '只有狐狸完成整套动作，兔子没有出场。',
  },

  // ---------------------------------------------------------------- U1-L05 字幕与旁白
  {
    lessonId: 'G1-U1-L05',
    stepId: 'text-error',
    model: 'story',
    positive: [start(), subtitle('title-forest'), say('fox-welcome')],
    negative: [start(), say('fox-welcome'), subtitle('title-forest')],
    negativeFailure: 'subtitle_after_dialogue',
    goal: '片头字幕先出现，再让狐狸说话',
    negativeWhy: '先说话后出字幕，字幕在对白之后。',
  },
  {
    lessonId: 'G1-U1-L05',
    stepId: 'text-guided',
    model: 'story',
    positive: [start(), subtitle('title-forest'), say('fox-welcome')],
    negative: [start(), say('fox-welcome')],
    negativeFailure: 'subtitle_after_dialogue',
    goal: '片头字幕先出现，再让狐狸说话',
    negativeWhy: '完全没有字幕，片头字幕没有出现。',
  },
  {
    lessonId: 'G1-U1-L05',
    stepId: 'text-practice',
    model: 'story',
    positive: [start(), subtitle('title-forest'), narrate('narr-morning'), say('fox-welcome')],
    negative: [start(), say('fox-welcome'), narrate('narr-morning'), subtitle('title-forest')],
    negativeFailure: 'wrong_caption_line_order',
    goal: '字幕 → 旁白 → 对白按顺序出现',
    negativeWhy: '顺序整个反了：先说对白，最后才出字幕。',
  },
  {
    lessonId: 'G1-U1-L05',
    stepId: 'text-creative',
    model: 'story',
    positive: [
      start(), subtitle('title-forest'), narrate('narr-morning'),
      subtitle('sub-access'), say('fox-welcome'),
    ],
    negative: [start(), subtitle('title-forest'), narrate('narr-morning'), say('fox-welcome')],
    negativeFailure: 'missing_subtitle_line',
    goal: '先字幕再旁白，并补一句无障碍说明字幕',
    negativeWhy: '先字幕后旁白做到了，但缺少“狐狸从左边走上舞台”的说明字幕。',
  },

  // ---------------------------------------------------------------- U1-L06 完整故事
  {
    lessonId: 'G1-U1-L06',
    stepId: 'story-error',
    model: 'story',
    positive: [
      start(), scene('forest'), say('fox-open'), switchActor(), say('rabbit-meet'),
      scene('night_forest'), announce('end-happy'),
    ],
    negative: [start(), say('fox-open'), switchActor(), say('rabbit-meet')],
    negativeFailure: 'incomplete_story',
    goal: '开场 → 相遇 → 冲突 → 结尾四部分都运行出来',
    negativeWhy: '只有两句话，没有切到夜晚森林，也没有结尾播报。',
  },
  {
    lessonId: 'G1-U1-L06',
    stepId: 'story-guided',
    model: 'story',
    positive: [
      start(), scene('forest'), say('fox-open'), switchActor(), say('rabbit-meet'),
      scene('night_forest'), announce('end-happy'),
    ],
    negative: [start(), scene('forest'), say('fox-open')],
    negativeFailure: 'incomplete_story',
    goal: '开场 → 相遇 → 冲突 → 结尾四部分都运行出来',
    negativeWhy: '只有开场一句，故事还停在第一部分。',
  },
  {
    lessonId: 'G1-U1-L06',
    stepId: 'story-practice',
    model: 'story',
    positive: [
      start(), scene('forest'), say('fox-open'), switchActor(), say('rabbit-meet'),
      scene('night_forest'), announce('end-happy'),
    ],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '开场 → 相遇 → 冲突 → 结尾四部分都运行出来',
    negativeWhy: '只有开始事件，舞台没有任何可观察结果。',
  },
  {
    lessonId: 'G1-U1-L06',
    stepId: 'story-creative',
    model: 'story',
    positive: [
      start(), scene('forest'), say('fox-open'), switchActor(), say('rabbit-meet'),
      scene('night_forest'), announce('end-happy'), announce('end-sad'),
    ],
    negative: [
      start(), scene('forest'), say('fox-open'), switchActor(), say('rabbit-meet'),
      scene('night_forest'), announce('end-happy'),
    ],
    negativeFailure: 'no_extension',
    goal: '完整故事之外再设计两个不同的结局',
    negativeWhy: '故事本身完整，但只播报了一个结局。',
  },

  // ---------------------------------------------------------------- U2-L01 坐标
  {
    lessonId: 'G1-U2-L01',
    stepId: 'coordinate-error',
    model: 'story',
    positive: [start(), setX(60), setY(40)],
    negative: [start(), setY(40), setX(60)],
    negativeFailure: 'up_before_right',
    goal: '先向右到 x=60，再向上到 y=40',
    negativeWhy: '先向上再向右，路线顺序反了。',
  },
  {
    lessonId: 'G1-U2-L01',
    stepId: 'coordinate-guided',
    model: 'story',
    positive: [start(), setX(60), setY(40)],
    negative: [start(), setX(0), setY(0)],
    negativeFailure: 'wrong_path',
    goal: '先向右到 x=60，再向上到 y=40',
    negativeWhy: '坐标一直停在 (0, 0)，没有经过拐点。',
  },
  {
    lessonId: 'G1-U2-L01',
    stepId: 'coordinate-practice',
    model: 'story',
    positive: [start(), setX(0), setY(0), setX(60), setY(40)],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '控制狐狸走到熟悉的拐点 (60, 40)',
    negativeWhy: '只有开始事件，坐标没有发生任何变化。',
  },
  {
    lessonId: 'G1-U2-L01',
    stepId: 'coordinate-creative',
    model: 'story',
    positive: [start(), setX(80), setY(60), announce('grid-done')],
    negative: [start(), setX(80), setY(60)],
    negativeFailure: 'no_extension',
    goal: '自己选一个新目标点 (80, 60)，用播报说出坐标',
    negativeWhy: '坐标走到了 (80, 60)，但没有播报拓展目标点。',
  },

  // ---------------------------------------------------------------- U2-L02 定点
  {
    lessonId: 'G1-U2-L02',
    stepId: 'target-error',
    model: 'story',
    positive: [start(), setX(-80), setY(20)],
    negative: [start(), setX(80), setY(20)],
    negativeFailure: 'wrong_position',
    goal: '兔子停到藏宝点 (-80, 20)',
    negativeWhy: '把 x 设成了 +80，停在藏宝点的另一边。',
  },
  {
    lessonId: 'G1-U2-L02',
    stepId: 'target-guided',
    model: 'story',
    positive: [start(), setX(-80), setY(20)],
    negative: [start(), setY(20)],
    negativeFailure: 'wrong_position',
    goal: '兔子停到藏宝点 (-80, 20)',
    negativeWhy: '只调了 y，x 还停在 0，没到藏宝点。',
  },
  {
    lessonId: 'G1-U2-L02',
    stepId: 'target-practice',
    model: 'story',
    positive: [start(), setX(-60), setY(60)],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '兔子停到练习藏宝点 (-60, 60)',
    negativeWhy: '只有开始事件，兔子没有移动。',
  },
  {
    lessonId: 'G1-U2-L02',
    stepId: 'target-creative',
    model: 'story',
    positive: [start(), setX(-40), setY(40), subtitle('map-found')],
    negative: [start(), setX(-40), setY(40)],
    negativeFailure: 'no_extension',
    goal: '自己找新藏宝点 (-40, 40)，用字幕标出坐标',
    negativeWhy: '已到新藏宝点，但没有字幕说明坐标。',
  },

  // ---------------------------------------------------------------- U2-L03 相对路线
  {
    lessonId: 'G1-U2-L03',
    stepId: 'route-error',
    model: 'story',
    positive: [start(), changeX(80), changeY(40), changeX(20)],
    negative: [start(), changeX(80), changeX(20), changeY(40)],
    negativeFailure: 'wrong_path',
    goal: '沿 (80,0) → (80,40) → (100,40) 的三段路线前进',
    negativeWhy: '第二段先向右而不是先向上，路线没有经过拐点 (80,40)。',
  },
  {
    lessonId: 'G1-U2-L03',
    stepId: 'route-guided',
    model: 'story',
    positive: [start(), changeX(80), changeY(40), changeX(20)],
    negative: [start(), changeX(80)],
    negativeFailure: 'wrong_path',
    goal: '沿 (80,0) → (80,40) → (100,40) 的三段路线前进',
    negativeWhy: '只走了第一段，路线没有走完。',
  },
  {
    lessonId: 'G1-U2-L03',
    stepId: 'route-practice',
    model: 'story',
    positive: [start(), changeY(20), changeX(40)],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '沿 (0,20) → (40,20) 的路线把信送到邮筒',
    negativeWhy: '只有开始事件，没有产生位移。',
  },
  {
    lessonId: 'G1-U2-L03',
    stepId: 'route-creative',
    model: 'story',
    positive: [start(), changeX(80), changeY(80), changeX(20), subtitle('route-done')],
    negative: [start(), changeX(80), changeY(80), changeX(20)],
    negativeFailure: 'no_extension',
    goal: '自己设计三段路线到 (100,80)，并加字幕说明',
    negativeWhy: '路线走对了，但没有路线字幕。',
  },

  // ---------------------------------------------------------------- U2-L04 速度对比
  {
    lessonId: 'G1-U2-L04',
    stepId: 'speed-error',
    model: 'story',
    positive: [start(), parallel([setSpeed(4), move(80)], [setSpeed(2), move(80)]), announce('race-result')],
    negative: [start(), parallel([setSpeed(2), move(80)], [setSpeed(2), move(80)]), announce('race-result')],
    negativeFailure: 'same_speed',
    goal: '狐狸速度 4、兔子速度 2，同时出发',
    negativeWhy: '两条路都设成了速度 2，没有速度差。',
  },
  {
    lessonId: 'G1-U2-L04',
    stepId: 'speed-guided',
    model: 'story',
    positive: [start(), parallel([setSpeed(4), move(80)], [setSpeed(2), move(80)]), announce('race-result')],
    negative: [start(), parallel([setSpeed(2), move(80)], [setSpeed(2), move(80)]), announce('race-result')],
    negativeFailure: 'same_speed',
    goal: '同一时间里狐狸的位移是兔子的两倍',
    negativeWhy: '两边速度一样，位移比例不是两倍。',
  },
  {
    lessonId: 'G1-U2-L04',
    stepId: 'speed-practice',
    model: 'story',
    positive: [start(), parallel([setSpeed(2), move(80)], [setSpeed(4), move(80)]), announce('race-result')],
    negative: [start(), parallel([setSpeed(2), move(80)], [setSpeed(2), move(80)]), announce('race-result')],
    negativeFailure: 'wrong_race_winner',
    goal: '兔子先在终点胜出，到达后再播报结果',
    negativeWhy: '两边一样快，兔子没有先到终点。',
  },
  {
    lessonId: 'G1-U2-L04',
    stepId: 'speed-creative',
    model: 'story',
    positive: [
      start(), parallel([setSpeed(4), move(80)], [setSpeed(2), move(80)]),
      announce('race-result'), subtitle('race-track'),
    ],
    negative: [start(), parallel([setSpeed(2), move(80)], [setSpeed(2), move(80)]), announce('race-result')],
    negativeFailure: 'same_speed',
    goal: '狐狸更快并胜出，同时加一句赛道字幕',
    negativeWhy: '两边速度一样，速度差没有真实生效。',
  },

  // ---------------------------------------------------------------- U2-L05 旋转
  {
    lessonId: 'G1-U2-L05',
    stepId: 'turn-error',
    model: 'story',
    positive: [start(), ...FOUR_TURNS],
    negative: [start(), move(40), turn(90), move(40), turn(90), move(40), turn(90), move(40)],
    negativeFailure: 'wrong_rotation',
    goal: '四次“移动 → 旋转 90°”，最后重新面向东方',
    negativeWhy: '只转了三次，旋转序列没有完成 90→180→270→0。',
  },
  {
    lessonId: 'G1-U2-L05',
    stepId: 'turn-guided',
    model: 'story',
    positive: [start(), ...FOUR_TURNS],
    negative: [start(), move(40), turn(90)],
    negativeFailure: 'wrong_rotation',
    goal: '四次“移动 → 旋转 90°”，最后重新面向东方',
    negativeWhy: '只完成了一次转向。',
  },
  {
    lessonId: 'G1-U2-L05',
    stepId: 'turn-practice',
    model: 'story',
    positive: [start(), ...FOUR_TURNS],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '四次“移动 → 旋转 90°”，最后重新面向东方',
    negativeWhy: '只有开始事件，没有移动也没有旋转。',
  },
  {
    lessonId: 'G1-U2-L05',
    stepId: 'turn-creative',
    model: 'story',
    positive: [start(), ...FOUR_TURNS, subtitle('turning-done')],
    negative: [start(), ...FOUR_TURNS],
    negativeFailure: 'no_extension',
    goal: '完整转向路线之外，再加字幕记录每次转向',
    negativeWhy: '转向路线正确，但没有记录转向的字幕。',
  },

  // ---------------------------------------------------------------- U2-L06 比赛节奏
  {
    lessonId: 'G1-U2-L06',
    stepId: 'race-error',
    model: 'story',
    positive: [
      start(), announce('race-start'), move(40), wait(1000), move(40), announce('race-result'),
    ],
    negative: [
      start(), announce('race-start'), move(40), announce('race-result'), wait(1000), move(40),
    ],
    negativeFailure: 'result_before_finish',
    goal: '出发前播报开始，跑完并等待后再播报结果',
    negativeWhy: '结果在最后一段移动之前就播报了。',
  },
  {
    lessonId: 'G1-U2-L06',
    stepId: 'race-guided',
    model: 'story',
    positive: [
      start(), announce('race-start'), move(40), wait(1000), move(40), announce('race-result'),
    ],
    negative: [start(), announce('race-start'), move(40)],
    negativeFailure: 'result_before_finish',
    goal: '出发前播报开始，跑完并等待后再播报结果',
    negativeWhy: '移动之后没有播报比赛结果。',
  },
  {
    lessonId: 'G1-U2-L06',
    stepId: 'race-practice',
    model: 'story',
    positive: [
      start(), announce('race-start'), move(40), wait(1000), move(40), announce('race-result'),
    ],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '出发前播报开始，跑完并等待后再播报结果',
    negativeWhy: '只有开始事件，比赛没有真的运行。',
  },
  {
    lessonId: 'G1-U2-L06',
    stepId: 'race-creative',
    model: 'story',
    positive: [
      start(), announce('race-start'), move(40), wait(2000), move(40),
      announce('race-result'), subtitle('race-event'),
    ],
    negative: [
      start(), announce('race-start'), move(40), wait(500), move(40), announce('race-result'),
    ],
    negativeFailure: 'too_few_subtitle',
    goal: '把等待调到 2 秒，并加字幕说明比赛项目',
    negativeWhy: '没有加比赛项目字幕，创意目标缺少字幕证据。',
  },

  // ---------------------------------------------------------------- U3-L01 点击宝箱
  {
    lessonId: 'G1-U3-L01',
    stepId: 'click-error',
    model: 'story',
    positive: [clicked(), openChest()],
    negative: [clicked(), openChest(), openChest()],
    negativeFailure: 'chest_reopened',
    goal: '点击宝箱后只打开一次',
    negativeWhy: '宝箱被打开了两次，第二次触发了重复打开。',
    clicks: ['chest-main'],
  },
  {
    lessonId: 'G1-U3-L01',
    stepId: 'click-guided',
    model: 'story',
    positive: [clicked(), openChest()],
    negative: [clicked()],
    negativeFailure: 'no_run',
    goal: '点击宝箱后只打开一次',
    negativeWhy: '只有点击触发，没有打开宝箱的舞台结果。',
    clicks: ['chest-main'],
  },
  {
    lessonId: 'G1-U3-L01',
    stepId: 'click-practice',
    model: 'story',
    positive: [start(), openChest()],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '用开始事件打开宝箱一次',
    negativeWhy: '只有开始事件，宝箱没有打开。',
    clicks: ['chest-main'],
  },
  {
    lessonId: 'G1-U3-L01',
    stepId: 'click-creative',
    model: 'story',
    positive: [start(), openChest(), announce('reward-card')],
    negative: [start(), openChest()],
    negativeFailure: 'no_extension',
    goal: '打开宝箱后播报奖励卡的内容',
    negativeWhy: '宝箱只打开一次是合格的，但没有奖励播报。',
    clicks: ['chest-main'],
  },

  // ---------------------------------------------------------------- U3-L02 钥匙开门
  {
    lessonId: 'G1-U3-L02',
    stepId: 'key-error',
    model: 'story',
    positive: [start(), pickKey(), openDoor()],
    negative: [start(), openDoor(), pickKey()],
    negativeFailure: 'door_before_key',
    goal: '先拿钥匙，再用钥匙开门',
    negativeWhy: '先尝试开门，之后才去拿钥匙。',
  },
  {
    lessonId: 'G1-U3-L02',
    stepId: 'key-guided',
    model: 'story',
    positive: [start(), pickKey(), openDoor()],
    negative: [start(), pickKey()],
    negativeFailure: 'door_before_key',
    goal: '先拿钥匙，再用钥匙开门',
    negativeWhy: '拿到了钥匙，但没有开门。',
  },
  {
    lessonId: 'G1-U3-L02',
    stepId: 'key-practice',
    model: 'story',
    positive: [start(), pickKey(), openDoor()],
    negative: [start(), openDoor()],
    negativeFailure: 'door_before_key',
    goal: '先拿钥匙，再用钥匙开门',
    negativeWhy: '手里没有钥匙就去开门，门没有打开。',
  },
  {
    lessonId: 'G1-U3-L02',
    stepId: 'key-creative',
    model: 'story',
    positive: [start(), pickKey(), openDoor(), announce('key-pass')],
    negative: [start(), pickKey(), openDoor()],
    negativeFailure: 'no_extension',
    goal: '开门后播报“通行”',
    negativeWhy: '拿钥匙开门都正确，但没有通行播报。',
  },

  // ---------------------------------------------------------------- U3-L03 收集星星
  {
    lessonId: 'G1-U3-L03',
    stepId: 'score-error',
    model: 'story',
    positive: [start(), pickStar(), changeX(40), pickStar(), changeX(40), pickStar()],
    negative: [start(), pickStar(), changeX(40), pickStar()],
    negativeFailure: 'score_not_enough',
    goal: '沿 x 轴收集三颗星星，分数达到 3',
    negativeWhy: '只收集了两颗星星，分数不够 3。',
  },
  {
    lessonId: 'G1-U3-L03',
    stepId: 'score-guided',
    model: 'story',
    positive: [start(), pickStar(), changeX(40), pickStar(), changeX(40), pickStar()],
    negative: [start(), pickStar()],
    negativeFailure: 'score_not_enough',
    goal: '沿 x 轴收集三颗星星，分数达到 3',
    negativeWhy: '只收集了一颗星星。',
  },
  {
    lessonId: 'G1-U3-L03',
    stepId: 'score-practice',
    model: 'story',
    positive: [start(), pickStar(), changeX(40), pickStar(), changeX(40), pickStar()],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '沿 x 轴收集三颗星星，分数达到 3',
    negativeWhy: '只有开始事件，没有收集任何星星。',
  },
  {
    lessonId: 'G1-U3-L03',
    stepId: 'score-creative',
    model: 'story',
    positive: [
      start(), pickStar(), changeX(40), pickStar(), changeX(40), pickStar(),
      announce('score-three'),
    ],
    negative: [start(), pickStar(), changeX(40), pickStar(), changeX(40), pickStar()],
    negativeFailure: 'no_extension',
    goal: '收集三颗星星后播报最终分数',
    negativeWhy: '三颗星星和分数都达成了，但没有最终分数播报。',
  },

  // ---------------------------------------------------------------- U3-L04 碰撞停止
  {
    lessonId: 'G1-U3-L04',
    stepId: 'collide-error',
    model: 'story',
    positive: [start(), ...COLLISION_PATH],
    negative: [start(), setRotation(90), move(40)],
    negativeFailure: 'did_not_stop',
    goal: '让小狐狸往前走，碰到石头后真的停下',
    negativeWhy: '程序朝上移动，根本没有碰到石头。',
  },
  {
    lessonId: 'G1-U3-L04',
    stepId: 'collide-guided',
    model: 'story',
    positive: [start(), ...COLLISION_PATH],
    negative: [start(), move(20)],
    negativeFailure: 'did_not_stop',
    goal: '让小狐狸往前走，碰到石头后真的停下',
    negativeWhy: '只走了一步，还没碰到石头。',
  },
  {
    lessonId: 'G1-U3-L04',
    stepId: 'collide-practice',
    model: 'story',
    positive: [start(), ...COLLISION_PATH],
    negative: [start(), setRotation(0)],
    negativeFailure: 'did_not_stop',
    goal: '让小狐狸往前走，碰到石头后真的停下',
    negativeWhy: '只面向东方，没有向前移动，也没有碰撞。',
  },
  {
    lessonId: 'G1-U3-L04',
    stepId: 'collide-creative',
    model: 'story',
    positive: [start(), setRotation(0), move(40), announce('rock-warning')],
    negative: [start(), setRotation(0), move(40)],
    negativeFailure: 'no_extension',
    goal: '碰撞停止之后播报警告',
    negativeWhy: '碰到石头后确实停下了，但没有碰撞警告播报。',
  },

  // ---------------------------------------------------------------- U3-L05 变量切换
  {
    lessonId: 'G1-U3-L05',
    stepId: 'toggle-error',
    model: 'story',
    positive: [clicked(), NIGHT_TOGGLE, applySceneMode()],
    negative: [clicked(), DAY_DAY_TOGGLE, applySceneMode()],
    negativeFailure: 'never_night',
    goal: '点击两次后从夜晚切回白天',
    negativeWhy: '两个分支都设成 day，夜晚从未出现。',
    clicks: ['button-main', 'button-main'],
  },
  {
    lessonId: 'G1-U3-L05',
    stepId: 'toggle-guided',
    model: 'story',
    positive: [clicked(), NIGHT_TOGGLE, applySceneMode()],
    negative: [clicked(), DAY_DAY_TOGGLE, applySceneMode()],
    negativeFailure: 'never_night',
    goal: '点击两次后从夜晚切回白天',
    negativeWhy: '两个分支都设成 day，夜晚从未出现。',
    clicks: ['button-main', 'button-main'],
  },
  {
    lessonId: 'G1-U3-L05',
    stepId: 'toggle-practice',
    model: 'story',
    positive: [clicked(), NIGHT_TOGGLE, applySceneMode()],
    negative: [clicked(), NIGHT_NIGHT_TOGGLE, applySceneMode()],
    negativeFailure: 'wrong_variable',
    goal: '点击两次后最终停在白天',
    negativeWhy: '两个分支都设成 night，最后变量仍是 night。',
    clicks: ['button-main', 'button-main'],
  },
  {
    lessonId: 'G1-U3-L05',
    stepId: 'toggle-creative',
    model: 'story',
    positive: [clicked(), NIGHT_TOGGLE, applySceneMode(), subtitle('light-done')],
    negative: [clicked(), NIGHT_TOGGLE, applySceneMode()],
    negativeFailure: 'no_extension',
    goal: '切换后加字幕说明当前场景模式',
    negativeWhy: '切换本身正确，但没有说明场景模式的字幕。',
    clicks: ['button-main', 'button-main'],
  },

  // ---------------------------------------------------------------- U3-L06 分支
  {
    lessonId: 'G1-U3-L06',
    stepId: 'branch-error',
    model: 'story',
    positive: [start(), setVar('choice', 'river'), CHOICE_BRANCH],
    negative: [start(), setVar('choice', 'hill'), CHOICE_BRANCH],
    negativeFailure: 'branch_not_taken',
    goal: '条件成立时走进“就”分支，到达河边',
    negativeWhy: '变量设成 hill，条件不成立，程序走了“否则”分支。',
  },
  {
    lessonId: 'G1-U3-L06',
    stepId: 'branch-guided',
    model: 'story',
    positive: [start(), setVar('choice', 'river'), CHOICE_BRANCH],
    negative: [start(), CHOICE_BRANCH],
    negativeFailure: 'branch_not_taken',
    goal: '条件成立时走进“就”分支，到达河边',
    negativeWhy: '没有设置选择变量，条件不成立。',
  },
  {
    lessonId: 'G1-U3-L06',
    stepId: 'branch-practice',
    model: 'story',
    positive: [start(), setVar('choice', 'hill'), CHOICE_BRANCH],
    negative: [start(), setVar('choice', 'river'), CHOICE_BRANCH],
    negativeFailure: 'branch_not_taken',
    goal: '条件不成立时走进“否则”分支，到达山洞',
    negativeWhy: '变量设成 river，条件成立，程序走了“就”分支。',
  },
  {
    lessonId: 'G1-U3-L06',
    stepId: 'branch-creative',
    model: 'story',
    positive: [start(), setVar('choice', 'river'), CHOICE_BRANCH, subtitle('choice-done')],
    negative: [start(), setVar('choice', 'hill'), CHOICE_BRANCH],
    negativeFailure: 'branch_not_taken',
    goal: '走进河边分支后加字幕说明读者选择了哪里',
    negativeWhy: '程序走进了“否则”分支，没有到达河边。',
  },

  // ---------------------------------------------------------------- U4-L01 三幕
  {
    lessonId: 'G1-U4-L01',
    stepId: 'acts-error',
    model: 'story',
    positive: [start(), ...THREE_ACTS_STORY],
    negative: [start(), scene('forest'), say('act1-line'), scene('treehouse'), say('act2-line')],
    negativeFailure: 'incomplete_acts',
    goal: '三幕按森林 → 树屋 → 森林的顺序完成',
    negativeWhy: '只演到第二幕，第三幕没有出现。',
  },
  {
    lessonId: 'G1-U4-L01',
    stepId: 'acts-guided',
    model: 'story',
    positive: [start(), ...THREE_ACTS_STORY],
    negative: [
      start(), scene('forest'), say('act1-line'), scene('treehouse'), say('act2-line'), scene('forest'),
    ],
    negativeFailure: 'wrong_line_order',
    goal: '三幕按森林 → 树屋 → 森林的顺序完成',
    negativeWhy: '三幕场景齐了，但第三幕的台词 act3-line 没有说。',
  },
  {
    lessonId: 'G1-U4-L01',
    stepId: 'acts-practice',
    model: 'story',
    positive: [start(), ...THREE_ACTS_STORY],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '三幕按森林 → 树屋 → 森林的顺序完成',
    negativeWhy: '只有开始事件，没有演出任何一幕。',
  },
  {
    lessonId: 'G1-U4-L01',
    stepId: 'acts-creative',
    model: 'story',
    positive: [start(), ...THREE_ACTS_STORY, announce('acts-done')],
    negative: [start(), ...THREE_ACTS_STORY],
    negativeFailure: 'no_extension',
    goal: '三幕之后播报“演出完成”',
    negativeWhy: '三幕和台词都正确，但没有结束播报。',
  },

  // ---------------------------------------------------------------- U4-L02 分镜
  {
    lessonId: 'G1-U4-L02',
    stepId: 'storyboard-error',
    model: 'story',
    positive: [start(), ...STORYBOARD],
    negative: [start(), subtitle('sketch-1'), scene('forest'), subtitle('sketch-2'), scene('cave'), subtitle('sketch-3'), scene('riverbank')],
    negativeFailure: 'wrong_scene_order',
    goal: '分镜按森林 → 树屋 → 河边的顺序排列',
    negativeWhy: '第二个分镜跑到山洞，场景顺序错了。',
  },
  {
    lessonId: 'G1-U4-L02',
    stepId: 'storyboard-guided',
    model: 'story',
    positive: [start(), ...STORYBOARD],
    negative: [start(), subtitle('sketch-1'), scene('forest'), subtitle('sketch-2'), scene('treehouse')],
    negativeFailure: 'wrong_scene_order',
    goal: '分镜按森林 → 树屋 → 河边的顺序排列',
    negativeWhy: '只排到树屋，河边分镜缺失。',
  },
  {
    lessonId: 'G1-U4-L02',
    stepId: 'storyboard-practice',
    model: 'story',
    positive: [start(), ...STORYBOARD],
    negative: [start(), subtitle('sketch-1'), scene('forest')],
    negativeFailure: 'wrong_scene_order',
    goal: '分镜按森林 → 树屋 → 河边的顺序排列',
    negativeWhy: '只出现了第一个分镜。',
  },
  {
    lessonId: 'G1-U4-L02',
    stepId: 'storyboard-creative',
    model: 'story',
    positive: [start(), ...STORYBOARD, announce('storyboard-done')],
    negative: [start(), ...STORYBOARD],
    negativeFailure: 'no_extension',
    goal: '分镜完成后播报“分镜完成”',
    negativeWhy: '分镜顺序正确，但没有完成播报。',
  },

  // ---------------------------------------------------------------- U4-L03 角色分工
  {
    lessonId: 'G1-U4-L03',
    stepId: 'role-error',
    model: 'story',
    positive: [start(), ...ROLE_PROGRAM],
    negative: [start(), say('fox-intro'), say('rabbit-task'), say('bird-task')],
    negativeFailure: 'role_not_assigned',
    goal: '狐狸 → 兔子 → 小鸟各自说出自己的台词',
    negativeWhy: '三句都由狐狸说出，兔子的台词没有交给兔子。',
  },
  {
    lessonId: 'G1-U4-L03',
    stepId: 'role-guided',
    model: 'story',
    positive: [start(), ...ROLE_PROGRAM],
    negative: [start(), say('fox-intro'), switchActor(), say('rabbit-task')],
    negativeFailure: 'role_not_assigned',
    goal: '狐狸 → 兔子 → 小鸟各自说出自己的台词',
    negativeWhy: '小鸟的台词没有出现。',
  },
  {
    lessonId: 'G1-U4-L03',
    stepId: 'role-practice',
    model: 'story',
    positive: [start(), ...ROLE_PROGRAM],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '狐狸 → 兔子 → 小鸟各自说出自己的台词',
    negativeWhy: '只有开始事件，没有角色说话。',
  },
  {
    lessonId: 'G1-U4-L03',
    stepId: 'role-creative',
    model: 'story',
    positive: [start(), ...ROLE_PROGRAM, subtitle('role-list')],
    negative: [start(), ...ROLE_PROGRAM],
    negativeFailure: 'no_extension',
    goal: '加一张角色表字幕，说明谁负责哪一句',
    negativeWhy: '三句台词分工正确，但没有角色表字幕。',
  },

  // ---------------------------------------------------------------- U4-L04 对白顺序修复
  {
    lessonId: 'G1-U4-L04',
    stepId: 'order-error',
    model: 'story',
    positive: [start(), subtitle('opening-caption'), enter('left'), say('rabbit-hello'), exitStage('right')],
    negative: [start(), subtitle('opening-caption'), say('rabbit-hello'), enter('left'), exitStage('right')],
    negativeFailure: 'wrong_enter_exit_order',
    goal: '先字幕 → 兔子从左上场 → 说话 → 向右退场',
    negativeWhy: '兔子还没上场就说话了。',
  },
  {
    lessonId: 'G1-U4-L04',
    stepId: 'order-guided',
    model: 'story',
    positive: [start(), subtitle('opening-caption'), enter('left'), say('rabbit-hello'), exitStage('right')],
    negative: [start(), subtitle('opening-caption'), enter('left'), exitStage('right')],
    negativeFailure: 'wrong_enter_exit_order',
    goal: '先字幕 → 兔子从左上场 → 说话 → 向右退场',
    negativeWhy: '兔子只上场和退场，没有说出台词。',
  },
  {
    lessonId: 'G1-U4-L04',
    stepId: 'order-practice',
    model: 'story',
    positive: [start(), subtitle('opening-caption'), enter('left'), say('rabbit-hello'), exitStage('right')],
    negative: [start(), say('rabbit-hello')],
    negativeFailure: 'subtitle_after_dialogue',
    goal: '先字幕 → 兔子从左上场 → 说话 → 向右退场',
    negativeWhy: '兔子直接说话，片头字幕没有先出现。',
  },
  {
    lessonId: 'G1-U4-L04',
    stepId: 'order-creative',
    model: 'story',
    positive: [
      start(), subtitle('opening-caption'), enter('left'), say('rabbit-hello'), exitStage('right'),
      announce('dialogue-fixed'),
    ],
    negative: [start(), subtitle('opening-caption'), enter('left'), say('rabbit-hello'), exitStage('right')],
    negativeFailure: 'no_extension',
    goal: '修复后播报“对白顺序已修复”',
    negativeWhy: '对白顺序已经修好，但没有修复播报。',
  },

  // ---------------------------------------------------------------- U4-L05 试玩
  {
    lessonId: 'G1-U4-L05',
    stepId: 'playtest-error',
    model: 'story',
    positive: [start(), move(40), wait(500), announce('playtest-result')],
    negative: [start(), announce('playtest-result'), move(40), wait(500)],
    negativeFailure: 'result_before_finish',
    goal: '兔子到达终点并等待后，再公布试玩结果',
    negativeWhy: '结果在移动之前就公布了。',
  },
  {
    lessonId: 'G1-U4-L05',
    stepId: 'playtest-guided',
    model: 'story',
    positive: [start(), move(40), wait(500), announce('playtest-result')],
    negative: [start(), move(40), wait(500)],
    negativeFailure: 'result_before_finish',
    goal: '兔子到达终点并等待后，再公布试玩结果',
    negativeWhy: '移动和等待都做了，但没有公布结果。',
  },
  {
    lessonId: 'G1-U4-L05',
    stepId: 'playtest-practice',
    model: 'story',
    positive: [start(), move(40), wait(500), announce('playtest-result')],
    negative: [start(), wait(500)],
    negativeFailure: 'result_before_finish',
    goal: '兔子到达终点并等待后，再公布试玩结果',
    negativeWhy: '只等待，没有到达终点，也没有公布结果。',
  },
  {
    lessonId: 'G1-U4-L05',
    stepId: 'playtest-creative',
    model: 'story',
    positive: [start(), move(40), wait(500), announce('playtest-result'), subtitle('friend-note')],
    negative: [start(), move(40), wait(500), announce('playtest-result')],
    negativeFailure: 'no_extension',
    goal: '再加一张“朋友试玩记录”字幕',
    negativeWhy: '试玩流程正确，但没有朋友试玩记录字幕。',
  },

  // ---------------------------------------------------------------- U4-L06 首映
  {
    lessonId: 'G1-U4-L06',
    stepId: 'premiere-error',
    model: 'story',
    positive: [start(), ...PREMIERE_PROGRAM],
    negative: [
      start(), subtitle('title-card'), scene('forest'), say('premiere-act1'),
      switchActor(), say('premiere-act2'), scene('treehouse'),
    ],
    negativeFailure: 'incomplete_acts',
    goal: '首映按森林 → 树屋 → 河边的三幕完成',
    negativeWhy: '只演到树屋，河边这一幕没有出现。',
  },
  {
    lessonId: 'G1-U4-L06',
    stepId: 'premiere-guided',
    model: 'story',
    positive: [start(), ...PREMIERE_PROGRAM],
    negative: [
      start(), subtitle('title-card'), scene('forest'), say('premiere-act1'),
      switchActor(), say('premiere-act2'), scene('treehouse'),
    ],
    negativeFailure: 'incomplete_acts',
    goal: '首映按森林 → 树屋 → 河边的三幕完成',
    negativeWhy: '只演到树屋，河边这一幕没有出现。',
  },
  {
    lessonId: 'G1-U4-L06',
    stepId: 'premiere-practice',
    model: 'story',
    positive: [start(), ...PREMIERE_PROGRAM],
    negative: [start()],
    negativeFailure: 'no_run',
    goal: '首映按森林 → 树屋 → 河边的三幕完成',
    negativeWhy: '只有开始事件，首映没有开始。',
  },
  {
    lessonId: 'G1-U4-L06',
    stepId: 'premiere-creative',
    model: 'story',
    positive: [start(), ...PREMIERE_PROGRAM, subtitle('director-note')],
    negative: [start(), ...PREMIERE_PROGRAM],
    negativeFailure: 'no_extension',
    goal: '再加一张“导演的话”字幕',
    negativeWhy: '首映三幕和结局都正确，但只有一张字幕，缺少“导演的话”。',
  },
]

const SCENE_LABELS: Record<string, string> = {
  forest: '白天森林',
  night_forest: '夜晚森林',
  snow_mountain: '雪山',
  riverbank: '河边',
  treehouse: '树屋',
  cave: '山洞',
}

const CONDITION_LABELS: Record<string, string> = {
  scene_night: '场景是夜晚',
  choice_river: '选择走河边',
  has_key: '手里有钥匙',
}

const FIELD_LABELS: Record<string, string> = {
  SCENE: '背景',
  SIDE: '方向',
  STEPS: '步数',
  MS: '毫秒',
  X: 'x',
  Y: 'y',
  DX: 'x 增加',
  DY: 'y 增加',
  DEG: '角度',
  SPEED: '速度',
  CONDITION: '条件',
  VAR: '变量',
  VALUE: '值',
}

function sideLabel(value: unknown) {
  return value === 'right' ? '右边' : '左边'
}

function fieldText(key: string, value: unknown): string {
  if (key === 'SCENE') return SCENE_LABELS[String(value)] ?? String(value)
  if (key === 'SIDE') return sideLabel(value)
  if (key === 'CONDITION') return CONDITION_LABELS[String(value)] ?? String(value)
  return String(value)
}

function lineText(line: string | undefined, lines: Record<string, string>) {
  if (!line) return ''
  return lines[line] ?? line
}

/** Render a program as child-facing Chinese, using the classroom's own labels. */
export function describeStoryProgram(program: ProgramBlock[], lines: Record<string, string> = {}): string {
  return program.map((block) => describeBlock(block, lines)).join(' → ')
}

function describeBlock(block: ProgramBlock, lines: Record<string, string>): string {
  const label = getKidsBlockLabel(block.type)
  const fields = block.fields ?? {}
  switch (block.type) {
    case 'story_switch_scene':
      return `${label} ${fieldText('SCENE', fields.SCENE ?? 'forest')}`
    case 'story_enter':
    case 'story_exit':
      return `${label}（${sideLabel(fields.SIDE ?? 'left')}）`
    case 'story_subtitle':
    case 'story_narrate':
    case 'story_announce':
    case 'say_line':
      return `${label}“${lineText(block.line, lines)}”`
    case 'story_set_x':
    case 'story_set_y':
    case 'story_change_x':
    case 'story_change_y':
    case 'story_set_rotation':
    case 'story_turn':
    case 'story_set_speed':
    case 'story_move_forward':
    case 'story_wait': {
      const key = Object.keys(FIELD_LABELS).find((field) => fields[field] !== undefined) ?? ''
      const value = key ? fieldText(key, fields[key]) : ''
      return value ? `${label} ${value}` : label
    }
    case 'story_set_var':
      return `${label} ${fieldText('VAR', fields.VAR ?? '')} ${fieldText('VALUE', fields.VALUE ?? '')}`
    case 'story_if': {
      const thenPart = (block.body ?? []).map((item) => describeBlock(item, lines)).join('、')
      const elsePart = (block.elseBody ?? []).map((item) => describeBlock(item, lines)).join('、')
      return `${label} ${fieldText('CONDITION', fields.CONDITION ?? '')}：${thenPart || '空'}；否则：${elsePart || '空'}`
    }
    case 'story_parallel': {
      const laneA = (block.body ?? []).map((item) => describeBlock(item, lines)).join('、')
      const laneB = (block.bodyB ?? []).map((item) => describeBlock(item, lines)).join('、')
      return `${label}：狐狸[${laneA || '空'}] ∥ 兔子[${laneB || '空'}]`
    }
    default:
      return label
  }
}

function lineChoicesFor(lessonId: string, stepId: string): Record<string, string> {
  if (lessonId === 'G1-U1-L02') {
    return Object.fromEntries(L02_SAY_CHOICES.map((choice) => [choice.id, choice.text]))
  }
  const step = getStoryLesson(lessonId)?.steps.find((item) => item.id === stepId)
  return Object.fromEntries(((step?.sayChoices ?? []) as readonly StorySayChoice[]).map((choice) => [choice.id, choice.text]))
}

export const G1_MIGRATED_SNAPSHOT_STEPS: G1MigratedSnapshotStep[] = G1_MIGRATED_STORY_CASES.map((item) => {
  const lines = lineChoicesFor(item.lessonId, item.stepId)
  return {
    lessonId: item.lessonId,
    stepId: item.stepId,
    positiveExamples: [`正例：${describeStoryProgram(item.positive, lines)}｜通过：${item.goal}`],
    negativeExamples: [
      `反例：${describeStoryProgram(item.negative, lines)}｜失败（${item.negativeFailure}）：${item.negativeWhy}`,
    ],
  }
})

/** Used by the verification test to find the L02 lesson (original registry). */
export function lessonForCase(item: G1MigratedStoryCase) {
  return getStoryLesson(item.lessonId) ?? getOriginalLesson(item.lessonId)
}
