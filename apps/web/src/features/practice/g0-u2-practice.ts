/**
 * G0-U2 课后练习：仍然使用课堂真实的事件引擎与舞台，练习目标是新的场景与组合，
 * 不复制课堂关卡的答案。每个角色只改自己的脚本；通过由 checkEventGoal 判定。
 */
import type { EventActor, EventLevel } from '@/features/lessons/event/event-engine'

import type {
  EventPracticeExercise,
  EventPracticeLevel,
  PracticeHints,
  UnitPracticeProject,
} from './practice-model'

const UNIT = 'G0-U2'
const TRACK = 'G0' as const

const HATS = ['when_start', 'when_clicked', 'when_bell']
const BASIC_BLOCKS = ['when_start', 'when_clicked', 'wake_up', 'say_hello']
const FLAG_BLOCKS = ['when_start', 'when_clicked', 'say_hello', 'raise_flag']
const BELL_BLOCKS = [...HATS, 'say_hello', 'send_bell']
/** OPS-070（P0-5a）：L03 进阶独用——兔子要先“吓一跳”再摇铃，基础/创作两题不需要。 */
const BELL_SURPRISE_BLOCKS = [...HATS, 'say_hello', 'show_surprise', 'send_bell']
const THEATRE_BLOCKS = [...HATS, 'enter_stage', 'say_hello', 'show_surprise', 'send_bell']
const APPLE_BLOCKS = [...HATS, 'fall_down', 'send_bell', 'show_surprise']
const MEETING_BLOCKS = [...HATS, 'enter_stage', 'say_hello', 'show_surprise', 'send_bell']

const fox = (over: Partial<EventActor> = {}): EventActor => ({ id: 'fox', name: '小狐狸', can: ['wake_up', 'say_hello', 'send_bell'], x: 30, y: 64, asleep: true, ...over })
const rabbit = (over: Partial<EventActor> = {}): EventActor => ({ id: 'rabbit', name: '小兔子', can: ['wake_up', 'say_hello', 'show_surprise', 'send_bell'], x: 70, y: 66, asleep: true, ...over })
const bird = (over: Partial<EventActor> = {}): EventActor => ({ id: 'bird', name: '小鸟', can: ['wake_up', 'say_hello', 'enter_stage', 'show_surprise'], x: 52, y: 30, asleep: true, ...over })
const frog = (over: Partial<EventActor> = {}): EventActor => ({ id: 'frog', name: '小青蛙', can: ['enter_stage', 'say_hello', 'show_surprise'], x: 82, y: 66, offstage: true, ...over })
const squirrel = (over: Partial<EventActor> = {}): EventActor => ({ id: 'squirrel', name: '松鼠', can: ['send_bell', 'say_hello'], x: 24, y: 60, ...over })

const GLADE: EventLevel = { actors: [fox(), rabbit(), bird({ asleep: false })], scenery: 'morning-glade' }
const FLAGS: EventLevel = { actors: [fox({ can: ['say_hello', 'raise_flag'], asleep: false, x: 34 }), rabbit({ can: ['say_hello', 'raise_flag', 'show_surprise'], asleep: false, x: 66 }), bird({ can: ['say_hello', 'enter_stage'], offstage: true, asleep: false })], scenery: 'stage-flags' }
const BELL: EventLevel = { actors: [fox({ can: ['send_bell', 'say_hello'], asleep: false, x: 24 }), rabbit({ can: ['say_hello', 'show_surprise', 'send_bell'], asleep: false, x: 52 }), bird({ can: ['say_hello'], asleep: false, x: 78 })], scenery: 'bell-tree' }
const THEATRE: EventLevel = { actors: [fox({ can: ['say_hello', 'enter_stage'], asleep: false, x: 30 }), rabbit({ can: ['show_surprise', 'send_bell'], asleep: false, x: 50 }), bird({ can: ['enter_stage', 'say_hello'], offstage: true, asleep: false, x: 70 })], scenery: 'two-doors' }
const THEATRE_GUESTS: EventLevel = { actors: [rabbit({ can: ['say_hello', 'send_bell'], asleep: false, x: 50 }), fox({ can: ['enter_stage', 'say_hello'], offstage: true, asleep: false, x: 28 }), bird({ can: ['enter_stage', 'say_hello'], offstage: true, asleep: false, x: 72 })], scenery: 'two-doors' }
const ORCHARD: EventLevel = {
  actors: [
    { id: 'tree', name: '苹果树', can: [], x: 32, y: 44, size: 34 },
    { id: 'apple', name: '苹果', can: ['fall_down', 'send_bell'], x: 44, y: 22, size: 9, fallY: 80 },
    fox({ id: 'fox', can: ['show_surprise', 'send_bell'], asleep: false, x: 62 }),
    rabbit({ can: ['show_surprise', 'send_bell'], asleep: false, x: 84, size: 16 }),
  ],
  scenery: 'apple-tree',
}
const MEETING: EventLevel = {
  actors: [
    fox({ can: ['enter_stage', 'say_hello', 'show_surprise'], offstage: true, asleep: false, x: 24 }),
    rabbit({ can: ['show_surprise', 'send_bell'], asleep: false, x: 50 }),
    bird({ can: ['enter_stage', 'say_hello'], offstage: true, asleep: false, x: 76 }),
    frog(),
  ],
  scenery: 'meeting-stage',
}
const MEETING_DUO: EventLevel = {
  actors: [
    fox({ can: ['enter_stage', 'say_hello', 'show_surprise'], offstage: true, asleep: false, x: 20 }),
    rabbit({ can: ['show_surprise', 'send_bell'], asleep: false, x: 44 }),
    bird({ can: ['enter_stage', 'say_hello'], offstage: true, asleep: false, x: 66 }),
    frog({ can: ['enter_stage', 'say_hello'], offstage: true, x: 86 }),
  ],
  scenery: 'meeting-stage',
}

