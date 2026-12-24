import type { PythonUnitLesson, UnitField } from './p0-u2-unit-model'

const pathMessage = '请用逗号分开三步，每步请选择 left、right 或 straight。'
const trail = `import random

rng = random.Random(seed)
events = ["清泉", "落石", "商人"]
choices = ["left", "right", "straight"]
room = "trail"
history = []
hp = 10
turns = 0

valid_path = len(path) == 3
for step in path:
    if step not in choices:
        valid_path = False

if not valid_path:
    print("${pathMessage}")
else:
    for step in path:
        event = rng.choice(events)
        history.append(event)
        turns += 1
        if event == "清泉":
            hp = min(10, hp + 1)
        elif event == "落石":
            if step == "right":
                hp = max(0, hp - 2)
            elif step == "straight":
                hp = max(0, hp - 4)
        print("第", turns, "步", step, event, "| 体力", hp)
    print("事件记录", history)`

const status = 'print("房间", room, "| 背包", inventory, "| 结局", ending)'
const gameStatus = 'print("房间", room, "| 背包", inventory, "| 结局", ending, "| 体力", hp, "| 回合", turns)'
const endings = `room = "entrance"
inventory = []
ending = "ongoing"
route = choice.strip().lower()

if has_key == 1:
    inventory.append("钥匙")

if has_key != 0 and has_key != 1:
    print("钥匙状态请输入 0 或 1。")
elif route == "gate":
    room = "gate"
    if "钥匙" in inventory:
        ending = "victory"
        print("大门打开，成功离开洞穴。")
    else:
        ending = "locked"
        print("没有钥匙，大门打不开。")
elif route == "side":
    room = "side"
    ending = "safe"
    print("沿侧洞安全离开。")
else:
    print("请选择 gate（大门）或 side（侧洞）。")

${status}`

const caveStart = `def new_game():
    return "entrance", [], "ongoing", 10, 0

room, inventory, ending, hp, turns = new_game()
if not commands:
    print("请先输入指令，例如 enter。")`

const resetState = '        room, inventory, ending, hp, turns = new_game()'
const commandList = '["enter", "pick", "open", "side", "fight"]'
const caveCommands = `for raw_command in commands:
    command = raw_command.strip().lower()
    if command == "reset":
${resetState}
        print("重新开始，回到洞口。")
    elif command not in ${commandList}:
        print("未知指令，请使用 enter、pick、open、side、fight 或 reset。")
    elif ending in ["victory", "safe"]:
        print("本局已结束，请用 reset 重新开始。")
    elif command == "enter" and room == "entrance":
        room = "crystal"
        print("进入水晶洞。")
    elif command == "pick" and room == "crystal":
        if "钥匙" in inventory:
            print("背包里已经有钥匙。")
        else:
            inventory.append("钥匙")
            ending = "ongoing"
            print("捡到钥匙，放进背包。")
    elif command == "open" and room == "crystal":
        if "钥匙" in inventory:
            room = "gate"
            ending = "victory"
            print("大门打开，成功离开洞穴。")
        else:
            ending = "locked"
            print("没有钥匙，大门打不开。")
    elif command == "side" and room == "crystal":
        room = "side"
        ending = "safe"
        print("沿侧洞安全离开。")
    elif command == "fight" and room == "crystal":`

const wrongRoom = `    else:
        print("这里不能执行这条指令。")`
const caveAdventure = `${caveStart}

${caveCommands}
        if turns == 0:
            turns += 1
            hp = max(0, hp - 4)
            print("挡住怪物，体力减少 4。")
        else:
            print("怪物已经离开。")
${wrongRoom}

${gameStatus}`

const resetRandom = '        rng = random.Random(seed)'
const caveProject = `import random

${caveStart}
rng = random.Random(seed)
events = ["怪物", "落石", "商人"]

${caveCommands.replace(resetState, `${resetState}\n${resetRandom}`)}
        if turns == 3 or hp == 0:
            print("停止探索，可以开门或走侧洞。")
        else:
            event = rng.choice(events)
            turns += 1
            print("遭遇", event)
            if event == "怪物":
                hp = max(0, hp - 4)
            elif event == "落石":
                hp = max(0, hp - 2)
            else:
                print("商人指出大门的位置。")
${wrongRoom}

${gameStatus}`

