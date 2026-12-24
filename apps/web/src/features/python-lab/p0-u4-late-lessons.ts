import type { PythonUnitLesson } from './p0-u2-unit-model'

const taskFunctions = `def add_task(tasks, name):
    task = {"name": name, "status": "待完成"}
    tasks.append(task)
    return len(tasks) - 1

def find_task(tasks, task_id):
    if task_id < 0 or task_id >= len(tasks):
        return None
    return tasks[task_id]

def complete_task(tasks, task_id):
    task = find_task(tasks, task_id)
    if task is None:
        return "找不到任务"
    task["status"] = "已完成"
    return task["name"] + " " + task["status"]

def view_task(tasks, task_id):
    task = find_task(tasks, task_id)
    if task is None:
        return "找不到任务"
    return task["name"] + " " + task["status"]

def show_tasks(tasks):
    task_status = {}
    for task_id in range(len(tasks)):
        task = tasks[task_id]
        label = str(task_id) + " " + task["name"]
        task_status[label] = task["status"]
    return task_status`

const addTwo = `${taskFunctions}

tasks = []
print("添加", add_task(tasks, first_task), first_task)
print("添加", add_task(tasks, second_task), second_task)
print("完成", complete_id, complete_task(tasks, complete_id))`

const showList = `task_status = show_tasks(tasks)
for label in task_status:
    print("清单", label, task_status[label])`

const lessonIntro = `${addTwo}
${showList}`

const lessonDemo = `${addTwo}
print("查看", query_id, view_task(tasks, query_id))
${showList}`

const projectWorkflow = `${taskFunctions}

def run_action(tasks, action):
    parts = action.split(":", 1)
    if len(parts) != 2:
        return "请用半角冒号分开动作和内容"
    operation = parts[0].strip()
    value = parts[1].strip()
    if operation == "添加":
        if value == "":
            return "请输入任务名"
        task_id = add_task(tasks, value)
        return "添加 " + str(task_id) + " " + value
    if operation == "完成" or operation == "查看":
        try:
            task_id = int(value)
        except ValueError:
            return "编号必须是整数"
        if operation == "完成":
            return "完成 " + str(task_id) + " " + complete_task(tasks, task_id)
        return "查看 " + str(task_id) + " " + view_task(tasks, task_id)
    return "未知动作"

tasks = []
for action in actions:
    print(run_action(tasks, action))
task_status = show_tasks(tasks)`

const projectSummary = `done = 0
for task in tasks:
    if task["status"] == "已完成":
        done += 1
print("已完成", done, "待完成", len(tasks) - done)`

const projectDemo = `${projectWorkflow}

${projectSummary}`

const lessonInputs = { first_task: '整理图书角', second_task: '给绿植浇水', complete_id: 0, query_id: 5 }
const projectInputs = { actions: ['添加:布置展板', '添加:清点画笔', '完成:一号', '完成:1', '查看:1', '查看:8'] }
const projectOutput = '添加 0 布置展板\n添加 1 清点画笔\n编号必须是整数\n完成 1 清点画笔 已完成\n查看 1 清点画笔 已完成\n查看 8 找不到任务'

