import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Simulated local message center only; no real messages, network, or accounts.
// Each arrival has a unique ID even with an identical fictional message label.
const source=String.raw`from collections import deque

def show(items):
    return "[" + ", ".join(f"{msg}#{number}" for msg,number in items) + "]"

def consume(queue, done, failed, retries):
    if not queue:
        return "无待处理消息"
    msg, number = queue.popleft()
    success = False
    attempts = 0
    for attempt in range(retries + 1):
        attempts += 1
        if msg.startswith("X-"):
            continue
        if msg.startswith("F-") and attempt == 0:
            continue
        success = True
        break
    if success:
        done.append((msg,number))
    else:
        failed.append((msg,number))
    return f"{msg}#{number} {'完成' if success else '失败'}，尝试 {attempts} 次"

def run_center(commands,retries):
    queue = deque()
    done, failed, messages = [], [], []
    serial = 0
    for raw in commands:
        a = raw.upper()
        if a in ("A","B","C","D","F-A","F-B","F-C","F-D","X-A","X-B","X-C","X-D"):
            serial += 1
            queue.append((a,serial))
            event = f"收到 {a}#{serial}"
        elif a == "PROCESS":
            event = consume(queue,done,failed,retries)
        elif a == "DRAIN":
            events = []
            for _ in range(len(queue)):
                events.append(consume(queue,done,failed,retries))
            event = "；".join(events) if events else "无待处理消息"
        else:
            event = "未知命令，保持不变"
        messages.append(f"{a}：{event} | 等待 {show(queue)}")
    return list(queue),done,failed,messages,serial

def draw_row(items,baseline,kind):
    if not items:
        return
    print(f"LINE 20 {baseline} 460 {baseline}")
    step = 420//len(items)
    bar = max(10,min(48,step-8))
    for i,item in enumerate(items):
        x=30+step*i+(step-bar)//2
        y=baseline-52
        if kind == "done":
            print(f"POLYGON {x},{baseline} {x+bar//2},{y} {x+bar},{baseline}")
        else:
            print(f"POLYGON {x},{baseline} {x},{y} {x+bar},{y} {x+bar},{baseline}")
            if kind == "failed":
                print(f"LINE {x+2} {y+4} {x+bar-2} {baseline-4}")
                print(f"LINE {x+bar-2} {y+4} {x+2} {baseline-4}")

def experiment(commands,retries):
    if not 0 <= retries <= 3:
        print("允许重试次数必须在0至3之间。")
        return
    queue,done,failed,messages,serial = run_center(commands,retries)
    for message in messages:
        print(message)
    print(f"等待队列：{show(queue)}")
    print(f"完成顺序：{show(done)}")
    print(f"失败记录：{show(failed)}")
    all_ids = [number for msg,number in queue+done+failed]
    intact = sorted(all_ids) == list(range(1,serial+1))
    print(f"每个编号恰有一处状态：{'是' if intact else '否'}")
    print("上排等待，中排完成，下排失败（叉号）。")
    draw_row(queue,90,"queue")
    draw_row(done,190,"done")
    draw_row(failed,290,"failed")

experiment(commands,retries)`
export const p2U2L06Reference=source
const peek=source.replace('msg, number = queue.popleft()','msg, number = queue[0]')
const excessRetry=source.replace('range(retries + 1)','range(retries + 2)')
export const p2U2L06PracticeStarter=source.replace('run_center(commands,retries)\n    for message','run_center(commands,0)  # TODO: 使用输入的重试上限\n    for message')
type Msg=[string,number]
const show=(items:Msg[])=>`[${items.map(([m,n])=>m+'#'+n).join(', ')}]`
function oracle(input:UnitInputs){
 const commands=input.commands as string[],retries=input.retries as number
 if(retries<0||retries>3)return '允许重试次数必须在0至3之间。'
 let queue:Msg[]=[],done:Msg[]=[],failed:Msg[]=[],serial=0
 const lines:string[]=[]
 const consume=()=>{
  if(!queue.length)return '无待处理消息'
  const [msg,n]=queue[0];queue=queue.slice(1)
  const success=!msg.startsWith('X-')&&(!msg.startsWith('F-')||retries>=1)
  const attempts=msg.startsWith('X-')?retries+1:msg.startsWith('F-')?Math.min(2,retries+1):1
  if(success)done=[...done,[msg,n]];else failed=[...failed,[msg,n]]
  return `${msg}#${n} ${success?'完成':'失败'}，尝试 ${attempts} 次`
 }
 for(const raw of commands){
  const a=raw.toUpperCase();let event:string
  if(/^(?:[FX]-)?[ABCD]$/.test(a)){serial++;queue=[...queue,[a,serial]];event='收到 '+a+'#'+serial}
  else if(a==='PROCESS')event=consume()
  else if(a==='DRAIN'){const len=queue.length;event=len?Array.from({length:len},()=>consume()).join('；'):'无待处理消息'}
  else event='未知命令，保持不变'
  lines.push(`${a}：${event} | 等待 ${show(queue)}`)
 }
 lines.push(`等待队列：${show(queue)}`,`完成顺序：${show(done)}`,`失败记录：${show(failed)}`,'每个编号恰有一处状态：是','上排等待，中排完成，下排失败（叉号）。')
 for(const [items,base,kind] of [[queue,90,'queue'],[done,190,'done'],[failed,290,'failed']] as const){
  if(!items.length)continue
  lines.push(`LINE 20 ${base} 460 ${base}`)
  const step=Math.floor(420/items.length),bar=Math.max(10,Math.min(48,step-8))
  items.forEach((_,i)=>{
   const x=30+step*i+Math.floor((step-bar)/2),y=base-52
   if(kind==='done')lines.push(`POLYGON ${x},${base} ${x+Math.floor(bar/2)},${y} ${x+bar},${base}`)
   else{lines.push(`POLYGON ${x},${base} ${x},${y} ${x+bar},${y} ${x+bar},${base}`)
    if(kind==='failed')lines.push(`LINE ${x+2} ${y+4} ${x+bar-2} ${base-4}`,`LINE ${x+bar-2} ${y+4} ${x+2} ${base-4}`)
   }
  })
 }
 return lines.join('\n')
}
const make=(commands:string[],retries=1):UnitInputs=>({commands,retries})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U2L06Lesson:PythonUnitLesson={
 id:'P2-U2-L06',title:'设计简易消息中心',minutes:40,theme:'geometry',
 recap:'用栈撤销、队列排号、集合去重、字典计数和二维地图组织数据。现在设计一个本机模拟消息中心，让先到的消息先处理且各编号不会重复完成。',
 objectives:['用 deque 接收匿名模拟消息，popleft 取出队首并记录唯一编号。','正常三条消息各处理一次，空队列、相同内容但不同编号都正确。','对模拟失败加入0至3次重试上限，失败单独记录，不无限循环或重复完成。'],
 story:'模拟社区消息中心收到 A、B、C 三条虚构消息。PROCESS处理一条，DRAIN处理当前所有等待项。F-A 表示第一次模拟失败后可成功，X-A表示总失败；这不联系真实人员或网络。',
 concept:'每次入队都发唯一编号，即使内容相同也是两条记录。处理时从队首 popleft 移除，不能只查看 queue[0]。在有限重试上限内尝试当前消息，然后归入完成或失败记录；同一编号恰有一处状态。DRAIN 只循环当前队列长度，不会被错误代码拖成无限循环。图上排等待，中排完成，下排叉号失败。所有发送与失败均是本机模拟。',
 summary:'FIFO、唯一编号、完成/失败状态组成可验证的小系统。对空队列安全，重试有上限，不能把失败尝试当重复成功。输入序号让相同内容的消息仍各自独立。',
 next:{id:'P2-U3-L01',title:'树枝递归绘图'},
 fields:[{key:'commands',label:'模拟命令（A/B/C/D/F-A/X-A/PROCESS/DRAIN）',kind:'texts',initial:'A,B,C,DRAIN'},{key:'retries',label:'重试上限（0–3次）',kind:'number',initial:'1'}],
 demo:{source,inputs:make(['A','B','C','DRAIN'])},
 gates:[
  {title:'消费后移出队首',prompt:'错误程序只看 queue[0] 而不出队，重复处理同一编号。修复为 popleft，让三条正常消息顺序完成一次，并验证空队列和内容相同的多条消息。',starter:peek,
   hints:['读取 queue[0] 不会移除消息。','每次 PROCESS 只能消费当前队首一次。','将 msg, number = queue[0] 改为 msg, number = queue.popleft()，用唯一编号检查不重不丢。'],
   cases:cases([make(['A','B','C','DRAIN']),make(['A','A','B','PROCESS','DRAIN']),make(['D','PROCESS','PROCESS']),make(['F-A','B','DRAIN']),make(['PROCESS']),make([])])},
  {title:'重试到上限后停止',prompt:'错误程序多尝试一次，使永久失败超出上限。修复重试循环，第一次尝试之外最多再试 retries 次；核对失败状态和后续正常消息仍能处理。',starter:excessRetry,
   hints:['重试0次仍有第一次尝试。','重试上限1次意味着总共最多2次。','将 range(retries + 2) 改为 range(retries + 1)，成功时 break，耗尽后记录失败。'],
   cases:cases([make(['X-A','B','DRAIN'],0),make(['X-A','X-B','DRAIN'],2),make(['F-A','X-B','C','DRAIN'],1),make(['F-A','DRAIN'],0),make(['A','B','DRAIN'],3),make(['PROCESS'],4)])}
 ],
 practice:{prompt:'给本机匿名消息中心取名，修复程序忽略用户重试上限的问题。用正常三条、第一次失败可恢复、永久失败、内容相同的不同编号，以及空队列和非法上限测试。记录一处修改前后结果，说明为什么失败尝试不能重复加入完成列表。',starter:p2U2L06PracticeStarter}
}
