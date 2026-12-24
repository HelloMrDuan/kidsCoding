import type { PythonUnitLesson } from './p0-u2-unit-model'

const sumScores = `def sum_scores(scores):
    return sum(scores)

print(sum_scores(scores))`

const inspectScores = `${sumScores}
print(scores)`

const drawAction = `import random

def draw_action(actions, seed):
    rng = random.Random(seed)
    return rng.choice(actions)`

const drawOnce = `${drawAction}

if actions:
    action = draw_action(actions, seed)
    print(action)
else:
    print("请先添加任务")`

const compareDraws = `${drawAction}

if actions:
    first = draw_action(actions, seed)
    second = draw_action(actions, seed)
    if first in actions and first == second:
        print(first)
        print(second)
    else:
        print("复测失败")
else:
    print("请先添加任务")`

const spaceActions = ['检查氧气', '校准天线', '采集月壤']
const probeActions = ['绘制星图', '回收探测器']

export const u4EarlyLessons: PythonUnitLesson[] = [
  {
    id: 'P0-U4-L02',
    title: '参数让程序更灵活',
    minutes: 36,
    theme: 'calculator',
    recap: '上节课把不同昵称传给同一个问候函数，再用 return 取回问候语。今天把传入的文字换成数字列表。',
    objectives: [
      '让 sum_scores(scores) 接收数字列表，用 return 交回总分。',
      '运行验证：清单 [1, 2, 3] 得 6，空清单得 0。',
      '对照调用后的清单，修复函数改动原清单的问题。',
    ],
    story: '班级运动会的积分员用同一个计算器处理各队的积分清单。每队卡片数量不同，清单还要原样交回，方便队长核对。',
    concept: 'sum(scores) 会把清单里的数加起来，return 将总分交回调用处。先猜 [1, 2, 3] 和空清单各会输出哪两行，再换清单运行示范。',
    summary: '参数让同一个函数接收不同的清单。sum 对空清单给出 0，调用后还可以继续使用原清单。下一课会把行动卡和随机种子传给抽卡函数。',
    next: { id: 'P0-U4-L03', title: '随机数小游戏' },
    fields: [{ key: 'scores', label: '积分清单（用逗号分隔）', kind: 'numbers', initial: '1, 2, 3' }],
    demo: { source: inspectScores, inputs: { scores: [1, 2, 3] } },
    gates: [
      {
        title: '让计算器使用传进来的清单',
        prompt: '现在换任何清单都得到 6。修好 sum_scores(scores)，让它返回传入清单的总分，最后一行只打印总分。用 [1, 2, 3] 和空清单验证。',
        starter: sumScores.replace('sum(scores)', 'sum([1, 2, 3])'),
        hints: [
          '清空舞台的积分清单再运行。程序加的是哪三个数？',
          '调用时传进来的清单在函数里叫 scores。',
          '把写死的数字列表换成 scores，让函数执行 return sum(scores)。',
        ],
        cases: [
          { inputs: { scores: [1, 2, 3] }, output: '6' },
          { inputs: { scores: [] }, output: '0' },
          { inputs: { scores: [7] }, output: '7' },
          { inputs: { scores: [4, -2, 0, 5] }, output: '7' },
        ],
      },
      {
        title: '算完以后清单要原样交回',
        prompt: '运行后检查两行输出。总分虽然对了，清单却多了一张 0 分卡。修复函数，让第一行仍是总分，第二行仍打印清单，顺序和内容都与传入时相同。',
        starter: inspectScores.replace('    return sum(scores)', '    scores.append(0)\n    return sum(scores)'),
        hints: [
          '比较运行前的实验输入和运行后打印的清单。哪行代码加进了 0？',
          'append 会把 0 放进传入的清单。求和只需要读清单。',
          '删掉 scores.append(0)，保留 return sum(scores) 和最后两行打印。',
        ],
        cases: [
          { inputs: { scores: [1, 2, 3] }, output: '6\n[1, 2, 3]' },
          { inputs: { scores: [] }, output: '0\n[]' },
          { inputs: { scores: [8, -2, 8] }, output: '14\n[8, -2, 8]' },
          { inputs: { scores: [0, 5, 0] }, output: '5\n[0, 5, 0]' },
        ],
      },
    ],
    practice: {
      prompt: '为自选比赛做一张积分报告。保留求和函数，在下面加一行，用 len(scores) 报告一共有几张积分卡。换成一组自选积分，先预测总分和张数再运行，最后清空清单核对一次。',
      starter: sumScores,
    },
  },
  {
    id: 'P0-U4-L03',
    title: '随机数小游戏',
    minutes: 38,
    theme: 'draw',
    recap: '上节课把数据交给函数，取回结果。还记得幸运抽奖器吗？这次把行动卡和重放抽取用的种子都交给函数。',
    objectives: [
      '说出 import random 引入的模块能提供什么工具。',
      '让抽卡函数用 random.Random(seed) 创建随机工具，再用 choice 从行动卡里抽一张。',
      '检查抽出的卡在清单里，用相同卡片顺序和相同种子复测。',
    ],
    story: '太空伙伴出舱前要抽一张行动卡。地面队要用相同的行动卡清单和同一个种子复现这次抽取，核对任务。',
    concept: 'random 模块提供抽卡工具。random.Random(seed) 每次都用给定的整数重新开始，choice 从清单里挑一张。先猜同一组卡、同一个种子运行两次，结果会怎样。',
    summary: '按相同顺序放好卡片，并用同一个种子重新创建随机工具，就能复现抽取。用 in 检查结果来自卡池。下一课要处理积分里混入文字的情况。',
    next: { id: 'P0-U4-L04', title: '发现并处理输入错误' },
    fields: [
      { key: 'actions', label: '太空行动卡（用逗号分隔）', kind: 'texts', initial: spaceActions.join('，') },
      { key: 'seed', label: '随机种子', kind: 'number', initial: '1' },
    ],
    demo: { source: drawOnce, inputs: { actions: spaceActions, seed: 1 } },
    gates: [
      {
        title: '让函数从行动卡里抽一张',
        prompt: '这个抽卡函数总拿第一张。用已创建的随机工具 rng 从 actions 中抽一张并返回。有卡时只打印抽到的卡，没卡时保留「请先添加任务」。',
        starter: drawOnce.replace('return rng.choice(actions)', 'return actions[0]'),
        hints: [
          '保持卡片顺序，把种子改成 5 再运行。为什么还是第一张？',
          'actions[0] 固定取第一张。随机工具 rng 已经用 seed 准备好了。',
          '用 return rng.choice(actions) 从 actions 中抽一张。',
        ],
        cases: [
          { inputs: { actions: spaceActions, seed: 5 }, output: '采集月壤' },
          { inputs: { actions: spaceActions, seed: 1 }, output: '检查氧气' },
          { inputs: { actions: probeActions, seed: 23 }, output: '回收探测器' },
          { inputs: { actions: [], seed: 5 }, output: '请先添加任务' },
        ],
      },
      {
        title: '让地面队复现同一次抽取',
        prompt: '这段复测代码没给随机工具种子，还把「检查氧气」当成唯一正确的卡。修复后，用传入的 seed 分别完成两次抽取，两次结果相同且第一张确实在 actions 中时，逐行打印抽到的两张卡，否则输出「复测失败」。保留空卡提示。',
        starter: compareDraws
          .replace('random.Random(seed)', 'random.Random()')
          .replace('first in actions', 'first == "检查氧气"'),
        hints: [
          '卡池只有「拍摄极光」时，程序一定会抽到它。为什么旧的检查仍然说失败？',
          '用 in 判断第一张是否在卡池里，用 == 比较两次结果。两次调用都要把 seed 交给 random.Random。',
          '把 random.Random() 改成 random.Random(seed)，把条件改成 if first in actions and first == second:。',
        ],
        cases: [
          { inputs: { actions: ['拍摄极光'], seed: 42 }, output: '拍摄极光\n拍摄极光' },
          { inputs: { actions: spaceActions, seed: 5 }, output: '采集月壤\n采集月壤' },
          { inputs: { actions: spaceActions, seed: 1 }, output: '检查氧气\n检查氧气' },
          { inputs: { actions: probeActions, seed: 23 }, output: '回收探测器\n回收探测器' },
          { inputs: { actions: [], seed: 1 }, output: '请先添加任务' },
        ],
      },
    ],
    practice: {
      prompt: '设计两到四张自己的太空行动卡。用 if 给其中一张卡加一句专属提示，例如抽到「勘测冰层」时报告要带的装备。选一个能抽到这张卡的种子，用同一组卡和种子运行两次，核对卡名和提示都能重现，再保存。',
      starter: drawOnce,
    },
  },
]
