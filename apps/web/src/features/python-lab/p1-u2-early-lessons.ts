import type { PythonUnitLesson, UnitCase } from './p0-u2-unit-model'

const chooseRoute = `choice = input()

if choice == "left":
    route = "水晶桥"
    print("你来到水晶桥。")
elif choice == "right":
    route = "岩石坡"
    print("你来到岩石坡。")
else:
    route = "洞穴入口"
    print("请选 left 或 right，再试一次。")`

const routeCases: UnitCase[] = [
  { inputs: { stdin: 'left' }, output: '你来到水晶桥。' },
  { inputs: { stdin: ['right'] }, output: '你来到岩石坡。' },
]
const retryRouteCases: UnitCase[] = [
  ...routeCases,
  { inputs: { stdin: 'jump' }, output: '请选 left 或 right，再试一次。' },
  { inputs: { stdin: '' }, output: '请选 left 或 right，再试一次。' },
]

const manageBackpack = `backpack = []
capacity = 3

for command in commands:
    # 把第一处空格两侧分开，如 take 钥匙。下划线接住中间的空格。
    action, _, item = command.partition(" ")
    if action == "take" and item:
        if item in backpack:
            print("已经拥有", item)
        elif len(backpack) >= capacity:
            print("背包已满，无法拾取", item)
        else:
            backpack.append(item)
            print("拾取", item)
    elif action == "drop" and item:
        if item in backpack:
            backpack.remove(item)
            print("放下", item)
        else:
            print("背包里没有", item)
    else:
        print("请输入 take 或 drop，再加物品名。")
    print("背包", "、".join(backpack) or "空")`

const fullBackpackInputs = { commands: ['take 钥匙', 'take 火把', 'take 绳子', 'take 水晶'] }
const duplicateBackpackInputs = { commands: ['take 钥匙', 'take 钥匙', 'take 火把', 'drop 火把', 'take 水晶'] }
const fullBackpackOutput = `拾取 钥匙
背包 钥匙
拾取 火把
背包 钥匙、火把
拾取 绳子
背包 钥匙、火把、绳子
背包已满，无法拾取 水晶
背包 钥匙、火把、绳子`

const capacityCases: UnitCase[] = [
  { inputs: fullBackpackInputs, output: fullBackpackOutput },
  {
    inputs: { commands: [...fullBackpackInputs.commands, 'drop 火把', 'take 水晶'] },
    output: `${fullBackpackOutput}
放下 火把
背包 钥匙、绳子
拾取 水晶
背包 钥匙、绳子、水晶`,
  },
]
const duplicateCases: UnitCase[] = [
  {
    inputs: duplicateBackpackInputs,
    output: `拾取 钥匙
背包 钥匙
已经拥有 钥匙
背包 钥匙
拾取 火把
背包 钥匙、火把
放下 火把
背包 钥匙
拾取 水晶
背包 钥匙、水晶`,
  },
  {
    inputs: { commands: [...fullBackpackInputs.commands, 'take 钥匙', 'drop 火把', 'drop 火把'] },
    output: `${fullBackpackOutput}
已经拥有 钥匙
背包 钥匙、火把、绳子
放下 火把
背包 钥匙、绳子
背包里没有 火把
背包 钥匙、绳子`,
  },
  {
    inputs: { commands: ['drop 钥匙', 'take', 'look'] },
    output: `背包里没有 钥匙
背包 空
请输入 take 或 drop，再加物品名。
背包 空
请输入 take 或 drop，再加物品名。
背包 空`,
  },
]

const countRounds = `# 把起始生命限制在 0 到 3，伤害限制在 1 到 3。
player_hp = min(3, max(0, player_start))
monster_hp = min(3, max(0, monster_start))
attack = min(3, max(1, player_damage))
counter = min(3, max(1, monster_damage))
rounds = 0

while player_hp > 0 and monster_hp > 0:
    rounds += 1
    monster_hp = max(0, monster_hp - attack)
    print("第", rounds, "回合 玩家攻击，怪物生命", monster_hp)
    if monster_hp > 0:
        player_hp = max(0, player_hp - counter)
        print("第", rounds, "回合 怪物反击，玩家防御后生命", player_hp)

print("战斗结束，回合数", rounds, "玩家生命", player_hp, "怪物生命", monster_hp)`