const base = {
  unitId: UNIT,
  track: TRACK,
  engine: 'event' as const,
  starterBlocks: [],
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
    ...base,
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
    transfer: '换个角色、换个触发时机或换一段顺序，仍然由真实事件引擎检查，不是课堂原题重播。',
    ...extra,
  }
}

const NO_START = { interaction: { kind: 'start' as const }, effects: [] as [] }

const L01: EventPracticeLevel = {
  lessonId: 'G0-U2-L01',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    ex(
      'G0-U2-L01', 'basic', '点醒午睡的小狐狸',
      '午后，小狐狸和小兔子都在树荫下打盹。只有手指点到小狐狸，它才醒来打招呼；按开始旗不算数。',
      '点一下小狐狸，让它先醒来、再打招呼；点小兔子时谁都不动。',
      [5, 8],
      ['想一想：是“被点击时”还是“开始时”？', '积木要拼在被点的那位角色名下，别的角色留空。', '小狐狸名下：“被点击时” → 睁开眼睛 → 说早上好。'],
      BASIC_BLOCKS, GLADE, ['fox', 'rabbit'],
      { expectations: [NO_START, { interaction: { kind: 'click', actor: 'fox' }, effects: [['fox', 'wake_up'], ['fox', 'say_hello']] }], probes: [{ kind: 'click', actor: 'rabbit' }, { kind: 'click', actor: 'bird' }] },
      [{ fox: ['when_clicked', 'wake_up', 'say_hello'] }],
      [
        { scripts: { fox: ['when_start', 'wake_up', 'say_hello'] }, failure: 'too_early' },
        { scripts: { rabbit: ['when_clicked', 'wake_up', 'say_hello'] }, failure: 'nothing_happened' },
      ],
    ),
    ex(
      'G0-U2-L01', 'advanced', '两段不同的起床信号',
      '小兔子听到开始旗就醒；小狐狸要等被点到才醒。两段程序要分别挂在不同的角色名下。',
      '按开始旗只叫醒小兔子；再点小狐狸，它才醒来并打招呼。',
      [8, 12],
      ['按开始旗时小兔子没醒：看看小兔子名下的事件。', '两位角色使用不同的事件积木，各管各的。', '小兔子：“开始时” → 睁开眼睛；小狐狸：“被点击时” → 睁开眼睛 → 说早上好。'],
      BASIC_BLOCKS, GLADE, ['fox', 'rabbit'],
      {
        expectations: [
          { interaction: { kind: 'start' }, effects: [['rabbit', 'wake_up']] },
          { interaction: { kind: 'click', actor: 'fox' }, effects: [['fox', 'wake_up'], ['fox', 'say_hello']] },
        ],
      },
      [{ fox: ['when_clicked', 'wake_up', 'say_hello'], rabbit: ['when_start', 'wake_up'] }],
      [
        { scripts: { fox: ['when_clicked', 'wake_up', 'say_hello'], rabbit: ['when_clicked', 'wake_up'] }, failure: 'nothing_happened' },
        { scripts: { fox: ['when_clicked', 'wake_up'], rabbit: ['when_start', 'wake_up'] }, failure: 'missing_effect' },
      ],
      { kind: 'advanced', starterScripts: { fox: ['when_clicked', 'wake_up'], rabbit: ['when_start', 'wake_up'] } },
    ),
    ex(
      'G0-U2-L01', 'creative', '我的点醒卡',
      '林间空地上三位朋友都在睡。你挑一位做“点醒卡”：点它才醒，点另外两位它们继续睡。',
      '选一位朋友，让它被点到时醒来说早上好；别的朋友点不动。',
      [15, 25],
      ['先在上面选角色，再在它的名下拼积木。', '“被点击时”只会听手指点到的那位角色。', '例如选小鸟：小鸟名下“被点击时 → 睁开眼睛 → 说早上好”，其他两位留空。'],
      BASIC_BLOCKS, GLADE, ['fox', 'rabbit', 'bird'],
      { expectations: [NO_START, { interaction: { kind: 'click', actor: '$target' }, effects: [['$target', 'wake_up'], ['$target', 'say_hello']] }], probes: ['others'] },
      [
        { fox: ['when_clicked', 'wake_up', 'say_hello'] },
        { rabbit: ['when_clicked', 'wake_up', 'say_hello'] },
        { bird: ['when_clicked', 'wake_up', 'say_hello'] },
      ],
      [
        { scripts: { fox: ['when_clicked', 'wake_up'] }, failure: 'missing_effect' },
        { scripts: { rabbit: ['when_clicked', 'wake_up', 'say_hello'] }, failure: 'nothing_happened' },
      ],
      { kind: 'creative', choices: [{ target: 'fox', label: '小狐狸' }, { target: 'rabbit', label: '小兔子' }, { target: 'bird', label: '小鸟' }] },
    ),
  ],
}

