import type { PythonUnitLesson } from './p0-u2-unit-model'

export const P0_U4_L01_ID = 'P0-U4-L01'

const reference = `def greet(name):
    return "欢迎来上课，" + name + "！"

message = greet(nickname)
print(message)`

export const p0U4FirstLesson = {
  id: P0_U4_L01_ID,
  title: '封装问候函数',
  minutes: 36,
  theme: 'greeting',
  recap: '上节课的借阅工具会反复给出结果。今天把重复使用的问候句收进一个函数。',
  objectives: ['读懂 def greet(name) 里的函数名与参数。','用 return 把问候语交回调用方。','给两个虚构昵称调用同一个函数，并修复返回 None 的错误。'],
  story: '教室和读书角都需要一句欢迎语。写一个小工具，只要告诉它虚构的昵称，它就能把欢迎语交给调用它的人。',
  concept: '先定义，再调用。name 是输入，return 是交回去的文字。猜猜，如果函数里只有 print，message 会拿到什么？',
  summary: '函数可以多次调用。print 给人看，return 给调用者用。接下来用参数让一个求和工具接收不同清单。',
  next: { id:'P0-U4-L02', title:'参数让程序更灵活' },
  fields: [{ key:'nickname', label:'虚构昵称', kind:'text', initial:'小雨' }],
  demo: { source:reference, inputs:{nickname:'小雨'} },
  gates: [
    {
      title:'给问候工具接上参数',
      prompt:'让同一个函数给不同虚构昵称返回问候语，最后一行会把拿到的结果打印出来。',
      starter:reference.replace('+ name +','+ "小雨" +'),
      hints:['先运行，再换成星星。哪一段文字没有变？','调用处传入 nickname，函数里收到的是 name。','把函数中的固定昵称换成参数 name。'],
      cases:[{inputs:{nickname:'小雨'},output:'欢迎来上课，小雨！'},{inputs:{nickname:'星星'},output:'欢迎来上课，星星！'},{inputs:{nickname:'Mika'},output:'欢迎来上课，Mika！'}],
    },
    {
      title:'把结果交回调用方',
      prompt:'现在你会看到问候语和 None 两行。修复函数，让后面的 message 拿到文字，只打印一行。',
      starter:`def greet(name):
    print("欢迎来上课，" + name + "！")

message = greet(nickname)
print(message)`,
      hints:['代码哪一行打印问候？哪一行打印 None？','里面的 print 写出了文字，调用却没有收到返回值。','把函数体里那条 print 改成 return，最后的 print(message) 保留。'],
      cases:[{inputs:{nickname:'小雨'},output:'欢迎来上课，小雨！'},{inputs:{nickname:'青禾'},output:'欢迎来上课，青禾！'},{inputs:{nickname:'阿布'},output:'欢迎来上课，阿布！'}],
    },
  ],
  practice:{starter:reference,prompt:'给一个想象中的班级改写欢迎语。留住参数和返回值，换一个虚构昵称运行，然后保存自己的欢迎工具。'},
} satisfies PythonUnitLesson