export const u4LateLessons: PythonUnitLesson[] = [
  {
    id: 'P0-U4-L06',
    title: '校园任务管理器',
    minutes: 40,
    theme: 'tasks',
    recap: '上一课把工具的处理逻辑与交互分开。今天把添加、完成、查看分别写成函数，让同一套规则能用在不同任务上。',
    objectives: [
      '用列表保存任务，用字典记录每项任务的名称和状态。',
      '调用添加函数两次，再完成其中一项，核对两项的状态。',
      '解释越界访问为什么会报 IndexError，在取任务前检查编号，并给出友好提示。',
    ],
    story: '班级要整理图书角、给绿植浇水。做一个任务管理器，让值日同学看清哪项已经完成，哪项还要做。你也可以给虚构班级换一组任务。',
    concept: '任务编号从 0 开始，对应任务在列表里的位置。添加函数返回新任务的编号，完成和查看都调用 find_task。示范里完成编号 0，再查编号 5。先猜哪项会变成已完成，查询会得到什么提示。',
    summary: '请用两项任务演示添加、完成和查看，说出为什么完成和查看可以共用查找函数。单元项目会让同伴自己填写一串操作，程序还要能读懂编号、处理输入错误并汇报完成情况。',
    next: { id: 'P0-U4-PROJECT', title: '校园任务管理器（单元项目）' },
    demo: { source: lessonDemo, inputs: lessonInputs },
    fields: [
      { key: 'first_task', label: '第一项虚构任务', kind: 'text', initial: lessonInputs.first_task },
      { key: 'second_task', label: '第二项虚构任务', kind: 'text', initial: lessonInputs.second_task },
      { key: 'complete_id', label: '要完成的编号（从 0 开始）', kind: 'number', initial: '0' },
      { key: 'query_id', label: '要查看的编号', kind: 'number', initial: '5' },
    ],
    gates: [
      {
        title: '让两次添加都登记到列表',
        prompt: '运行起始代码。两次添加为什么都显示编号 -1？补全 add_task，把新任务加到列表末尾，再返回它的编号。运行后清单应有两项，只有选中的一项变成「已完成」。',
        starter: lessonIntro.replace('    tasks.append(task)', '    # 在这里把新任务加到列表里。'),
        hints: [
          '看 add_task 里的 task。创建一张任务卡之后，还要把它放进哪里？',
          '用列表的 append 方法添加 task，再用 len(tasks) - 1 得到新任务的编号。',
          '在 return 上方补上 tasks.append(task)，与上一行创建任务的语句对齐。',
        ],
        cases: [
          {
            inputs: lessonInputs,
            output: '添加 0 整理图书角\n添加 1 给绿植浇水\n完成 0 整理图书角 已完成\n清单 0 整理图书角 已完成\n清单 1 给绿植浇水 待完成',
          },
          {
            inputs: { first_task: '分发纸张', second_task: '收回画笔', complete_id: 1, query_id: 0 },
            output: '添加 0 分发纸张\n添加 1 收回画笔\n完成 1 收回画笔 已完成\n清单 0 分发纸张 待完成\n清单 1 收回画笔 已完成',
          },
        ],
      },
      {
        title: '先验证编号，再取任务',
        prompt: '先运行看查看编号 5 的错误。把「要完成的编号」也改成 5，再运行一次，找出两个操作共用的出错代码。补上编号检查，找不到时返回 None。修好后再用编号 0、1 重试。',
        starter: lessonDemo.replace('    if task_id < 0 or task_id >= len(tasks):\n        return None\n', ''),
        hints: [
          '完成和查看都调用了 find_task。两项任务的编号只有 0、1，直接读取编号 5 会触发 IndexError。',
          '只有从 0 到 len(tasks) - 1 才是任务编号。Python 的 -1 能从列表末尾取值，这里也要挡住它。',
          '在 return tasks[task_id] 前写 if task_id < 0 or task_id >= len(tasks):，下一行再缩进一级写 return None。',
        ],
        cases: [
          {
            inputs: lessonInputs,
            output: '添加 0 整理图书角\n添加 1 给绿植浇水\n完成 0 整理图书角 已完成\n查看 5 找不到任务\n清单 0 整理图书角 已完成\n清单 1 给绿植浇水 待完成',
          },
          {
            inputs: { first_task: '分发纸张', second_task: '收回画笔', complete_id: 2, query_id: 1 },
            output: '添加 0 分发纸张\n添加 1 收回画笔\n完成 2 找不到任务\n查看 1 收回画笔 待完成\n清单 0 分发纸张 待完成\n清单 1 收回画笔 待完成',
          },
          {
            inputs: { first_task: '搬椅子', second_task: '搬椅子', complete_id: -1, query_id: -1 },
            output: '添加 0 搬椅子\n添加 1 搬椅子\n完成 -1 找不到任务\n查看 -1 找不到任务\n清单 0 搬椅子 待完成\n清单 1 搬椅子 待完成',
          },
          {
            inputs: { ...lessonInputs, complete_id: 1, query_id: 1 },
            output: '添加 0 整理图书角\n添加 1 给绿植浇水\n完成 1 给绿植浇水 已完成\n查看 1 给绿植浇水 已完成\n清单 0 整理图书角 待完成\n清单 1 给绿植浇水 已完成',
          },
        ],
      },
    ],
    practice: {
      prompt: '为虚构班级选两项新任务，再加一行调用 add_task 登记第三项。预测它的编号，把「要完成的编号」改成它的编号并运行。再故意填错一次，确认清单还在。任务名只写事情，完成后保存作品。',
      starter: lessonDemo,
    },
  },
  {
    id: 'P0-U4-PROJECT',
    title: '校园任务管理器',
    minutes: 45,
    theme: 'tasks',
    recap: '上一课用函数处理添加、完成和查看，用编号检查避免越界。项目要让工具读完一串操作，即使中间输错，也能继续处理下一条。',
    objectives: [
      '为虚构的班级活动设计操作清单，写下输入、处理和输出。',
      '复用任务函数，从操作文字里读出编号，捕获 ValueError 并继续处理。',
      '用正常输入、空清单和自选边界测试验证作品，展示修改前后的结果。',
    ],
    story: '虚构班级准备布置校园展览。先写下一句目标，画出「操作清单 → 任务函数 → 反馈和统计」的草图。想想交接值日时，同伴最需要看到哪些结果。',
    concept: '每条记录用半角冒号隔开动作和内容，例如「完成:1」。run_action 读出动作和编号，再调用上一课的函数。先预测「完成:一号」之后的「完成:1」会不会继续执行，最后会有几项已完成。',
    summary: '演示正常流程和一次错误后继续执行的流程，解释复用函数与处理异常这两个设计决定。邀请同伴试用，记录一处修改和复测结果，再说一个下一版想加的功能。接下来学习用坐标画一座彩色房子。',
    next: { id: 'P1-U1-L01', title: '画一座彩色房子' },
    demo: { source: projectDemo, inputs: projectInputs },
    fields: [{ key: 'actions', label: '操作清单（逗号分隔，如 添加:布置展板,完成:0）', kind: 'texts', initial: projectInputs.actions.join(',') }],
    gates: [
      {
        title: '遇到错的编号仍能继续',
        prompt: '先运行示例，观察「完成:一号」之后还有没有输出。只处理 int 转换可能引发的 ValueError，返回「编号必须是整数」。保留原来的操作反馈。再核对后面的完成与查看仍按顺序执行。',
        starter: projectWorkflow.replace(
          '        try:\n            task_id = int(value)\n        except ValueError:\n            return "编号必须是整数"',
          '        task_id = int(value)',
        ),
        hints: [
          '操作栏里的「一号」是文字。哪一行试图把它变成整数？',
          '在转换语句外加 try 和 except ValueError。错误时 return 提示，循环就可以读下一条操作。',
          '把 task_id = int(value) 放进 try:，配上 except ValueError:，在 except 里写 return "编号必须是整数"。',
        ],
        cases: [
          { inputs: projectInputs, output: projectOutput },
          {
            inputs: { actions: ['查看:0', '添加:', '完成:', '添加:检查模型', '完成:-1', '完成:0', '查看:0'] },
            output: '查看 0 找不到任务\n请输入任务名\n编号必须是整数\n添加 0 检查模型\n完成 -1 找不到任务\n完成 0 检查模型 已完成\n查看 0 检查模型 已完成',
          },
          {
            inputs: { actions: ['查看0', '取消:0', '添加: 整理:材料 ', '查看: 0 '] },
            output: '请用半角冒号分开动作和内容\n未知动作\n添加 0 整理:材料\n查看 0 整理:材料 待完成',
          },
          { inputs: { actions: [] }, output: '' },
        ],
      },
      {
        title: '从最后的状态统计任务',
        prompt: '默认清单里登记两项，只完成一项。修复最后的统计，让它按最终清单数出「已完成」和「待完成」。保留每条操作的反馈，最后一行应是「已完成 1 待完成 1」。试试空清单和重复完成同一项。',
        starter: `${projectWorkflow}

done = len(tasks)
print("已完成", done, "待完成", len(tasks) - done)`,
        hints: [
          'len(tasks) 会数出所有任务。每项任务的哪个字段会告诉你它有没有完成？',
          '把 done 从 0 开始。用 for task in tasks: 检查每一项，状态是「已完成」才加一。',
          '在统计循环里写 if task["status"] == "已完成":，再缩进一级写 done += 1。把最后的 print 留在循环外。',
        ],
        cases: [
          { inputs: projectInputs, output: `${projectOutput}\n已完成 1 待完成 1` },
          {
            inputs: { actions: ['添加:摆放椅子', '添加:标签分类', '添加:核对材料', '完成:1', '完成:1', '完成:2', '查看:3'] },
            output: '添加 0 摆放椅子\n添加 1 标签分类\n添加 2 核对材料\n完成 1 标签分类 已完成\n完成 1 标签分类 已完成\n完成 2 核对材料 已完成\n查看 3 找不到任务\n已完成 2 待完成 1',
          },
          {
            inputs: { actions: ['添加:整理标签卡', '查看:0'] },
            output: '添加 0 整理标签卡\n查看 0 整理标签卡 待完成\n已完成 0 待完成 1',
          },
          { inputs: { actions: [] }, output: '已完成 0 待完成 0' },
        ],
      },
    ],
    practice: {
      prompt: '换成自选的虚构校园活动，让同伴提供一条正常操作和一条会出错的操作。改写一条反馈，或加一个功能，比如输出下一件待完成的任务。先记录一次结果，修改后重试并保存作品。任务名只写事情。',
      starter: projectDemo,
    },
  },
]
