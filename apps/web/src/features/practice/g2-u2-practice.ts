/**
 * G2-U2 课后练习（动画单元，同一个真实 Scratch VM 实验台）。
 *
 * 编辑器、积木、素材、VM 观察和 .sb3 保存全部复用 scratch-g2；与课堂的
 * 区别写在练习目标与判定里：同一题要把帧速、位置、节拍、广播等两项以上
 * 结果放进同一次真实运行，或连续完成两次，或在课堂阈值上再提高一档。
 * 判定实现见 g2-practice-checks.ts，这里只写孩子看到的任务与三层提示。
 */
import type { G2Lesson, G2Task } from '@/content/curriculum/g2-u1-scratch-lessons'
import { g2u2ScratchLessons } from '@/content/curriculum/g2-u2-scratch-lessons'

import { g2PracticePlatform } from './g2-golden-lessons'
import type { ScratchPracticeExercise, ScratchPracticeLevel, UnitPracticeProject } from './practice-model'

const U2 = 'G2-U2'

type PracticeSpec = {
  kind: ScratchPracticeExercise['kind']
  taskId: G2Task['id']
  title: string
  scenario: string
  goal: string
  minutes: [number, number]
  hints: [string, string, string]
  transfer: string
  openEnded?: boolean
}

function makeExercise(lesson: G2Lesson, spec: PracticeSpec): ScratchPracticeExercise {
  const task = lesson.tasks.find((item) => item.id === spec.taskId)
  if (!task) throw new Error(`${lesson.id} 缺少真实任务 ${spec.taskId}`)
  return {
    id: `${lesson.id}/${spec.kind}`,
    lessonId: lesson.id,
    unitId: U2,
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
    ...g2PracticePlatform(lesson.id),
    requiredCapabilities: [task.skill],
    openEnded: spec.openEnded ?? spec.kind === 'creative',
  }
}

function level(lesson: G2Lesson, specs: [PracticeSpec, PracticeSpec, PracticeSpec]): ScratchPracticeLevel {
  return {
    lessonId: lesson.id,
    unitId: U2,
    track: 'G2',
    exercises: [
      makeExercise(lesson, specs[0]),
      makeExercise(lesson, specs[1]),
      makeExercise(lesson, specs[2]),
    ],
  }
}

