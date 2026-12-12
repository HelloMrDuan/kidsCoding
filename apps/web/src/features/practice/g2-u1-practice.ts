/**
 * G2-U1 课后练习（真实 Scratch VM 实验台）。
 *
 * 不复制课堂：每道练习直接复用 scratch-g2 实验台里已经存在的真实任务与
 * 判定（practiceB / debug / create），只给练习单独的目标、场景、提示和
 * 草稿键。基础换一个目标，进阶修一个真实错误，创作由孩子自己决定作品，
 * 审美与同伴反馈不在这里伪造。
 */
import { g2u1ScratchLessons, type G2Lesson, type G2Task } from '@/content/curriculum/g2-u1-scratch-lessons'

import { g2PracticePlatform } from './g2-golden-lessons'
import type { ScratchPracticeExercise, ScratchPracticeLevel, UnitPracticeProject } from './practice-model'

const U1 = 'G2-U1'

type PracticeSpec = {
  kind: ScratchPracticeExercise['kind']
  taskId: G2Task['id']
  title: string
  scenario: string
  /** Practice goal: must differ from the classroom task goal, not just its wording. */
  goal: string
  minutes: [number, number]
  hints: [string, string, string]
  transfer: string
  openEnded?: boolean
  /** Golden workbench migration (OPS-088): route this exercise to ScratchCourseEditor. */
  platform?: ScratchPracticeExercise['platform']
}

function makeExercise(lesson: G2Lesson, spec: PracticeSpec): ScratchPracticeExercise {
  const task = lesson.tasks.find((item) => item.id === spec.taskId)
  if (!task) throw new Error(`${lesson.id} 缺少真实任务 ${spec.taskId}`)
  return {
    id: `${lesson.id}/${spec.kind}`,
    lessonId: lesson.id,
    unitId: U1,
    track: 'G2',
    kind: spec.kind,
    engine: 'scratch',
    title: spec.title,
    scenario: spec.scenario,
    goal: spec.goal,
    minutes: spec.minutes,
    hints: spec.hints,
    allowedBlocks: [],
    starterBlocks: [],
    transfer: spec.transfer,
    sourceLessonId: lesson.id,
    taskId: spec.taskId,
    ...g2PracticePlatform(lesson.id, spec.platform),
    requiredCapabilities: [task.skill],
    openEnded: spec.openEnded ?? spec.kind === 'creative',
  }
}

function level(lesson: G2Lesson, specs: [PracticeSpec, PracticeSpec, PracticeSpec]): ScratchPracticeLevel {
  return {
    lessonId: lesson.id,
    unitId: U1,
    track: 'G2',
    exercises: [
      makeExercise(lesson, specs[0]),
      makeExercise(lesson, specs[1]),
      makeExercise(lesson, specs[2]),
    ],
  }
}