const L02: EventPracticeLevel = {
  lessonId: 'G0-U2-L02',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    ex(
      'G0-U2-L02', 'basic', '先问好再升旗',
      '森林小舞台的开幕顺序不能乱：主持人先问好，再把旗子升上去。',
      '按开始旗：小狐狸先说早上好，再升起旗子。',
      [5, 8],
      ['想一想：话还没说，旗子可以先升吗？', '程序从上往下一块一块执行，先做的放上面。', '小狐狸：“开始时” → 说早上好 → 升起旗子。'],
      FLAG_BLOCKS, FLAGS, ['fox'],
      { expectations: [{ interaction: { kind: 'start' }, effects: [['fox', 'say_hello'], ['fox', 'raise_flag']] }] },
      [{ fox: ['when_start', 'say_hello', 'raise_flag'] }],
      [{ scripts: { fox: ['when_start', 'raise_flag', 'say_hello'] }, failure: 'wrong_order' }],
    ),
    ex(
      'G0-U2-L02', 'advanced', '主持人和嘉宾各听各的',
      '小狐狸负责按开始旗开幕；小兔子不按旗，只有被点到才问好。两位角色的触发方式不一样。',
      '按开始旗只让小狐狸问好并升旗；点小兔子，它才问好。',
      [8, 12],
      ['按开始旗时小兔子也说话了：它名下多了开始事件。', '每位角色可以有自己的事件起点。', '小狐狸：“开始时 → 问好 → 升旗”；小兔子：“被点击时 → 问好”。'],
      FLAG_BLOCKS, FLAGS, ['fox', 'rabbit'],
      {
        expectations: [
          { interaction: { kind: 'start' }, effects: [['fox', 'say_hello'], ['fox', 'raise_flag']] },
          { interaction: { kind: 'click', actor: 'rabbit' }, effects: [['rabbit', 'say_hello']] },
        ],
      },
      [{ fox: ['when_start', 'say_hello', 'raise_flag'], rabbit: ['when_clicked', 'say_hello'] }],
      [
        { scripts: { fox: ['when_start', 'say_hello', 'raise_flag'], rabbit: ['when_start', 'say_hello'] }, failure: 'too_early' },
        { scripts: { fox: ['when_start', 'say_hello'], rabbit: ['when_clicked', 'say_hello'] }, failure: 'missing_effect' },
      ],
    ),
    ex(
      'G0-U2-L02', 'creative', '谁来升这面旗',
      '开幕词由主持人来说，旗子交给谁升由你决定。选一位角色，让它说完早上好再升旗。',
      '选一位角色：按开始旗时它先问好、再升旗；另一位不要动。',
      [15, 25],
      ['先选角色，再把两块动作接在同一位角色名下。', '问好和升旗的顺序不能反。', '例如选小兔子：小兔子“开始时 → 说早上好 → 升起旗子”。'],
      FLAG_BLOCKS, FLAGS, ['fox', 'rabbit'],
      { expectations: [{ interaction: { kind: 'start' }, effects: [['$target', 'say_hello'], ['$target', 'raise_flag']] }], probes: ['others'] },
      [
        { fox: ['when_start', 'say_hello', 'raise_flag'] },
        { rabbit: ['when_start', 'say_hello', 'raise_flag'] },
      ],
      [
        { scripts: { fox: ['when_start', 'raise_flag'] }, failure: 'missing_effect' },
        { scripts: { rabbit: ['when_start', 'say_hello', 'raise_flag'] }, failure: 'wrong_actor' },
      ],
      { kind: 'creative', choices: [{ target: 'fox', label: '小狐狸' }, { target: 'rabbit', label: '小兔子' }] },
    ),
  ],
}

