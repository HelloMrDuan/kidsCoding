import type { PythonUnitLesson } from './p0-u2-unit-model'

const scoreReader = `def parse_score(text):
    try:
        score = int(text)
    except ValueError:
        return "必须是整数"
    return score

print(parse_score(raw_score))`

const bonusStarter = `def apply_bonus(text, setting):
    try:
        score = int(text)
        return score + int(setting)
    except:
        return "必须是整数"

# 晓晓老师的测试台：把程序自己的故障显示出来。请保留下方代码。
try:
    print(apply_bonus(raw_score, bonus_text))
except TypeError:
    print("测试发现积分栏收到列表")
except ValueError:
    print("测试发现加分设置错误")`

const pointsMain = `from logic import add

total = add(first_points, second_points)
print("合计：", total, sep="")`

const pointsLogic = `def add(a, b):
    return a + b`

export const u4MiddleLessons: PythonUnitLesson[] = [
  {
    id: 'P0-U4-L04',
    title: '发现并处理输入错误',
    minutes: 40,
    theme: 'validation',
    recap: '上节课从 random 模块调用 choice，看到函数需要收到合适的参数。今天要请 int 把录入的文字转成整数，再看看文字写错时，怎样给出提示。',
    objectives: [
      '预测并验证 int 处理 12、abc 和空白时的实际结果。',
      '在函数中用 try 和 except ValueError 给无法转成整数的文本返回「必须是整数」。',
      '把 try 缩小到积分转换那一行，让加分设置错误仍能被发现。',
    ],
    story: '社团每周要登记活动积分。有同学输入了 12，有人键入了 abc，也有人漏填。积分登记助手要读懂正确的输入，还要提醒同学修改填错的一栏。',
    concept: '先预测 12、abc 和空白分别会出现什么。try 里尝试用 int 转换积分文字。转换失败后，except ValueError 返回提示。转换成功则继续执行，返回这个整数。',
    summary: '先确定哪一行可能遇到输入错误，再写出要处理的异常类型。这样既能帮助同学改正输入，也能看见程序其他地方的故障。下节课会把计算函数和交互代码放进两个文件。',
    next: { id: 'P0-U4-L05', title: '拆分多文件工具' },
    demo: { source: scoreReader, inputs: { raw_score: '12' } },
    fields: [
      { key: 'raw_score', label: '积分原文（可留空）', kind: 'raw-text', initial: '12' },
      { key: 'bonus_text', label: '老师的加分设置', kind: 'raw-text', initial: '2' },
    ],
    gates: [
      {
        title: '让填错积分的人收到提示',
        prompt: '把积分原文换成 abc 运行，找出报错的那一行。修好 parse_score，让 12 输出整数 12，让 abc 和空白都输出「必须是整数」。再试 0 和小数。',
        starter: `def parse_score(text):
    score = int(text)
    return score

print(parse_score(raw_score))`,
        hints: [
          '读报错最后一行。int 能否把 abc 当作一个整数？',
          '把 score = int(text) 放进 try，except ValueError 分支负责返回提示。',
          '在 except ValueError: 下面缩进写 return "必须是整数"。成功后的 return score 放回函数内与 try 对齐。',
        ],
        cases: [
          { inputs: { raw_score: '12' }, output: '12' },
          { inputs: { raw_score: 'abc' }, output: '必须是整数' },
          { inputs: { raw_score: '' }, output: '必须是整数' },
          { inputs: { raw_score: '0' }, output: '0' },
          { inputs: { raw_score: '12.5' }, output: '必须是整数' },
          { inputs: { raw_score: '  -3  ' }, output: '-3' },
        ],
      },
      {
        title: '把错误提示留给填错的积分',
        prompt: '用 12 和加分设置 2 运行，应得到 14。再把加分设置换成「未设置」，比较提示。只修 apply_bonus，把积分转换单独放进 try 并只捕获 ValueError。下方测试台会额外检查加分设置错误，以及程序意外收到列表时的结果。',
        starter: bonusStarter,
        hints: [
          '当积分填了 12、加分设置填了「未设置」时，哪一个 int 才会报错？提示指向的栏对吗？',
          '把异常类型写成 ValueError。加分设置的转换放在积分转换成功之后。',
          'try 里只留下 score = int(text)。把 except 改成 except ValueError:，并把 return score + int(setting) 放到整个 try/except 之后。',
        ],
        cases: [
          { inputs: { raw_score: '12', bonus_text: '2' }, output: '14' },
          { inputs: { raw_score: 'abc', bonus_text: '2' }, output: '必须是整数' },
          { inputs: { raw_score: '', bonus_text: '2' }, output: '必须是整数' },
          { inputs: { raw_score: '0', bonus_text: '0' }, output: '0' },
          { inputs: { raw_score: '12', bonus_text: '未设置' }, output: '测试发现加分设置错误' },
          { inputs: { raw_score: ['12', '2'], bonus_text: '2' }, output: '测试发现积分栏收到列表' },
        ],
      },
    ],
    practice: {
      prompt: '给自己的比赛设计积分录入规则。试着在转换成功后只接受 0 到 100 的积分，为超出范围的整数写一条提示。先预测，再用 0、100、101 和 abc 验证，最后保存你的积分登记助手。',
      starter: scoreReader,
    },
  },
  {
    id: 'P0-U4-L05',
    title: '拆分多文件工具',
    minutes: 40,
    theme: 'modules',
    recap: '上节课把积分转换写成函数，这样可以集中处理输入错误。今天也把计算规则留在函数里，再学会从另一个文件调用它。',
    objectives: [
      '用 logic.py 保存返回合计的计算函数，用 main.py 接收输入和展示结果。',
      '使用 from logic import add 导入函数，让不同的积分组合共用同一条规则。',
      '找出循环导入并修复，验证单独导入 logic 时可以调用 add，且导入时没有额外输出。',
    ],
    story: '活动日的接力赛有两个赛段，记录员需要把两段积分合在一起。另一项活动也想借用合分规则，于是我们把计算和展示分开，让两个文件各做一件事。',
    concept: '先预测两段得分 2 和 3 的合计。打开 logic.py 找到 add，再回到 main.py 看它怎样把两项得分交给 add。logic 是文件名去掉 .py。导入函数后，可以用参数传入另一组得分。',
    summary: 'main.py 负责交互，logic.py 提供可以单独导入的函数。导入的方向是 main 找 logic。下节课会在校园任务管理器里用函数分开处理添加、显示和完成任务。',
    next: { id: 'P0-U4-L06', title: '校园任务管理器' },
    demo: { source: pointsMain, inputs: { first_points: 2, second_points: 3 } },
    fields: [
      { key: 'first_points', label: '第一段积分', kind: 'number', initial: '2' },
      { key: 'second_points', label: '第二段积分', kind: 'number', initial: '3' },
    ],
    module: {
      name: 'logic',
      demo: pointsLogic,
      practice: pointsLogic,
      gates: [
        pointsLogic,
        `from logic import add

print("合分工具已加载")

${pointsLogic}`,
      ],
      probe: {
        source: `from logic import add

print(add(10, 5))
print(add(-3, 0))`,
        output: '15\n-3',
      },
    },
    gates: [
      {
        title: '让主程序找到计算函数',
        prompt: '先运行 main.py，看看 Python 找不到哪个名字。到 logic.py 核对函数名，回来修好 main.py 的导入行。用 2 和 3、10 和 5 验证，输出只保留「合计：」和计算结果。',
        starter: pointsMain.replace('from logic import add', 'from logic import add_points'),
        hints: [
          '打开 logic.py。def 后面的函数叫什么？',
          'from 后面是文件名去掉 .py，import 后面要写函数真正的名字。',
          '把 main.py 第一行改成 from logic import add，保留原来的调用和输出。',
        ],
        cases: [
          { inputs: { first_points: 2, second_points: 3 }, output: '合计：5' },
          { inputs: { first_points: 10, second_points: 5 }, output: '合计：15' },
          { inputs: { first_points: 7, second_points: 0 }, output: '合计：7' },
        ],
      },
      {
        title: '让计算模块可以独立使用',
        prompt: 'main.py 的导入写对了，但运行仍会报错。检查 logic.py 的第一行，找出它为什么在定义 add 之前就想从自己导入 add。只修改 logic.py，留下计算函数。再运行，检查主程序只显示一行合计。',
        starter: pointsMain,
        hints: [
          '跟着导入顺序读一遍。main.py 找 logic.py 时，logic.py 又去找谁？此时 add 已经定义了吗？',
          'logic.py 只需提供 add。导入和显示结果的工作由 main.py 完成。',
          '从 logic.py 删掉开头的导入和打印，只留下 def add(a, b): 与缩进的 return a + b。',
        ],
        cases: [
          { inputs: { first_points: 2, second_points: 3 }, output: '合计：5' },
          { inputs: { first_points: 10, second_points: 5 }, output: '合计：15' },
          { inputs: { first_points: -3, second_points: 0 }, output: '合计：-3' },
          { inputs: { first_points: 0, second_points: 0 }, output: '合计：0' },
        ],
      },
    ],
    practice: {
      prompt: '给另一场校园活动设计两项积分的合分方式。例如两项先相加，再把结果翻倍。在 logic.py 修改计算函数，在 main.py 写清输出的意思。换两组积分检查结果，然后保存你的工具。',
      starter: pointsMain,
    },
  },
]
