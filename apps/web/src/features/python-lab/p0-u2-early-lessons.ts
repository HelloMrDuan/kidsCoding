import type { PythonUnitLesson } from "./p0-u2-unit-model";

export const earlyLessons: PythonUnitLesson[] = [
  {
    id: "P0-U2-L02",
    title: "猜数字小游戏",
    minutes: 37,
    theme: "guess",
    recap: "上节课用 if、elif、else 给气温选出一条穿衣建议。这次也只走一条路，看看猜的数字和答案谁更大。",
    objectives: [
      "比较猜测和答案，分别反馈小了、大了、猜中了。",
      "把数字文本转换成整数，再比较大小。",
      "遇到非数字或超出范围的输入时，给出重试提醒。",
    ],
    story: "森林侦探藏了一个 1 到 10 的数字。每猜一次，裁判都会告诉你小了、大了，还是正好猜中。",
    concept: "先确认猜测是 1 到 10 的整数，再比较两个数。小于走左边，大于走右边，两条路都没走就说明它们相等。",
    summary: "输入有效后才进入比较。换一个答案，程序也应该能分别判断猜小、猜大和猜中。",
    next: { id: "P0-U2-L03", title: "用循环画星星" },
    demo: {
      source: `try:
    guess = int(text)
except ValueError:
    print("请输入数字")
else:
    if not 1 <= guess <= 10:
        print("请输入1到10")
    elif guess < answer:
        print("小了")
    elif guess > answer:
        print("大了")
    else:
        print("猜中了")`,
      inputs: { text: "3", answer: 7 },
    },
    fields: [
      { key: "guess", label: "猜测数字", kind: "number", initial: "3" },
      { key: "text", label: "猜测输入", kind: "text", initial: "3" },
      { key: "answer", label: "隐藏答案（1 到 10）", kind: "number", initial: "7" },
    ],
    gates: [
      {
        title: "三路比较",
        prompt: "guess 和 answer 都是整数。补齐另外两条路，每次只能输出一行“小了”“大了”或“猜中了”。",
        starter: `if guess < answer:
    print("小了")
# 补上猜大和猜中的两条路`,
        hints: [
          "把猜的数字和答案想象成数轴上的两个点。猜的点可能在答案的哪一边？",
          "已有的 if 判断了小于。接下来用 elif 判断大于。",
          "最后让 else 接住相等的情况，缩进后打印“猜中了”。",
        ],
        cases: [
          { inputs: { guess: 3, answer: 7 }, output: "小了" },
          { inputs: { guess: 9, answer: 7 }, output: "大了" },
          { inputs: { guess: 7, answer: 7 }, output: "猜中了" },
          { inputs: { guess: 10, answer: 4 }, output: "大了" },
          { inputs: { guess: 8, answer: 9 }, output: "小了" },
          { inputs: { guess: 2, answer: 2 }, output: "猜中了" },
        ],
      },
      {
        title: "给输入加护栏",
        prompt: "text 是猜测文本。沿用提供的转换代码，非数字输出“请输入数字”，超出 1 到 10 输出“请输入1到10”，其余按上一关比较。",
        starter: `try:
    guess = int(text)
except ValueError:
    print("请输入数字")
else:
    # 先判断范围，再比较 guess 和 answer
    print("待完成")`,
        hints: [
          "先试“七”，再试“0”。想想哪一个不能转成整数，哪一个能转成整数却超出了范围。",
          "try 保护 int 转换。转换成功进入 else 后，先判断范围，再比较大小。",
          "用 if not 1 <= guess <= 10: 接住超范围的整数，接着用 elif 比较，最后用 else 输出“猜中了”。",
        ],
        cases: [
          { inputs: { text: "七", answer: 7 }, output: "请输入数字" },
          { inputs: { text: "", answer: 1 }, output: "请输入数字" },
          { inputs: { text: "0", answer: 7 }, output: "请输入1到10" },
          { inputs: { text: "11", answer: 7 }, output: "请输入1到10" },
          { inputs: { text: "1", answer: 7 }, output: "小了" },
          { inputs: { text: "10", answer: 7 }, output: "大了" },
          { inputs: { text: "4", answer: 4 }, output: "猜中了" },
          { inputs: { text: " 10 ", answer: 10 }, output: "猜中了" },
        ],
      },
    ],
    practice: {
      prompt: "完成自己的“森林侦探”裁判，把答案换成 4。试猜 1、4、10，再试“七”和“11”。每次先预测，再运行检查。",
      starter: `try:
    guess = int(text)
except ValueError:
    print("请输入数字")
else:
    # 补齐范围检查与三种猜测反馈
    pass`,
    },
  },
  {
    id: "P0-U2-L03",
    title: "用循环画星星",
    minutes: 35,
    theme: "stars",
    recap: "猜数字时，分支只选一条路。画星星时，循环让同一条指令按顺序执行多次。",
    objectives: [
      "用 for 将同一条语句重复指定次数。",
      "说明 range 的起点为什么包含，终点为什么不包含。",
      "根据行号打印对应数量的星号，换一个高度也能画对。",
    ],
    story: "班级庆典要挂一棵星星小树。第一层一颗星，往下每层多一颗。你能让程序按树的高度画出来吗？",
    concept: "range(1, 5) 依次给出 1、2、3、4。循环每轮拿一个行号，行号也就是这一行要打印的星星数。",
    summary: "循环每轮拿到下一个行号。要打印第 n 行，range 的终点要写成 n + 1。下一课每轮会拿到一张积分卡。",
    next: { id: "P0-U2-L04", title: "计算累计积分" },
    demo: {
      source: `for row in range(1, n + 1):
    print("*" * row)`,
      inputs: { n: 4 },
    },
    fields: [{ key: "n", label: "星星行数", kind: "number", initial: "4" }],
    gates: [
      {
        title: "让星星重复",
        prompt: "n 是行数。打印 n 行，每行只有一颗星。n 为 0 时不打印任何内容。",
        starter: `for row in range(n):
    # 在循环体里打印一颗星
    pass`,
        hints: [
          "先用 3 行想一想，一共要执行几次打印？",
          "每轮都要做同一件事，把打印写进循环体。",
          '把 pass 改成 print("*")，保留前面的四个空格。',
        ],
        cases: [
          { inputs: { n: 1 }, output: "*" },
          { inputs: { n: 3 }, output: "*\n*\n*" },
          { inputs: { n: 0 }, output: "" },
          { inputs: { n: 5 }, output: "*\n*\n*\n*\n*" },
        ],
      },
      {
        title: "画出星星树",
        prompt: "修复第一行空白、最后一行少一颗星的问题。第 1 行输出 1 颗星，第 n 行输出 n 颗星，0 行时没有输出。",
        starter: `for row in range(n):
    print("*" * row)`,
        hints: [
          "第一行要有一颗星。现在循环拿到的第一个行号是多少？",
          "行号从 1 开始。range 的右端取不到，最后一行编号要比右端小 1。",
          "用 range(1, n + 1)，先用 1 行检查，再换到 0 行和 5 行。",
        ],
        cases: [
          { inputs: { n: 4 }, output: "*\n**\n***\n****" },
          { inputs: { n: 1 }, output: "*" },
          { inputs: { n: 0 }, output: "" },
          { inputs: { n: 5 }, output: "*\n**\n***\n****\n*****" },
        ],
      },
    ],
    practice: {
      prompt: "做一棵自己的庆典星星树。选两个不同的 2 到 8 行高度，先说出最后一行会有几颗星，再运行对照。最后试 0 行或 1 行。",
      starter: `# n 是你选的高度。让 row 从第一行数到最后一行。
# 在循环体里打印 row 颗星。`,
    },
  },
  {
    id: "P0-U2-L04",
    title: "计算累计积分",
    minutes: 36,
    theme: "scores",
    recap: "画星星时，for 每轮拿一个行号。今天 for 每轮拿一张分数卡，我们再把那张卡的分数加进总分。",
    objectives: [
      "用 for 按顺序取出每张积分卡的分数。",
      "跟踪 total 从 0 开始，每轮加分后如何变化。",
      "试一组空卡，解释为什么没有加分时总分是 0。",
    ],
    story: "班级完成了四件小任务，拿到 3、5、2、4 分。积分员要边翻卡边记下累计分，再报出总分。",
    concept: "total 只在开头设为 0。每拿到一张分数卡，就把卡上的分数加到上一次的 total。四轮依次得到 3、8、10、14。",
    summary: "累计值从 0 出发，每轮用上一次的值加上新分数。卡片取完再报总分。下一课会用变量记录还剩几次尝试。",
    next: { id: "P0-U2-L05", title: "密码尝试规则" },
    demo: {
      source: `total = 0
for score in scores:
    total = total + score
    print("累计", total)
print("总分", total)`,
      inputs: { scores: [3, 5, 2, 4] },
    },
    fields: [{ key: "scores", label: "积分卡（用逗号分隔）", kind: "numbers", initial: "3, 5, 2, 4" }],
    gates: [
      {
        title: "逐项看分数",
        prompt: "scores 是积分列表。按原顺序逐行打印卡片上的分数，空列表不打印。",
        starter: `for score in scores:
    pass`,
        hints: [
          "拿到第一张卡时，应该先输出哪个数？",
          "score 是这一轮取出的分数，scores 是整组卡。",
          "把 pass 改成 print(score)，保留缩进。",
        ],
        cases: [
          { inputs: { scores: [3, 5, 2, 4] }, output: "3\n5\n2\n4" },
          { inputs: { scores: [] }, output: "" },
          { inputs: { scores: [0, 2] }, output: "0\n2" },
          { inputs: { scores: [5, 1, 5] }, output: "5\n1\n5" },
        ],
      },
      {
        title: "累计总分",
        prompt: "运行后找出为什么 total 还不存在。修复后用 for 逐张相加，最后只打印一行总分。空列表的总分是 0。",
        starter: `for score in scores:
    total = total + score
print(total)`,
        hints: [
          "拿第一张卡之前一分也没加，total 应该是多少？",
          "在循环开始之前设置 total。每轮清零会把之前加过的分数丢掉。",
          "在 for 上面写 total = 0。循环里保留相加，循环结束后再打印 total。",
        ],
        cases: [
          { inputs: { scores: [3, 5, 2, 4] }, output: "14" },
          { inputs: { scores: [] }, output: "0" },
          { inputs: { scores: [0, 8] }, output: "8" },
          { inputs: { scores: [2, 2, 2] }, output: "6" },
          { inputs: { scores: [4, 0, 1, 7, 8] }, output: "20" },
        ],
      },
    ],
    practice: {
      prompt: "做一个自己的闯关计分板。换成 2 到 5 张自选积分卡，先写下每轮应该是多少，再让程序报告每轮累计和最后的总分。清空卡片，再核对一次总分。",
      starter: `total = 0
for score in scores:
    # 先把这张卡的分数加进 total
    print("累计", total)
print("总分", total)`,
    },
  },
];
