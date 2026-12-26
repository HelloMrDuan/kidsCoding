import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Distinct project integrates the deterministic acquisition layer with L06's
// safety-first alert. All records are synthetic; no transport, real secrets or sleep.
const source=String.raw`import json,re

def local_rule(text):
    rules=[];group=False
    for line in text.replace("|","\n").splitlines():
        line=line.strip()
        if not line:group=False;continue
        a,sep,b=line.partition(":");a=a.strip().lower();b=b.strip()
        if not sep:return None
        if a=="user-agent" and b=="*":group=True
        elif group and a in ("allow","disallow"):
            if b and (not re.fullmatch(r"/[A-Za-z0-9/_-]*",b) or "//" in b):return None
            if b:rules.append((a,b))
        else:return None
    matches=[(a,b) for a,b in rules if "/weather".startswith(b)]
    best=max(matches,key=lambda x:(len(x[1]),x[0]=="allow")) if matches else None
    return best is None or best[0]=="allow"

def parse_attempts(text):
    try:rows=json.loads(text)
    except ValueError:return None
    if not isinstance(rows,list) or not 1<=len(rows)<=4:return None
    for r in rows:
        if not isinstance(r,dict) or type(r.get("耗时")) is not int or not 0<=r["耗时"]<=30 or r.get("状态") not in ("成功","超时","错误"):return None
        if r["状态"]=="成功":
            if type(r.get("温度")) is not int or not -50<=r["温度"]<=60 or r.get("状况") not in ("晴","雨","阴","雪","多云"):return None
    return rows

def get_weather(rows,timeout,cap):
    trace=[];elapsed=0
    for i,r in enumerate(rows[:cap],1):
        start=elapsed;elapsed+=min(r["耗时"],timeout)
        state="超时" if r["耗时"]>timeout else r["状态"]
        trace.append((i,start,elapsed,state))
        if state=="成功":return r,trace
    return None,trace

def experiment(rules,scenario,text,timeout,cap):
    print("离线天气提醒项目：固定虚构规则与数据，未联网。")
    if scenario not in (1,2,3) or not 1<=timeout<=10 or not 1<=cap<=4:
        print("限制输入无效。");return
    allowed=local_rule(rules)
    if allowed is None:print("虚构规则格式错误；停止。");return
    if not allowed:print("禁止：未执行任何模拟尝试。");return
    print("本地规则检查通过；不代表真实访问授权。")
    # Only an internal dummy config flag: never access real environment.
    if scenario!=1:print("假配置缺失或无效；未执行模拟尝试。");return
    print("固定假配置检查通过。")
    rows=parse_attempts(text)
    if rows is None:print("虚构尝试输入无效；停止。");return
    response,trace=get_weather(rows,timeout,cap)
    for i,a,b,state in trace:print(f"第{i}次：{state}；虚拟 {a}–{b} 秒")
    print(f"尝试次数：{len(trace)}；虚拟总秒：{trace[-1][2]}")
    if response is None:
        print("提醒未生成：模拟TimeoutError。")
    else:
        t=response["温度"];cond=response["状况"]
        if cond=="雨":msg="有雨，记得带伞"
        elif t>=30:msg=f"高温{t}度，注意防暑"
        elif t<=0:msg=f"低温{t}度，注意保暖"
        else:msg=f"{cond}，{t}度，天气正常"
        print("模拟提醒："+msg)
    print("虚拟耗时轴；小圆代表成功，不做真实等待。")
    print("LINE 20 20 460 20")
    scale=max(1,trace[-1][2])
    for i,a,b,state in trace:
        x=30+400*a//scale;y=40+65*(i-1);end=30+400*b//scale
        if a==b:print(f"DOT {x} {y+12} 4")
        else:print(f"POLYGON {x},{y} {end},{y} {end},{y+25} {x},{y+25}")
        if state=="成功":print(f"DOT {end} {y+12} 8")

experiment(rules,scenario,text,timeout,cap)`
export const p3U3ProjectReference=source
const wrongPolicy=source.replace('if not allowed:print("禁止：未执行任何模拟尝试。");return','if False:print("禁止：未执行任何模拟尝试。");return')
const wrongCap=source.replace('enumerate(rows[:cap],1)','enumerate(rows,1)')
export const p3U3ProjectPracticeStarter=source.replace('end=30+400*b//scale','end=x+25  # TODO: 使用真实虚拟时刻')
const valid=(s:string)=>/^\/[A-Za-z0-9/_-]*$/.test(s)&&!s.includes('//')
function policy(text:string):boolean|null{
 const rules:[string,string][]=[];let group=false
 for(const raw of text.split('|')){
  const line=raw.trim();if(!line){group=false;continue}
  const i=line.indexOf(':');if(i<0)return null;const a=line.slice(0,i).trim().toLowerCase(),b=line.slice(i+1).trim()
  if(a==='user-agent'&&b==='*')group=true
  else if(group&&['allow','disallow'].includes(a)){if(b&&!valid(b))return null;if(b)rules.push([a,b])}
  else return null
 }
 let best:[string,string]|undefined
 for(const r of rules.filter(([a,b])=>'/weather'.startsWith(b)))if(!best||r[1].length>best[1].length||(r[1].length===best[1].length&&r[0]==='allow'))best=r
 return !best||best[0]==='allow'
}
function oracle(input:UnitInputs){
 const scenario=input.scenario as number,timeout=input.timeout as number,cap=input.cap as number
 const lines=['离线天气提醒项目：固定虚构规则与数据，未联网。']
 if(![1,2,3].includes(scenario)||timeout<1||timeout>10||cap<1||cap>4)return [...lines,'限制输入无效。'].join('\n')
 const allowed=policy(input.rules as string)
 if(allowed===null)return [...lines,'虚构规则格式错误；停止。'].join('\n')
 if(!allowed)return [...lines,'禁止：未执行任何模拟尝试。'].join('\n')
 lines.push('本地规则检查通过；不代表真实访问授权。')
 if(scenario!==1)return [...lines,'假配置缺失或无效；未执行模拟尝试。'].join('\n')
 lines.push('固定假配置检查通过。')
 let data:unknown;try{data=JSON.parse(input.text as string)}catch{return [...lines,'虚构尝试输入无效；停止。'].join('\n')}
 if(!Array.isArray(data)||data.length<1||data.length>4)return [...lines,'虚构尝试输入无效；停止。'].join('\n')
 const rows:{duration:number,state:string,temp?:number,condition?:string}[]=[]
 for(const a of data){
  if(!a||typeof a!=='object'||Array.isArray(a))return [...lines,'虚构尝试输入无效；停止。'].join('\n')
  const r=a as Record<string,unknown>,duration=r['耗时'],state=r['状态'],temp=r['温度'],condition=r['状况']
  if(typeof duration!=='number'||!Number.isInteger(duration)||duration<0||duration>30||typeof state!=='string'||!['成功','超时','错误'].includes(state)||(state==='成功'&&(typeof temp!=='number'||!Number.isInteger(temp)||temp< -50||temp>60||typeof condition!=='string'||!['晴','雨','阴','雪','多云'].includes(condition))))return [...lines,'虚构尝试输入无效；停止。'].join('\n')
  rows.push({duration,state,temp:temp as number,condition:condition as string})
 }
 let elapsed=0,selected:typeof rows[number]|null=null;const trace:{i:number,a:number,b:number,state:string}[]=[]
 for(let i=0;i<Math.min(cap,rows.length);i++){
  const r=rows[i],a=elapsed,state=r.duration>timeout?'超时':r.state;elapsed+=Math.min(r.duration,timeout);trace.push({i:i+1,a,b:elapsed,state})
  if(state==='成功'){selected=r;break}
 }
 for(const x of trace)lines.push(`第${x.i}次：${x.state}；虚拟 ${x.a}–${x.b} 秒`)
 lines.push(`尝试次数：${trace.length}；虚拟总秒：${elapsed}`)
 if(!selected)lines.push('提醒未生成：模拟TimeoutError。')
 else{
  const t=selected.temp!,cond=selected.condition!
  lines.push('模拟提醒：'+(cond==='雨'?'有雨，记得带伞':t>=30?`高温${t}度，注意防暑`:t<=0?`低温${t}度，注意保暖`:`${cond}，${t}度，天气正常`))
 }
 lines.push('虚拟耗时轴；小圆代表成功，不做真实等待。','LINE 20 20 460 20')
 const scale=Math.max(1,elapsed);for(const {i,a,b,state} of trace){const x=30+Math.floor(400*a/scale),end=30+Math.floor(400*b/scale),y=40+65*(i-1);lines.push(a===b?`DOT ${x} ${y+12} 4`:`POLYGON ${x},${y} ${end},${y} ${end},${y+25} ${x},${y+25}`);if(state==='成功')lines.push(`DOT ${end} ${y+12} 8`)}
 return lines.join('\n')
}
const ok='User-agent: *|Disallow: /admin/',block='User-agent: *|Disallow: /weather'
const a={耗时:5,状态:'超时'},b={耗时:2,状态:'成功',温度:18,状况:'雨'},late={耗时:7,状态:'成功',温度:32,状况:'晴'}
const make=(rows:unknown[],rules=ok,scenario=1,timeout=3,cap=3):UnitInputs=>({rules,scenario,text:JSON.stringify(rows),timeout,cap})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U3ProjectLesson:PythonUnitLesson={
 id:'P3-U3-PROJECT',title:'制作天气提醒助手',minutes:45,theme:'geometry',
 recap:'综合项目与L06数据已经就绪的提醒不同：加入L03离线虚拟获取流程，并先遵守模拟规则与固定假配置。',
 objectives:['自己设计虚构尝试数据，拆分模拟规则、配置、获取与提醒。','先安全停止检查，再有限虚拟重试，过时拒绝，失败不生成天气。','对比虚拟时轴及结果，保留正常和异常、自定义边界和同伴试验。'],
 story:'不访问真实天气接口。在受控实验里给虚构任务预设传输结果，模拟成功、超时和错误，验证限制条件和提醒。',
 concept:'先判断本地虚构规则和固定假配置，失败时零尝试。只用合成记录虚拟获得天气数据，耗时超过时限拒收，最多cap次，失败停止。成功后仅显示虚构天气提示。整个作品不读取真实环境变量、不真实等待、不联网，不能作为实时提醒服务。',
 summary:'安全停止、确定性虚拟重试和真实Python判断是三个不同层次。验证的是本地程序行为，不是假装联网。',
 next:{id:'P3-U4-L01',title:'每周任务清单'},
 fields:[{key:'rules',label:'虚构本地规则（仅星号组，竖线分行）',kind:'text',initial:ok},{key:'scenario',label:'固定假配置号1至3',kind:'number',initial:'1'},{key:'text',label:'模拟尝试JSON（虚构数据）',kind:'text',initial:JSON.stringify([a,b])},{key:'timeout',label:'虚拟超时秒1至10',kind:'number',initial:'3'},{key:'cap',label:'模拟最大次数1至4',kind:'number',initial:'3'}],
 demo:{source,inputs:make([a,b])},
 gates:[
  {title:'虚构规则禁止时零尝试',prompt:'错误版忽略禁止规则。恢复本地检查，确认先停止且不读后续配置或模拟传输数据。',starter:wrongPolicy,hints:['先判断本地规则。','禁止时应返回停止，不进入模拟获取。','恢复 if not allowed:...;return。'],cases:cases([make([a,b],block),make([a,b],block,2),make([b],block,1),make([a,b]),make([b],ok,2),make([b],'bad')])},
  {title:'虚拟重试次数有限',prompt:'错误版遍历全部记录，超出最大次数仍生成提醒。恢复限制，测试晚到成功和恰好上限。',starter:wrongCap,hints:['先检查安全前置。','次数限制cap，超过不尝试。','恢复 enumerate(rows[:cap],1)。'],cases:cases([make([a,b],ok,1,3,1),make([late,b],ok,1,3,1),make([a,b],ok,1,3,2),make([b],ok,1,3,1),make([late],ok,1,3,1),make([b],ok,1,0,1)])}
 ],
 practice:{prompt:'给虚拟提醒项目取名，修复固定时间轴。设计安全禁止、失效假配置、晚到成功、次数耗尽、雨与高温的虚构场景，说明哪一步停止，记录前后修改及同伴验证。禁止输入真实密钥、真实网址或真实个人数据。',starter:p3U3ProjectPracticeStarter}
}