const L03: EventPracticeLevel = {
  lessonId: 'G0-U2-L03',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    ex(
      'G0-U2-L03', 'basic', '铃铛叫来小兔子',
      '小狐狸负责摇铃，小兔子听到铃声才回应。铃声是两位角色之间真正传递的消息。',
      '按开始旗：小狐狸摇铃，小兔子听到铃声后说早上好。',
      [5, 8],
      ['小兔子没有反应：它听的是“听到铃声时”，不是开始旗。', '摇铃的积木和小兔子听铃的积木拼在不同角色名下。', '小狐狸：“开始时 → 摇响铃铛”；小兔子：“听到铃声时 → 说早上好”。'],
      BELL_BLOCKS, BELL, ['fox', 'rabbit'],
      { expectations: [{ interaction: { kind: 'start' }, effects: [['fox', 'send_bell'], ['rabbit', 'say_hello']] }] },
      [{ fox: ['when_start', 'send_bell'], rabbit: ['when_bell', 'say_hello'] }],
      [
        { scripts: { fox: ['when_bell', 'send_bell'], rabbit: ['when_bell', 'say_hello'] }, failure: 'nothing_happened' },
        { scripts: { fox: ['when_start', 'send_bell'], rabbit: ['when_clicked', 'say_hello'] }, failure: 'missing_effect' },
      ],
    ),
    ex(
      'G0-U2-L03', 'advanced', '点小兔子，大家一起回应',
      '这次不是开始旗：点一下小兔子，它先吓一跳再摇铃。小狐狸和小鸟都听到铃声，各自问好。',
      '点小兔子：它先吓一跳、再摇铃；小狐狸和小鸟听到铃声后都说早上好。',
      [8, 12],
      ['点了小兔子，小狐狸和小鸟没反应：它们的脚本要挂“听到铃声时”。', '一次铃声会让所有听铃的角色都运行。', '小兔子：“被点击时 → 吓一跳 → 摇响铃铛”；小狐狸和小鸟：“听到铃声时 → 说早上好”。'],
      BELL_SURPRISE_BLOCKS, BELL, ['fox', 'rabbit', 'bird'],
      {
        expectations: [{
          interaction: { kind: 'click', actor: 'rabbit' },
          effects: [['rabbit', 'show_surprise'], ['rabbit', 'send_bell'], ['fox', 'say_hello'], ['bird', 'say_hello']],
        }],
      },
      [{ rabbit: ['when_clicked', 'show_surprise', 'send_bell'], fox: ['when_bell', 'say_hello'], bird: ['when_bell', 'say_hello'] }],
      [
        { scripts: { rabbit: ['when_clicked', 'send_bell'] }, failure: 'missing_effect' },
        { scripts: { rabbit: ['when_clicked', 'show_surprise', 'send_bell'], fox: ['when_bell', 'say_hello'] }, failure: 'missing_effect' },
      ],
    ),
    ex(
      'G0-U2-L03', 'creative', '谁听见铃声',
      '松鼠摇铃，两位朋友在林子里。你选一位听见铃声就回应的朋友。',
      '按开始旗：松鼠摇铃；你选的朋友听到铃声后说早上好，另一位不动。',
      [15, 25],
      ['被选中的朋友要使用“听到铃声时”。', '摇铃只需要松鼠来做，别的角色不要也去摇。', '例如选小鸟：松鼠“开始时 → 摇铃”，小鸟“听到铃声时 → 说早上好”。'],
      BELL_BLOCKS,
      { actors: [squirrel({ x: 22 }), fox({ can: ['say_hello'], asleep: false, x: 50 }), bird({ can: ['say_hello'], asleep: false, x: 78 })], scenery: 'bell-tree' },
      ['fox', 'bird'],
      { expectations: [{ interaction: { kind: 'start' }, effects: [['squirrel', 'send_bell'], ['$target', 'say_hello']] }], probes: ['others'] },
      [
        { squirrel: ['when_start', 'send_bell'], fox: ['when_bell', 'say_hello'] },
        { squirrel: ['when_start', 'send_bell'], bird: ['when_bell', 'say_hello'] },
      ],
      [
        { scripts: { fox: ['when_start', 'say_hello'] }, failure: 'missing_effect' },
        { scripts: { squirrel: ['when_clicked', 'send_bell'], fox: ['when_bell', 'say_hello'] }, failure: 'nothing_happened' },
      ],
      { kind: 'creative', choices: [{ target: 'fox', label: '小狐狸' }, { target: 'bird', label: '小鸟' }], starterScripts: { squirrel: ['when_start', 'send_bell'] } },
    ),
  ],
}