const trailInputs = { seed: 5, path: ['left', 'right', 'straight'] }
const trailCases = [
  {
    inputs: trailInputs,
    output: `第 1 步 left 商人 | 体力 10
第 2 步 right 落石 | 体力 8
第 3 步 straight 商人 | 体力 8
事件记录 ['商人', '落石', '商人']`,
  },
  {
    inputs: { ...trailInputs, seed: 19 },
    output: `第 1 步 left 商人 | 体力 10
第 2 步 right 清泉 | 体力 10
第 3 步 straight 商人 | 体力 10
事件记录 ['商人', '清泉', '商人']`,
  },
]

function statusLine(room: string, hasKey: boolean, ending: string) {
  return `房间 ${room} | 背包 ${hasKey ? "['钥匙']" : '[]'} | 结局 ${ending}`
}

const opened = '大门打开，成功离开洞穴。'
const locked = '没有钥匙，大门打不开。'
const safe = '沿侧洞安全离开。'
const entered = '进入水晶洞。'
const picked = '捡到钥匙，放进背包。'
const restarted = '重新开始，回到洞口。'
const unknown = '未知指令，请使用 enter、pick、open、side、fight 或 reset。'
const wrongPlace = '这里不能执行这条指令。'
const noCommands = '请先输入指令，例如 enter。'

const endingInputs = { has_key: 1, choice: 'gate' }
const endingCases = [
  { inputs: endingInputs, output: `${opened}\n${statusLine('gate', true, 'victory')}` },
  { inputs: { has_key: 0, choice: 'gate' }, output: `${locked}\n${statusLine('gate', false, 'locked')}` },
  { inputs: { has_key: 0, choice: 'side' }, output: `${safe}\n${statusLine('side', false, 'safe')}` },
  { inputs: { has_key: 1, choice: 'side' }, output: `${safe}\n${statusLine('side', true, 'safe')}` },
]

function gameOutput(
  messages: readonly string[],
  { room = 'entrance', hasKey = false, ending = 'ongoing', hp = 10, turns = 0 } = {},
) {
  return [...messages, `${statusLine(room, hasKey, ending)} | 体力 ${hp} | 回合 ${turns}`].join('\n')
}

const commandFields: readonly UnitField[] = [
  { key: 'commands', label: '指令序列（用逗号分开，最多 12 条）', kind: 'texts', initial: 'enter, open, pick, fight, open' },
]
const seedField = { key: 'seed', label: '随机种子', kind: 'number', initial: '5' } as const
const caveInputs = { commands: ['enter', 'open', 'pick', 'fight', 'open'] }
const projectInputs = { seed: 5, commands: ['enter', 'fight', 'fight', 'pick', 'open'] }
const caveDemoOutput = gameOutput(
  [entered, locked, picked, '挡住怪物，体力减少 4。', opened],
  { room: 'gate', hasKey: true, ending: 'victory', hp: 6, turns: 1 },
)
const projectDemoOutput = gameOutput(
  [entered, '遭遇 商人', '商人指出大门的位置。', '遭遇 落石', picked, opened],
  { room: 'gate', hasKey: true, ending: 'victory', hp: 8, turns: 2 },
)

