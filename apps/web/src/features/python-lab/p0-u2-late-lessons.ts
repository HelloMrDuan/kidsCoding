import type { PythonUnitLesson } from './p0-u2-unit-model'

const lockStatus = `print("成功" if opened else "停止")
print(used)`

const lockDemo = `used = 0
opened = False
while used < 3 and used < len(attempts) and not opened:
    opened = attempts[used] == "星星"
    used += 1
${lockStatus}`

const singleDraw = `import random

rng = random.Random(seed)
if cards:
    print(rng.choice(cards))
else:
    print("请先添加任务")`

const projectPool = `import random

rng = random.Random(1)
pool = []
for card in cards:
    if card not in pool:
        pool.append(card)

if not pool:
    print("请先添加任务")
else:
    drawn = 0`

const projectDraw = `        card = rng.choice(pool)
        print(card)
        pool.remove(card)
        drawn += 1`

const drawToLimit = `${projectPool}
    while pool and drawn < want:
${projectDraw}`

const projectDemo = `${drawToLimit}
        if card == stop:
            break`

export const lateLessons: PythonUnitLesson[] = [
  {
    id: 'P0-U2-L05',
    title: '密码尝试规则',
    minutes: 42,
    theme: 'lock',
    recap: '计算积分时，for 每轮拿一张分数卡；这次用 while，每轮先问还能不能继续。',
    objectives: [
      '用 while 倒数，追踪每轮更新后的剩余次数。',
      '让星门在口令正确、卡片用完或试满三次时停下来。',
      '验证第三次猜对仍算成功，即使第四张卡正确也只能试三次。',
    ],
    story: '森林星门只给三次机会，课堂暗号是「星星」。请用「云」「风」「雨」这类虚构卡片测试，别输入真实密码。',
    concept: '每一轮都检查剩余机会、还有没有卡、门是否已经打开。先用下标读当前卡，再把已用次数加一。',
    summary: '能继续的三个条件要同时成立。比较「云、风、星星」和「云、风、雨、星星」，解释两次运行为什么都只用了三张卡。',
    next: { id: 'P0-U2-L06', title: '制作幸运抽奖器' },
    demo: { source: lockDemo, inputs: { attempts: ['云', '风', '星星', '雨'] } },
    fields: [
      { key: 'turns', label: '倒数起点', kind: 'number', initial: '3' },
      { key: 'attempts', label: '虚构口令卡', kind: 'texts', initial: '云,风,星星,雨' },
    ],
    gates: [
      {
        title: '让计数停下来',
        prompt: '从 turns 倒数到 1，每行输出一个数字。起点是 0 时保持空白。先运行看看为什么漏了 2，再修好。',
        starter: `while turns > 0:
    print(turns)
    turns -= 2`,
        hints: [
          '从 3 开始，第一轮和第二轮之间应该隔几个数？',
          '要每轮只减一，while 才会在 turns 到 0 时停。',
          '把循环体中的 turns -= 2 改成 turns -= 1。',
        ],
        cases: [
          { inputs: { turns: 3 }, output: '3\n2\n1' },
          { inputs: { turns: 1 }, output: '1' },
          { inputs: { turns: 0 }, output: '' },
          { inputs: { turns: 4 }, output: '4\n3\n2\n1' },
        ],
      },
      {
        title: '星门只给三次机会',
        prompt: '用 attempts 里的卡片验证暗号「星星」。最多试三张，猜对立刻停。第一行输出「成功」或「停止」，第二行输出实际使用的卡片数。修好第四张卡被读到的问题。',
        starter: `used = 0
opened = False
while used <= 3 and used < len(attempts) and not opened:
    opened = attempts[used] == "星星"
    used += 1
${lockStatus}`,
        hints: [
          'used 已经是 3 时，还该取下一张吗？',
          'used 记的是已经用掉几次，第三张卡是在 used 等于 2 时取的。',
          '把 used <= 3 改成 used < 3。保留卡片数量和门是否打开这两项判断。',
        ],
        cases: [
          { inputs: { attempts: ['云', '风', '雨', '星星'] }, output: '停止\n3' },
          { inputs: { attempts: ['云', '风', '星星'] }, output: '成功\n3' },
          { inputs: { attempts: ['星星', '云'] }, output: '成功\n1' },
          { inputs: { attempts: ['雨'] }, output: '停止\n1' },
          { inputs: { attempts: [] }, output: '停止\n0' },
        ],
      },
    ],
    practice: {
      prompt: '给自己的虚构星门换一个自然事物当暗号。用新卡片分别验证第三次打开，以及三次用完后第四张卡被忽略。',
      starter: `signal = "月亮"
used = 0
opened = False
# 写出继续尝试的三个条件，再逐张检查虚构口令卡。
${lockStatus}`,
    },
  },
  {
    id: 'P0-U2-L06',
    title: '制作幸运抽奖器',
    minutes: 45,
    theme: 'draw',
    recap: '星门用 while 控制何时停。今天先用 if 判断卡池能不能抽，再检查每次抽到的任务。',
    objectives: [
      '在抽取前检查卡池是否有卡，并给空卡池明确的提示。',
      '从自选的任务卡池抽一张，验证结果确实在卡池里。',
      '用固定随机种子重放实验，为单元项目的连续抽取做好准备。',
    ],
    story: '小组需要分配浇花、整理图书、擦黑板和收画笔等公益任务。先写一个每次只抽一张任务卡的小程序。',
    concept: 'random.choice 可以从有卡的列表里选一张。每次用同样顺序的卡片和同一个种子创建随机工具，就能重现这次抽取。',
    summary: '空池先提示，非空才抽一张。展示同一个种子如何重放，准备在单元项目加入不放回和停止规则。',
    next: { id: 'P0-U2-PROJECT', title: '制作幸运抽奖器（单元项目）' },
    demo: {
      source: singleDraw,
      inputs: { cards: ['浇花', '整理图书', '擦黑板', '收画笔'], seed: 1 },
    },
    fields: [
      { key: 'cards', label: '候选任务卡', kind: 'texts', initial: '浇花,整理图书,擦黑板,收画笔' },
      { key: 'seed', label: '随机种子', kind: 'number', initial: '1' },
    ],
    gates: [
      {
        title: '先判断再抽',
        prompt: '有卡时，用 rng.choice(cards) 抽一张并输出卡名。清空卡池运行，找出错误，再加上判断。空池只输出「请先添加任务」。',
        starter: `import random

rng = random.Random(seed)
print(rng.choice(cards))`,
        hints: [
          '一张卡也没有时，choice 找不到能抽的卡。',
          '把抽卡放进 if cards:，空池走 else。',
          '缩进抽卡那一行，再在 else 里输出「请先添加任务」。',
        ],
        cases: [
          { inputs: { cards: [], seed: 2 }, output: '请先添加任务' },
          { inputs: { cards: ['浇花'], seed: 2 }, output: '浇花' },
          { inputs: { cards: ['画画', '唱歌'], seed: 1 }, output: '画画' },
        ],
      },
      {
        title: '把抽取记录重放',
        prompt: '补好种子设置，让创建随机工具时使用舞台给出的 seed。用同一组卡、同一个种子运行两次，再换种子，观察这个卡池里的结果。',
        starter: `import random

rng = random.Random(0)
if cards:
    print(rng.choice(cards))
else:
    print("请先添加任务")`,
        hints: [
          '重放需要两次创建随机工具时使用同一个数。',
          '现在修改舞台里的 seed，代码还在用写死的 0。',
          '把 random.Random(0) 改成 random.Random(seed)，再用 1 和 2 分别验证。',
        ],
        cases: [
          { inputs: { cards: ['浇花', '整理图书', '擦黑板', '收画笔'], seed: 1 }, output: '整理图书' },
          { inputs: { cards: ['浇花', '整理图书', '擦黑板', '收画笔'], seed: 1 }, output: '整理图书' },
          { inputs: { cards: ['浇花', '整理图书', '擦黑板', '收画笔'], seed: 2 }, output: '浇花' },
          { inputs: { cards: ['记录', '分发材料'], seed: 0 }, output: '分发材料' },
          { inputs: { cards: [], seed: 1 }, output: '请先添加任务' },
        ],
      },
    ],
    practice: {
      prompt: '为一个虚构小组自拟三到六张任务卡。用同样的种子跑两次，再清空卡池测试。给自己的作品写一句空池提示。',
      starter: `import random

rng = random.Random(seed)
if cards:
    print(rng.choice(cards))
else:
    # 换成你给小组写的提示。
    print("请先添加任务")`,
    },
  },
  {
    id: 'P0-U2-PROJECT',
    title: '制作幸运抽奖器',
    minutes: 45,
    theme: 'draw',
    recap: '单抽程序会检查是否有卡，并用种子重放。现在借用积分课的计数和星门课的停止条件，连续抽取任务。',
    objectives: [
      '选定主题，用 for 遍历卡片，用 if 去掉重复项。',
      '用 while 逐张抽取并移除卡片，在达到数量、抽到指定卡或抽空时停止。',
      '验证正常、空池、超额与停止卡的情形，保留一次修改前后的运行结果。',
    ],
    story: '为虚构的阅读小组、值日小组或运动队准备一个任务抽选器。由你决定卡池、抽取数量和哪张卡抽到就停。',
    concept: 'for 逐张建立去重卡池，if 判断空池和停止卡，while 一边抽一边检查数量及余卡。抽出的卡只记录一次，固定种子 1 用于重放。',
    summary: '拿作品演示一个正常场景和一个边界场景，解释两项设计决定，并说说下次会改进什么。',
    next: { id: 'P0-U3-L01', title: '统计一句话的字数' },
    demo: {
      source: projectDemo,
      inputs: { cards: ['浇花', '整理图书', '擦黑板', '收画笔'], want: 4, stop: '收画笔' },
    },
    fields: [
      { key: 'cards', label: '自选任务卡', kind: 'texts', initial: '浇花,整理图书,擦黑板,收画笔' },
      { key: 'want', label: '最多抽几张', kind: 'number', initial: '4' },
      { key: 'stop', label: '抽到哪张卡就停（可留空）', kind: 'text', initial: '收画笔' },
    ],
    gates: [
      {
        title: '先做一个可以连续抽卡的版本',
        prompt: '用一句话写下目标，再画出输入、处理和输出。卡池会先去重，抽出的卡逐行输出并移除。空池输出「请先添加任务」，有卡时抽满 want 或抽空即停。先试只抽一张，再用超额数量找出程序的漏洞。',
        starter: `${projectPool}
    while drawn < want:
${projectDraw}`,
        hints: [
          '想抽五张、手里只有两张时，循环应该什么时候停？',
          'want 和剩余的 pool 都会影响循环能不能继续。',
          '写成 while pool and drawn < want:，每抽一张就移除并把 drawn 加一。',
        ],
        cases: [
          { inputs: { cards: ['画画', '唱歌'], want: 5 }, output: '画画\n唱歌' },
          { inputs: { cards: ['浇花', '浇花', '擦黑板'], want: 5 }, output: '浇花\n擦黑板' },
          { inputs: { cards: ['收画笔', '贴标签', '擦黑板'], want: 1 }, output: '收画笔' },
          { inputs: { cards: ['浇花'], want: 0 }, output: '' },
          { inputs: { cards: [], want: 1 }, output: '请先添加任务' },
        ],
      },
      {
        title: '加上自选停止卡',
        prompt: '让同伴试试新的卡池。抽到名为 stop 的卡时，先输出这张卡再停止。stop 留空或没抽到时继续到数量上限或池空。修好后用同一输入复跑，记录结果。',
        starter: drawToLimit,
        hints: [
          '先找抽出了指定卡的那一轮，应该从哪一行停？',
          '本轮照常输出并移除卡，再判断 card 是否等于 stop。',
          '在 while 内、更新 drawn 后写 if card == stop:，把 break 缩进到 if 下面。',
        ],
        cases: [
          { inputs: { cards: ['画画', '唱歌'], want: 3, stop: '画画' }, output: '画画' },
          { inputs: { cards: ['浇花', '整理图书', '擦黑板', '收画笔'], want: 4, stop: '收画笔' }, output: '整理图书\n收画笔' },
          { inputs: { cards: ['浇花', '整理图书', '擦黑板', '收画笔'], want: 1, stop: '收画笔' }, output: '整理图书' },
          { inputs: { cards: ['读故事', '做书签', '读故事'], want: 8, stop: '讲笑话' }, output: '读故事\n做书签' },
          { inputs: { cards: ['浇花', '擦黑板'], want: 8, stop: '' }, output: '浇花\n擦黑板' },
          { inputs: { cards: ['画画'], want: 0, stop: '画画' }, output: '' },
          { inputs: { cards: [], want: 2, stop: '' }, output: '请先添加任务' },
        ],
      },
    ],
    practice: {
      prompt: '选择自己的任务主题，填入虚构卡片、最多抽几张和停止卡。试一次抽到指定卡、一组超额和一个空池。保存作品，并展示一次修复前后的输出。',
      starter: `${drawToLimit}
        # 写出你的停止卡规则，并用舞台上的新卡池测试。`,
    },
  },
]