export const G2_U1_PRACTICE = {
  'G2-U1-L01': level(g2u1ScratchLessons['G2-U1-L01'], [
    {
      kind: 'basic',
      taskId: 'practiceB',
      title: '小鸟回窝',
      scenario: '傍晚的公园里，小鸟要自己飞回大树上的鸟窝。换一个时间和位置，参数要你自己估。',
      goal: '把小鸟移到鸟窝区（x 80～150、y 45～95），再点一下小橘猫让它开口；两件事都要在真实 VM 里看到结果。',
      minutes: [5, 10],
      hints: [
        '先选中小鸟，找到它绿旗下面“移到 x y”的两个数字。',
        '鸟窝在大树右边上方：x 大约 80～150，y 大约 45～95，很多组数字都可以。',
        '改好数字后先点“应用积木”，再点绿旗；然后到舞台上点小橘猫，确认 VM 里它真的开口。',
      ],
      transfer: '课堂在春日公园示范；练习换到傍晚，要求孩子自己估出鸟窝坐标，不再由课堂步骤带着点。',
    },
    {
      kind: 'advanced',
      taskId: 'debug',
      title: '舞台搬不动',
      scenario: '孩子想把整个舞台往右挪一点，结果背景一动不动。先看真实结果，再找到该动的是谁。',
      goal: '先把移动积木拼到舞台上运行一次，看到 VM 报告舞台没有动；再把小鸟修到鸟窝区，用同一次练习里的 VM 结果确认修复。',
      minutes: [10, 15],
      hints: [
        '看现象：你让“舞台”移到新位置，Scratch VM 报告舞台的坐标前后一样，背景完全没有动。',
        '想原因：舞台是背景，不是精灵。Scratch 里只有精灵才有 x、y 位置，所以给舞台的移动积木不会生效。',
        '去修复：在角色区选中“小鸟”，修改它“移到 x y”里的数字（鸟窝约 x 80～150、y 45～95），应用后点绿旗，查看 VM 里小鸟的新位置。',
      ],
      transfer: '课堂先学“舞台和精灵”的概念；练习把错误搬到真实操作里，让孩子用 VM 的坐标结果自己判断。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '我的开场白',
      scenario: '给小橘猫写一句只属于你的开场白，还可以把它请到舞台上你喜欢的位置。',
      goal: '把小橘猫的话换成一句不是默认的问候，同时让小鸟停在鸟窝区；两件事都要在 VM 里真的发生。',
      minutes: [15, 30],
      hints: [
        '先想好一句 1～20 个字的开场白，不照抄课堂那句。',
        '点小橘猫，在下面对话输入框里改，再点“应用积木”；顺手把小鸟的“移到 x y”调到鸟窝区。',
        '到舞台上点小橘猫，确认 VM 里真的说出新句子；再点绿旗确认小鸟的位置，最后导出 .sb3 留作作品。',
      ],
      transfer: '课堂只示范改一句台词；练习把台词、位置和保存都交给孩子决定，只由 VM 验证台词真的说出。',
    },
  ]),

  'G2-U1-L02': level(g2u1ScratchLessons['G2-U1-L02'], [
    {
      kind: 'basic',
      taskId: 'practiceB',
      title: '点一下跳舞',
      scenario: '演出加演一段：点小橘猫一下，让它自己跳一段至少换 3 次造型的舞，再让小鸟也换一次造型。节奏快慢由你决定。',
      goal: '点小橘猫后 VM 记录到至少 3 次造型变化，再点小鸟记录到至少 1 次造型变化；两个角色都要真的动起来。',
      minutes: [5, 10],
      hints: [
        '先选中小橘猫，找到“当角色被点击”下面“重复（ ）次”。',
        '次数改成 3 或更多；等待秒数在 0.2～1.0 之间选一个你喜欢的节奏。',
        '先点“应用积木”，依次点小橘猫和小鸟，数一数 VM 真的记录了几次造型变化。',
      ],
      transfer: '课堂用绿旗示范换造型；练习改成点击触发的一段舞，次数和节奏都由孩子组合。',
    },
    {
      kind: 'advanced',
      taskId: 'debug',
      title: '舞台换不了装',
      scenario: '有人把“换成挥手造型”拼到了舞台上，小橘猫却没有变化。先看 VM 的真实结果再修。',
      goal: '先在舞台上运行“换成挥手造型”，看到 VM 报告舞台没变；再回到小橘猫，让它在绿旗下真的换成“挥手”。',
      minutes: [10, 15],
      hints: [
        '看现象：你让“舞台”换成“挥手”造型，Scratch VM 报告舞台背景和小橘猫的造型都没有变化。',
        '想原因：“挥手”是小橘猫这个精灵的造型，舞台只有自己的背景（演出舞台），找不到叫“挥手”的造型。',
        '去修复：在角色区选中“小橘猫”，把它绿旗下面“换成（ ）造型”改成“挥手”，应用后点绿旗，确认 VM 里小橘猫的造型真的变成挥手。',
      ],
      transfer: '课堂先认识造型属于精灵；练习让孩子亲手把造型积木放错对象，再看 VM 证明谁才该换。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '小鸟换装',
      scenario: '让小鸟也加入演出：给它选一个出场造型，再按你的节奏安排小橘猫的舞。',
      goal: '让小鸟在绿旗下换成“展翅”，同时把小橘猫的舞加到至少 4 次造型变化；两个结果都要由 VM 确认。',
      minutes: [15, 30],
      hints: [
        '先点小鸟，找到它绿旗下面“换成（ ）造型”。',
        '把小鸟出场造型改成“展翅”，应用后点绿旗确认 VM 里的造型变了。',
        '再回到小橘猫，把重复次数加到 4 次或更多；点它确认 VM 记录到至少 4 次造型变化，最后导出 .sb3。',
      ],
      transfer: '课堂示范小橘猫换造型；练习让孩子同时安排两个角色，组合方式和节奏不设唯一答案。',
    },
  ]),

  'G2-U1-L03': level(g2u1ScratchLessons['G2-U1-L03'], [
    {
      kind: 'basic',
      taskId: 'practiceB',
      title: '小鸟唱新歌',
      scenario: '音乐会换节目：这次不要“叽叽”，要让小鸟点一下唱“啾啾”。',
      goal: '让舞台在绿旗下换成绿色草地，再点小鸟播放“啾啾”；背景和声音都要在 VM 里被记录。',
      minutes: [5, 10],
      hints: [
        '先选中小鸟，找到“当角色被点击 → 播放声音（ ）”。',
        '声音下拉框里只有小鸟自己的声音，选“啾啾”；再选中舞台，把绿旗背景换成绿色草地。',
        '先点“应用积木”，再点绿旗看 VM 的背景，然后点小鸟，看 VM 的声音记录里是不是“啾啾”。',
      ],
      transfer: '课堂由舞台示范背景和声音；练习换到小鸟的点击事件，让孩子自己找到属于这个精灵的声音。',
      platform: 'g2-golden',
    },
    {
      kind: 'advanced',
      taskId: 'debug',
      title: '铃声停不下',
      scenario: '开幕铃一直“叮咚叮咚”响，把主持人的话都盖住了。先听真实次数，再修脚本。',
      goal: '先让开幕铃在重复里响多次，看到 VM 记录不止一次；再修成只响一次，并且让背景是绿色草地。',
      minutes: [10, 15],
      hints: [
        '看现象：点一次绿旗，Scratch VM 记录舞台的“开幕铃”播放了不止一次。',
        '想原因：“播放声音（开幕铃）”放在“重复执行 3 次”里面，重复几次它就播放几次。',
        '去修复：选中“舞台”，把“重复执行（ ）次”改成 1 次，同时把背景换成绿色草地，应用后再点绿旗确认。',
      ],
      transfer: '课堂先观察重复里的声音；练习让孩子自己做“听次数 → 找位置 → 改次数”的完整修复。',
      platform: 'g2-golden',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '我的音乐会',
      scenario: '给小橘猫写一句新的主持词，再安排绿色草地和只响一次的开幕铃。',
      goal: '把主持词换成你写的一句，让绿色草地和只响一次的开幕铃同时成立，再点小鸟播放“啾啾”。',
      minutes: [15, 30],
      hints: [
        '先想一句 1～20 个字的主持词，不照抄课堂那句。',
        '点小橘猫改台词；再选中舞台，把背景换成绿色草地、铃声响一次。',
        '点绿旗和小橘猫各验证一次，再点小鸟确认啾啾也响了，最后导出 .sb3。',
      ],
      transfer: '课堂示范单个背景/声音操作；练习把主持词、背景和铃声组合成孩子自己的开场，验收只查真实运行结果。',
      platform: 'g2-golden',
    },
  ]),

  'G2-U1-L04': level(g2u1ScratchLessons['G2-U1-L04'], [
    {
      kind: 'basic',
      taskId: 'practiceB',
      title: '风车转九十度',
      scenario: '风车今天只转四分之一圈。次数和每次角度都由你配，只要 VM 量出来正好 90 度。',
      goal: '让风车被点击后总共转 90 度，同时让小橘猫在绿旗下走到小鱼区；两个角色都要在 VM 里留下结果。',
      minutes: [5, 10],
      hints: [
        '先选中风车，找到点击脚本里的“重复执行（ ）次”和“右转（ ）度”。',
        '次数 × 每次度数 = 90：1×90、2×45、3×30、6×15 都可以；再选中小橘猫调好方向和步数。',
        '先点“应用积木”，点风车看 VM 记录的总角度，再点绿旗看小橘猫是否进了小鱼区。',
      ],
      transfer: '课堂由小橘猫示范移动；练习换到风车旋转，孩子自己用乘法组合出目标角度。',
    },
    {
      kind: 'advanced',
      taskId: 'debug',
      title: '小橘猫走反了',
      scenario: '点绿旗后小橘猫不是走向小鱼，而是往左越走越远。先看 VM 的 x 变化。',
      goal: '先点绿旗看到小橘猫往左走（VM 的 x 变小），再把方向修好，让它在之后的运行里到达小鱼区。',
      minutes: [10, 15],
      hints: [
        '看现象：点绿旗后，Scratch VM 里小橘猫的 x 从 -100 变成了 -200，它朝左边走了。',
        '想原因：“移动 100 步”会沿着精灵面向的方向走；现在它面向 -90，也就是左边。',
        '去修复：选中小橘猫，把“面向（ ）方向”改成 90，应用后再点绿旗，调到 VM 里 x 进入小鱼区。',
      ],
      transfer: '课堂先学“面向决定移动方向”；练习把真实错误交还给孩子，用 VM 的坐标变化判断方向错在哪。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '风车转一圈',
      scenario: '庆祝时刻：让风车点一下正好转一整圈，再给小橘猫写一句到达小鱼区时说的话。',
      goal: '让风车分别完成 90 度和 360 度的运行，让小橘猫到达小鱼区，并给它换一句你写的到达台词。',
      minutes: [15, 30],
      hints: [
        '先想好风车一整圈的组合：12×30、4×90、6×60 都可以；也先做一次 90 度。',
        '再选中小橘猫，改它到达时说的话（1～20 个字）。',
        '点风车分别验证 90 度和 360 度，再看小橘猫进小鱼区并说出新台词，最后导出 .sb3。',
      ],
      transfer: '课堂只要求四分之一圈；练习扩展到一整圈并加入自写台词，组合和表达都开放。',
    },
  ]),

  'G2-U1-L05': level(g2u1ScratchLessons['G2-U1-L05'], [
    {
      kind: 'basic',
      taskId: 'practiceB',
      title: '小白兔到中间',
      scenario: '开场广播响起，小白兔要从后台跳到舞台正中间。位置由你估，偏差不能太大。',
      goal: '在同一次“开场”广播里，让舞台换成灯光舞台，同时让小白兔站到舞台中间。',
      minutes: [5, 10],
      hints: [
        '先选中小白兔，找到“当接收到（开场）→ 移到 x（ ）”。',
        '舞台正中间 x 是 0，-40～40 之间都算中间；别忘了舞台也要收到同一条“开场”换背景。',
        '先点“应用积木”，再点小橘猫发出广播，看 VM 里背景和小白兔的位置是否同时到位。',
      ],
      transfer: '课堂由舞台收广播换背景；练习换成小白兔的广播响应，孩子自己判断“中间”的坐标范围。',
    },
    {
      kind: 'advanced',
      taskId: 'debug',
      title: '小鸟不开口',
      scenario: '小橘猫已经广播“开场”，舞台和小白兔都动了，只有小鸟没说话。找出它在等什么。',
      goal: '先让小鸟因听错消息保持沉默，再把它改成听“开场”，并换上一句你写的欢迎词。',
      minutes: [10, 15],
      hints: [
        '看现象：点小橘猫后，Scratch VM 记录它广播了“开场”，舞台和小白兔有反应，只有小鸟没说话。',
        '想原因：小鸟的帽子积木是“当接收到（谢幕）”，它在等另一条消息。',
        '去修复：选中小鸟，把“当接收到（ ）”改成“开场”，同时把台词换成你写的一句，应用后再点小橘猫。',
      ],
      transfer: '课堂先理解广播名要一致；练习让孩子通过 VM 的实际广播记录自己找到名字不匹配。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '完整开场',
      scenario: '编排一次完整开场：灯光舞台、小白兔站中间，小鸟说出你写的欢迎词。',
      goal: '连续完成两次完整开场：每次小鸟都开口、舞台换成灯光舞台、小白兔站中间，台词是你写的。',
      minutes: [15, 30],
      hints: [
        '先给小鸟写一句 1～20 个字的欢迎词，不照抄课堂。',
        '确认舞台收到“开场”换灯光舞台，小白兔收到“开场”站到中间。',
        '点小橘猫发出广播，完整做两次，每次都检查 VM 里三件事同时发生，再导出 .sb3。',
      ],
      transfer: '课堂示范单个广播响应；练习让孩子把三个角色的响应组合成一场自己的开场，只验收真实 VM 结果。',
    },
  ]),

  'G2-U1-L06': level(g2u1ScratchLessons['G2-U1-L06'], [
    {
      kind: 'basic',
      taskId: 'practiceB',
      title: '气球飘上彩带',
      scenario: '生日会换了一个更高的彩带：气球要从 y -90 出发，飘到 -40～-20 之间。',
      goal: '让气球飘到彩带区（y -40～-20），同时让蛋糕点亮蜡烛并唱生日歌；两件事都要在 VM 里被记录。',
      minutes: [5, 10],
      hints: [
        '先选中气球，找到“重复执行（ ）次”和“将 y 坐标增加（ ）”。',
        '一共要升高 50～70：5×10、2×30、3×20 都可以；再确认蛋糕的绿旗脚本会点亮蜡烛、唱生日歌。',
        '先点“应用积木”，再点绿旗，看 VM 里气球最后的高度和蛋糕的声音记录。',
      ],
      transfer: '课堂用小橘猫走位示范坐标；练习改成气球上升，孩子自己用“次数 × 每次”控制总高度。',
    },
    {
      kind: 'advanced',
      taskId: 'debug',
      title: '气球抢话',
      scenario: '小橘猫的“生日快乐”还没说完，气球的“许个愿吧”就冒出来了。先看 VM 里的时间。',
      goal: '先让气球抢话，看到 VM 记录重叠；再让它等小橘猫说完，并把小橘猫的话换成你写的祝福。',
      minutes: [10, 15],
      hints: [
        '看现象：点绿旗后 VM 里两个对话框同时在舞台上，气球没有等小橘猫说完。',
        '想原因：小橘猫“说……2 秒”，气球只“等待 0 秒”就开口。',
        '去修复：选中气球，把“等待（ ）秒”改成 2 或更大；再改小橘猫的祝福，应用后点绿旗确认不抢话。',
      ],
      transfer: '课堂先理解等待与顺序；练习让孩子从 VM 的同时说话记录里自己判断等待太短。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '我的生日贺卡',
      scenario: '做一张自己的生日贺卡：小橘猫先说你的祝福，气球后说并飘到彩带，蛋糕点亮蜡烛唱歌。',
      goal: '连续两次做到：小橘猫先说完、气球后说并飘到彩带、蛋糕点蜡烛唱歌，祝福是你写的。',
      minutes: [15, 30],
      hints: [
        '先写一句 1～20 个字的祝福，换掉小橘猫原来的话。',
        '安排气球等小橘猫说完再开口，并飘到彩带高度。',
        '再点蛋糕确认点亮蜡烛和生日歌；完整做两次都成立，最后导出 .sb3 作为贺卡作品。',
      ],
      transfer: '课堂只示范单个角色；练习把三个角色的台词、顺序和动作组合成完整贺卡，表达开放。',
    },
  ]),
} satisfies Record<string, ScratchPracticeLevel>