const battleInputs = { player_start: 3, monster_start: 3, player_damage: 2, monster_damage: 2 }
const battleCases: UnitCase[] = [
  {
    inputs: battleInputs,
    output: `第 1 回合 玩家攻击，怪物生命 1
第 1 回合 怪物反击，玩家防御后生命 1
第 2 回合 玩家攻击，怪物生命 0
战斗结束，回合数 2 玩家生命 1 怪物生命 0`,
  },
  {
    inputs: { player_start: 1, monster_start: 3, player_damage: 1, monster_damage: 3 },
    output: `第 1 回合 玩家攻击，怪物生命 2
第 1 回合 怪物反击，玩家防御后生命 0
战斗结束，回合数 1 玩家生命 0 怪物生命 2`,
  },
  {
    inputs: { player_start: 3, monster_start: 3, player_damage: 1, monster_damage: 1 },
    output: `第 1 回合 玩家攻击，怪物生命 2
第 1 回合 怪物反击，玩家防御后生命 2
第 2 回合 玩家攻击，怪物生命 1
第 2 回合 怪物反击，玩家防御后生命 1
第 3 回合 玩家攻击，怪物生命 0
战斗结束，回合数 3 玩家生命 1 怪物生命 0`,
  },
  {
    inputs: { player_start: 3, monster_start: 1, player_damage: 3, monster_damage: 1 },
    output: `第 1 回合 玩家攻击，怪物生命 0
战斗结束，回合数 1 玩家生命 3 怪物生命 0`,
  },
  {
    inputs: { ...battleInputs, player_start: 0 },
    output: '战斗结束，回合数 0 玩家生命 0 怪物生命 3',
  },
  {
    inputs: { ...battleInputs, monster_start: 0 },
    output: '战斗结束，回合数 0 玩家生命 3 怪物生命 0',
  },
]

export const p1U2EarlySolutions = {
  'P1-U2-L01': [chooseRoute, chooseRoute],
  'P1-U2-L02': [manageBackpack, manageBackpack],
  'P1-U2-L03': [countRounds, countRounds],
} as const