const L04: EventPracticeLevel = {
  lessonId: 'G0-U2-L04',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    ex(
      'G0-U2-L04', 'basic', '后台的小鸟请上台',
      '森林小剧场里，小狐狸先向观众问好，后台的小鸟听到开始旗再走上舞台。',
      '按开始旗：小狐狸问好，后台的小鸟走到台上。',
      [5, 8],
      ['后台的小鸟要先“走上舞台”，别人才看得见。', '两位角色各自接“开始时”。', '小狐狸：“开始时 → 说早上好”；小鸟：“开始时 → 走上舞台”。'],
      THEATRE_BLOCKS, THEATRE, ['fox', 'bird'],
      { expectations: [{ interaction: { kind: 'start' }, effects: [['fox', 'say_hello'], ['bird', 'enter_stage']] }] },
      [{ fox: ['when_start', 'say_hello'], bird: ['when_start', 'enter_stage'] }],
      [
        { scripts: { fox: ['when_start', 'say_hello'], bird: ['when_clicked', 'enter_stage'] }, failure: 'missing_effect' },
        { scripts: { fox: ['when_start', 'say_hello'], bird: ['when_start', 'enter_stage', 'say_hello'] }, failure: 'extra_effect' },
      ],
    ),
    ex(
      'G0-U2-L04', 'advanced', '点主持人，幕后嘉宾登台',
      '点小兔子，它会先吓一跳再摇铃；小鸟在后台听到铃声，才走上舞台并问好。',
      '点小兔子：它吓一跳、摇铃；小鸟听到铃声后走上舞台并问好。',
      [8, 12],
      ['小鸟没上台：它要听铃声，而不是开始旗。', '铃声之后先“走上舞台”，再问好。', '小兔子：“被点击时 → 吓一跳 → 摇铃”；小鸟：“听到铃声时 → 走上舞台 → 说早上好”。'],
      THEATRE_BLOCKS, THEATRE, ['rabbit', 'bird'],
      {
        expectations: [{
          interaction: { kind: 'click', actor: 'rabbit' },
          effects: [['rabbit', 'show_surprise'], ['rabbit', 'send_bell'], ['bird', 'enter_stage'], ['bird', 'say_hello']],
        }],
      },
      [{ rabbit: ['when_clicked', 'show_surprise', 'send_bell'], bird: ['when_bell', 'enter_stage', 'say_hello'] }],
      [
        { scripts: { rabbit: ['when_clicked', 'send_bell'], bird: ['when_bell', 'enter_stage', 'say_hello'] }, failure: 'missing_effect' },
        { scripts: { rabbit: ['when_clicked', 'show_surprise', 'send_bell'], bird: ['when_bell', 'enter_stage'] }, failure: 'missing_effect' },
      ],
    ),
    ex(
      'G0-U2-L04', 'creative', '我的幕后嘉宾',
      '主持人小兔子在台上。你选一位后台朋友：点主持人摇铃后，它听到铃声走上舞台问好。',
      '点小兔子：它摇铃；你选的后台朋友听到铃声后上台问好，另一位留在后台。',
      [15, 25],
      ['先选嘉宾，再把“听到铃声时”拼在它名下。', '嘉宾要先上台，再问好。', '例如选小鸟：小兔子“被点击时 → 摇铃”，小鸟“听到铃声时 → 走上舞台 → 说早上好”。'],
      THEATRE_BLOCKS, THEATRE_GUESTS, ['fox', 'bird'],
      {
        expectations: [{
          interaction: { kind: 'click', actor: 'rabbit' },
          effects: [['rabbit', 'send_bell'], ['$target', 'enter_stage'], ['$target', 'say_hello']],
        }],
      },
      [
        { rabbit: ['when_clicked', 'send_bell'], fox: ['when_bell', 'enter_stage', 'say_hello'] },
        { rabbit: ['when_clicked', 'send_bell'], bird: ['when_bell', 'enter_stage', 'say_hello'] },
      ],
      [
        { scripts: { rabbit: ['when_clicked', 'send_bell'], fox: ['when_start', 'enter_stage', 'say_hello'] }, failure: 'missing_effect' },
        { scripts: { rabbit: ['when_clicked', 'send_bell'], bird: ['when_bell', 'enter_stage', 'say_hello'] }, failure: 'wrong_actor' },
      ],
      { kind: 'creative', choices: [{ target: 'fox', label: '小狐狸' }, { target: 'bird', label: '小鸟' }], starterScripts: { rabbit: ['when_clicked', 'send_bell'] } },
    ),
  ],
}