export const G2_U2_PRACTICE = {
  'G2-U2-L01': level(g2u2ScratchLessons['G2-U2-L01'], [
    {
      kind: 'basic',
      taskId: 'practiceA',
      title: '看得清的一整圈',
      scenario: '放学了，小橘猫要一步一步走回家。它的腿现在快得看不清，先让一段走路动画既完整又看得清。',
      goal: '在同一次绿旗运行里，小橘猫至少换 4 帧、最后停在“走路1”，并且每帧平均停留至少 0.15 秒。',
      minutes: [5, 10],
      hints: [
        '先只改“重复执行”的次数：4、8、12 这类 4 的倍数，最后才会停在走路1。',
        '再把循环里的“等待”改成 0.2 秒或更大，每帧才停得够久。',
        '点“应用积木”后运行，同时看 VM 记的帧数和“平均每帧多少秒”，两项都满足才算完成。',
      ],
      transfer: '课堂 A 只要求走完整圈；练习把帧数和可见时长放进同一次运行，孩子要同时调次数和等待。',
    },
    {
      kind: 'advanced',
      taskId: 'debug',
      title: '又看得清又到门口',
      scenario: '小橘猫的腿看不清，家也还没走到。修好帧速后，再把它送到门口。',
      goal: '同一次运行里做到：至少 4 帧、最后停在走路1、每帧至少 0.15 秒，并且最后 x 在 100～170 的小屋门口。',
      minutes: [10, 15],
      hints: [
        '先按现象找到“等待 0 秒”，把它改成 0.2 秒以上，让腿看得清。',
        '再算走多远：从 x -160 出发，重复次数 × 步数要落到 260～330 之间。',
        '次数还要是 4 的倍数，这样最后停回走路1；运行后同时核对帧速和门口位置。',
      ],
      transfer: '课堂只练“调帧速”；练习把帧速、完整圈和到达位置捆在同一次运行里，需要综合两个参数。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '我的回家动画',
      scenario: '给你的小橘猫设计一段更长的回家动画，走到门口时说出你自己的话。',
      goal: '让它在一次运行里至少换 8 帧、每帧看得清、停在门口，并说出你写的回家台词。',
      minutes: [15, 30],
      hints: [
        '先选一个 4 的倍数当重复次数（8、12、16…），保证最后停在走路1。',
        '用“次数 × 步数”把终点送进门口，再把等待调到 0.2 秒以上。',
        '最后改掉“我到家啦！”，换成你自己的话；运行确认帧数、位置和台词都由 VM 记录下来。',
      ],
      transfer: '课堂只要求一段回家动画；练习把动画长度、清晰度、终点和自己的台词一起交给孩子设计。',
    },
  ]),

  'G2-U2-L02': level(g2u2ScratchLessons['G2-U2-L02'], [
    {
      kind: 'basic',
      taskId: 'practiceA',
      title: '慢慢过一天',
      scenario: '森林的白天和黑夜现在换得太快，猫头鹰还总在白天醒。先把一天放慢，再让猫头鹰只在夜里叫。',
      goal: '让背景每段至少 3 秒；按停止后，同一次运行里猫头鹰只在夜晚开口，没在白天开口。',
      minutes: [5, 10],
      hints: [
        '先选中舞台，把循环里的等待改成 3 秒或更大。',
        '再去改猫头鹰的“当背景换成（ ）”，让它听夜晚而不是白天。',
        '点绿旗看至少换 2 次背景，按停止；检查观察区里猫头鹰只在夜晚说话。',
      ],
      transfer: '课堂 A 只放慢昼夜；练习要求同时修好猫头鹰的收听背景，并在停止后检查它只在夜里叫。',
    },
    {
      kind: 'advanced',
      taskId: 'debug',
      title: '白天也热闹',
      scenario: '猫头鹰已经只在夜里叫了，可白天的森林太安静。让小橘猫也在白天开口。',
      goal: '同一次运行里：每段至少 3 秒、猫头鹰只在夜晚叫，并且小橘猫在白天开口。',
      minutes: [10, 15],
      hints: [
        '先改小橘猫的“当背景换成（ ）”，让它听白天。',
        '再确认猫头鹰听的是夜晚，两个角色不能听反。',
        '运行后看观察区：背景每段够长、猫头鹰只在夜晚、小橘猫在白天说话。',
      ],
      transfer: '课堂只分别排查两个角色；练习要求两个收听背景同时正确，并在同一次运行里被看到。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '我的森林一昼夜',
      scenario: '给猫头鹰换一句属于你的夜话，再安排一整天的森林。',
      goal: '换一句你写的猫头鹰夜话；运行到每段至少 3 秒、猫头鹰只在夜晚叫、小橘猫在白天开口，按停止后完成。',
      minutes: [15, 30],
      hints: [
        '先改猫头鹰的台词（1～20 字），不要照抄“咕咕，天黑啦！”。',
        '确认猫头鹰听夜晚、小橘猫听白天，舞台等待 3 秒以上。',
        '点绿旗看两段都超过 3 秒，再按停止；确认整段运行里两种叫声各在正确的背景出现。',
      ],
      transfer: '课堂创作只换台词；练习把台词、昼夜长度、两个收听背景和停止后的检查一起纳入。',
    },
  ]),

  'G2-U2-L03': level(g2u2ScratchLessons['G2-U2-L03'], [
    {
      kind: 'basic',
      taskId: 'practiceA',
      title: '四小节稳稳打',
      scenario: '乐队要录四小节节拍：不能多也不能少，每一拍还要一样长。',
      goal: '在同一次运行里打满 4 小节，并且“咚之间”和“重音之后”的平均间隔相差不超过 0.06 秒。',
      minutes: [5, 10],
      hints: [
        '外层重复次数就是小节数：改成 4。',
        '再看两个等待：一个在“咚”后，一个在重音后，要改成同一个数。',
        '运行后同时看观察区的“小节数”和“节奏是否稳定”。',
      ],
      transfer: '课堂 A 只要 4 小节、B 只要节奏稳；练习把两项目标放进同一次运行。',
    },
    {
      kind: 'advanced',
      taskId: 'debug',
      title: '每小节只要四拍',
      scenario: '彩排时每一小节都多出一拍，四小节听起来像五拍子。先找到多出来的那一下。',
      goal: '同一次运行里：正好 4 小节、每小节都 4 拍，并且两个等待一样长让节奏稳下来。',
      minutes: [10, 15],
      hints: [
        '先数一小节：里层“咚”几下，最后重音一下，一共几拍？',
        '把里层重复次数从 4 改成 3，一小节就变回 4 拍。',
        '再把两个等待改成同一个数，运行检查 4 小节、每小节 4 拍且节奏稳。',
      ],
      transfer: '课堂只修“每小节 5 拍”；练习同时要求 4 小节和节奏稳定，两个条件都要在真实声音记录里成立。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '我的两遍节奏表演',
      scenario: '把你的节奏完整表演两遍：重音换成“啪”，开场白也由你来写。',
      goal: '连续两次运行都做到：4 小节、每小节 4 拍、节奏稳、重音全是“啪”，并换一句你写的开场白。',
      minutes: [15, 30],
      hints: [
        '先把重音改成“啪”，再把小橘猫的开场白换成自己的话。',
        '确认外层 4 次、里层 3 次“咚”，两个等待一样长。',
        '完整运行两次，每次都检查 4 小节、四拍、节奏稳；两遍都成立才算完成。',
      ],
      transfer: '课堂创作只要求一遍；练习要求连续两遍稳定复现，检验孩子是否真的掌握了节奏参数而不是碰巧通过。',
    },
  ]),

  'G2-U2-L04': level(g2u2ScratchLessons['G2-U2-L04'], [
    {
      kind: 'basic',
      taskId: 'practiceA',
      title: '扇着翅膀飞回起点',
      scenario: '蝴蝶绕花园飞一圈，不光要回到起点，还要让人看清它一路扇翅膀。',
      goal: '同一次运行里：总共转满 360 度的整数倍、回到起点 12 步以内，并且至少换 10 帧造型。',
      minutes: [5, 10],
      hints: [
        '先让“次数 × 每次度数”等于 360 的整数倍，比如 8×45、6×60。',
        '再把次数加到 10 以上，让蝴蝶一路上多扇几次翅膀。',
        '运行后同时看“总共转了多少度”“离起点多远”“换了几帧”。',
      ],
      transfer: '课堂 A 只要求回到起点；练习要求回到起点并且至少扇 10 次翅膀，把角度与动画帧数合在一起。',
    },
    {
      kind: 'advanced',
      taskId: 'practiceB',
      title: '两圈并看清翅膀',
      scenario: '这次蝴蝶要绕两圈，还要一路扇动翅膀。',
      goal: '同一次运行里：总共转 720 度、回到起点 12 步以内，并且至少换 10 帧造型。',
      minutes: [10, 15],
      hints: [
        '两圈是 720 度：8×90、12×60、16×45 都可以。',
        '次数同时决定扇翅膀的帧数，选一个 10 以上的组合。',
        '运行后核对总角度 720、离起点不超过 12 步、帧数至少 10。',
      ],
      transfer: '课堂 B 只要求 720 度；练习额外要求至少 10 帧，孩子要在两个约束下选参数。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '我的圆舞曲',
      scenario: '给蝴蝶编一段更细腻的飞行：至少两圈，翅膀扇得更多，回来说一句你自己的话。',
      goal: '同一次运行里：至少 20 帧、总共转 720 度以上、回到起点 12 步以内，并说出你写的台词。',
      minutes: [15, 30],
      hints: [
        '次数至少 20，每次转角选小一点，路线才更圆：20×18、24×15、30×12。',
        '步数不要太大，保证还能回到起点 12 步以内。',
        '最后换掉“我飞回花朵啦！”，运行确认帧数、角度、距离和台词四项都成立。',
      ],
      transfer: '课堂创作只要求 10 帧；练习提高到 20 帧并保留两圈，要求孩子理解“次数越多圈越圆”。',
    },
  ]),

  'G2-U2-L05': level(g2u2ScratchLessons['G2-U2-L05'], [
    {
      kind: 'basic',
      taskId: 'practiceA',
      title: '同时登场说新词',
      scenario: '森林剧场要两只精灵一起亮相，而且台词都由你来写。',
      goal: '一次“开演”广播里，两只精灵都开口、相差不超过 0.15 秒，并且各自说的是你写的新台词。',
      minutes: [5, 10],
      hints: [
        '先修好小白兔的收听消息，让它和狐狸都听“开演”。',
        '把小白兔的“上台前等待”改成 0，两只才会同时开口。',
        '再改狐狸和兔子的台词，运行后确认同时开口且两句话都不是原来的。',
      ],
      transfer: '课堂 A 只要求同时登场；练习要求同时登场并且两句台词都改写，同步与表达一起检查。',
    },
    {
      kind: 'advanced',
      taskId: 'practiceB',
      title: '晚一秒说新词',
      scenario: '导演要一版“兔子晚 1 秒登场”，台词也换成你们自己的。',
      goal: '一次“开演”广播里，小白兔比小狐狸晚 0.9～1.1 秒开口，并且两只都说出你写的新台词。',
      minutes: [10, 15],
      hints: [
        '先把小白兔的收听消息改成“开演”。',
        '再把“上台前等待”调成 1.0 秒，观察区会显示兔子比狐狸晚多少。',
        '最后改写两句台词，运行确认时间差落在 0.9～1.1 秒。',
      ],
      transfer: '课堂 B 只调等待；练习要求时间差与两句新台词同时成立，孩子要同时管时序和内容。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '两版开场',
      scenario: '给同一段开场排两版：一版同时亮相，一版兔子晚 1 秒，两版都用你们自己的台词。',
      goal: '两次运行分别做到“同时登场”和“晚 0.9～1.1 秒”，两版里两只精灵都说出你写的新台词。',
      minutes: [15, 30],
      hints: [
        '先写好狐狸和兔子各自的台词，两版都保留。',
        '第一版把兔子等待改成 0，完整运行一次。',
        '第二版把等待改成 1.0 秒，再完整运行一次；两次的观察区结果都要留下。',
      ],
      transfer: '课堂创作只排一版；练习要求在同一个作品里复现两种时序，检验对“等待决定登场时间”的迁移。',
    },
  ]),

  'G2-U2-L06': level(g2u2ScratchLessons['G2-U2-L06'], [
    {
      kind: 'basic',
      taskId: 'practiceA',
      title: '踩着鼓点的三十秒',
      scenario: '短片要送去展映：中段的舞步必须踩上鼓点，整片还要够长。',
      goal: '一次放映里：中段每一帧都踩在鼓点上，并且三幕齐全、从开场到谢幕共 30～60 秒。',
      minutes: [5, 10],
      hints: [
        '先让中段猫和鼓的等待一样长，舞步才会踩点。',
        '再把舞台开头和中段的等待调大，让全片达到 30 秒以上。',
        '完整放映一次，同时检查“是否同步”“三幕是否齐全”“总时长”。',
      ],
      transfer: '课堂 A 只要求同步、B 只要求长度；练习把同步、三幕和时长放进同一次放映。',
    },
    {
      kind: 'advanced',
      taskId: 'practiceB',
      title: '三十秒短片完美谢幕',
      scenario: '短片够长了，可谢幕后鼓声还在响。把结尾也修干净。',
      goal: '一次放映里：三幕齐全、总时长 30～60 秒，并且结尾用“停止全部脚本”后没有任何脚本继续运行。',
      minutes: [10, 15],
      hints: [
        '先把开头和中段的等待调到全片 30～60 秒。',
        '再看结尾的停止选项：只停“这个脚本”停不住鼓的循环。',
        '改成“停止全部脚本”，完整放映确认谢幕后没有换帧或鼓声。',
      ],
      transfer: '课堂 B 只看长度、调试只看停止；练习要求长度和干净结尾在一次放映里同时成立。',
    },
    {
      kind: 'creative',
      taskId: 'create',
      title: '我的完整音乐短片',
      scenario: '做一部能完整放映的个人短片：三幕、踩点、够长、干净收尾，开场和谢幕都说你自己的话。',
      goal: '一次放映里：三幕齐全、中段踩点、总时长 30～60 秒、结尾全部停止，开场白和谢幕词都是你写的新句子。',
      minutes: [15, 30],
      hints: [
        '先写开场白和谢幕词（各 1～20 字），换掉原来的两句。',
        '让中段猫和鼓等待一致，再把两幕长度调到 30～60 秒。',
        '结尾用“停止全部脚本”，完整放映一次核对五项条件，再保存 .sb3。',
      ],
      transfer: '课堂创作只要求三幕和停止；练习把同步、时长、干净收尾和自己的两句台词全部纳入同一次放映。',
    },
  ]),
} satisfies Record<string, ScratchPracticeLevel>

