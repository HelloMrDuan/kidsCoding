import type { PythonUnitLesson } from './p0-u2-unit-model'

const makeShelf = `book_status = {}
for book in books:
    book_status[book] = "可借"`

const borrowOne = `${makeShelf}

if title in book_status:
    book_status[title] = "可借"
    print(book_status[title])
else:
    print("没有这本书")`

const readActions = `${makeShelf}

for action in actions:
    # 用第一个冒号分开操作和书名。
    parts = action.split(":", 1)
    if len(parts) != 2:
        print("无效操作")
    else:
        operation = parts[0].strip()
        title = parts[1].strip()
        if (operation != "借" and operation != "还") or title == "":
            print("无效操作")
        elif title not in book_status:
            print("没有这本书")`

const borrowAndReturn = `${readActions}
        elif operation == "借":
            if book_status[title] == "可借":
                book_status[title] = "已借出"
                print("借阅成功")
            else:
                print("已借出")
        elif book_status[title] == "已借出":
            book_status[title] = "可借"
            print("归还成功")
        else:
            print("尚未借出")`

const countAvailable = `${borrowAndReturn}

available_count = 0
for book in book_status:
    if book_status[book] == "可借":
        available_count += 1
print("可借书数", available_count)`

const shelfField = { key: 'books', label: '书架上的虚构书名（逗号分隔）', kind: 'texts' } as const
const actionsField = { key: 'actions', label: '借还记录（如 借:云鲸邮局,还:云鲸邮局）', kind: 'texts' } as const

const lessonInputs = {
  books: ['云鲸邮局', '月亮车站'],
  actions: ['借:云鲸邮局', '借:云鲸邮局', '还:云鲸邮局', '借:云鲸邮局'],
}

const projectInputs = {
  books: ['星砂地图', '雾岛日记', '森林来信'],
  actions: ['借:雾岛日记', '借:雾岛日记', '还:雾岛日记', '借:雾岛日记', '借:星砂地图'],
}

const predictBorrowCycle = '借同一本书两次，再归还并借一次。先预测四次操作各会得到什么结果，再运行检查。'

