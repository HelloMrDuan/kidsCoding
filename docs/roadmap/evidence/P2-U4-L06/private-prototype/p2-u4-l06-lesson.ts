import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// P2-U4-L06 is distinct from same-title P2-U4-PROJECT. Early private lesson:
// real Kahn queue, cycle rejection and a simple one-resource serial schedule.
const source=String.raw`from collections import deque
import re

def build(tasks,edges,durations):
    if len(tasks)!=len(durations) or len(tasks)>12 or len(set(tasks))!=len(tasks) or any(not re.fullmatch(r"[A-L]",t) for t in tasks):
        return None,None,"任务需为不重复的A至L，并有对应工期。"
    if any(not 1<=d<=9 for d in durations):
        return None,None,"工期必须在1至9之间。"
    deps=set()
    for text in edges:
        match=re.fullmatch(r"([A-L])>([A-L])",text)
        if not match:
            return None,None,"依赖格式须为A>B。"
        a,b=match.groups()
        if a not in tasks or b not in tasks:
            return None,None,"依赖引用未知任务。"
        if (a,b) in deps:
            return None,None,"依赖不能重复。"
        deps.add((a,b))
    return sorted(deps),dict(zip(tasks,durations)),""

def topo(tasks,deps):
    successors={t:[] for t in tasks}
    indegree={t:0 for t in tasks}
    for a,b in deps:
        successors[a].append(b);indegree[b]+=1
    ready=deque(sorted(t for t in tasks if indegree[t]==0))
    order=[]
    while ready:
        task=ready.popleft()
        order.append(task)
        for nb in sorted(successors[task]):
            indegree[nb]-=1
            if indegree[nb]==0:
                ready.append(nb)
    blocked=sorted(t for t in tasks if t not in order)
    if len(order)!=len(tasks):
        return None,blocked
    return order,blocked

def valid(tasks,deps,order):
    return len(order)==len(tasks) and set(order)==set(tasks) and all(order.index(a)<order.index(b) for a,b in deps)

def schedule(order,durations):
    result=[];time=0
    for task in order:
        finish=time+durations[task]
        result.append((task,time,finish))
        time=finish
    return result,time

def draw(schedule,total):
    if not schedule:return
    print("LINE 20 20 460 20")
    for i,(task,start,end) in enumerate(schedule):
        x1=30+420*start//total;x2=30+420*end//total
        y=35+i*25
        print(f"POLYGON {x1},{y} {x2},{y} {x2},{y+18} {x1},{y+18}")

def experiment(tasks,edges,durations):
    deps,duration,error=build(tasks,edges,durations)
    if error:print(error);return
    if not tasks:print("没有任务，无需生成日程。");return
    order,blocked=topo(tasks,deps)
    print("依赖："+(", ".join(f"{a}>{b}" for a,b in deps) if deps else "无"))
    if order is None:
        print("检测到循环依赖，未生成日程。")
        print("未安排任务：["+", ".join(blocked)+"]")
        return
    if not valid(tasks,deps,order):
        print("日程无效：未覆盖所有任务或违反先后关系。")
        return
    print("拓扑顺序：["+", ".join(order)+"]")
    print("每项仅一次且先后约束满足：是")
    result,total=schedule(order,duration)
    print("单资源串行日程：")
    for task,start,end in result:
        print(f"{task} | 开始 {start} | 结束 {end} | 工期 {end-start}")
    print(f"总工期：{total}")
    print("按拓扑顺序每次只安排一项，图为实际时间区间；不声称多资源最优。")
    draw(result,total)

experiment(tasks,edges,durations)`
export const p2U4L06Reference=source
const ignoreCycle=source.replace('return None,blocked','return order,blocked')
const notReady=source.replace('if indegree[nb]==0:','if False:')
export const p2U4L06PracticeStarter=source.replace('finish=time+durations[task]','finish=time+1  # TODO: 使用该任务实际工期')
function oracle(input:UnitInputs):string{
 const tasks=input.tasks as string[],edges=input.edges as string[],durations=input.durations as number[]
 if(tasks.length!==durations.length||tasks.length>12||new Set(tasks).size!==tasks.length||tasks.some(t=>!/^[A-L]$/.test(t)))return '任务需为不重复的A至L，并有对应工期。'
 if(durations.some(d=>d<1||d>9))return '工期必须在1至9之间。'
 const deps:[string,string][]=[]
 for(const text of edges){
  const m=text.match(/^([A-L])>([A-L])$/);if(!m)return '依赖格式须为A>B。'
  const [,a,b]=m;if(!tasks.includes(a)||!tasks.includes(b))return '依赖引用未知任务。'
  if(deps.some(([x,y])=>x===a&&y===b))return '依赖不能重复。'
  deps.push([a,b])
 }
 deps.sort((a,b)=>a.join('').localeCompare(b.join('')))
 if(!tasks.length)return '没有任务，无需生成日程。'
 const lines=['依赖：'+(deps.length?deps.map(([a,b])=>a+'>'+b).join(', '):'无')]
 // Independent readiness calculation: a pending task is ready only if every
 // predecessor has occurred; FIFO admission in sorted discovery order.
 const done:string[]=[],queued=new Set<string>(),ready:string[]=[]
 const admit=()=>{
  const candidates=tasks.filter(t=>!queued.has(t)&&!done.includes(t)&&deps.filter(([,b])=>b===t).every(([a])=>done.includes(a))).sort()
  for(const t of candidates){ready.push(t);queued.add(t)}
 }
 admit()
 while(ready.length){const t=ready.shift()!;done.push(t);admit()}
 if(done.length!==tasks.length)return [...lines,'检测到循环依赖，未生成日程。','未安排任务：['+tasks.filter(t=>!done.includes(t)).sort().join(', ')+']'].join('\n')
 const dur=new Map(tasks.map((t,i)=>[t,durations[i]])),total=durations.reduce((a,b)=>a+b,0)
 let time=0;const schedule:[string,number,number][]=done.map(task=>{const start=time;time+=dur.get(task)!;return [task,start,time]})
 lines.push('拓扑顺序：['+done.join(', ')+']','每项仅一次且先后约束满足：是','单资源串行日程：',...schedule.map(([t,a,b])=>`${t} | 开始 ${a} | 结束 ${b} | 工期 ${b-a}`),`总工期：${total}`,'按拓扑顺序每次只安排一项，图为实际时间区间；不声称多资源最优。','LINE 20 20 460 20')
 schedule.forEach(([,a,b],i)=>{const x1=30+Math.floor(420*a/total),x2=30+Math.floor(420*b/total),y=35+i*25
  lines.push(`POLYGON ${x1},${y} ${x2},${y} ${x2},${y+18} ${x1},${y+18}`)})
 return lines.join('\n')
}
const make=(tasks:string[],edges:string[],durations:number[]=[]):UnitInputs=>({tasks,edges,durations:durations.length?durations:tasks.map(()=>1)})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const tasks=['A','B','C','D','E','F'],edges=['A>D','B>D','D>E','C>F'],durations=[2,3,1,4,2,1]
export const p2U4L06Lesson:PythonUnitLesson={
 id:'P2-U4-L06',title:'智能班级排课原型',minutes:40,theme:'geometry',
 recap:'测试、数据清洗和真实测量帮助我们验证程序。现在安排六项虚构校园活动，部分任务必须先于另一些完成。',
 objectives:['构建有向依赖图和每项入度，使用入度为0的队列逐项安排。','检查每项任务只出现一次，A>B意味着A在B前；发现环时明确失败，不把不完整顺序当日程。','加入任务工期，用单资源串行方式生成真实开始/结束区间，区分可行日程和最优日程。'],
 story:'模拟活动安排六个匿名任务 A 到 F，有些任务必须先完成才能开始后续任务。用图和队列排出可行顺序，检测循环依赖；不使用真实班级或学生资料。',
 concept:'有向边 A>B 代表A必须先完成，入度是未安排的前驱数量。先将入度0的任务按代号排序入队，取队首后释放后继，后继入度变0时按代号依次追加。若还有未安排任务但队列空，存在环，不能输出部分日程为成功。拓扑顺序可能有多种，本例明确用FIFO和代号稳定决策。扩展一个资源，一次安排一个任务，根据各自工期算开始结束；可行不代表多资源最优。',
 summary:'入度0的队列将依赖图转为可行拓扑顺序，循环检测要检查每个任务恰好安排一次。真实工期可以计算单资源串行时间区间，但不宣称所有排课都达到全局最优。',
 next:{id:'P2-U4-PROJECT',title:'智能班级排课原型（综合项目）'},
 fields:[{key:'tasks',label:'任务代号A至L（逗号分隔）',kind:'texts',initial:tasks.join(',')},{key:'edges',label:'先后依赖（A>B，逗号分隔）',kind:'texts',initial:edges.join(',')},{key:'durations',label:'对应工期（1至9）',kind:'numbers',initial:durations.join(',')}],
 demo:{source,inputs:make(tasks,edges,durations)},
 gates:[
  {title:'循环依赖不能当成功日程',prompt:'错误版在还有未安排节点时仍返回部分顺序。恢复明确环检测，用A>D、D>E、E>A触发循环，再修复依赖。',starter:ignoreCycle,
   hints:['入度0队列耗尽不等于所有任务都安排完。','如果已安排数少于任务数，图中存在环。','恢复 if len(order)!=len(tasks): return None,blocked；不输出部分日程为有效。'],
   cases:cases([make(tasks,[...edges,'E>A'],durations),make(['A','B'],['A>B','B>A']),make(['A'],['A>A']),make(['A','B','C'],['A>B','B>A']),make(tasks,edges,durations),make([],[])])},
  {title:'入度变0要加入等待队列',prompt:'错误版减少入度后从不安排新就绪的任务，正常DAG也被误判无日程。修复入队条件，检查独立任务和未知依赖。',starter:notReady,
   hints:['只有所有前驱已安排，后继才能就绪。','入度减到0时将任务追加到FIFO队尾。','恢复 if indegree[nb]==0: ready.append(nb)，保持完整覆盖与环检测。'],
   cases:cases([make(tasks,edges,durations),make(['A','B'],['A>B'],[1,3]),make(['A','B','C'],['A>C']),make(['A','B'],[]),make(['A'],['A>Z']),make(['A','B'],['A>B','B>A'])])}
 ],
 practice:{prompt:'给虚构活动日程取名，修复工期固定为1的问题，使用各任务实际工期。先做六项DAG，再改变工期或新增一条有效依赖，比较总工期；测试独立节点、空任务、循环和非法工期。解释单资源串行可行与最优的区别。',starter:p2U4L06PracticeStarter}
}