export const G2_U1_PROJECT: UnitPracticeProject = {
  id: 'G2-U1/project',
  unitId: U1,
  track: 'G2',
  title: '我的第一场 Scratch 小剧场',
  theme: '把 U1 学到的舞台、精灵、造型、声音、移动、广播和顺序组合成一场 20～30 秒的小剧场。',
  knowledge: [
    '舞台与精灵的区别',
    '造型、背景与声音各属于谁',
    '用移动和坐标改变位置',
    '用重复和等待安排节奏',
    '用广播让多个角色配合',
  ],
  goals: [
    '至少两个精灵各有一句自己的台词',
    '至少一次造型或背景变化',
    '至少一次广播让另一个角色响应',
    '整场演出按顺序发生，不互相抢话',
  ],
  engine: 'scratch',
  allowedBlocks: [],
  starterBlocks: [],
  suggestions: [
    '先写一张小剧情卡：谁先说、谁后说、最后谁谢幕。',
    '先让一个角色完整走一遍，再把第二个角色接进来。',
    '用广播连接两个角色；卡住时回看 U1-L05 的收听脚本。',
  ],
  objectiveAcceptance: [
    '真实 Scratch VM 运行后，两个精灵都说出自己保存的台词',
    '造型或背景在运行中真的改变',
    '广播后另一个角色真的开始行动',
    '没有同时抢话；作品导出为可继续编辑的 .sb3',
  ],
  creativeExtensions: ['加第三个角色', '换一套自制造型', '把台词改成自己的故事'],
  showcase: '完成的作品保存在本机作品中心，可重新打开继续编辑；审美和同伴反馈由课堂展示环节人工完成。',
  sourceLessonId: 'G2-U1-L06',
  sourceTaskId: 'create',
  // OPS-088: same golden workbench and real VM classroom `create` judge as the source lesson.
  platform: 'g2-golden',
}