const L05: EventPracticeLevel = {
  lessonId: 'G0-U2-L05',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    ex(
      'G0-U2-L05', 'basic', '点苹果才会掉',
      '苹果树上挂着一个红苹果。只有点苹果，它才会落下来；按开始旗它要好好挂着。',
      '点一下苹果，让它落到草地上。',
      [5, 8],
      ['苹果没有掉：它听的是“被点击时”。', '事件积木要拼在苹果自己名下，不是苹果树。', '苹果：“被点击时 → 落下来”。'],
      APPLE_BLOCKS, ORCHARD, ['apple'],
      { expectations: [{ interaction: { kind: 'click', actor: 'apple' }, effects: [['apple', 'fall_down']] }] },
      [{ apple: ['when_clicked', 'fall_down'] }],
      [
        { scripts: { apple: ['when_start', 'fall_down'] }, failure: 'nothing_happened' },
        { scripts: { apple: ['when_clicked', 'fall_down', 'send_bell'] }, failure: 'extra_effect' },
      ],
    ),
    ex(
      'G0-U2-L05', 'advanced', '苹果落下，朋友们抬头',
      '点苹果，它先落下再摇铃。小狐狸和小兔子听到铃声都吓一跳。',
      '点苹果：苹果落下并摇铃；小狐狸和小兔子听到铃声后都吓一跳。',
      [8, 12],
      ['朋友们没反应：它们要听铃声，不是开始旗。', '苹果先落下，再摇铃。', '苹果：“被点击时 → 落下来 → 摇铃”；小狐狸和小兔子：“听到铃声时 → 吓一跳”。'],
      APPLE_BLOCKS, ORCHARD, ['apple', 'fox', 'rabbit'],
      {
        expectations: [{
          interaction: { kind: 'click', actor: 'apple' },
          effects: [['apple', 'fall_down'], ['apple', 'send_bell'], ['fox', 'show_surprise'], ['rabbit', 'show_surprise']],
        }],
      },
      [{ apple: ['when_clicked', 'fall_down', 'send_bell'], fox: ['when_bell', 'show_surprise'], rabbit: ['when_bell', 'show_surprise'] }],
      [
        { scripts: { apple: ['when_clicked', 'fall_down', 'send_bell'], fox: ['when_bell', 'show_surprise'] }, failure: 'missing_effect' },
        { scripts: { apple: ['when_clicked', 'send_bell'], fox: ['when_bell', 'show_surprise'], rabbit: ['when_bell', 'show_surprise'] }, failure: 'missing_effect' },
      ],
    ),
    ex(
      'G0-U2-L05', 'creative', '谁在树下接苹果',
      '苹果落下会摇铃。你选一位树下的朋友，让它听到铃声吓一跳；另一位保持不动。',
      '点苹果：它落下并摇铃；你选的朋友听到铃声吓一跳。',
      [15, 25],
      ['先选朋友，再在它名下拼“听到铃声时”。', '苹果要负责落下和摇铃，朋友只负责反应。', '例如选小兔子：苹果“被点击时 → 落下来 → 摇铃”，小兔子“听到铃声时 → 吓一跳”。'],
      APPLE_BLOCKS, ORCHARD, ['fox', 'rabbit'],
      {
        expectations: [{
          interaction: { kind: 'click', actor: 'apple' },
          effects: [['apple', 'fall_down'], ['apple', 'send_bell'], ['$target', 'show_surprise']],
        }],
      },
      [
        { apple: ['when_clicked', 'fall_down', 'send_bell'], fox: ['when_bell', 'show_surprise'] },
        { apple: ['when_clicked', 'fall_down', 'send_bell'], rabbit: ['when_bell', 'show_surprise'] },
      ],
      [
        { scripts: { apple: ['when_clicked', 'fall_down', 'send_bell'], fox: ['when_start', 'show_surprise'] }, failure: 'missing_effect' },
        { scripts: { apple: ['when_clicked', 'fall_down', 'send_bell'], rabbit: ['when_bell', 'show_surprise'] }, failure: 'wrong_actor' },
      ],
      { kind: 'creative', choices: [{ target: 'fox', label: '小狐狸' }, { target: 'rabbit', label: '小兔子' }], starterScripts: { apple: ['when_clicked', 'fall_down', 'send_bell'] } },
    ),
  ],
}

