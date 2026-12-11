/**
 * RELEASE-105 G1-U1 L03–L06 course data.
 *
 * These lessons are data on the shared story model/runtime: cast, backdrops,
 * allowed blocks, starter programs, five levels and goal checks. L01/L02 keep
 * their existing files unchanged.
 */
import type { StoryLesson, StoryStep } from './story-model'
import {
  announcement,
  atLeast,
  captionLinesInOrder,
  check,
  dialogueOrder,
  enterBeforeSayBeforeExit,
  fourPartStory,
  sceneAfterLastMove,
  sceneAtStart,
  scenesInOrder,
  subtitleBeforeFirstSay,
  subtitleLine,
  subtitleThenNarration,
} from './story-goals'

const BLOCK = {
  start: { type: 'when_start' },
  scene: (scene: string) => ({ type: 'story_switch_scene', fields: { SCENE: scene } }),
  enter: (side: 'left' | 'right') => ({ type: 'story_enter', fields: { SIDE: side } }),
  exit: (side: 'left' | 'right') => ({ type: 'story_exit', fields: { SIDE: side } }),
  say: (line: string) => ({ type: 'say_line', line }),
  subtitle: (line: string) => ({ type: 'story_subtitle', line }),
  narrate: (line: string) => ({ type: 'story_narrate', line }),
  announce: (line: string) => ({ type: 'story_announce', line }),
  move: (steps: number) => ({ type: 'story_move_forward', fields: { STEPS: steps } }),
  wait: (ms: number) => ({ type: 'story_wait', fields: { MS: ms } }),
  switchCharacter: { type: 'switch_character' },
}

const STORY_BLOCKS = [
  'when_start', 'story_switch_scene', 'story_enter', 'story_exit',
  'say_line', 'story_subtitle', 'story_narrate', 'story_announce',
  'story_move_forward', 'story_wait', 'switch_character',
]