export const p1U2LateLessons: PythonUnitLesson[] = [
  {
    id: 'P1-U2-L04',
    title: '随机事件发生',
    minutes: 35,
    theme: 'cave',
    recap: '上一课用体力和回合数记录战斗。今天仍然记录体力，但每一步先从三种洞穴事件里抽一种，看看它怎样影响探险者。',
    objectives: [
      '用独立的 Random 对象，从清泉、落石和商人中为每一步抽取一个事件。',
      '把三步事件依次加入记录，并按照路线更新体力。',
      '重复运行同一个种子和路线，核对两次记录是否一样。',
    ],
    story: '三条通道都可能遇到落石。走 left 有石柱可以躲避，走 right 只能举盾防御，走 straight 则会被碎石打中。你需要一份可重放的事件记录，让同伴复查你的路线。',
    concept: '把种子交给 random.Random，然后三步共用这个取数工具。每步先抽事件，再用路线决定体力变化。遇到落石时，left 不扣体力，right 扣 2，straight 扣 4。先猜种子 5 和路线 left、right、straight 重跑两次时，第二步的事件和体力是否都一样。',
    summary: '相同种子让抽取顺序可重现。相同路线还让体力变化可重现。试着解释只换路线时，什么保留，什么可能改变。下一课把路线和钥匙两个条件合起来，选择故事结局。',
    next: { id: 'P1-U2-L05', title: '多结局剧情' },
    demo: { source: trail, inputs: trailInputs },
    fields: [seedField, { key: 'path', label: '三步路线（left、right、straight，用逗号分开）', kind: 'texts', initial: 'left, right, straight' }],
    gates: [
      {
        title: '让取数工具使用输入的种子',
        prompt: '用种子 5 运行，看看事件记录是否和示范一致。修好取数工具，再连续运行两次。最后换成种子 19，确认程序会采用新的种子。',
        starter: trail.replace('random.Random(seed)', 'random.Random(0)'),
        hints: [
          '先找创建取数工具的那一行，看看括号里现在填的是什么。',
          '种子从输入框传给 seed。初始化 Random 时要传入这个变量。',
          '把 rng = random.Random(0) 改为 rng = random.Random(seed)。保留循环里的 rng.choice(events)。',
        ],
        cases: trailCases,
      },
      {
        title: '让绕行和防御带来不同体力',
        prompt: '种子 5 的第二步会出现落石。分别用 right 和 left 走第二步，找出举盾被扣错的体力。修正后用一条不满三步的路线检查提示。',
        starter: trail.replace('if step == "right":\n                hp = max(0, hp - 2)', 'if step == "right":\n                hp = max(0, hp - 4)'),
        hints: [
          '落石类型来自取数工具，受伤多少来自 step。沿着第二步的两个条件找错。',
          'right 举盾只扣 2，straight 扣 4，left 可以躲避。',
          '将 if step == "right": 内的 hp 改为 hp = max(0, hp - 2)。',
        ],
        cases: [
          trailCases[0],
          {
            inputs: { seed: 5, path: ['right', 'left', 'straight'] },
            output: `第 1 步 right 商人 | 体力 10
第 2 步 left 落石 | 体力 10
第 3 步 straight 商人 | 体力 10
事件记录 ['商人', '落石', '商人']`,
          },
          {
            inputs: { seed: 5, path: ['right', 'straight', 'left'] },
            output: `第 1 步 right 商人 | 体力 10
第 2 步 straight 落石 | 体力 6
第 3 步 left 商人 | 体力 6
事件记录 ['商人', '落石', '商人']`,
          },
          { inputs: { seed: 5, path: ['left', 'right'] }, output: pathMessage },
          { inputs: { seed: 5, path: ['left', '跳跃', 'straight'] }, output: pathMessage },
        ],
      },
    ],
    practice: {
      prompt: '做一份洞穴观察报告。遍历三种事件，用 history.count(event) 数出每种出现几次，每次用一个方块表示。试两个种子，告诉同伴为什么这三步的次数不能代表所有冒险的概率，再保存报告。',
      starter: trail,
    },
  },
  {
    id: 'P1-U2-L05',
    title: '多结局剧情',
    minutes: 35,
    theme: 'cave',
    recap: '上一课，体力由抽到的事件和选择的路线共同决定。今天在出口前改用两个条件：背包里是否有钥匙，以及玩家选择哪个出口。',
    objectives: [
      '用 has_key 表示是否带钥匙，用 choice 选择大门或侧洞。',
      '写出大门成功、大门打不开和侧洞安全三个结果。',
      '验证拼错路线会收到提示，保留原来的房间和背包。',
    ],
    story: '洞穴尽头有锁着的大门和一条侧洞。找到钥匙的探险者也可以走侧洞。没有钥匙的人能否成功，要看走哪条路。',
    concept: '先分清 gate 和 side。只有选大门时才查背包，有钥匙才开门。先预测 has_key 填 0 时，选 gate 和选 side 会有什么不同，再用示范对照。',
    summary: '在路线分支里检查所需状态，就能给不同的玩家选择正确结局。下一课会让玩家实际进入洞里、拾取钥匙，再用输入尝试这些路线。',
    next: { id: 'P1-U2-L06', title: '神秘洞穴冒险' },
    demo: { source: endings, inputs: endingInputs },
    fields: [
      { key: 'has_key', label: '钥匙状态（0 没有，1 有）', kind: 'number', initial: '1' },
      { key: 'choice', label: '出口（gate 大门，side 侧洞）', kind: 'text', initial: 'gate' },
    ],
    gates: [
      {
        title: '有钥匙才能打开大门',
        prompt: '把 has_key 改成 0，再走大门。找出为什么没有钥匙也能通关。恢复背包判断，再逐一验证两个出口和两种钥匙状态。',
        starter: endings.replace('if "钥匙" in inventory:', 'if route == "gate":'),
        hints: [
          '走大门分支时，路线已经等于 gate。重复判断路线能知道有没有钥匙吗？',
          '检查 inventory 里是否真的有钥匙，然后才选择 victory 或 locked。',
          '将大门分支内层的 if route == "gate": 改为 if "钥匙" in inventory:。',
        ],
        cases: endingCases,
      },
      {
        title: '拼错出口时留在原地',
        prompt: '输入 gte 看看探险者去了哪里。修复侧洞分支，让拼错或留空时都停在原地。再用真正的 side 核对安全结局。',
        starter: endings.replace('elif route == "side":', 'elif route != "gate":'),
        hints: [
          '不是 gate 的输入有哪些？它们都应该通往侧洞吗？',
          '只有路线明确等于 side 才进入侧洞，其他输入交给最后的 else。',
          '把 elif route != "gate": 改为 elif route == "side":。',
        ],
        cases: [
          endingCases[2],
          { inputs: { has_key: 1, choice: 'gte' }, output: `请选择 gate（大门）或 side（侧洞）。\n${statusLine('entrance', true, 'ongoing')}` },
          { inputs: { has_key: 0, choice: '' }, output: `请选择 gate（大门）或 side（侧洞）。\n${statusLine('entrance', false, 'ongoing')}` },
          { inputs: { has_key: 2, choice: 'gate' }, output: `钥匙状态请输入 0 或 1。\n${statusLine('entrance', false, 'ongoing')}` },
        ],
      },
    ],
    practice: {
      prompt: '在大门出口的文字里给同伴留一条宝物线索，再添加 treasure 路线。能打开宝箱的玩家可以带走宝物，没有钥匙的玩家会收到提示。复查原先三个结果仍然成立，再保存你的支线。',
      starter: endings,
    },
  },
  {
    id: 'P1-U2-L06',
    title: '神秘洞穴冒险',
    minutes: 40,
    theme: 'cave',
    recap: '你已经根据钥匙和出口选出三种结果。现在钥匙来自玩家的动作：先走进洞里，再拾取，最后决定去大门还是侧洞。',
    objectives: [
      '让洞口、水晶洞、背包、体力和结局随指令逐步更新。',
      '测试进入、拾取、开门、重新开始与错误输入。',
      '修复重开保留钥匙的错误，验证探险能从空背包再走一次。',
    ],
    story: '水晶洞里有一把钥匙，还有一只守门怪物。大门可以用钥匙打开，侧洞也能离开。开门失败后可以补捡钥匙再试。',
    concept: '用逗号写这一局要执行的指令。循环每次读一条，再看当前房间和背包能否执行。new_game 把洞口、空背包、未结束、体力 10、回合 0 一起交回来。预测 enter、open、pick、fight、open 会出现几次开门提示，最后体力是多少。',
    summary: '沿一组指令指出哪个动作改变了房间，哪个改变了背包。reset 会恢复每个状态，错误指令也能为玩家提供提示。单元项目会把可重放的随机遭遇加回冒险，请同伴帮你测试。',
    next: { id: 'P1-U2-PROJECT', title: '神秘洞穴冒险' },
    demo: { source: caveAdventure, inputs: caveInputs },
    fields: commandFields,
    gates: [
      {
        title: '先进入洞穴，再拾取钥匙',
        prompt: '先输入 pick，看看玩家能不能从洞口拿到洞里的钥匙。修好拾取条件，再测试开门失败、拾取、开门成功的完整过程。',
        starter: caveAdventure.replace('elif command == "pick" and room == "crystal":', 'elif command == "pick":'),
        hints: [
          '拾取指令有效还需要满足什么条件？钥匙放在哪个房间？',
          '只有玩家位于 crystal 时，pick 分支才会允许拾取。',
          '使用 elif command == "pick" and room == "crystal": 作为拾取分支的条件。',
        ],
        cases: [
          { inputs: { commands: ['pick', '跳舞'] }, output: gameOutput([wrongPlace, unknown]) },
          { inputs: caveInputs, output: caveDemoOutput },
          { inputs: { commands: [' ENTER ', 'pick', 'pick', 'side'] }, output: gameOutput([entered, picked, '背包里已经有钥匙。', safe], { room: 'side', hasKey: true, ending: 'safe' }) },
        ],
      },
      {
        title: '重开时清掉上一局的状态',
        prompt: '在一局里捡钥匙、遇到怪物并开门，然后 reset。再进入水晶洞开门，确认旧钥匙用不了。最后检查结局、体力和回合计数。',
        starter: caveAdventure.replace(resetState, '        room = "entrance"\n        ending = "ongoing"\n        hp = 10\n        turns = 0'),
        hints: [
          'reset 后，本应清空的背包还剩什么？检查 reset 分支更新了哪些变量。',
          '初始化与重开可以用同一个 new_game 函数，让它交回一份新背包。',
          '在 reset 分支恢复 room, inventory, ending, hp, turns = new_game()。',
        ],
        cases: [
          {
            inputs: { commands: ['enter', 'pick', 'fight', 'open', 'reset', 'enter', 'open'] },
            output: gameOutput([entered, picked, '挡住怪物，体力减少 4。', opened, restarted, entered, locked], { room: 'crystal', ending: 'locked' }),
          },
          {
            inputs: { commands: ['enter', 'side', 'pick', 'reset'] },
            output: gameOutput([entered, safe, '本局已结束，请用 reset 重新开始。', restarted]),
          },
          { inputs: { commands: [] }, output: gameOutput([noCommands]) },
        ],
      },
    ],
    practice: {
      prompt: '设计一个隐藏宝藏结局。比如挡住怪物后，它掉出一张地图。有地图并带着钥匙开门时，让玩家进入宝藏结局。分别试有 fight 和没有 fight 的路线，保留普通通关和侧洞，再保存作品。',
      starter: caveAdventure,
    },
  },
  {
    id: 'P1-U2-PROJECT',
    title: '神秘洞穴冒险',
    minutes: 45,
    theme: 'cave',
    recap: '房间和背包决定玩家能做什么，种子决定下一次抽到什么。这个项目把指令、状态和随机遭遇放进同一次运行。',
    objectives: [
      '画出洞穴地图，给进入、拾取、探索、离开与重开安排条件。',
      '跑通一条有随机遭遇的路线，验证重开后同种子、同指令重放。',
      '用空指令、未知指令和探索上限测试个人版本，并保存作品。',
    ],
    story: '把洞穴交给同伴试玩。玩家输入 fight 探索时，可能遇见怪物、落石或商人。每局最多探索三回合，仍能用钥匙开门或走侧洞离开。',
    concept: '把游戏拆成输入指令、判断动作是否有效、更新状态和打印结果。刚开局和 reset 都从相同种子创建取数工具。预测种子 5 时，enter、fight、fight 和 reset 之后的同一串指令，会不会抽到相同的事件、花掉相同体力。',
    summary: '展示一条正常路线和一种失败或边界输入，说明你的两个规则如何改变游戏。让试玩同伴说出一处困惑，修改并复测后保存。下一单元会用 pygame 窗口呈现游戏状态。',
    next: { id: 'P1-U3-L01', title: '创建游戏窗口' },
    demo: { source: caveProject, inputs: projectInputs },
    fields: [seedField, { ...commandFields[0], initial: 'enter, fight, fight, pick, open' }],
    gates: [
      {
        title: '未知指令不移动玩家',
        prompt: '在洞口输入跳舞，再试 pick 和 open。找出哪条未知指令错误地送你进了水晶洞。修好后重跑，还要试空指令以及一条正常通关路线。',
        starter: caveProject.replace(`elif command not in ${commandList}:`, `elif command not in ${commandList}:\n        room = "crystal"`),
        hints: [
          '未知指令如果改变了房间，后面的 pick 就可能在错误的地方成功。',
          '未知指令分支只需要打印可用指令，不应该改动任何状态。',
          '删去 command not in 分支里的 room = "crystal"。保留提示那一行。',
        ],
        cases: [
          { inputs: { ...projectInputs, commands: ['跳舞', 'pick', 'open'] }, output: gameOutput([unknown, wrongPlace, wrongPlace]) },
          { inputs: { ...projectInputs, commands: [] }, output: gameOutput([noCommands]) },
          { inputs: projectInputs, output: projectDemoOutput },
        ],
      },
      {
        title: '同一个种子能从头重放',
        prompt: '用种子 5 探索两次，把结果记下来。加上 reset，再走同样两步。修好重开时漏掉的取数工具，再检查最多三回合的限制。',
        starter: caveProject.replace(`${resetRandom}\n`, ''),
        hints: [
          '新的背包不会保留钥匙，旧的取数工具却还可能记得抽到第几个。',
          '用最初的 seed 为重开的那一局创建新的 Random 对象。',
          '在 reset 分支调用 new_game 之后，写入 rng = random.Random(seed)。',
        ],
        cases: [
          {
            inputs: { seed: 5, commands: ['enter', 'fight', 'fight', 'pick', 'reset', 'enter', 'fight', 'fight', 'open'] },
            output: gameOutput([entered, '遭遇 商人', '商人指出大门的位置。', '遭遇 落石', picked, restarted, entered, '遭遇 商人', '商人指出大门的位置。', '遭遇 落石', locked], { room: 'crystal', ending: 'locked', hp: 8, turns: 2 }),
          },
          {
            inputs: { seed: 2, commands: ['enter', 'fight', 'fight', 'fight', 'fight', 'side'] },
            output: gameOutput([entered, '遭遇 怪物', '遭遇 怪物', '遭遇 怪物', '停止探索，可以开门或走侧洞。', safe], { room: 'side', ending: 'safe', hp: 0, turns: 3 }),
          },
          {
            inputs: { seed: 19, commands: ['enter', 'fight', 'reset', 'enter', 'fight'] },
            output: gameOutput([entered, '遭遇 商人', '商人指出大门的位置。', restarted, entered, '遭遇 商人', '商人指出大门的位置。'], { room: 'crystal', turns: 1 }),
          },
        ],
      },
    ],
    practice: {
      prompt: '先画图标出指令、房间和出口，再选一种自己的洞穴玩法。例如商人送灯笼，持灯的人遇到落石只扣 1 点体力。用会遇见商人和落石的路线验证新规则，请同伴另试一条路线或输入空指令。根据反馈改一处再保存。',
      starter: caveProject,
    },
  },
]

