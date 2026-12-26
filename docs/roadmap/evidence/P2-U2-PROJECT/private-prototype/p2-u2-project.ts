import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Entirely fictional local message simulation; no network, personal account,
// real recipients, or unapproved commands. IDs, not message content, dedup.
const source=String.raw`from collections import deque, Counter

CATEGORIES = {"A":"NOTICE","B":"QA","C":"NOTICE","D":"REMINDER"}

def show(values):
    return "[" + ", ".join(values) + "]"

def run_center(commands):
    queue = deque()
    history = []
    seen = set()
    states = {}
    done, canceled, messages = [], [], []
    def process():
        if not queue:
            return "无待处理消息"
        message = queue.popleft()
        states[message] = "完成"
        done.append(message)
        return "处理 " + message
    for raw in commands:
        action = raw.upper()
        if action in CATEGORIES:
            if action in seen:
                event = "重复编号，忽略 " + action
            else:
                seen.add(action)
                queue.append(action)
                history.append(action)
                states[action] = "等待"
                event = "接收 " + action
        elif action == "PROCESS":
            event = process()
        elif action == "DRAIN":
            actions = [process() for _ in range(len(queue))]
            event = "；".join(actions) if actions else "无待处理消息"
        elif action == "UNDO":
            while history and states[history[-1]] != "等待":
                history.pop()
            if history:
                candidate = history.pop()
                queue.remove(candidate)
                states[candidate] = "取消"
                canceled.append(candidate)
                event = "撤销最新等待 " + candidate
            else:
                event = "没有可撤销的等待消息"
        else:
            event = "未知命令，保持不变"
        messages.append(f"{action}：{event} | 等待 {show(queue)}")
    return list(queue),done,canceled,seen,states,messages

def draw_row(items,baseline,kind):
    if not items:
        return
    print(f"LINE 20 {baseline} 460 {baseline}")
    step = 420//len(items)
    bar = max(10,min(56,step-8))
    for i,message in enumerate(items):
        x=30+step*i+(step-bar)//2
        y=baseline-52
        if kind == "done":
            print(f"POLYGON {x},{baseline} {x+bar//2},{y} {x+bar},{baseline}")
        else:
            print(f"POLYGON {x},{baseline} {x},{y} {x+bar},{y} {x+bar},{baseline}")
            if kind == "canceled":
                print(f"LINE {x+2} {y+4} {x+bar-2} {baseline-4}")
                print(f"LINE {x+bar-2} {y+4} {x+2} {baseline-4}")

def experiment(commands,category):
    if category not in ("ALL","NOTICE","QA","REMINDER"):
        print("类别请输入 ALL、NOTICE、QA 或 REMINDER。")
        return
    queue,done,canceled,seen,states,messages=run_center(commands)
    for message in messages:
        print(message)
    print(f"等待：{show(queue)}")
    print(f"完成：{show(done)}")
    print(f"取消：{show(canceled)}")
    print(f"见过的唯一编号：{show(sorted(seen))}")
    print("状态字典：" + (", ".join(f"{k}:{states[k]}" for k in sorted(states)) if states else "无"))
    counts = Counter(CATEGORIES[k] for k in done)
    print("已完成类别计数：" + (", ".join(f"{k}:{counts[k]}" for k in sorted(counts)) if counts else "无"))
    selected = [k for k in done if category == "ALL" or CATEGORIES[k] == category]
    print(f"筛选 {category} 的完成消息：{show(selected)}")
    all_ids = queue+done+canceled
    valid = len(all_ids)==len(seen) and set(all_ids)==seen and len(all_ids)==len(set(all_ids))
    valid = valid and all(states[k]=="等待" for k in queue) and all(states[k]=="完成" for k in done) and all(states[k]=="取消" for k in canceled)
    print(f"编号只处于一个状态：{'是' if valid else '否'}")
    print("上排等待，中排完成，下排取消（叉号）。")
    draw_row(queue,90,"queue")
    draw_row(done,190,"done")
    draw_row(canceled,290,"canceled")

experiment(commands,category)`
export const p2U2ProjectReference=source
const noDedup=source.replace('if action in seen:','if False:')
const oldest=source.replace('candidate = history.pop()','candidate = queue[0]; history.remove(candidate)')
export const p2U2ProjectPracticeStarter=source.replace('if category == "ALL" or CATEGORIES[k] == category]','if True]  # TODO: 根据实际类别筛选')
type State='等待'|'完成'|'取消'
const categories:Record<string,string>={A:'NOTICE',B:'QA',C:'NOTICE',D:'REMINDER'}
const show=(a:string[])=>`[${a.join(', ')}]`
function oracle(input:UnitInputs){
 const commands=input.commands as string[],category=input.category as string
 if(!['ALL','NOTICE','QA','REMINDER'].includes(category))return '类别请输入 ALL、NOTICE、QA 或 REMINDER。'
 let queue:string[]=[],done:string[]=[],canceled:string[]=[];const seen=new Set<string>(),states=new Map<string,State>()
 const lines:string[]=[]
 const process=()=>{
  if(!queue.length)return '无待处理消息'
  const k=queue[0];queue=queue.slice(1);states.set(k,'完成');done=[...done,k];return '处理 '+k
 }
 for(const raw of commands){
  const a=raw.toUpperCase();let event:string
  if(Object.prototype.hasOwnProperty.call(categories,a)){
   if(seen.has(a))event='重复编号，忽略 '+a
   else{seen.add(a);queue=[...queue,a];states.set(a,'等待');event='接收 '+a}
  }else if(a==='PROCESS')event=process()
  else if(a==='DRAIN'){const n=queue.length;event=n?Array.from({length:n},()=>process()).join('；'):'无待处理消息'}
  else if(a==='UNDO'){
   if(queue.length){const candidate=queue.at(-1)!;queue=queue.slice(0,-1);states.set(candidate,'取消');canceled=[...canceled,candidate];event='撤销最新等待 '+candidate}
   else event='没有可撤销的等待消息'
  }else event='未知命令，保持不变'
  lines.push(`${a}：${event} | 等待 ${show(queue)}`)
 }
 const names=[...seen].sort(),kinds=[...new Set(done.map(k=>categories[k]))].sort()
 lines.push(`等待：${show(queue)}`,`完成：${show(done)}`,`取消：${show(canceled)}`,`见过的唯一编号：${show(names)}`,`状态字典：${names.length?names.map(k=>k+':'+states.get(k)).join(', '):'无'}`,`已完成类别计数：${kinds.length?kinds.map(c=>c+':'+done.filter(k=>categories[k]===c).length).join(', '):'无'}`,`筛选 ${category} 的完成消息：${show(done.filter(k=>category==='ALL'||categories[k]===category))}`,'编号只处于一个状态：是','上排等待，中排完成，下排取消（叉号）。')
 for(const [items,base,kind] of [[queue,90,'queue'],[done,190,'done'],[canceled,290,'canceled']] as const){
  if(!items.length)continue
  lines.push(`LINE 20 ${base} 460 ${base}`)
  const step=Math.floor(420/items.length),bar=Math.max(10,Math.min(56,step-8))
  items.forEach((_,i)=>{
   const x=30+step*i+Math.floor((step-bar)/2),y=base-52
   if(kind==='done')lines.push(`POLYGON ${x},${base} ${x+Math.floor(bar/2)},${y} ${x+bar},${base}`)
   else{lines.push(`POLYGON ${x},${base} ${x},${y} ${x+bar},${y} ${x+bar},${base}`)
    if(kind==='canceled')lines.push(`LINE ${x+2} ${y+4} ${x+bar-2} ${base-4}`,`LINE ${x+bar-2} ${y+4} ${x+2} ${base-4}`)
   }
  })
 }
 return lines.join('\n')
}
const make=(commands:string[],category='ALL'):UnitInputs=>({commands,category})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U2ProjectLesson:PythonUnitLesson={
 id:'P2-U2-PROJECT',title:'设计简易消息中心',minutes:45,theme:'geometry',
 recap:'本单元学习栈撤销、队列FIFO、集合去重、词频字典和二维地图边界。现在把它们组合为只在本机运行的匿名模拟消息中心。',
 objectives:['用队列记录等待消息，用栈撤销最新仍等待的编号，用集合识别重复编号。','用字典维护每个编号的状态和消息类别，按规则消费、取消与筛选，检查状态不重复。','设计正常、空输入、重复/撤销后到达等验证，解释两个数据结构选择，记录一次边界修复。'],
 story:'模拟社区中心只接受 A、B、C、D 这四种虚拟消息编号，类别分别为公告、问答、公告、提醒。收到编号后排队，处理或撤销，最后查看类别统计。整个实验不联网、不发真实消息。',
 concept:'queue 用于先来先服务，history 用栈记录接收顺序，只撤销最新且仍等待的编号。seen 集合防止重复编号，即使取消也不自动接受旧编号。states 字典记录等待、完成、取消三种状态；Counter 汇总已完成类别。PROCESS 处理一条，DRAIN 处理当前队列，UNDO 不撤销已完成消息。筛选仅影响显示，不改处理结果。三行图显示真实状态，编号只出现一处。',
 summary:'数据结构服务于不同任务：队列保顺序，栈保最新撤销，集合保证唯一，字典追踪状态和次数。验证状态分区、空输入、重复编号和撤销后再来，保留可解释的修改记录。',
 next:{id:'P2-U3-L01',title:'树枝递归绘图'},
 fields:[{key:'commands',label:'匿名模拟命令（A/B/C/D/PROCESS/DRAIN/UNDO）',kind:'texts',initial:'A,B,C,UNDO,PROCESS,D,A,DRAIN'},{key:'category',label:'筛选 ALL/NOTICE/QA/REMINDER',kind:'text',initial:'ALL'}],
 demo:{source,inputs:make(['A','B','C','UNDO','PROCESS','D','A','DRAIN'])},
 gates:[
  {title:'重复编号不能处理两次',prompt:'错误程序不检查 seen 集合，同一编号可以进入队列多次，状态统计不一致。修复编号去重，允许不同编号同类别。测试重复、取消后再来和空输入。',starter:noDedup,
   hints:['集合记录所有已经接收过的编号。','同类别不等于同编号，A和C都可以接收。','恢复 if action in seen: 的重复提示分支；取消过的编号也保留在 seen。'],
   cases:cases([make(['A','A','B','DRAIN']),make(['A','C','A','PROCESS','DRAIN'],'NOTICE'),make(['A','UNDO','A','PROCESS']),make(['A','B','C','DRAIN']),make(['PROCESS','UNDO']),make([])])},
  {title:'只撤销最新仍等待的消息',prompt:'错误程序撤销队列最早等待项，而不是最后接收的等待项。修复栈顶选择，并核对已完成不能撤销、排队顺序与类别筛选。',starter:oldest,
   hints:['处理队首与撤销最新是两个不同操作。','history 记录接收顺序，先移开已非等待的栈顶。','恢复 candidate = history.pop()，再从 queue 移除该编号。'],
   cases:cases([make(['A','B','C','UNDO','DRAIN']),make(['A','B','PROCESS','C','UNDO','DRAIN'],'QA'),make(['A','B','C','UNDO','UNDO','DRAIN']),make(['A','PROCESS','UNDO']),make(['A','UNDO','UNDO']),make(['D','PROCESS'],'REMINDER')])}
 ],
 practice:{prompt:'给模拟消息中心取名，修复类别筛选永远显示全部的错误。设计普通处理、空队列、重复编号或多个撤销场景，再用不同类别筛选比较结果。写下目标草图、一次边界修复以及队列与栈两项设计决定，之后邀请同伴用匿名数据验收。不要发送真实消息。',starter:p2U2ProjectPracticeStarter}
}
