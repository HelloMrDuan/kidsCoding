import type { PythonUnitLesson } from './p0-u2-unit-model'

const scoreBoard = `groups = ["A组", "B组", "C组"]
# 晓晓老师已把三组的起始分放进记分表。
scores = {"A组": a_score, "B组": b_score, "C组": c_score}`

const scoreDisplay = `for name in groups:
    print(name, scores[name], sep="：")`

const scoreUpdate = `scores[group] = scores[group] + points
print("加分：" + group)`

const safeScoreUpdate = `if group in groups:
    scores[group] = scores[group] + points
    print("加分：" + group)
else:
    print("未登记小组：" + group)`

const scoreDemo = `${scoreBoard}

${safeScoreUpdate}

${scoreDisplay}`

const wordBoard = `dictionary = {"cat": "猫", "sun": "太阳"}`

const wordUpdate = `dictionary[word] = meaning`

const wordDisplay = `for entry in dictionary:
    print(entry, dictionary[entry], sep="：")`

const wordQuery = `result = dictionary.get(query, "词典暂未收录")
print("查询 " + query, result, sep="：")`

const wordDemo = `${wordBoard}
${wordUpdate}

${wordDisplay}
${wordQuery}`

export const u3MiddleLessons: PythonUnitLesson[] = [
  {
    id: 'P0-U3-L04',
    title: '记录小组得分',
    minutes: 38,
    theme: 'team-scores',
    recap: '上节课用 in 查一个单词在不在词库。这次用同样的方法检查组名是否在名单列表里，再用 for 按名单读出每一组的分数。',
    objectives: [
      '用名单列表找到已登记的小组，并按名单顺序展示分数。',
      '用老师准备好的记分表，只给指定小组加分。',
      '运行验证 A 组从 3 分变成 5 分，B 组仍是 4 分，并检查名单之外的组名。',
    ],
    story: '班级任务赛已经登记了 A 组、B 组和 C 组。今天 A 组做完一项任务，拿到 2 分。请帮记录员更新积分板，让三组都能核对自己的分数。',
    concept: '先看 groups 名单，再按组名找到对应的分数。晓晓老师已经准备好 scores 记分表，你只需要用 scores[group] 读写其中一格。先预测 A 组加 2 分后各组的分数，再试试名单里没有的 D 组。',
    summary: '名单列表负责告诉我们有哪些小组和展示顺序。记分时先看组名在不在名单里，有这组才修改它的一格。下节课我们来认识这类记分表用到的字典，做一本自己的迷你词典。',
    next: { id: 'P0-U3-L05', title: '字典制作词典' },
    demo: { source: scoreDemo, inputs: { a_score: 3, b_score: 4, c_score: 2, group: 'A组', points: 2 } },
    fields: [
      { key: 'a_score', label: 'A 组起始分', kind: 'number', initial: '3' },
      { key: 'b_score', label: 'B 组起始分', kind: 'number', initial: '4' },
      { key: 'c_score', label: 'C 组起始分', kind: 'number', initial: '2' },
      { key: 'group', label: '加分组名（如 A组）', kind: 'text', initial: 'A组' },
      { key: 'points', label: '本次加分', kind: 'number', initial: '2' },
    ],
    gates: [
      {
        title: '只改一个小组的分数',
        prompt: '先用 A 组的加分卡运行。程序只保留了 A 组的分数，读到 B 组时就报错了。改好计分那一行，保留原表。第一行应显示加分组名，接着按名单输出三组的分数。',
        starter: `${scoreBoard}

scores = {group: scores[group] + points}
print("加分：" + group)

${scoreDisplay}`,
        hints: [
          '先看完整的记分表。执行计分那一行后，A 组之外的分数还在吗？',
          '写在等号左边的 scores[group] 指的是名单上选中的一格。右边用原分加上这次加分。',
          '把整行改为 scores[group] = scores[group] + points，保留输出三组分数的循环。',
        ],
        cases: [
          { inputs: { a_score: 3, b_score: 4, c_score: 2, group: 'A组', points: 2 }, output: '加分：A组\nA组：5\nB组：4\nC组：2' },
          { inputs: { a_score: 7, b_score: 1, c_score: 6, group: 'B组', points: 3 }, output: '加分：B组\nA组：7\nB组：4\nC组：6' },
          { inputs: { a_score: 0, b_score: 9, c_score: 0, group: 'C组', points: 4 }, output: '加分：C组\nA组：0\nB组：9\nC组：4' },
        ],
      },
      {
        title: '认名单，再记分',
        prompt: '把加分组名换成「D组」再运行，找出报错原因。先用名单判断组名，有登记才加分。没有登记时输出「未登记小组：」和输入的组名。每次都要输出三组当前分数，最后换回 A 组复测。',
        starter: `${scoreBoard}

${scoreUpdate}

${scoreDisplay}`,
        hints: [
          '哪一行第一次试着读 D 组的分数？在读分之前，可以先查哪张名单？',
          '用 group in groups 判断。只把改分和「加分」提示放进 if，按名单展示的循环放在分支之后。',
          '写 if group in groups:，把加分的两行向右缩进。else 分支里写 print("未登记小组：" + group)。',
        ],
        cases: [
          { inputs: { a_score: 3, b_score: 4, c_score: 2, group: 'D组', points: 2 }, output: '未登记小组：D组\nA组：3\nB组：4\nC组：2' },
          { inputs: { a_score: 3, b_score: 4, c_score: 2, group: 'A组', points: 2 }, output: '加分：A组\nA组：5\nB组：4\nC组：2' },
          { inputs: { a_score: 5, b_score: 0, c_score: 8, group: 'B组', points: 0 }, output: '加分：B组\nA组：5\nB组：0\nC组：8' },
          { inputs: { a_score: 2, b_score: 6, c_score: 1, group: 'C组', points: 7 }, output: '加分：C组\nA组：2\nB组：6\nC组：8' },
        ],
      },
    ],
    practice: {
      prompt: '给自己的班级挑战设计一条加分规则，例如合作任务的加分翻倍。改动程序后，用一个已登记小组和一个陌生组名验证你的规则，并说出哪三格分数应该保留。',
      starter: scoreDemo,
    },
  },
  {
    id: 'P0-U3-L05',
    title: '字典制作词典',
    minutes: 40,
    theme: 'dictionary',
    recap: '上节课按组名改一格分数。这回用同样的办法，按单词查一条释义。组名和单词都是用来定位资料的名字。',
    objectives: [
      '用一个例子说明字典的键和值分别是什么。',
      '用字典的单项赋值新增词条或更新释义，验证其他词条还在。',
      '用 get 查询已收录和未收录的词，为未收录的词显示友好提示。',
    ],
    story: '学校读书角想做一台迷你词典。词典里已经有 cat 和 sun，今天先录入 moon，再请同伴试查一个有释义的词和一个还没收录的词。',
    concept: '字典用键找到值。在这本词典里，单词是键，释义是值。同一个键再次赋值会更新释义，新键会新增一条。先猜 moon 和 dog 各会查到什么。get 的第二项告诉 Python 查不到时显示什么。',
    summary: '单词和释义组成一条词条。赋值可以新增或更新，get 可以给未知词一个默认提示。下节课将用同样的办法按书名记录每本书的借阅状态。',
    next: { id: 'P0-U3-L06', title: '图书馆借阅助手' },
    demo: { source: wordDemo, inputs: { word: 'moon', meaning: '月亮', query: 'moon' } },
    fields: [
      { key: 'word', label: '要新增或修改的单词', kind: 'text', initial: 'moon' },
      { key: 'meaning', label: '词条释义', kind: 'text', initial: '月亮' },
      { key: 'query', label: '要查的单词', kind: 'text', initial: 'moon' },
    ],
    gates: [
      {
        title: '把词和释义存成一条',
        prompt: '先录入 moon，看看程序把「月亮」存进了哪个词条。修好这一行，让 word 决定要写入的词。再用 cat 和「家猫」复测更新，核对 sun 的释义仍然是「太阳」。',
        starter: `${wordBoard}
dictionary["cat"] = meaning

${wordDisplay}`,
        hints: [
          '新词叫 moon 时，原来的 cat 释义应该怎么变化？',
          '方括号里是要写入的键，等号右边是这次提交的释义。',
          '写 dictionary[word] = meaning。用 moon 验证新增，再用 cat 验证只更新一条。',
        ],
        cases: [
          { inputs: { word: 'moon', meaning: '月亮' }, output: 'cat：猫\nsun：太阳\nmoon：月亮' },
          { inputs: { word: 'cat', meaning: '家猫' }, output: 'cat：家猫\nsun：太阳' },
          { inputs: { word: 'sun', meaning: '太阳，白天的一颗恒星' }, output: 'cat：猫\nsun：太阳，白天的一颗恒星' },
        ],
      },
      {
        title: '查不到也能继续',
        prompt: '把查询词换成 dog 并运行。修好查询，让已收录的词显示释义，未知词显示「词典暂未收录」。保留上方的全部词条输出和最后一行的查询标签，再换回 moon 验证。',
        starter: `${wordBoard}
${wordUpdate}

${wordDisplay}
result = dictionary[query]
print("查询 " + query, result, sep="：")`,
        hints: [
          '比较查 moon 和查 dog 的结果。方括号里填了一个字典中没有的键时，会发生什么？',
          'get 可以查键，也可以在找不到时返回你指定的提示。',
          '把查询改成 result = dictionary.get(query, "词典暂未收录")，然后用已收录和未收录的词各跑一次。',
        ],
        cases: [
          { inputs: { word: 'moon', meaning: '月亮', query: 'dog' }, output: 'cat：猫\nsun：太阳\nmoon：月亮\n查询 dog：词典暂未收录' },
          { inputs: { word: 'moon', meaning: '月亮', query: 'moon' }, output: 'cat：猫\nsun：太阳\nmoon：月亮\n查询 moon：月亮' },
          { inputs: { word: 'cat', meaning: '家猫', query: 'cat' }, output: 'cat：家猫\nsun：太阳\n查询 cat：家猫' },
          { inputs: { word: 'tree', meaning: '树', query: 'sun' }, output: 'cat：猫\nsun：太阳\ntree：树\n查询 sun：太阳' },
        ],
      },
    ],
    practice: {
      prompt: '选一个自己的词典主题，在代码里换掉两条起始词并设计自己的未收录提示。用舞台加一条新词，再试一次能查到的词和一次还没收录的词。保存前请给伙伴解释一组键和值。',
      starter: wordDemo,
    },
  },
]