export const p1U2LateSolutions = {
  'P1-U2-L04': {
    gateSource: trail,
    practiceSource: `${trail}
    for event in events:
        print(event, "■" * history.count(event))`,
  },
  'P1-U2-L05': {
    gateSource: endings,
    practiceSource: endings
      .replace('print("大门打开，成功离开洞穴。")', 'print("大门打开，成功离开洞穴。宝箱的路线叫 treasure。")')
      .replace('else:\n    print("请选择', `elif route == "treasure":
    room = "treasure"
    if "钥匙" in inventory:
        ending = "treasure"
        print("打开宝箱，带走了宝物。")
    else:
        ending = "locked"
        print("要有钥匙才能打开宝箱。")
else:
    print("请选择`)
      .replace('或 side（侧洞）。', '、side（侧洞）或 treasure（宝箱）。'),
  },
  'P1-U2-L06': {
    gateSource: caveAdventure,
    practiceSource: caveAdventure
      .replace('["victory", "safe"]', '["victory", "safe", "treasure"]')
      .replace('if "钥匙" in inventory:\n            room = "gate"', `if "钥匙" in inventory and "地图" in inventory:
            room = "treasure"
            ending = "treasure"
            print("用钥匙和地图找到了隐藏的宝藏。")
        elif "钥匙" in inventory:
            room = "gate"`)
      .replace('print("挡住怪物，体力减少 4。")', 'inventory.append("地图")\n            print("挡住怪物，体力减少 4，拾取一张地图。")'),
  },
  'P1-U2-PROJECT': {
    gateSource: caveProject,
    practiceSource: caveProject.replace(`hp = max(0, hp - 2)
            else:
                print("商人指出大门的位置。")`, `if "灯笼" in inventory:
                    hp = max(0, hp - 1)
                else:
                    hp = max(0, hp - 2)
            elif "灯笼" not in inventory:
                inventory.append("灯笼")
                print("商人送你一盏灯笼。")
            else:
                print("商人向你打招呼。")`),
  },
} as const
