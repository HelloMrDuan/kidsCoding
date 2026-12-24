import type { PythonUnitLesson } from './p0-u2-unit-model'

export const P0_U3_L01_ID = 'P0-U3-L01'

export const p0U3FirstLesson = {
  id: P0_U3_L01_ID,
  title: '统计一句话的字数',
  minutes: 35,
  theme: 'text',
  recap: '上节课，抽奖器先把任务卡放进变量，再用规则处理。这一课，变量里装的是一句话。',
  objectives: [
    '用 strip() 去掉一句话开头和结尾的空白。',
    '用 len() 数 Python 字符串包含的字符。',
    '用中文和全空白复测，说明字符数与编码字节数为什么不同。',
  ],
  story: '班级读书角要在读书笔记旁标出字数。试试写一个计数器，先去掉两头多余的空格，再数一数。',
  concept: '先预测「 你好 」有几个字符。运行后换成全空格。strip() 只清两头，句子中间的空格仍保留。下面的代码数的是 Python 字符串里的字符，标点也计入。',
  summary: '先用 strip() 收好两头，再用 len() 数字符。全空白清理后是空字符串，所以数出零。下节整理旅行清单，把多个字符串收在一个列表里。',
  next: { id: 'P0-U3-L02', title: '整理旅行清单' },
  demo: { source: 'cleaned = text.strip()\nprint(len(cleaned))', inputs: { text: ' 你好 ' } },
  fields: [{ key: 'text', label: '一句话（可留空或输入空格）', kind: 'raw-text', initial: ' 你好 ' }],
  gates: [
    {
      title: '去掉两头的空白',
      prompt: '保留句子中间的空格。修改代码，输出清理后的文字。',
      starter: 'cleaned = text\nprint(cleaned)',
      hints: ['在输入前后各加一个空格。看看打印结果两头还有没有空格。', '清理两头不等于把所有空格都去掉。', '把第一行改成 cleaned = text.strip()，再试「早 安」。'],
      cases: [
        { inputs: { text: ' 你好 ' }, output: '你好' },
        { inputs: { text: ' 早 安 ' }, output: '早 安' },
        { inputs: { text: '　早安　' }, output: '早安' },
        { inputs: { text: '   ' }, output: '' },
      ],
    },
    {
      title: '中文字符也只数一次',
      prompt: '先用中文运行，找出为什么结果偏大。保持首尾清理，改为打印字符数，再用全空白复测。',
      starter: 'cleaned = text.strip()\n# 这行先把文字转换成字节，试试中文会得到什么。\nprint(len(cleaned.encode("utf-8")))',
      hints: ['「你好」有两个字，程序输出几？再试一个英文字母。', '代码额外把字符串变成了字节；这一课要数的是字符。', '在 len() 里只放 cleaned。再试「 你好 」和全空格。'],
      cases: [
        { inputs: { text: ' 你好 ' }, output: '2' },
        { inputs: { text: '   ' }, output: '0' },
        { inputs: { text: '' }, output: '0' },
        { inputs: { text: ' Python ' }, output: '6' },
        { inputs: { text: ' 早 安！ ' }, output: '4' },
      ],
    },
  ],
  practice: {
    prompt: '给自己的读书笔记取一句话，让程序输出字符数，再加一行你希望伙伴看到的提示。选一句中文和一次全空白验证规则。',
    starter: 'cleaned = text.strip()\nprint(len(cleaned))',
  },
} satisfies PythonUnitLesson