const L06: EventPracticeLevel = {
  lessonId: 'G0-U2-L06',
  unitId: UNIT,
  track: TRACK,
  exercises: [
    ex(
      'G0-U2-L06', 'basic', '主持人先上台',
      '森林见面会开始了。小狐狸先在后台，按开始旗后走上舞台，再向观众问好。',
      '按开始旗：小狐狸走上舞台，然后说早上好。',
      [5, 8],
      ['先上台再问好；顺序反了，就像在后台说话。', '两块动作都接在小狐狸的“开始时”下面。', '小狐狸：“开始时 → 走上舞台 → 说早上好”。'],
      MEETING_BLOCKS, MEETING, ['fox'],
      { expectations: [{ interaction: { kind: 'start' }, effects: [['fox', 'enter_stage'], ['fox', 'say_hello']] }] },
      [{ fox: ['when_start', 'enter_stage', 'say_hello'] }],
      [{ scripts: { fox: ['when_start', 'say_hello', 'enter_stage'] }, failure: 'wrong_order' }],
    ),
    ex(
      'G0-U2-L06', 'advanced', '摇铃请出嘉宾',
      '点小兔子，它先吓一跳再摇铃；后台的小鸟听到铃声才走上舞台问好。',
      '点小兔子：它吓一跳并摇铃；小鸟听到铃声后上台问好。',
      [8, 12],
      ['小鸟不来：它听的是铃声。', '一次铃声可以叫出一位后台嘉宾。', '小兔子：“被点击时 → 吓一跳 → 摇铃”；小鸟：“听到铃声时 → 走上舞台 → 说早上好”。'],
      MEETING_BLOCKS, MEETING, ['rabbit', 'bird'],
      {
        expectations: [{
          interaction: { kind: 'click', actor: 'rabbit' },
          effects: [['rabbit', 'show_surprise'], ['rabbit', 'send_bell'], ['bird', 'enter_stage'], ['bird', 'say_hello']],
        }],
      },
      [{ rabbit: ['when_clicked', 'show_surprise', 'send_bell'], bird: ['when_bell', 'enter_stage', 'say_hello'] }],
      [
        { scripts: { rabbit: ['when_clicked', 'show_surprise', 'send_bell'], bird: ['when_bell', 'enter_stage'] }, failure: 'missing_effect' },
        { scripts: { rabbit: ['when_clicked', 'send_bell', 'show_surprise'], bird: ['when_bell', 'enter_stage', 'say_hello'] }, failure: 'wrong_order' },
      ],
    ),
    ex(
      'G0-U2-L06', 'creative', '我的特邀嘉宾',
      '见面会由小兔子摇铃。你选一位后台嘉宾，让它听到铃声后上台问好。',
      '点小兔子摇铃；你选的嘉宾听到铃声后走上舞台问好，另一位留在后台。',
      [15, 25],
      ['先选嘉宾，再把脚本拼在它名下。', '嘉宾要听铃声，并且先上台再问好。', '例如选小青蛙：小兔子“被点击时 → 摇铃”，小青蛙“听到铃声时 → 走上舞台 → 说早上好”。'],
      MEETING_BLOCKS, MEETING, ['bird', 'frog'],
      {
        expectations: [{
          interaction: { kind: 'click', actor: 'rabbit' },
          effects: [['rabbit', 'send_bell'], ['$target', 'enter_stage'], ['$target', 'say_hello']],
        }],
      },
      [
        { rabbit: ['when_clicked', 'send_bell'], bird: ['when_bell', 'enter_stage', 'say_hello'] },
        { rabbit: ['when_clicked', 'send_bell'], frog: ['when_bell', 'enter_stage', 'say_hello'] },
      ],
      [
        { scripts: { rabbit: ['when_clicked', 'send_bell'], bird: ['when_bell', 'enter_stage'] }, failure: 'missing_effect' },
        { scripts: { rabbit: ['when_clicked', 'send_bell'], frog: ['when_bell', 'enter_stage', 'say_hello'] }, failure: 'wrong_actor' },
      ],
      { kind: 'creative', choices: [{ target: 'bird', label: '小鸟' }, { target: 'frog', label: '小青蛙' }], starterScripts: { rabbit: ['when_clicked', 'send_bell'] } },
    ),
  ],
}