export const p1U2EarlyLessons: PythonUnitLesson[] = [
  {
    id: 'P1-U2-L01',
    title: '冒险故事选项',
    minutes: 36,
    theme: 'cave',
    recap: '上个单元把指令按顺序排好，就能画出完整图形。还记得用 if 和 elif 选一条分支吗？这次由玩家输入的文字决定接着发生哪一段剧情。',
    objectives: [
      '用 input() 读入玩家的一行文字，并把它存到 choice。',
      '用 if 和 elif 判断 left 和 right，让玩家分别到达水晶桥和岩石坡。',
      '用 else 提示输错的玩家，让他留在洞口并重新尝试。',
    ],
    story: '探险队走到洞穴入口。两条通道弯进石壁，谁也看不到尽头。玩家要亲自输入往哪边走。',
    concept: '晓晓先输入 left。程序用 input() 读到这一行，再从上到下比较：遇到第一个满足的分支，就执行里边的代码。网页输入框提供的就是那一行。运行前先猜 right 会通向哪里，再猜输入 jump 或留空时会发生什么。',
    summary: 'input() 先读入玩家的选择，if 和 elif 分别核对两种合法指令，else 把输错的玩家留在洞口。下一课会读懂拾取或放下指令，让剧情里的道具留在背包里。',
    next: { id: 'P1-U2-L02', title: '背包道具收集' },
    demo: { source: chooseRoute, inputs: { stdin: 'left' } },
    fields: [{ key: 'stdin', label: '玩家指令（left 或 right）', kind: 'text', initial: 'left' }],
    gates: [
      {
        title: '把两条路接到正确的地点',
        prompt: '输入 left 和 right 分别运行一次。现在左转时却到了岩石坡。把这两条分支接回正确的地点，保持 Python 用 input() 读入指令。left 应到水晶桥，right 应到岩石坡。',
        starter: chooseRoute.replace('if choice == "left":', 'if choice == "right":').replace('elif choice == "right":', 'elif choice == "left":'),
        hints: [
          '先读 if 下面说的是哪个地点，再看它接受什么指令。',
          '两个地点的输出已经写好。水晶桥上方应该检查 left，岩石坡上方应该检查 right。',
          '将第一条条件改为 if choice == "left":，第二条改为 elif choice == "right":。',
        ],
        cases: routeCases,
      },
      {
        title: '输错指令时留在洞口',
        prompt: '试着输入 jump。当前程序只判断是不是 left，其他输入都会走向岩石坡。让 right 也先通过自己的检查。只有输错时才显示“请选 left 或 right，再试一次。”，本轮留在洞口。',
        starter: `choice = input()

if choice == "left":
    route = "水晶桥"
    print("你来到水晶桥。")
else:
    route = "岩石坡"
    print("你来到岩石坡。")`,
        hints: [
          '列出三类输入：left、right、其余输入。现在代码能区分几类？',
          '让岩石坡对应 elif choice == "right":，把剩余情况交给新的 else。',
          '在最后的 else 里写 route = "洞穴入口"，再写 print("请选 left 或 right，再试一次。")。两行都缩进。',
        ],
        cases: retryRouteCases,
      },
    ],
    practice: {
      prompt: '做一张自己的洞口指令卡。在 else 之前增加一条 look 分支，把 route 留在“洞穴入口”，再打印你设计的一条洞口线索。用 look、left 和 jump 各运行一次，选择能显示新线索的结果来保存作品。',
      starter: chooseRoute,
    },
  },
  {
    id: 'P1-U2-L02',
    title: '背包道具收集',
    minutes: 38,
    theme: 'cave',
    recap: '上节课把输入分成左转、右转和输错三种情况。今天继续用分支读懂 take 和 drop，再用学过的列表记住已经带走的物品。',
    objectives: [
      '按顺序处理 take 和 drop，用 append 与 remove 更新同一个背包列表。',
      '每次拾取前检查是否已拥有，以及三个格子是否已满。',
      '测试重复拾取、满包和腾出空位，检查钥匙是否仍在背包。',
    ],
    story: '洞里有钥匙、火把、绳子和水晶。探险队的背包只有三个格子。钥匙要留到最后，你会放下哪一样来给水晶腾位置？',
    concept: '晓晓把指令按顺序放进列表。已写好的 partition 那一行把每条指令拆成动作和物品。拾取前先用 in 查有没有，再用 len 数格子；放下前也要确认东西在背包里。猜猜装入三样以后再拾取水晶，原来的三样会不会变化。',
    summary: '列表记录当前持有的物品，指令只在满足条件时改变它。先查重复，再查容量，放下以后空位就能重新使用。下一课用数字变量记录会随回合变化的生命值。',
    next: { id: 'P1-U2-L03', title: '战斗回合计数' },
    demo: { source: manageBackpack, inputs: fullBackpackInputs },
    fields: [{ key: 'commands', label: '背包指令（用逗号分开）', kind: 'texts', initial: 'take 钥匙,take 火把,take 绳子,take 水晶,take 钥匙,drop 火把,take 水晶' }],
    gates: [
      {
        title: '守住背包的三个格子',
        prompt: '运行四条拾取指令。第四样道具本应该被拒绝，现在却进了背包。修正容量比较。再从满包里放下火把、拾取水晶，确认钥匙没有丢。',
        starter: manageBackpack.replace('elif len(backpack) >= capacity:', 'elif len(backpack) > capacity:'),
        hints: [
          '第四次拾取之前，len(backpack) 等于多少？此时背包还有空位吗？',
          '容量等于 3，三个格子都用完时就应该进入拒绝拾取的分支。',
          '用 elif len(backpack) >= capacity: 检查背包已满，append 仍然只放在最后的 else 中。',
        ],
        cases: capacityCases,
      },
      {
        title: '每件道具只占一格',
        prompt: '连续拾取两次钥匙。第二次应该输出“已经拥有 钥匙”，保持列表不变。满包时重复拾取也应该得到同一提示。放下火把后再试一次 drop 火把，程序应提示“背包里没有 火把”。',
        starter: manageBackpack.replace('        if item in backpack:\n            print("已经拥有", item)\n        elif len(backpack) >= capacity:', '        if len(backpack) >= capacity:'),
        hints: [
          '钥匙已经在列表时，原程序会不会又走到 append？',
          '在检查容量之前，用 if item in backpack: 检查是否重复。',
          '在 take 分支先写 if item in backpack: 和 print("已经拥有", item)，再把容量检查的 if 改为 elif。',
        ],
        cases: duplicateCases,
      },
    ],
    practice: {
      prompt: '设计自己的登山背包。保留三个格子，再加一条重量规则：装着铁锤时不能拾取水桶。给这条规则写一行清楚的提示。先试 take 钥匙, take 铁锤, take 水桶，再加 drop 铁锤, take 水桶，检查放下铁锤后拿得起水桶。保存能看出你的新规则的一次运行。',
      starter: manageBackpack,
    },
  },
  {
    id: 'P1-U2-L03',
    title: '战斗回合计数',
    minutes: 40,
    theme: 'cave',
    recap: '上节课每条道具指令都会读取当前背包，有时也会改变它。这一课把玩家生命、怪物生命和回合数分别放进变量，逐回合观察这些状态。',
    objectives: [
      '用 while 在双方都还有生命时开启新回合，并且每轮只数一次。',
      '按玩家先攻击、怪物仍有生命才反击的顺序记录行动。',
      '用 max 让扣减后的生命最低为零，验证行动在生命归零时停止。',
    ],
    story: '洞穴里的训练怪物挡住了路。双方各有至多三点生命。玩家先攻击，怪物还能行动时才反击，玩家这时防御。队长要看完整的回合记录。',
    concept: '晓晓让双方从三点生命开始，攻击和反击都扣两点。每轮开始把 rounds 加一，先算怪物生命。max(0, 剩余生命) 会在减法算出负数时选零。先猜第一轮后双方各剩多少，再数第二轮怪物有没有机会反击。',
    summary: '回合入口检查双方还有生命，玩家攻击后再检查一次怪物生命。每个回合只加一，扣减后的生命最低是零。下一课会让随机事件也能改变冒险状态。',
    next: { id: 'P1-U2-L04', title: '随机事件发生' },
    demo: { source: countRounds, inputs: battleInputs },
    fields: [
      { key: 'player_start', label: '玩家起始生命（0–3）', kind: 'number', initial: '3' },
      { key: 'monster_start', label: '怪物起始生命（0–3）', kind: 'number', initial: '3' },
      { key: 'player_damage', label: '玩家攻击伤害（1–3）', kind: 'number', initial: '2' },
      { key: 'monster_damage', label: '防御后承受的伤害（1–3）', kind: 'number', initial: '2' },
    ],
    gates: [
      {
        title: '扣到零就停住',
        prompt: '用三点生命、每次扣两点试第一轮和第二轮。现在看到负数了。修正双方的扣减，让最后一次扣血最低为零，保留每轮行动和总回合数的记录。',
        starter: countRounds.replace('max(0, monster_hp - attack)', 'monster_hp - attack').replace('max(0, player_hp - counter)', 'player_hp - counter'),
        hints: [
          '生命只剩 1 时再受到 2 点伤害，直接相减会得到多少？',
          '比较 0 和扣完后的生命，max 会选出其中较大的数。',
          '把怪物扣减改成 monster_hp = max(0, monster_hp - attack)，再对 player_hp - counter 用同样的方法。',
        ],
        cases: battleCases,
      },
      {
        title: '归零的一方不再行动',
        prompt: '把怪物起始生命设成 1，玩家第一次攻击就能让它归零。当前怪物仍然反击。修复顺序，让怪物只在还有生命时反击，再用玩家先归零的设置复测。若谁一开始就是零，战斗的回合数应为零。',
        starter: countRounds.replace('    if monster_hp > 0:', '    if monster_hp >= 0:'),
        hints: [
          '怪物的生命已经被限制为零或正数。什么时候还能反击？',
          '>= 0 也接受生命等于零。回合入口和怪物反击前都需要活着才行动。',
          '把反击前的判断改成 if monster_hp > 0:。while 继续检查 player_hp > 0 and monster_hp > 0。',
        ],
        cases: battleCases,
      },
    ],
    practice: {
      prompt: '给探险队加一瓶治疗药水。回合开始前设 potion = True。怪物反击后，玩家恰好只剩 1 点生命且药水还在时，恢复 1 点、打印一行喝药提示，再把 potion 设为 False。用玩家起始生命 2、怪物起始生命 3、双方伤害都是 1 的设置检查药水只能用一次，保存带有治疗记录的战斗。',
      starter: countRounds,
    },
  },
]
