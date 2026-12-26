import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Distinct project: anonymous CSV tasks; two rooms and a serial baseline.
// Resource-aware earliest scheduling is feasible, not guaranteed globally optimal.
const source=String.raw`import csv,io
from collections import deque

def read_tasks(text):
    reader=csv.reader(io.StringIO(text.replace("|","\n")))
    rows=list(reader)
    if not rows or rows[0]!=["id","duration","room","deps"]:
        return None,"表头须为id,duration,room,deps。"
    if len(rows)>13:return None,"最多12项任务。"
    tasks={}
    for row in rows[1:]:
        if len(row)!=4:return None,"每行须有4个字段。"
        t,d,r,parents=row
        if len(t)!=1 or t not in "ABCDEFGHIJKL" or t in tasks:
            return None,"任务代号必须为不重复的A至L。"
        if not d.isascii() or not d.isdigit() or not 1<=int(d)<=9 or r not in ("X","Y"):
            return None,"工期1至9，房间X或Y。"
        ps=parents.split("+") if parents else []
        if len(set(ps))!=len(ps):return None,"前驱不能重复。"
        tasks[t]=(int(d),r,ps)
    if any(p not in tasks for _,_,ps in tasks.values() for p in ps):
        return None,"依赖引用未知任务。"
    return tasks,""

def topo(tasks):
    degree={t:len(ps) for t,(_,_,ps) in tasks.items()}
    nexts={t:[] for t in tasks}
    for t,(_,_,ps) in tasks.items():
        for p in ps:nexts[p].append(t)
    ready=deque(sorted(t for t in tasks if degree[t]==0))
    order=[]
    while ready:
        t=ready.popleft();order.append(t)
        for n in sorted(nexts[t]):
            degree[n]-=1
            if degree[n]==0:ready.append(n)
    return order if len(order)==len(tasks) else None

def schedule(tasks,order,parallel):
    ends={};rooms={"X":0,"Y":0};result=[]
    for t in order:
        d,r,ps=tasks[t]
        room=r if parallel else "X"
        parent_end=max((ends[p] for p in ps),default=0)
        start=max(rooms[room],parent_end)
        end=start+d
        ends[t]=end;rooms[room]=end
        result.append((t,room,start,end))
    return result

def verify(tasks,result,parallel):
    if len(result)!=len(tasks) or {t for t,_,_,_ in result}!=set(tasks):return False
    times={t:(r,a,b) for t,r,a,b in result}
    for t,r,a,b in result:
        d,room,ps=tasks[t]
        if a<0 or b-a!=d or r!=(room if parallel else "X"):return False
        if any(times[p][2]>a for p in ps):return False
        if any(u!=t and q==r and a<y and x<b for u,q,x,y in result):return False
    return True

def experiment(text,parallel):
    if parallel not in (0,1):print("模式请输入0或1。");return
    tasks,error=read_tasks(text)
    if error:print(error);return
    if not tasks:print("没有任务，无需排课。");return
    order=topo(tasks)
    if order is None:print("检测到循环依赖，未生成日程。");return
    result=schedule(tasks,order,parallel)
    if not verify(tasks,result,parallel):
        print("日程校验失败：覆盖、依赖、工期或房间冲突。");return
    total=max(b for _,_,_,b in result)
    serial=sum(d for d,_,_ in tasks.values())
    print("拓扑顺序：["+", ".join(order)+"]")
    print("模式："+("双房间" if parallel else "单房间"))
    for t,r,a,b in result:print(f"{t} | 房间 {r} | 开始 {a} | 结束 {b}")
    print("独立校验：覆盖、工期、依赖与房间冲突全部通过。")
    print(f"实际总工期：{total}，串行基线：{serial}，节省：{serial-total}")
    print("可行调度不保证全局最优；图为实际时间区间。")
    print("LINE 20 20 460 20")
    for i,(t,r,a,b) in enumerate(result):
        x1=30+420*a//total;x2=30+420*b//total;y=35+25*i
        print(f"POLYGON {x1},{y} {x2},{y} {x2},{y+18} {x1},{y+18}")

experiment(text,parallel)`
export const p2U4ProjectReference=source
const wrongCycle=source.replace('return order if len(order)==len(tasks) else None','return order')
const wrongRoom=source.replace('start=max(rooms[room],parent_end)','start=parent_end')
export const p2U4ProjectPracticeStarter=source.replace('room=r if parallel else "X"','room="X"  # TODO: 使用双房间选择')
function oracle(input:UnitInputs){
 const text=input.text as string,parallel=input.parallel as number
 if(parallel!==0&&parallel!==1)return '模式请输入0或1。'
 // Official practice uses unquoted simple generated records. General CSV
 // parsing remains in the actual Python implementation, not this fixture oracle.
 const rows=text.split('|').filter(row=>row.length>0).map(row=>row.split(','))
 if(!rows.length||rows[0].join(',')!=='id,duration,room,deps')return '表头须为id,duration,room,deps。'
 if(rows.length>13)return '最多12项任务。'
 const tasks=new Map<string,{d:number,r:string,ps:string[]}>()
 for(const row of rows.slice(1)){
  if(row.length!==4)return '每行须有4个字段。'
  const [t,d,r,parents]=row
  if(!/^[A-L]$/.test(t)||tasks.has(t))return '任务代号必须为不重复的A至L。'
  if(!/^\d+$/.test(d)||Number(d)<1||Number(d)>9||!['X','Y'].includes(r))return '工期1至9，房间X或Y。'
  const ps=parents?parents.split('+'):[]
  if(new Set(ps).size!==ps.length)return '前驱不能重复。'
  tasks.set(t,{d:Number(d),r,ps})
 }
 if([...tasks.values()].some(t=>t.ps.some(p=>!tasks.has(p))))return '依赖引用未知任务。'
 if(!tasks.size)return '没有任务，无需排课。'
 const done:string[]=[],queue:string[]=[],seen=new Set<string>()
 const admit=()=>{for(const t of [...tasks.keys()].sort())if(!seen.has(t)&&tasks.get(t)!.ps.every(p=>done.includes(p))){queue.push(t);seen.add(t)}}
 admit()
 while(queue.length){done.push(queue.shift()!);admit()}
 if(done.length!==tasks.size)return '检测到循环依赖，未生成日程。'
 const intervals:{t:string,r:string,a:number,b:number}[]=[]
 for(const t of done){const {d,r,ps}=tasks.get(t)!,room=parallel?r:'X'
  const constraints=intervals.filter(i=>i.r===room||ps.includes(i.t));const a=Math.max(0,...constraints.map(i=>i.b))
  intervals.push({t,r:room,a,b:a+d})
 }
 const total=Math.max(...intervals.map(i=>i.b)),serial=[...tasks.values()].reduce((n,t)=>n+t.d,0)
 const lines=['拓扑顺序：['+done.join(', ')+']','模式：'+(parallel?'双房间':'单房间'),...intervals.map(i=>`${i.t} | 房间 ${i.r} | 开始 ${i.a} | 结束 ${i.b}`),'独立校验：覆盖、工期、依赖与房间冲突全部通过。',`实际总工期：${total}，串行基线：${serial}，节省：${serial-total}`,'可行调度不保证全局最优；图为实际时间区间。','LINE 20 20 460 20']
 intervals.forEach((i,j)=>{const a=30+Math.floor(420*i.a/total),b=30+Math.floor(420*i.b/total),y=35+25*j;lines.push(`POLYGON ${a},${y} ${b},${y} ${b},${y+18} ${a},${y+18}`)})
 return lines.join('\n')
}
const header='id,duration,room,deps'
const make=(rows:string[],parallel=1):UnitInputs=>({text:[header,...rows].join('|'),parallel})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const demo=['A,2,X,','B,3,Y,','C,1,Y,','D,4,X,A+B','E,2,Y,D','F,1,X,C']
export const p2U4ProjectLesson:PythonUnitLesson={
 id:'P2-U4-PROJECT',title:'智能班级排课原型',minutes:45,theme:'geometry',
 recap:'本单元通过函数测试、异常输入、匿名CSV、算法正确性、内存实验和拓扑排序学习工程化。本项目把六项虚构活动排入两个房间，观察总工期。',
 objectives:['用匿名CSV拆分输入、验证、依赖图、调度、校验与可视化。','对同一任务和工期比较单房间与双房间，独立检查覆盖、先后和资源冲突。','构造正常、空、边界与循环反例，完成个人化试验、设计决定和同伴前后验证。'],
 story:'虚构学校活动有两个房间X和Y。每项任务有代号、工期、房间和前驱。设计一张可行日程，让能并行的活动同时进行，并用同一任务做串行参考。',
 concept:'CSV每行四列id,duration,room,deps，竖线分行，多前驱用+。用Kahn队列检测环；每项任务要等待所有前驱结束与房间空闲，开始为两者最大值。独立校验每项仅出现一次、工期、依赖和同房间不重叠。比较总工期与同任务串行基线，不宣称全局最优。真实任务规模小，不能把工期当Python内存或运行时间。',
 summary:'把任务数据、依赖与资源约束分开，再通过独立自动校验确认日程可行。单房间与双房间按同一任务比较，保存个人输入和真实结果，不拿一张图替代验证。', 
 next:{id:'P3-U1-L01',title:'读写日记文本'},
 fields:[{key:'text',label:'匿名CSV（竖线分行，前驱用+）',kind:'text',initial:[header,...demo].join('|')},{key:'parallel',label:'0单房间，1双房间',kind:'number',initial:'1'}],
 demo:{source,inputs:make(demo)},
 gates:[
  {title:'不能把循环后的部分日程算成功',prompt:'错误版返回部分拓扑顺序，修复环检测。测试自环、两节点环及有独立节点的混合环。',starter:wrongCycle,hints:['箭头表示前驱必须结束。','队列空且任务未全部安排，说明存在环。','len(order)==len(tasks)才返回order，否则None。'],cases:cases([make(['A,1,X,B','B,2,Y,A']),make(['A,1,X,A']),make(['A,1,X,B','B,1,Y,A','C,1,X,']),make(demo),make([]),make(['A,1,X,Z'])])},
  {title:'同房间的任务不可同时执行',prompt:'错误版只等前驱，不等房间空闲。修复最大值，再独立检查同房间不冲突。',starter:wrongRoom,hints:['不同房间可以重叠，但相同房间不能。','任务最早开始取前驱结束与本房间空闲的最大值。','start=max(rooms[room],parent_end)，保留verify。'],cases:cases([make(demo),make(['A,2,X,','B,3,X,']),make(['A,2,X,','B,3,Y,']),make(['A,2,X,','B,3,Y,'],0),make(['A,2,X,','B,3,Y,A']),make(['A,0,X,'])])}
 ],
 practice:{prompt:'给作品取名，修复双房间选择；画输入到输出草图。用同样的六项任务分别跑0与1，改变工期/房间/依赖；测试空输入、环和非法数据。记录两项设计决定、一次真实修复和同伴验证前后记录。',starter:p2U4ProjectPracticeStarter}
}
