import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Inherited #328 deterministic simulated retry; NEVER makes real HTTP requests,
// sleeps, scans endpoints, or changes the offline learner runtime.
const source=String.raw`import json

def parse(text,timeout,limit):
    if not 1<=timeout<=10 or not 1<=limit<=5:return None
    try:rows=json.loads(text)
    except ValueError:return None
    if not isinstance(rows,list) or not 1<=len(rows)<=5:return None
    for r in rows:
        if not isinstance(r,dict) or type(r.get("耗时")) is not int or not 0<=r["耗时"]<=30 or r.get("状态") not in ("成功","超时","错误"):return None
        if r["状态"]=="成功" and not isinstance(r.get("数据"),str):return None
    return rows

def simulate(rows,timeout,limit):
    trace=[];elapsed=0
    for i,r in enumerate(rows[:limit],1):
        start=elapsed;used=min(r["耗时"],timeout);elapsed+=used
        state="超时" if r["耗时"]>timeout else r["状态"]
        trace.append((i,start,elapsed,state))
        if state=="成功":return r["数据"],trace
    raise TimeoutError(trace)

def experiment(text,timeout,limit):
    rows=parse(text,timeout,limit)
    if rows is None:
        print("模拟输入错误：1至5次尝试，耗时0至30整数秒，超时1至10，次数1至5。");return
    try:
        result,trace=simulate(rows,timeout,limit)
        final=result
    except TimeoutError as exc:
        trace=exc.args[0];final="ERROR:TimeoutError"
    print("离线模拟传输（虚拟秒，不等待，不联网）")
    for i,a,b,state in trace:print(f"尝试{i}：{state}，虚拟区间 {a}–{b} 秒")
    print(f"实际尝试次数：{len(trace)}；虚拟总秒：{trace[-1][2]}")
    print("最终："+final)
    print("柱为各次虚拟耗时，小圆表示成功，其他状态见文字。")
    print("LINE 20 20 460 20")
    scale=max(1,trace[-1][2])
    for i,a,b,state in trace:
        x=30+400*a//scale;y=35+58*(i-1);end=30+400*b//scale
        if a==b:print(f"DOT {x} {y+12} 4")
        else:print(f"POLYGON {x},{y} {end},{y} {end},{y+24} {x},{y+24}")
        if state=="成功":print(f"DOT {end} {y+12} 8")

experiment(text,timeout,limit)`
export const p3U3L03Reference=source
const wrongTimeout=source.replace('state="超时" if r["耗时"]>timeout else r["状态"]','state=r["状态"]')
const wrongLimit=source.replace('enumerate(rows[:limit],1)','enumerate(rows,1)')
export const p3U3L03PracticeStarter=source.replace('end=30+400*b//scale','end=x+25  # TODO: 使用虚拟结束时刻')
const err='模拟输入错误：1至5次尝试，耗时0至30整数秒，超时1至10，次数1至5。'
function oracle(input:UnitInputs){
 const timeout=input.timeout as number,limit=input.limit as number
 let data:unknown;try{data=JSON.parse(input.text as string)}catch{return err}
 if(timeout<1||timeout>10||limit<1||limit>5||!Array.isArray(data)||data.length<1||data.length>5)return err
 const rows:{duration:number,state:string,data?:string}[]=[]
 for(const a of data){
  if(!a||typeof a!=='object'||Array.isArray(a))return err
  const r=a as Record<string,unknown>,duration=r['耗时'],state=r['状态']
  if(typeof duration!=='number'||!Number.isInteger(duration)||duration<0||duration>30||typeof state!=='string'||!['成功','超时','错误'].includes(state)||(state==='成功'&&typeof r['数据']!=='string'))return err
  rows.push({duration,state,data:r['数据'] as string|undefined})
 }
 let elapsed=0,final='ERROR:TimeoutError';const trace:{i:number,a:number,b:number,state:string}[]=[]
 for(let j=0;j<Math.min(rows.length,limit);j++){
  const r=rows[j],a=elapsed,state=r.duration>timeout?'超时':r.state;elapsed+=Math.min(timeout,r.duration);trace.push({i:j+1,a,b:elapsed,state})
  if(state==='成功'){final=r.data!;break}
 }
 const lines=['离线模拟传输（虚拟秒，不等待，不联网）',...trace.map(x=>`尝试${x.i}：${x.state}，虚拟区间 ${x.a}–${x.b} 秒`),`实际尝试次数：${trace.length}；虚拟总秒：${elapsed}`,'最终：'+final,'柱为各次虚拟耗时，小圆表示成功，其他状态见文字。','LINE 20 20 460 20']
 const scale=Math.max(1,elapsed)
 for(const {i,a,b,state} of trace){const x=30+Math.floor(400*a/scale),end=30+Math.floor(400*b/scale),y=35+58*(i-1);lines.push(a===b?`DOT ${x} ${y+12} 4`:`POLYGON ${x},${y} ${end},${y} ${end},${y+24} ${x},${y+24}`);if(state==='成功')lines.push(`DOT ${end} ${y+12} 8`)}
 return lines.join('\n')
}
const attempt=(耗时:number,状态:string,数据?:string)=>({耗时,状态,...(数据===undefined?{}:{数据})})
const make=(rows:unknown[],timeout=3,limit=3):UnitInputs=>({text:JSON.stringify(rows),timeout,limit})
const a=attempt(5,'超时'),b=attempt(2,'成功','雨'),c=attempt(2,'错误'),late=attempt(7,'成功','晚到')
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U3L03Lesson:PythonUnitLesson={
 id:'P3-U3-L03',title:'处理网络超时',minutes:35,theme:'geometry',
 recap:'读取模拟响应后，我们还要处理设定的超时与错误。本课只使用虚构的尝试记录及虚拟时间，不访问真实网络，也不真实等待。',
 objectives:['解析模拟尝试列表，验证耗时、返回状态及成功数据。','设置超时时长和最大次数，过时即拒收成功，失败后有限重试，耗尽抛出TimeoutError。','用真实Python决策生成虚拟时间轴，比较失败、成功和停止条件。'],
 story:'虚构天气任务预设几次尝试结果。给每次设虚拟时限和最多尝试次数，避免无限重试。',
 concept:'每次模拟耗时超过超时时间，就算超时并最多计入设定虚拟时长，不能把晚到结果当作成功。错误或超时继续下一次，在次数上限内成功才返回，否则抛出TimeoutError。这里完全本地模拟，不代表真实网络速度或重试行为。',
 summary:'超时阈值与最大次数是两个不同约束，必须同时遵守。通过虚拟输入和真实逻辑验证边界，不向网络发送请求。',
 next:{id:'P3-U3-L04',title:'使用环境变量保管密钥'},
 fields:[{key:'text',label:'模拟尝试JSON（仅虚构数据）',kind:'text',initial:JSON.stringify([a,b])},{key:'timeout',label:'虚拟超时秒（1至10）',kind:'number',initial:'3'},{key:'limit',label:'最多尝试（1至5）',kind:'number',initial:'3'}],
 demo:{source,inputs:make([a,b])},
 gates:[
  {title:'晚到的成功也算超时',prompt:'错误版只看状态，没有比较耗时与时限。恢复超时判定，包含刚好时限和所有失败。',starter:wrongTimeout,hints:['耗时如果超过限制，不接受它的结果。','刚好等于时限仍允许成功。','state="超时" if r["耗时"]>timeout else r["状态"]。'],cases:cases([make([late,b]),make([late]),make([attempt(3,'成功','边界')]),make([a,b]),make([a,c]),make([b],0)])},
  {title:'最大尝试次数必须有上限',prompt:'错误版处理所有记录，超过上限仍继续。恢复切片，检查恰好上限成功与耗尽失败。',starter:wrongLimit,hints:['最大次数不是无限重试。','只读取尝试列表前limit项。','恢复 enumerate(rows[:limit],1)。'],cases:cases([make([a,b],3,1),make([a,c,b],3,2),make([a,c,b],3,3),make([b],3,1),make([c,c],3,1),make([],3,1)])}
 ],
 practice:{prompt:'给虚拟重试观察器取名，修复时间轴固定宽度。调节阈值、次数、晚到成功及零虚拟耗时，观察真实决策；全部失败时明确显示TimeoutError，不使用真实地址或联网。',starter:p3U3L03PracticeStarter}
}