function reviewStep(id: string, question: string, hint: string): StoryStep {
  return {
    id,
    kind: 'review',
    title: '说清楚为什么',
    instruction: question,
    taskCard: question,
    goalText: '选一个能解释程序为什么成功的答案。',
    hints: ['先回想运行时的舞台变化。', hint, '排除只描述“好看”而不解释顺序的选项。'],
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

const L03: StoryLesson = {
  id: 'G1-U1-L03',
  unit: 'G1-U1',
  order: 3,
  title: '设置故事背景',
  story: '舞台后台出现了雪山和森林两张背景，导演需要挑对地点。',
  objective: '开场使用森林场景，狐狸走进树屋后切到夜晚森林。',
  extension: '自己绘制一张日落背景（课堂内先加一句转场字幕）。',
  startScene: 'forest',
  actors: [{ id: 'fox', name: '狐狸', x: -60, y: 0 }],
  props: [],
  steps: [
    {
      id: 'scene-error',
      kind: 'error',
      title: '错误实验：一开始就是夜晚',
      instruction: '先原样运行。看看背景什么时候变了，和你想要的故事顺序一样吗？',
      taskCard: '运行错误程序，找出背景切换的位置问题。',
      goalText: '开场是白天森林，狐狸走动后才切到夜晚森林。',
      hints: ['先看第一帧的背景。', '切场景的积木要放在走动的后面。', '把“切换故事背景 夜晚森林”移到“向前移动”之后。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [],
      starterBlocks: [BLOCK.start, BLOCK.scene('night_forest'), BLOCK.move(40)],
      goal: {
        checks: [sceneAtStart('forest'), atLeast('move', 1), sceneAfterLastMove('night_forest')],
      },
    },
    {
      id: 'scene-guided',
      kind: 'guided',
      title: '引导：先森林，再转场',
      instruction: '补一块“切换故事背景 夜晚森林”，放在狐狸走动之后。',
      taskCard: '开场森林 → 走动 → 夜晚森林。',
      goalText: '前半段白天森林，走动后切到夜晚森林。',
      hints: ['开场背景已经被设成森林。', '在移动积木后面加夜晚森林。', '顺序：开始 → 森林 → 向前移动 → 夜晚森林。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [],
      starterBlocks: [BLOCK.start, BLOCK.scene('forest'), BLOCK.move(40)],
      goal: {
        checks: [sceneAtStart('forest'), atLeast('move', 1), sceneAfterLastMove('night_forest')],
      },
    },
    {
      id: 'scene-practice',
      kind: 'practice',
      title: '独立练习：雪山到森林',
      instruction: '这次从雪山开场。先向前走，再切到白天森林。',
      taskCard: '雪山 → 走动 → 森林。',
      goalText: '开场雪山，走动后切到森林。',
      hints: ['开场积木已经设成雪山。', '走完再切森林。', '顺序：开始 → 雪山 → 向前移动 → 森林。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [],
      // OPS-085: the level promises to open on the snow mountain; the lesson
      // itself opens in the forest, so the level seeds its own start scene.
      startScene: 'snow_mountain',
      starterBlocks: [BLOCK.start, BLOCK.scene('snow_mountain'), BLOCK.move(40)],
      goal: {
        checks: [sceneAtStart('snow_mountain'), scenesInOrder(['snow_mountain', 'forest']), atLeast('move', 1)],
      },
    },
    {
      id: 'scene-creative',
      kind: 'creative',
      title: '创意：给你的转场加字幕',
      instruction: '自己搭一段森林到夜晚的转场，并加一句字幕说明发生了什么。',
      taskCard: '森林开场 + 走动 + 夜晚转场 + 至少一句字幕。',
      goalText: '转场正确，并且用字幕讲清楚故事变化。',
      hints: ['先保证森林和夜晚的顺序。', '字幕要在对白前面或转场旁边。', '可以写“天黑了，狐狸走进了树屋”。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'sub-nightfall', text: '天黑了，狐狸走进了树屋。' },
        { id: 'sub-forest', text: '清晨的森林很安静。' },
      ],
      starterBlocks: [],
      goal: {
        checks: [sceneAtStart('forest'), sceneAfterLastMove('night_forest'), atLeast('move', 1)],
        extension: atLeast('subtitle', 1, '字幕'),
      },
    },
    reviewStep('scene-review', '为什么“切到夜晚”要放在狐狸走动之后？', '因为顺序会改变故事：先看到白天森林，走动后再天黑，观众才看得懂转场。'),
  ],
}

const L04: StoryLesson = {
  id: 'G1-U1-L04',
  unit: 'G1-U1',
  order: 4,
  title: '角色出场退场',
  story: '狐狸要从舞台左边进场，打完招呼再从右边离开。',
  objective: '让狐狸从左进入舞台，打招呼后向右退出。',
  extension: '让兔子从另一侧接替入场。',
  startScene: 'forest',
  actors: [
    { id: 'fox', name: '狐狸', x: -90, y: 0, visible: false },
    { id: 'rabbit', name: '兔子', x: 90, y: 0, visible: false },
  ],
  props: [],
  steps: [
    {
      id: 'enter-error',
      kind: 'error',
      title: '错误实验：先说话再上场',
      instruction: '原样运行：角色还没上场就说话了，顺序哪里不对？',
      taskCard: '运行错误程序，找出出场与说话的顺序问题。',
      goalText: '狐狸从左上场 → 打招呼 → 向右退场。',
      hints: ['注意第一帧角色在不在舞台上。', '上场积木要放在说话之前。', '顺序：开始 → 从左边上场 → 说你好 → 向右边退场。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [{ id: 'fox-hello', text: '大家好，我是狐狸！' }],
      starterBlocks: [BLOCK.start, BLOCK.say('fox-hello'), BLOCK.enter('left'), BLOCK.exit('right')],
      goal: {
        checks: [enterBeforeSayBeforeExit('fox', 'left', 'right')],
      },
    },
    {
      id: 'enter-guided',
      kind: 'guided',
      title: '引导：上场、问好、退场',
      instruction: '狐狸已经会从左边上场了。加上打招呼和向右退场。',
      taskCard: '从左边上场 → 打招呼 → 向右退场。',
      goalText: '狐狸完整地出场、说话、退场。',
      hints: ['先上场，再说话。', '退场要朝右边。', '顺序：开始 → 从左边上场 → 说你好 → 向右边退场。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [{ id: 'fox-hello', text: '大家好，我是狐狸！' }],
      starterBlocks: [BLOCK.start, BLOCK.enter('left')],
      goal: {
        checks: [enterBeforeSayBeforeExit('fox', 'left', 'right')],
      },
    },
    {
      id: 'enter-practice',
      kind: 'practice',
      title: '独立练习：兔子接替出场',
      instruction: '换成兔子：从右边上场，问好后从左边退场。',
      taskCard: '兔子先从右边上场，再说话，最后从左退场。',
      goalText: '兔子从右进、说一句话、从左出。',
      hints: ['先切换到兔子。', '上场方向选右边，退场方向选左边。', '顺序：开始 → 切换到朋友 → 从右边上场 → 说话 → 向左边退场。'],
      allowedBlocks: [...STORY_BLOCKS],
      sayChoices: [{ id: 'rabbit-hi', text: '你们好，我是兔子！' }],
      starterBlocks: [BLOCK.start, BLOCK.switchCharacter],
      goal: {
        checks: [enterBeforeSayBeforeExit('rabbit', 'right', 'left')],
      },
    },
    {
      id: 'enter-creative',
      kind: 'creative',
      title: '创意：两位朋友轮流登台',
      instruction: '让狐狸和兔子都完成出场、说话、退场，方向可以自己定。',
      taskCard: '两位角色都有上场、说话、退场。',
      goalText: '两位朋友轮流完成完整的出场和退场。',
      hints: ['一位演完再切换另一位。', '可以用“切换到另一位朋友”换角色。', '每个人都要有上场、说话、退场三块。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'fox-hello', text: '大家好，我是狐狸！' },
        { id: 'rabbit-hi', text: '你们好，我是兔子！' },
        { id: 'rabbit-bye', text: '下次见！' },
      ],
      starterBlocks: [],
      goal: {
        checks: [
          enterBeforeSayBeforeExit('fox', 'left', 'right'),
          enterBeforeSayBeforeExit('rabbit', 'right', 'left'),
        ],
        extension: check('two_actors', '两位角色都出场', 'one_actor_only',
          '让狐狸和兔子都真的上场、说话、退场。',
          (sim) => new Set(sim.events.filter((event) => event.type === 'enter').map((event) => event.actor)).size >= 2),
      },
    },
    reviewStep('enter-review', '为什么“上场”积木必须放在“说话”前面？', '因为角色要先出现在舞台上，观众才能看到是谁在说话；顺序决定故事是否看得懂。'),
  ],
}

const L05: StoryLesson = {
  id: 'G1-U1-L05',
  unit: 'G1-U1',
  order: 5,
  title: '字幕与旁白',
  story: '片头需要标题字幕，剧情中还要用旁白补充画面外的信息。',
  objective: '给片头加标题字幕，剧情中改用短旁白。',
  extension: '提供一句无障碍说明字幕。',
  startScene: 'forest',
  actors: [{ id: 'fox', name: '狐狸', x: -40, y: 0 }],
  props: [],
  steps: [
    {
      id: 'text-error',
      kind: 'error',
      title: '错误实验：字幕来晚了',
      instruction: '原样运行：角色先说完了，片头字幕才出现。怎么调整？',
      taskCard: '运行错误程序，找出字幕和对白的先后问题。',
      goalText: '片头字幕先出现，再让角色说话。',
      hints: ['看第一帧有没有字幕。', '字幕积木要移到说话前面。', '顺序：开始 → 显示字幕 → 说一句话。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'title-forest', text: '森林剧场 · 第 1 幕' },
        { id: 'fox-welcome', text: '欢迎来到森林剧场！' },
      ],
      starterBlocks: [BLOCK.start, BLOCK.say('fox-welcome'), BLOCK.subtitle('title-forest')],
      goal: {
        checks: [subtitleBeforeFirstSay()],
      },
    },
    {
      id: 'text-guided',
      kind: 'guided',
      title: '引导：先字幕，后对白',
      instruction: '字幕已经放好了。再加上狐狸的对白，让字幕在前。',
      taskCard: '显示片头字幕 → 狐狸说话。',
      goalText: '片头字幕先出现，再出现对白。',
      hints: ['保持字幕在说话前面。', '在字幕后面接说一句话。', '顺序：开始 → 显示字幕 → 说一句话。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'title-forest', text: '森林剧场 · 第 1 幕' },
        { id: 'fox-welcome', text: '欢迎来到森林剧场！' },
      ],
      starterBlocks: [BLOCK.start, BLOCK.subtitle('title-forest')],
      goal: {
        checks: [subtitleBeforeFirstSay()],
      },
    },
    {
      id: 'text-practice',
      kind: 'practice',
      title: '独立练习：字幕加旁白',
      instruction: '先显示字幕，再加一句旁白，最后让狐狸说话。',
      taskCard: '字幕 → 旁白 → 对白。',
      goalText: '字幕和旁白按顺序出现，再开始对白。',
      hints: ['旁白用“说旁白”积木。', '旁白放在字幕之后、对白之前。', '顺序：开始 → 字幕 → 旁白 → 说话。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'title-forest', text: '森林剧场 · 第 1 幕' },
        { id: 'narr-morning', text: '清晨，森林里传来脚步声。' },
        { id: 'fox-welcome', text: '欢迎来到森林剧场！' },
      ],
      starterBlocks: [],
      goal: {
        // OPS-078: the old checks only counted event types in order — any
        // subtitle, any narration, any line of dialogue passed. The lesson
        // teaches these exact three lines, so the check names them.
        checks: [captionLinesInOrder([
          { type: 'subtitle', line: 'title-forest' },
          { type: 'narrate', line: 'narr-morning' },
          { type: 'say', line: 'fox-welcome' },
        ])],
      },
    },
    {
      id: 'text-creative',
      kind: 'creative',
      title: '创意：加一句无障碍说明',
      instruction: '给画面加第二句说明字幕，让听不到声音的观众也能看懂。',
      taskCard: '字幕 → 旁白 → 第二句说明字幕。',
      goalText: '有字幕和旁白，并额外加一句说明字幕。',
      hints: ['再放一块“显示字幕”。', '说明可以写角色在做什么。', '例如“狐狸从左边走上舞台”。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'title-forest', text: '森林剧场 · 第 1 幕' },
        { id: 'narr-morning', text: '清晨，森林里传来脚步声。' },
        { id: 'sub-access', text: '狐狸从左边走上舞台，向观众挥手。' },
        { id: 'fox-welcome', text: '欢迎来到森林剧场！' },
      ],
      starterBlocks: [],
      goal: {
        // OPS-078: the old check only required subtitle-then-narration —
        // the accessibility caption itself was never checked.
        checks: [subtitleThenNarration(), subtitleLine('sub-access', '狐狸从左边走上舞台，向观众挥手。')],
        extension: atLeast('subtitle', 2, '说明字幕'),
      },
    },
    reviewStep('text-review', '字幕和旁白分别在什么时候用？', '字幕放在片头或在没有对白时说明画面，旁白补充画面外的故事信息。'),
  ],
}

const L06: StoryLesson = {
  id: 'G1-U1-L06',
  unit: 'G1-U1',
  order: 6,
  title: '完整森林童话',
  story: '把开场、相遇、冲突、结尾四部分连成一个能演出的狐狸兔子故事。',
  objective: '完成开场、相遇、冲突、结尾四部分的狐狸兔子故事。',
  extension: '设计两个不同的结局。',
  startScene: 'forest',
  actors: [
    { id: 'fox', name: '狐狸', x: -60, y: 0 },
    { id: 'rabbit', name: '兔子', x: 60, y: 0, visible: false },
  ],
  props: [],
  steps: [
    {
      id: 'story-error',
      kind: 'error',
      title: '错误实验：故事只有相遇',
      instruction: '原样运行：有开场和相遇，却直接结束了。缺了哪一部分？',
      taskCard: '运行错误程序，找出故事缺少的部分。',
      goalText: '开场 → 相遇 → 冲突 → 结尾，四部分完整。',
      hints: ['数一数故事出现了几个部分。', '相遇后需要冲突和结尾。', '加上夜晚转场和结尾播报。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'fox-open', text: '欢迎来到森林剧场！' },
        { id: 'rabbit-meet', text: '狐狸，我终于找到你了！' },
        { id: 'end-happy', text: '他们一起迎来了森林的夜晚。' },
      ],
      starterBlocks: [BLOCK.start, BLOCK.say('fox-open'), BLOCK.switchCharacter, BLOCK.say('rabbit-meet')],
      goal: {
        checks: [fourPartStory('forest', 'night_forest'), announcement('end-happy')],
      },
    },
    {
      id: 'story-guided',
      kind: 'guided',
      title: '引导：补齐相遇与冲突',
      instruction: '开头已经有狐狸的开场。加上兔子相遇、夜晚冲突和结尾播报。',
      taskCard: '开场 → 兔子相遇 → 夜晚冲突 → 播报结尾。',
      goalText: '四部分齐全，并且有结尾播报。',
      hints: ['先切到兔子再说相遇台词。', '冲突部分切到夜晚森林。', '最后用“播报结果”说结尾。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'fox-open', text: '欢迎来到森林剧场！' },
        { id: 'rabbit-meet', text: '狐狸，我终于找到你了！' },
        { id: 'end-happy', text: '他们一起迎来了森林的夜晚。' },
      ],
      starterBlocks: [BLOCK.start, BLOCK.scene('forest'), BLOCK.say('fox-open')],
      goal: {
        checks: [fourPartStory('forest', 'night_forest'), announcement('end-happy')],
      },
    },
    {
      id: 'story-practice',
      kind: 'practice',
      title: '独立练习：自己编排四部分',
      instruction: '不用预置程序，自己搭一个完整故事：开场、相遇、冲突、结尾都要真实运行。',
      taskCard: '从空白开始搭四部分故事。',
      goalText: '四部分完整，结尾有播报。',
      hints: ['开始积木先放。', '两位角色都要说话。', '冲突可以用切到夜晚森林来表示。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'fox-open', text: '欢迎来到森林剧场！' },
        { id: 'rabbit-meet', text: '狐狸，我终于找到你了！' },
        { id: 'end-happy', text: '他们一起迎来了森林的夜晚。' },
      ],
      starterBlocks: [],
      goal: {
        checks: [fourPartStory('forest', 'night_forest'), announcement('end-happy')],
      },
    },
    {
      id: 'story-creative',
      kind: 'creative',
      title: '创意：两个不同的结局',
      instruction: '保留完整四部分，再让故事出现两个不同的结尾播报。',
      taskCard: '完整故事 + 两个不同结局。',
      goalText: '故事完整，并播出两个不同的结局。',
      hints: ['结尾可以一个开心、一个紧张。', '放两块“播报结果”，选不同台词。', '两个结局都要在运行时真的出现。'],
      allowedBlocks: STORY_BLOCKS,
      sayChoices: [
        { id: 'fox-open', text: '欢迎来到森林剧场！' },
        { id: 'rabbit-meet', text: '狐狸，我终于找到你了！' },
        { id: 'end-happy', text: '他们一起迎来了森林的夜晚。' },
        { id: 'end-sad', text: '狐狸转身离开，森林安静下来。' },
      ],
      starterBlocks: [],
      goal: {
        checks: [fourPartStory('forest', 'night_forest'), atLeast('announce', 1, '结局播报'), dialogueOrder('fox', 'fox-open')],
        extension: check('two_endings', '两个不同结局', 'one_ending_only',
          '再加一块播报，选一句不同的结局台词。',
          (sim) => new Set(sim.events.filter((event) => event.type === 'announce').map((event) => event.value)).size >= 2),
      },
    },
    reviewStep('story-review', '为什么完整故事需要“冲突”这一部分？', '因为冲突让故事有变化：角色遇到问题，观众才想知道接下来会发生什么。'),
  ],
}

export const G1_U1_REST_LESSONS: StoryLesson[] = [L03, L04, L05, L06]
