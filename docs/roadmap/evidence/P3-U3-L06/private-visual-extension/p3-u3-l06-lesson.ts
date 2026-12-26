import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Historical #339 safety-first simulated alert workflow. No actual requests,
// real endpoints, real secrets, or connection bridge. Fixed example path only.
const source=String.raw`import json,re

DUMMY={1:{"WEATHER_KEY":"example-only"},2:{"OTHER_KEY":"example-only"},3:{"WEATHER_KEY":""},4:None}

def policy(text,agent):
    groups={};key=None
    for line in text.replace("|","\n").splitlines():
        line=line.strip()
        if not line:key=None;continue
        a,sep,b=line.partition(":")
        if not sep:return None
        a=a.strip().lower();b=b.strip()
        if a=="user-agent" and b:
            key=b.lower();groups.setdefault(key,[])
        elif a in ("allow","disallow") and key is not None:
            if b and (not re.fullmatch(r"/[A-Za-z0-9/_-]*",b) or "//" in b):return None
            if b:groups[key].append((a,b))
        else:return None
    if not agent.strip():return None
    rules=groups.get(agent.lower(),groups.get("*",[]))
    matches=[(r,p) for r,p in rules if "/weather".startswith(p)]
    best=max(matches,key=lambda x:(len(x[1]),x[0]=="allow")) if matches else None
    return best is None or best[0]=="allow"

def weather(text,date):
    try:data=json.loads(text)
    except ValueError:return None
    if not isinstance(data,dict) or not isinstance(data.get("天气"),list):return None
    records=data["天气"]
    if not 1<=len(records)<=6:return None
    seen=set();selected=None
    for r in records:
        if not isinstance(r,dict) or not isinstance(r.get("日期"),str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}",r["日期"]) or r["日期"] in seen or type(r.get("温度")) is not int or not -50<=r["温度"]<=60 or r.get("状况") not in ("晴","雨","阴","雪","多云"):return None
        seen.add(r["日期"])
        if r["日期"]==date:selected=r
    return selected

def alert(text,date,rules,agent,scenario):
    allowed=policy(rules,agent.strip())
    if allowed is None:return "模拟规则输入错误。",0
    if not allowed:return "禁止访问：请遵守网站访问规则",0
    dummy=DUMMY.get(scenario)
    key=dummy.get("WEATHER_KEY") if isinstance(dummy,dict) else None
    if not isinstance(key,str) or not key:return "模拟配置缺失或无效。",1
    r=weather(text,date.strip())
    if r is None:return "模拟天气数据无效或找不到日期。",2
    t=r["温度"];condition=r["状况"];day=r["日期"]
    if "雨" in condition:return f"{day}：有雨，记得带伞",3
    if t>=30:return f"{day}：高温{t}度，注意防暑",3
    if t<=0:return f"{day}：低温{t}度，注意保暖",3
    return f"{day}：{condition}，{t}度，天气正常",3

def experiment(text,date,rules,agent,scenario):
    if scenario not in DUMMY:
        print("只选择固定虚构配置1至4。");return
    result,passed=alert(text,date,rules,agent,scenario)
    print("虚构天气提醒（离线模拟，不是实时天气）")
    print("检查顺序：本地规则→固定假配置→模拟JSON→提醒。")
    print(result)
    print(f"已通过步骤：{passed}/3；禁止时停止，不读取后续模拟数据。")
    for i in range(3):
        x=25+i*150
        print(f"POLYGON {x},100 {x+115},100 {x+115},205 {x},205")
        if i<passed:print(f"DOT {x+57} 75 9")
    print("LINE 140 150 175 150")
    print("LINE 290 150 325 150")
    if passed<3:print(f"DOT {82+150*passed} 228 12")

experiment(text,date,rules,agent,scenario)`
export const p3U3L06Reference=source
const wrongPolicy=source.replace('if not allowed:return "禁止访问：请遵守网站访问规则",0','if False:return "禁止访问：请遵守网站访问规则",0')
const wrongPriority=source.replace('    if "雨" in condition:return f"{day}：有雨，记得带伞",3\n    if t>=30:return f"{day}：高温{t}度，注意防暑",3','    if t>=30:return f"{day}：高温{t}度，注意防暑",3\n    if "雨" in condition:return f"{day}：有雨，记得带伞",3')
export const p3U3L06PracticeStarter=source.replace('if i<passed:print(f"DOT {x+57} 75 9")','pass  # TODO: 标记已实际通过步骤')
const validPath=(s:string)=>/^\/[A-Za-z0-9/_-]*$/.test(s)&&!s.includes('//')
function pol(text:string,agent:string):boolean|null{
 const groups=new Map<string,[string,string][]>();let key:string|null=null
 for(const raw of text.split('|')){
  const line=raw.trim();if(!line){key=null;continue}
  const i=line.indexOf(':');if(i<0)return null
  const a=line.slice(0,i).trim().toLowerCase(),b=line.slice(i+1).trim()
  if(a==='user-agent'&&b){key=b.toLowerCase();if(!groups.has(key))groups.set(key,[])}
  else if(['allow','disallow'].includes(a)&&key!==null){if(b&&!validPath(b))return null;if(b)groups.get(key)!.push([a,b])}
  else return null
 }
 if(!agent.trim())return null
 const matches=(groups.get(agent.toLowerCase())??groups.get('*')??[]).filter(([a,p])=>'/weather'.startsWith(p))
 let best:[string,string]|undefined
 for(const r of matches)if(!best||r[1].length>best[1].length||(r[1].length===best[1].length&&r[0]==='allow'))best=r
 return !best||best[0]==='allow'
}
function forecast(text:string,date:string){
 let data:unknown;try{data=JSON.parse(text)}catch{return null}
 if(!data||typeof data!=='object'||Array.isArray(data))return null
 const records=(data as Record<string,unknown>)['天气']
 if(!Array.isArray(records)||records.length<1||records.length>6)return null
 const seen=new Set<string>();let selected:{day:string,temp:number,condition:string}|null=null
 for(const r of records){
  if(!r||typeof r!=='object'||Array.isArray(r))return null
  const day=r['日期'],temp=r['温度'],condition=r['状况']
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||seen.has(day)||typeof temp!=='number'||!Number.isInteger(temp)||temp< -50||temp>60||!['晴','雨','阴','雪','多云'].includes(condition))return null
  seen.add(day);if(day===date)selected={day,temp,condition}
 }
 return selected
}
function oracle(input:UnitInputs){
 const scenario=input.scenario as number,agent=(input.agent as string).trim(),date=(input.date as string).trim()
 if(![1,2,3,4].includes(scenario))return '只选择固定虚构配置1至4。'
 const allowed=pol(input.rules as string,agent);let result:string,passed:number
 if(allowed===null){result='模拟规则输入错误。';passed=0}
 else if(!allowed){result='禁止访问：请遵守网站访问规则';passed=0}
 else if(scenario!==1){result='模拟配置缺失或无效。';passed=1}
 else{
  const r=forecast(input.text as string,date)
  if(!r){result='模拟天气数据无效或找不到日期。';passed=2}
  else{passed=3;result=r.condition.includes('雨')?`${r.day}：有雨，记得带伞`:r.temp>=30?`${r.day}：高温${r.temp}度，注意防暑`:r.temp<=0?`${r.day}：低温${r.temp}度，注意保暖`:`${r.day}：${r.condition}，${r.temp}度，天气正常`}
 }
 const lines=['虚构天气提醒（离线模拟，不是实时天气）','检查顺序：本地规则→固定假配置→模拟JSON→提醒。',result,`已通过步骤：${passed}/3；禁止时停止，不读取后续模拟数据。`]
 for(let i=0;i<3;i++){const x=25+150*i;lines.push(`POLYGON ${x},100 ${x+115},100 ${x+115},205 ${x},205`);if(i<passed)lines.push(`DOT ${x+57} 75 9`)}
 lines.push('LINE 140 150 175 150','LINE 290 150 325 150');if(passed<3)lines.push(`DOT ${82+150*passed} 228 12`)
 return lines.join('\n')
}
const w=(温度:number,状况:string)=>JSON.stringify({天气:[{日期:'2026-10-01',温度,状况}]})
const allow='User-agent: *|Disallow: /admin/',block='User-agent: *|Disallow: /weather'
const make=(text:string,rules=allow,scenario=1,date='2026-10-01',agent='*'):UnitInputs=>({text,date,rules,agent,scenario})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U3L06Lesson:PythonUnitLesson={
 id:'P3-U3-L06',title:'制作天气提醒助手',minutes:45,theme:'geometry',
 recap:'整合虚构HTTP/JSON、模拟配置和网站规则。旧稿在数据已就绪后生成提醒，本课保持这一边界：不实际请求、不使用真实密钥、不冒充实时信息。',
 objectives:['先检查本地模拟规则，禁止立即停止；再检查固定假配置，最后解析模拟天气JSON。','按旧教案顺序生成雨、高温、低温、正常提醒，缺数据需明确提示。','用实际流程图显示成功或在哪一步停止，并解释这不是真实天气服务。'],
 story:'虚构天气提醒工具只收到预制模拟数据。必须先通过规则和配置检查，才能用给定JSON生成一条提醒。',
 concept:'顺序是权限规则→配置有效性→数据有效性→提示，禁止时不读取后面的模拟数据。配置使用固定假值，不读取或显示真实密钥。雨提醒优先于温度，其后高温≥30、低温≤0、正常。模拟重试是上一层任务，本课不联网、不发送真实请求。',
 summary:'使用真实Python验证本地流程和安全停止条件，不把允许规则或模拟天气当成真实访问许可或实时服务。',
 next:{id:'P3-U3-PROJECT',title:'制作天气提醒助手（综合项目）'},
 fields:[{key:'text',label:'模拟天气JSON（仅虚构）',kind:'text',initial:w(20,'晴')},{key:'date',label:'示例日期',kind:'text',initial:'2026-10-01'},{key:'rules',label:'本地示例规则（竖线分行）',kind:'text',initial:allow},{key:'agent',label:'虚构分组',kind:'text',initial:'*'},{key:'scenario',label:'固定假配置号（1至4）',kind:'number',initial:'1'}],
 demo:{source,inputs:make(w(20,'晴'))},
 gates:[
  {title:'禁止时立即停止',prompt:'错误版忽略禁止规则。恢复本地规则判断，验证禁止优先于错误假配置及模拟数据错误；绝不产生真实请求。',starter:wrongPolicy,hints:['检查顺序第一步为规则。','禁止时不读取后续模拟配置和天气。','恢复 if not allowed:return 禁止文案,0。'],cases:cases([make(w(20,'晴'),block,1),make(w(20,'晴'),block,2),make('不是JSON',block,1),make(w(20,'晴')),make(w(20,'晴'),allow,2),make(w(20,'晴'),allow,1,'2026-10-09')])},
  {title:'雨提醒优先，温度其次',prompt:'错误版高温优先于雨，和旧任务提醒规则不一致。恢复雨优先顺序，验证高温雨、普通雨、高低温及正常。',starter:wrongPriority,hints:['条件顺序决定同时满足时的结果。','雨第一，其次高温、低温、正常。','将 if "雨" in condition 放在 t>=30 前。'],cases:cases([make(w(32,'雨')),make(w(30,'雨')),make(w(18,'雨')),make(w(32,'晴')),make(w(-5,'雪')),make(w(20,'晴'))])}
 ],
 practice:{prompt:'给虚构天气提醒助手取名，修复流程标记。用固定假配置和模拟JSON验证允许/禁止、缺配置、无天气、雨及高低温。说明任一安全检查失败应停止，不输入真实网址或真实密钥。',starter:p3U3L06PracticeStarter}
}
