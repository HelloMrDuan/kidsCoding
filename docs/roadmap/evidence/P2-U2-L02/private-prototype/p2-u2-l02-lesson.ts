import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Local-only early prototype. The lesson's authored focus/outcome/delivery
// explicitly require a queue; contrast with the previous LIFO stack.
const source=String.raw`from collections import deque

def show(tickets):
    return "[" + ", ".join(f"{name}#{number}" for name,number in tickets) + "]"

def run_queue(commands):
    normal = deque()
    priority = deque()
    served = []
    serial = 0
    messages = []
    for raw in commands:
        action = raw.upper()
        if action in ("A","B","C","D","P-A","P-B","P-C","P-D"):
            serial += 1
            if action.startswith("P-"):
                ticket = (action, serial)
                priority.append(ticket)
                event = f"优先取号 {action}#{serial}"
            else:
                ticket = (action, serial)
                normal.append(ticket)
                event = f"普通取号 {action}#{serial}"
        elif action == "SERVE":
            if priority:
                ticket = priority.popleft()
                served.append(ticket)
                event = f"服务 {ticket[0]}#{ticket[1]}"
            elif normal:
                ticket = normal.popleft()
                served.append(ticket)
                event = f"服务 {ticket[0]}#{ticket[1]}"
            else:
                event = "空队列，等待下一位"
        else:
            event = "未知操作，保持不变"
        messages.append(f"{action}：{event} | 普通 {show(normal)} | 优先 {show(priority)}")
    return list(normal), list(priority), served, messages, serial

def draw_row(tickets, baseline, triangle):
    if not tickets:
        return
    print(f"LINE 20 {baseline} 460 {baseline}")
    step = 420 // max(1,len(tickets))
    bar = max(10,min(48,step-8))
    for i,ticket in enumerate(tickets):
        x = 30 + step*i + (step-bar)//2
        y = baseline-60
        if triangle:
            print(f"POLYGON {x},{baseline} {x+bar//2},{y} {x+bar},{baseline}")
        else:
            print(f"POLYGON {x},{baseline} {x},{y} {x+bar},{y} {x+bar},{baseline}")

def experiment(commands):
    normal,priority,served,messages,total = run_queue(commands)
    for message in messages:
        print(message)
    print(f"普通等待：{show(normal)}")
    print(f"优先等待：{show(priority)}")
    print("叫号顺序：[" + ", ".join(name for name,number in served) + "]")
    print(f"服务票号：{show(served)}")
    complete = sorted([t[1] for t in normal + priority + served]) == list(range(1,total+1))
    print(f"取号记录完整：{'是' if complete else '否'}")
    print("上排普通队列，下排优先队列；队首在左。")
    draw_row(normal,130,False)
    draw_row(priority,270,True)

experiment(commands)`
export const p2U2L02Reference=source
const wrongEnd=source.replace('ticket = normal.popleft()','ticket = normal.pop()')
const wrongBoundary=source.replace('elif normal:','elif len(normal) > 1:')
export const p2U2L02PracticeStarter=source.replace('if priority:','if priority and not normal:  # TODO: 优先队列先服务')
type Ticket=[string,number]
const show=(items:Ticket[])=>`[${items.map(([name,n])=>name+'#'+n).join(', ')}]`
function oracle(input:UnitInputs){
 const commands=input.commands as string[]
 let normal:Ticket[]=[],priority:Ticket[]=[],served:Ticket[]=[],serial=0
 const lines:string[]=[]
 for(const raw of commands){
  const a=raw.toUpperCase();let event:string
  if(['A','B','C','D','P-A','P-B','P-C','P-D'].includes(a)){
   serial++;const ticket:Ticket=[a,serial]
   if(a.startsWith('P-')){priority=[...priority,ticket];event='优先取号 '+a+'#'+serial}
   else{normal=[...normal,ticket];event='普通取号 '+a+'#'+serial}
  }else if(a==='SERVE'){
   let next:Ticket|undefined
   if(priority.length){next=priority[0];priority=priority.slice(1)}
   else if(normal.length){next=normal[0];normal=normal.slice(1)}
   if(next){served=[...served,next];event='服务 '+next[0]+'#'+next[1]}
   else event='空队列，等待下一位'
  }else event='未知操作，保持不变'
  lines.push(`${a}：${event} | 普通 ${show(normal)} | 优先 ${show(priority)}`)
 }
 lines.push(`普通等待：${show(normal)}`,`优先等待：${show(priority)}`,`叫号顺序：[${served.map(x=>x[0]).join(', ')}]`,`服务票号：${show(served)}`,'取号记录完整：是','上排普通队列，下排优先队列；队首在左。')
 for(const [items,base,triangle] of [[normal,130,false],[priority,270,true]] as const){
  if(!items.length)continue
  lines.push(`LINE 20 ${base} 460 ${base}`)
  const step=Math.floor(420/items.length),bar=Math.max(10,Math.min(48,step-8))
  items.forEach((_,i)=>{
   const x=30+step*i+Math.floor((step-bar)/2),y=base-60
   lines.push(triangle?`POLYGON ${x},${base} ${x+Math.floor(bar/2)},${y} ${x+bar},${base}`:`POLYGON ${x},${base} ${x},${y} ${x+bar},${y} ${x+bar},${base}`)
  })
 }
 return lines.join('\n')
}
const make=(commands:string[]):UnitInputs=>({commands})
const cases=(inputs:string[][]):UnitCase[]=>inputs.map(c=>({inputs:make(c),output:oracle(make(c))}))
export const p2U2L02Lesson:PythonUnitLesson={
 id:'P2-U2-L02',title:'排队取号系统',minutes:35,theme:'geometry',
 recap:'上一课撤销用后进先出的栈。游乐园取号恰好相反，先到的人应先被叫号，这叫先进先出的队列。',
 objectives:['用 collections.deque 保存普通取号，append 入队、popleft 出队。','A、B、C依次取号后依次服务A、B、C，最后一位和空队列也正确。','独立加入优先通道，保持两个通道各自先后顺序和每张票号不丢失。'],
 story:'游乐园窗口给到达的虚拟游客 A、B、C、D 发连续票号。输入 SERVE 叫下一位；P-A 等是虚拟优先票，不使用真实身份。',
 concept:'deque 的右端 append 入队，左端 popleft 出队，pop 从右端取走最新，和队列规则相反。服务前检查队列非空。扩展用两条队列：本例优先队先服务，但普通队内部原先到达顺序不变，每个入队动作获得唯一序号。本模型只演示优先策略，不宣称消除长期等待。上排普通、下排优先，左边是队首。',
 summary:'队列先进先出，用 append 和 popleft。区分栈的 pop 与队列的 popleft，核对最后一位、空队列和两通道内部顺序。优先策略不应破坏普通队列的相对次序。',
 next:{id:'P2-U2-L03',title:'集合去重'},
 fields:[{key:'commands',label:'取号动作（A/B/C/D/P-A等/SERVE，最多12项）',kind:'texts',initial:'A,B,C,SERVE,SERVE,SERVE'}],
 demo:{source,inputs:make(['A','B','C','SERVE','SERVE','SERVE'])},
 gates:[
  {title:'先到的票先叫',prompt:'错误程序用 pop 从队尾取出最近票，形成插队。改为从队首 popleft，复查A、B、C及交错到达与服务。',starter:wrongEnd,
   hints:['append把票加到右端队尾。','pop() 从右端取出，最后来到的反而先走。','用 normal.popleft() 从左端取出最早到达的普通票。'],
   cases:cases([['A','B','C','SERVE','SERVE','SERVE'],['A','B','SERVE','C','SERVE','SERVE'],['A','A','B','SERVE'],['D','A','C','SERVE'],['SERVE'],[]])},
  {title:'最后一位和空队列',prompt:'错误程序要求普通队至少有两张票，导致最后一位永远得不到服务。修复非空条件，叫完最后一位后再服务一次应该提示等待，不能报错。',starter:wrongBoundary,
   hints:['队列只剩一张票，仍然可以出队。','只有长度为0时才不能 popleft。','使用 elif normal:，空队列落入等待提示分支。'],
   cases:cases([['A','SERVE'],['A','B','SERVE','SERVE','SERVE'],['A','P-A','SERVE','SERVE'],['SERVE','A','SERVE'],['D','SERVE'],[]])}
 ],
 practice:{prompt:'给游乐园窗口取名，修复优先队只有普通队为空才服务的错误。用 A,B,P-A,P-B,SERVE,SERVE,SERVE,SERVE 验证优先通道顺序和普通通道顺序，再自选一组交错入队、空服务与重复代号，检查每张票的唯一序号和原队列次序。说明本例优先策略的限制。',starter:p2U2L02PracticeStarter}
}
