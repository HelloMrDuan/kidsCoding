import type { PythonUnitLesson } from './p0-u2-unit-model'

export const u3EarlyLessons: PythonUnitLesson[] = [
  {
    id: 'P0-U3-L02',
    title: '整理旅行清单',
    minutes: 35,
    theme: 'packing',
    recap: '上节课用 len() 数一句话里的字符。今天把几个物品名称装进列表，再用 len() 数列表里有几项。',
    objectives: [
      '把物品名称当作字符串，用 list() 创建旅行清单。',
      '用 append() 加入手电，用 remove() 取出帽子，核对清单长度从三变四，再回到三。',
      '用 in 先检查物品是否在清单里，避免取出不存在的东西时出错。',
    ],
    story: '旅行队正在收拾背包。地图、水壶和帽子已经装好，领队要再放进一支手电。出发前，他还要把帽子取出来戴上。',
    concept: '地图和水壶各是一段文字。列表把几个物品名称放在一起，每个名称算一项。老师先加一件物品，再问帽子还在不在。猜一猜，程序会数出几项？如果把要取出的物品换成雨伞，第二行会怎么回答？',
    summary: '用 list() 创建清单，用 append() 把一项放到末尾。取出物品前，先用 in 确认它在清单里，再用 remove()。加入手电后有四项，取出帽子后有三项。下节用同样的查找方法检查一个单词在不在词库里。',
    next: { id: 'P0-U3-L03', title: '查找常见单词' },
    demo: {
      source: `packing = list(items)
packing.append(add_item)
print("加入后", len(packing))
if remove_item in packing:
    print("清单里有", remove_item)
else:
    print("清单里没有", remove_item)`,
      inputs: { items: ['地图', '水壶', '帽子'], add_item: '手电', remove_item: '帽子' },
    },
    fields: [
      { key: 'items', label: '原清单（用逗号分开）', kind: 'texts', initial: '地图, 水壶, 帽子' },
      { key: 'add_item', label: '要加入的物品', kind: 'text', initial: '手电' },
      { key: 'remove_item', label: '要取出的物品', kind: 'text', initial: '帽子' },
    ],
    gates: [
      {
        title: '给背包加一件物品',
        prompt: '原清单有三项。预测加入手电后有几项，再补上一行代码，把要加入的物品放到清单末尾。第一行输出“加入后”和件数，其余每行输出一件物品。',
        starter: `packing = list(items)
# 在这里把 add_item 放到清单末尾
print("加入后", len(packing))
for item in packing:
    print(item)`,
        hints: [
          '运行一次，数一数原清单的物品。手电应该出现在第几行物品上？',
          'append() 把新物品放到列表末尾。先加入，再数件数。',
          '在 print 前写 packing.append(add_item)。清空原清单再试一次，预测现在有几项。',
        ],
        cases: [
          { inputs: { items: ['地图', '水壶', '帽子'], add_item: '手电' }, output: '加入后 4\n地图\n水壶\n帽子\n手电' },
          { inputs: { items: ['相机'], add_item: '雨衣' }, output: '加入后 2\n相机\n雨衣' },
          { inputs: { items: [], add_item: '车票' }, output: '加入后 1\n车票' },
          { inputs: { items: ['水壶'], add_item: '水壶' }, output: '加入后 2\n水壶\n水壶' },
        ],
      },
      {
        title: '先找到，再取出',
        prompt: '先预测取出帽子后剩几项。运行后，把要取出的物品换成雨伞，观察为什么会报错。修好代码，让找不到物品时也能打印“整理后”和剩余件数，接着逐行打印清单。',
        starter: `packing = list(items)
packing.append(add_item)
print("加入后", len(packing))
packing.remove(remove_item)
print("整理后", len(packing))
for item in packing:
    print(item)`,
        hints: [
          '换成雨伞再运行。报错发生在哪个动作？雨伞现在在清单里吗？',
          '用 if 和 in 检查物品是否存在，只在找到物品时执行 remove()。',
          '在删除的上一行写 if remove_item in packing:，把删除行缩进四格。打印件数和清单仍对齐到左边。',
        ],
        cases: [
          { inputs: { items: ['地图', '水壶', '帽子'], add_item: '手电', remove_item: '帽子' }, output: '加入后 4\n整理后 3\n地图\n水壶\n手电' },
          { inputs: { items: ['地图', '水壶', '帽子'], add_item: '手电', remove_item: '雨伞' }, output: '加入后 4\n整理后 4\n地图\n水壶\n帽子\n手电' },
          { inputs: { items: ['相机', '车票'], add_item: '雨衣', remove_item: '相机' }, output: '加入后 3\n整理后 2\n车票\n雨衣' },
          { inputs: { items: [], add_item: '车票', remove_item: '车票' }, output: '加入后 1\n整理后 0' },
        ],
      },
    ],
    practice: {
      prompt: '做一份自己的出行清单。按装备和衣物分成两个列表。选一件装备加进去，再试着取出一件衣物。让程序分别报出两张清单的件数和内容。试一次清单里没有的衣物，确认还能看到结果。',
      starter: `gear = ["地图", "水壶"]
clothes = ["帽子"]
# 把 add_item 加入装备，只在衣物清单里找得到时才取出 remove_item。
print("装备", len(gear))
print("衣物", len(clothes))`,
    },
  },
  {
    id: 'P0-U3-L03',
    title: '查找常见单词',
    minutes: 35,
    theme: 'words',
    recap: '整理背包时，先用 in 查清单里有没有某件物品。今天的列表里装的是单词，我们用相同的方法找词。',
    objectives: [
      '用小写英文字母填写词库，用 lower() 把查询词转成小写。',
      '用 in 查找整个单词，验证大写的 CAT 找到 cat，dog 显示未收录。',
      '用 strip() 清理查询词两头的空白，遇到空白输入时提示填写单词。',
    ],
    story: '英语闯关角摆着一盒单词卡。输入一个单词，程序会告诉你盒子里有没有这张卡。伙伴开着大写键时，也应该能找对卡片。',
    concept: '词库约好一律写小写。老师先把查询词也转成小写，再在词库里查找。先猜一猜，输入大写的 CAT，程序会打印什么？换成 dog，查找结果会怎样？',
    summary: '查词前先清掉两头空白，再转小写。空输入需要提醒，其他输入用 in 查找完整单词。下节用列表记录三个小组的得分。',
    next: { id: 'P0-U3-L04', title: '记录小组得分' },
    demo: {
      source: `cleaned = query.lower()
print(cleaned)
print(cleaned in words)`,
      inputs: { words: ['cat', 'bird', 'fish'], query: 'CAT' },
    },
    fields: [
      { key: 'words', label: '词库（用小写单词和逗号）', kind: 'texts', initial: 'cat, bird, fish' },
      { key: 'query', label: '要查询的单词', kind: 'raw-text', initial: 'CAT' },
    ],
    gates: [
      {
        title: '让大小写都能查到',
        prompt: '先试小写的 cat，再试大写的 CAT，看看结果为什么不同。修复后，查到就输出“找到”和词库里的小写单词，没查到就输出“未收录”。再试 dog。',
        starter: `cleaned = query
if cleaned in words:
    print("找到", cleaned)
else:
    print("未收录")`,
        hints: [
          '词卡上写的是 cat。想想直接比较时，Python 会不会把三个大写字母当成小写字母。',
          '在查找之前调用 lower()。用同样的大小写来比较，查找完整的一项。',
          '第一行改成 cleaned = query.lower()，再试 CAT、dog 和只输入 ca。',
        ],
        cases: [
          { inputs: { words: ['cat', 'bird', 'fish'], query: 'CAT' }, output: '找到 cat' },
          { inputs: { words: ['cat', 'bird', 'fish'], query: 'dog' }, output: '未收录' },
          { inputs: { words: ['sun', 'moon'], query: 'MoOn' }, output: '找到 moon' },
          { inputs: { words: ['cat'], query: 'ca' }, output: '未收录' },
          { inputs: { words: [], query: 'cat' }, output: '未收录' },
        ],
      },
      {
        title: '清掉空白再查词',
        prompt: '给 CAT 前后各加一个空格再运行。先清理两头的空白，然后照上一关查词。如果清理后一个字也没有，就只输出“请输入单词”。',
        starter: `cleaned = query.lower()
if cleaned in words:
    print("找到", cleaned)
else:
    print("未收录")`,
        hints: [
          '回想读书角数文字的那节课。哪个方法能去掉两头的空格？',
          '用 strip() 清理后再转小写。如果清理后等于空字符串，优先给出填写提示。',
          '先写 cleaned = query.strip()，再写 cleaned = cleaned.lower()。先用 if cleaned == "": 处理空文本，再用 elif cleaned in words: 处理找到的情况。',
        ],
        cases: [
          { inputs: { words: ['cat', 'bird', 'fish'], query: ' CAT ' }, output: '找到 cat' },
          { inputs: { words: ['cat', 'bird', 'fish'], query: 'dog' }, output: '未收录' },
          { inputs: { words: ['cat'], query: '   ' }, output: '请输入单词' },
          { inputs: { words: ['cat'], query: '' }, output: '请输入单词' },
          { inputs: { words: ['sun', 'moon'], query: '　MoOn　' }, output: '找到 moon' },
          { inputs: { words: ['cat'], query: 'c at' }, output: '未收录' },
          { inputs: { words: [], query: ' cat ' }, output: '未收录' },
        ],
      },
    ],
    practice: {
      prompt: '做一本你自己的主题词卡。把词库换成你选的几个小写单词，写出找到、未收录和忘记输词时的提示。用大写字母、陌生单词和空格各试一次。想再挑战的话，给词库加两张相同的词卡，用学过的循环和累加数一数查到几张。',
      starter: `cleaned = query.strip()
cleaned = cleaned.lower()
# 给自己的词卡设计三种查找提示。
print(cleaned)`,
    },
  },
]