export const G2_U2_PROJECT: UnitPracticeProject = {
  id: 'G2-U2/project',
  unitId: U2,
  track: 'G2',
  title: '我的动画音乐短片',
  theme: '把帧动画、循环节奏、广播同步和短片结构组合成一部能完整放映、重新打开的动画短片。',
  knowledge: [
    '帧动画与循环',
    '永远循环与停止',
    '嵌套循环与节拍',
    '广播同步与时间差',
    '三幕结构与干净收尾',
  ],
  goals: [
    '至少两个角色各有自己的动画或声音',
    '中段的动画和声音踩同一个节拍',
    '整片 30～60 秒，三幕齐全',
    '结尾后所有脚本停下，作品可重新打开',
  ],
  engine: 'scratch',
  allowedBlocks: [],
  starterBlocks: [],
  suggestions: [
    '先画一张三幕卡：开头、中段、结尾各发生什么。',
    '先把中段的猫和鼓调同步，再安排两幕长度。',
    '卡住时回看 U2-L06 的观察区，按缺口逐项补。',
  ],
  objectiveAcceptance: [
    '真实 Scratch VM 放映后，中段每一帧都与鼓点对齐',
    '三幕广播都出现，整片时长在 30～60 秒',
    '谢幕后没有脚本继续运行',
    '作品导出为可继续编辑的 .sb3，重新导入后能再次完整放映',
  ],
  creativeExtensions: ['加第二段鼓点', '换一套自制造型', '把台词改成自己的故事'],
  showcase: '完成的作品保存在本机作品中心，可重新打开继续编辑；审美和同伴反馈由课堂展示环节人工完成。',
  sourceLessonId: 'G2-U2-L06',
  sourceTaskId: 'create',
  // OPS-088: same golden workbench and real VM classroom `create` judge as the source lesson.
  platform: 'g2-golden',
}