export const u3LateLessons: PythonUnitLesson[] = [
  {
    id: 'P0-U3-L06',
    title: '图书馆借阅助手',
    minutes: 40,
    theme: 'library',
    recap: '上节课的词典把单词和释义配在一起，还要先确认词是否收录。今天用书名作字典的键，用借阅状态作值。',
    objectives: [
      '用字典记录每本书是可借还是已借出。',
      '借还前先查当前状态，只有符合规则才更新字典。',
      '用重复借阅、归还和再次借阅检查同一本书的状态变化。',
    ],
    story: '图书室的每种书只有一本。管理员要知道它是不是还在架上，免得把同一本书登记给两位读者。',
    concept: `字典 book_status 以书名为键。借出时把对应的值改成「已借出」，归还时改回「可借」。${predictBorrowCycle}`,
    summary: '说一说第二次借书时字典里是什么值，归还又改了哪个值。接下来的单元项目会用自选书名和动作记录制作自己的借阅助手。',
    next: { id: 'P0-U3-PROJECT', title: '图书馆借阅助手（单元项目）' },
    demo: { source: borrowAndReturn, inputs: lessonInputs },
    fields: [
      { ...shelfField, initial: lessonInputs.books.join(',') },
      { key: 'title', label: '要借的书名', kind: 'text', initial: lessonInputs.books[0] },
      { ...actionsField, initial: lessonInputs.actions.join(',') },
    ],
    gates: [
      {
        title: '让借出的书改状态',
        prompt: '先用架上一本书运行，看看为什么还显示「可借」。有这本书时，把字典里的状态改成「已借出」并输出该状态。找不到时只输出「没有这本书」。',
        starter: borrowOne,
        hints: [
          '观察运行结果，借出的那本书现在还标着「可借」吗？',
          'if 已经判断了书名是否存在。在 if 下面更新这本书对应的值。',
          '把 if 里的赋值改成 book_status[title] = "已借出"。保留下面打印状态的那一行。',
        ],
        cases: [
          { inputs: { books: lessonInputs.books, title: '云鲸邮局' }, output: '已借出' },
          { inputs: { books: lessonInputs.books, title: '月亮车站' }, output: '已借出' },
          { inputs: { books: lessonInputs.books, title: '星砂地图' }, output: '没有这本书' },
          { inputs: { books: [], title: '云鲸邮局' }, output: '没有这本书' },
          { inputs: { books: lessonInputs.books, title: '' }, output: '没有这本书' },
        ],
      },
      {
        title: '挡住第二次借阅',
        prompt: '操作栏每条记录用半角冒号分开动作和书名，如「借:云鲸邮局」。用默认记录重现同一本书连续借两次都成功的错误。修好后依次得到「借阅成功」「已借出」「归还成功」「借阅成功」。每条操作只输出一行。',
        starter: borrowAndReturn.replace('if book_status[title] == "可借":', 'if title in book_status:'),
        hints: [
          '同一本书借出去以后，它的书名还在登记册里吗？看看它的状态有没有变化。',
          '在借书分支，检查书名对应的值是否可借，再决定能不能借。',
          '把 elif operation == "借": 下面的 if 条件改成 book_status[title] == "可借"。单独保留前面检查有没有这本书的分支。',
        ],
        cases: [
          { inputs: lessonInputs, output: '借阅成功\n已借出\n归还成功\n借阅成功' },
          { inputs: { books: lessonInputs.books, actions: ['借:云鲸邮局', '借:月亮车站', '借:月亮车站'] }, output: '借阅成功\n借阅成功\n已借出' },
          { inputs: { books: ['星砂地图'], actions: ['还:星砂地图', '借:星砂地图', '还:星砂地图', '还:星砂地图'] }, output: '尚未借出\n借阅成功\n归还成功\n尚未借出' },
          { inputs: { books: [], actions: ['借:云鲸邮局', '还:云鲸邮局'] }, output: '没有这本书\n没有这本书' },
          { inputs: { books: lessonInputs.books, actions: ['续:云鲸邮局', '借:', '借云鲸邮局', '借:云鲸邮局'] }, output: '无效操作\n无效操作\n无效操作\n借阅成功' },
          { inputs: { books: lessonInputs.books, actions: [] }, output: '' },
        ],
      },
    ],
    practice: {
      prompt: '给读书角换两本你自己想的书。挑一本安排借、再借、还、再借，在成功提示里加上书名。再试借一本没收录的书，确认登记册里没有多出这本书。',
      starter: `${borrowAndReturn}
# 可以在成功时把书名 title 也交给 print()。`,
    },
  },
  {
    id: 'P0-U3-PROJECT',
    title: '图书馆借阅助手',
    minutes: 45,
    theme: 'library',
    recap: '上一课用字典防止同一本书被重复借出。做项目时，用字符串表示动作和书名，用列表排好操作顺序，用字典保存每次操作后的状态。',
    objectives: [
      '为虚构书角设计书架和操作记录，写出输入、处理和输出。',
      '通过借出、重复借阅被拒、归还和再次借出，再从字典统计可借书数。',
      '用空输入和自选边界用例迭代作品，记录一次修改前后的实际结果。',
    ],
    story: '在这个单元项目里，你为虚构的书角制作自己的借阅助手。先用一句话写下它要解决的问题，再画下输入的书名和操作、登记册的变化，以及你想给读者看的结果。',
    concept: '每条操作是一个字符串，动作按列表的顺序执行。先查字典再改状态，最后遍历登记册，数出仍标着「可借」的书。先预测示范结束时还剩哪本书在架上。',
    summary: '展示你的借阅助手，演示一次借还循环和一组边界输入。用字符串、列表、字典中的两项解释你的设计，再说一个想加的功能。下一单元从封装问候函数开始。',
    next: { id: 'P0-U4-L01', title: '封装问候函数' },
    demo: { source: countAvailable, inputs: projectInputs },
    fields: [
      { ...shelfField, initial: projectInputs.books.join(',') },
      { ...actionsField, initial: projectInputs.actions.join(',') },
    ],
    gates: [
      {
        title: '跑通借、还、再借',
        prompt: '先写下借书和还书各要查什么状态。运行样例，看看归还后为什么还是借不到。修好这处状态更新，逐条保留原先的反馈，再用另一本书重试。',
        starter: borrowAndReturn.replace('book_status[title] = "可借"\n            print("归还成功")', 'book_status[title] = "已借出"\n            print("归还成功")'),
        hints: [
          '找那条输出「归还成功」的操作，看看程序给这本书留下了什么状态。',
          '一本书放回书架以后，下一位读者就可以借。字典需要记下这个变化。',
          '在输出「归还成功」的上一行写 book_status[title] = "可借"。重跑借、再借、还、再借四条记录。',
        ],
        cases: [
          { inputs: projectInputs, output: '借阅成功\n已借出\n归还成功\n借阅成功\n借阅成功' },
          { inputs: { books: ['雾岛日记', '竹林灯塔'], actions: ['借:雾岛日记', '借:竹林灯塔', '还:竹林灯塔', '借:雾岛日记', '借:竹林灯塔'] }, output: '借阅成功\n借阅成功\n归还成功\n已借出\n借阅成功' },
          { inputs: { books: ['雾岛:下册'], actions: ['借: 雾岛:下册', '还:雾岛:下册', '还:雾岛:下册'] }, output: '借阅成功\n归还成功\n尚未借出' },
          { inputs: { books: [], actions: ['借:星砂地图', '移动:星砂地图', '还:星砂地图'] }, output: '没有这本书\n无效操作\n没有这本书' },
          { inputs: { books: [], actions: [] }, output: '' },
        ],
      },
      {
        title: '清点还有几本可借',
        prompt: '同伴发现一本书借走后，余量还和原来一样。保留每条借还的反馈，最后另起一行输出「可借书数」加一个空格和数量，例如「可借书数 1」。所有操作结束后再数，重复录入的书名只算一本。先试默认记录，再试空书架和空操作。',
        starter: `${borrowAndReturn}

available_count = len(book_status)
print("可借书数", available_count)`,
        hints: [
          'len(book_status) 也会数上已借出的书。要先检查每本书的哪个值？',
          '把 available_count 从 0 开始。用 for book in book_status: 逐个查看登记册里的书名。',
          '在循环里判断 if book_status[book] == "可借":，符合时才加 1。把最后的 print 留在循环外。',
        ],
        cases: [
          { inputs: projectInputs, output: '借阅成功\n已借出\n归还成功\n借阅成功\n借阅成功\n可借书数 1' },
          { inputs: { books: ['竹林灯塔', '竹林灯塔', '种子来信'], actions: ['借:竹林灯塔', '借:种子来信', '还:竹林灯塔'] }, output: '借阅成功\n借阅成功\n归还成功\n可借书数 1' },
          { inputs: { books: ['竹林灯塔', '种子来信'], actions: [] }, output: '可借书数 2' },
          { inputs: { books: ['种子来信'], actions: ['借:种子来信', '借:竹林灯塔', '还:'] }, output: '借阅成功\n没有这本书\n无效操作\n可借书数 0' },
          { inputs: { books: [], actions: ['还:种子来信'] }, output: '没有这本书\n可借书数 0' },
          { inputs: { books: [], actions: [] }, output: '可借书数 0' },
        ],
      },
    ],
    practice: {
      prompt: '自选两到四个虚构书名，写一组借、再借、还、再借的操作。给助手加一项自己的功能，例如逐行列出还能借的书，或者数一数本次成功借出几次。再和同伴选一种边界情况重试，保存作品和修改前后各一次的结果。',
      starter: `${countAvailable}
# 可以继续用 for 查看字典，打印仍标着「可借」的书名。`,
    },
  },
]