export const G0_U2_PRACTICE: Record<string, EventPracticeLevel> = { [L01.lessonId]: L01, [L02.lessonId]: L02, [L03.lessonId]: L03, [L04.lessonId]: L04, [L05.lessonId]: L05, [L06.lessonId]: L06 }

export const G0_U2_PRACTICE_LIST = [L01, L02, L03, L04, L05, L06]

export const G0_U2_PROJECT: UnitPracticeProject = {
  id: 'G0-U2/project',
  unitId: UNIT,
  track: TRACK,
  title: '森林见面会大演出',
  theme: '把开始旗、点击和铃声串成一场小小见面会：主持人先上台问好，点主持人摇铃请出两位后台嘉宾。',
  knowledge: ['事件积木决定“什么时候开始”', '每位角色只运行自己的脚本', '点击与铃声可以让不同角色接力'],
  goals: ['按开始旗：小狐狸走上舞台并问好', '点小兔子：它摇铃', '小鸟和小青蛙听到铃声后都上台问好'],
  engine: 'event',
  allowedBlocks: MEETING_BLOCKS,
  starterBlocks: [],
  suggestions: ['先想清楚：谁负责开始，谁负责被点，谁负责听铃声。', '一次铃声可以让所有“听到铃声时”的角色都运行。', '先让一小段跑通，再把第二位嘉宾接上。'],
  objectiveAcceptance: ['按开始旗只出现主持人开场', '点小兔子后铃声响起，两位嘉宾都上台问好', '顺序和角色都由真实事件引擎检查'],
  creativeExtensions: ['给嘉宾加一句自己的台词（改动故事画面对话即可）', '换一位嘉宾，或者让嘉宾先吓一跳再问好', '把演出讲给家人听，请他们按开始旗和主持人'],
  showcase: '完成后从作品中心重新打开，按开始旗再点小兔子，把整场演出播放给家人看。',
  eventLevel: MEETING_DUO,
  editable: ['fox', 'rabbit', 'bird', 'frog'],
  eventStarterScripts: { fox: ['when_start'], rabbit: ['when_clicked'] },
  goalSpec: {
    expectations: [
      { interaction: { kind: 'start' }, effects: [['fox', 'enter_stage'], ['fox', 'say_hello']] },
      {
        interaction: { kind: 'click', actor: 'rabbit' },
        effects: [['rabbit', 'send_bell'], ['bird', 'enter_stage'], ['bird', 'say_hello'], ['frog', 'enter_stage'], ['frog', 'say_hello']],
      },
    ],
  },
  eventSolutions: [
    { fox: ['when_start', 'enter_stage', 'say_hello'], rabbit: ['when_clicked', 'send_bell'], bird: ['when_bell', 'enter_stage', 'say_hello'], frog: ['when_bell', 'enter_stage', 'say_hello'] },
  ],
}
