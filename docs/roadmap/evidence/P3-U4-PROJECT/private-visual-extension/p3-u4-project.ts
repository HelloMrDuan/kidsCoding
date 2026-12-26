import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Independent capstone: synthetic task, unread mail and virtual reminders
// into real temporary CSV/JSON summary. No mailbox/calendar/notification I/O.
const source=String.raw`import json,csv,io,re,tempfile
from pathlib import Path

DAYS=("周一","周二","周三","周四","周五","周六","周日")

def minutes(v):
    if not isinstance(v,str) or not re.fullmatch(r"[0-9]{2}:[0-9]{2}",v):return None
    h,m=map(int,v.split(":"))
    return h*60+m if h<24 and m<60 else None

def read(tasks,mail,reminders,day,keyword,now):
    current=minutes(now)
    if day not in DAYS or not keyword or current is None:return None
    try:ts=json.loads(tasks);ms=json.loads(mail);rs=json.loads(reminders)
    except ValueError:return None
    if any(not isinstance(x,list) or len(x)>6 for x in (ts,ms,rs)):return None
    for r in ts:
        if not isinstance(r,dict) or not isinstance(r.get("任务"),str) or not r["任务"].strip() or r.get("星期") not in DAYS or type(r.get("完成")) is not bool:return None
    for r in ms:
        if not isinstance(r,dict) or not isinstance(r.get("发件人"),str) or not r["发件人"].strip() or not isinstance(r.get("主题"),str) or not r["主题"].strip() or type(r.get("已读")) is not bool:return None
    for r in rs:
        if not isinstance(r,dict) or minutes(r.get("时间")) is None or not isinstance(r.get("内容"),str) or not r["内容"].strip():return None
    return ts,ms,rs,current

def summarize(ts,ms,rs,current,day,keyword):
    chosen=[r for r in ts if r["星期"]==day]
    unread=[r for r in ms if keyword in r["主题"] and not r["已读"]]
    due=[r for r in rs if minutes(r["时间"])<=current]
    counts={"任务":len(chosen),"完成":sum(r["完成"] for r in chosen),"到期":len(due),"未读":len(unread)}
    return chosen,unread,due,counts

def roundtrip(counts):
    with tempfile.TemporaryDirectory(prefix="kc-efficiency-") as folder:
        j=Path(folder)/"summary.json";c=Path(folder)/"summary.csv"
        with j.open("w",encoding="utf-8") as f:json.dump(counts,f,ensure_ascii=False)
        with c.open("w",encoding="utf-8",newline="") as f:
            writer=csv.writer(f);writer.writerow(["项目","数量"]);writer.writerows(counts.items())
        with j.open("r",encoding="utf-8") as f:json_data=json.load(f)
        with c.open("r",encoding="utf-8",newline="") as f:csv_data={r["项目"]:int(r["数量"]) for r in csv.DictReader(f)}
        return counts==json_data==csv_data

def experiment(tasks,mail,reminders,day,keyword,now):
    day=day.strip();keyword=keyword.strip();now=now.strip()
    parsed=read(tasks,mail,reminders,day,keyword,now)
    if parsed is None:
        print("虚构工具输入错误：校验三个列表、星期、关键词与虚拟HH:MM。");return
    ts,ms,rs,current=parsed
    chosen,unread,due,counts=summarize(ts,ms,rs,current,day,keyword)
    print("虚构效率项目（无实际邮箱、日历或通知）")
    print("当天任务："+("、".join(("已完成：" if r["完成"] else "未完成：")+r["任务"] for r in chosen) if chosen else "本日无任务"))
    print("匹配未读："+("、".join(r["主题"] for r in unread) if unread else "无"))
    print("虚拟到期："+("、".join(r["时间"]+" "+r["内容"] for r in due) if due else "无"))
    print("汇总："+ "；".join(k+"="+str(v) for k,v in counts.items()))
    if not roundtrip(counts):
        print("临时报告回读失败。");return
    print("真实临时CSV与JSON汇总回读一致，临时目录已清理。")
    print("四柱依次为任务、完成、到期、匹配未读。")
    print("LINE 20 280 460 280")
    peak=max(1,max(counts.values()))
    for i,n in enumerate(counts.values()):
        x=45+i*105;y=280-200*n//peak
        if n:print(f"POLYGON {x},280 {x},{y} {x+65},{y} {x+65},280")
        else:print(f"DOT {x+32} 280 4")

experiment(tasks,mail,reminders,day,keyword,now)`
export const p3U4ProjectReference=source
const wrongUnread=source.replace('keyword in r["主题"] and not r["已读"]','keyword in r["主题"]')
const wrongDue=source.replace('minutes(r["时间"])<=current','minutes(r["时间"])<current')
export const p3U4ProjectPracticeStarter=source.replace('y=280-200*n//peak','y=200  # TODO: 依据真实汇总')
const days=['周一','周二','周三','周四','周五','周六','周日']
const err='虚构工具输入错误：校验三个列表、星期、关键词与虚拟HH:MM。'
function mins(v:unknown):number|null{if(typeof v!=='string'||!/^\d{2}:\d{2}$/.test(v))return null;const [h,m]=v.split(':').map(Number);return h<24&&m<60?h*60+m:null}
function nonempty(v:unknown):v is string{return typeof v==='string'&&!!v.trim()}
function oracle(input:UnitInputs){
 const day=(input.day as string).trim(),keyword=(input.keyword as string).trim(),current=mins((input.now as string).trim())
 let ts:unknown,ms:unknown,rs:unknown;try{ts=JSON.parse(input.tasks as string);ms=JSON.parse(input.mail as string);rs=JSON.parse(input.reminders as string)}catch{return err}
 if(!days.includes(day)||!keyword||current===null||!Array.isArray(ts)||!Array.isArray(ms)||!Array.isArray(rs)||[ts,ms,rs].some(x=>x.length>6))return err
 for(const r of ts)if(!r||typeof r!=='object'||Array.isArray(r)||!nonempty(r['任务'])||!days.includes(r['星期'])||typeof r['完成']!=='boolean')return err
 for(const r of ms)if(!r||typeof r!=='object'||Array.isArray(r)||!nonempty(r['发件人'])||!nonempty(r['主题'])||typeof r['已读']!=='boolean')return err
 for(const r of rs)if(!r||typeof r!=='object'||Array.isArray(r)||mins(r['时间'])===null||!nonempty(r['内容']))return err
 const chosen=ts.filter(r=>r['星期']===day),unread=ms.filter(r=>r['主题'].includes(keyword)&&!r['已读']),due=rs.filter(r=>mins(r['时间'])!<=current)
 const counts=[chosen.length,chosen.filter(r=>r['完成']).length,due.length,unread.length]
 const lines=['虚构效率项目（无实际邮箱、日历或通知）','当天任务：'+(chosen.length?chosen.map(r=>(r['完成']?'已完成：':'未完成：')+r['任务']).join('、'):'本日无任务'),'匹配未读：'+(unread.length?unread.map(r=>r['主题']).join('、'):'无'),'虚拟到期：'+(due.length?due.map(r=>r['时间']+' '+r['内容']).join('、'):'无'),`汇总：任务=${counts[0]}；完成=${counts[1]}；到期=${counts[2]}；未读=${counts[3]}`,'真实临时CSV与JSON汇总回读一致，临时目录已清理。','四柱依次为任务、完成、到期、匹配未读。','LINE 20 280 460 280']
 const peak=Math.max(1,...counts);counts.forEach((n,i)=>{const x=45+i*105,y=280-Math.floor(200*n/peak);lines.push(n?`POLYGON ${x},280 ${x},${y} ${x+65},${y} ${x+65},280`:`DOT ${x+32} 280 4`)})
 return lines.join('\n')
}
const task=(任务:string,星期:string,完成:boolean)=>({任务,星期,完成}),mail=(发件人:string,主题:string,已读:boolean)=>({发件人,主题,已读}),rem=(时间:string,内容:string)=>({时间,内容})
const ts=[task('示例作业','周一',false),task('示例阅读','周一',true),task('示例运动','周二',false)]
const ms=[mail('虚构A','作业提醒',false),mail('虚构B','作业反馈',true),mail('虚构C','课程通知',false)]
const rs=[rem('08:00','示例阅读'),rem('09:30','示例运动'),rem('10:00','示例休息')]
const make=(tasks:unknown[]=ts,mail:unknown[]=ms,reminders:unknown[]=rs,day='周一',keyword='作业',now='09:30'):UnitInputs=>({tasks:JSON.stringify(tasks),mail:JSON.stringify(mail),reminders:JSON.stringify(reminders),day,keyword,now})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U4ProjectLesson:PythonUnitLesson={
 id:'P3-U4-PROJECT',title:'个人效率工具套件',minutes:45,theme:'geometry',
 recap:'独立项目延伸L06任务+提醒报告，增加虚构邮件未读筛选和实际临时CSV/JSON汇总回读。',
 objectives:['拆分虚构任务、模拟邮件和虚拟提醒，校验三份数据。','组合精确筛选结果，真实汇总计数与两种临时文件回读一致。','实际图形和正常、失败、边界测试，保存个人设计与同伴验证记录。'],
 story:'虚构小组的周一报告整合任务、模拟通知与假设现在已到期提醒，用同一份真实汇总生成两个临时文件。',
 concept:'每类数据先独立校验，再选择。任务按星期，未读模拟邮件同时满足关键词和未读，到期模拟提醒≤输入时间。用固定临时目录写出JSON和CSV汇总、独立回读比较后自动清理，不访问任何真实账号或个人资料。',
 summary:'工具套件把多个实际本地算法组合起来，真实数据校验与文件回读证明结果一致；不能把它当个人邮箱、日历或实际提醒系统。',
 next:{id:'C0-U1-L01',title:'第一个Hello程序'},
 fields:[{key:'tasks',label:'虚构任务JSON',kind:'text',initial:JSON.stringify(ts)},{key:'mail',label:'虚构邮件JSON',kind:'text',initial:JSON.stringify(ms)},{key:'reminders',label:'虚构提醒JSON',kind:'text',initial:JSON.stringify(rs)},{key:'day',label:'星期',kind:'text',initial:'周一'},{key:'keyword',label:'主题关键词',kind:'text',initial:'作业'},{key:'now',label:'虚拟现在HH:MM',kind:'text',initial:'09:30'}],
 demo:{source,inputs:make()},
 gates:[
  {title:'匹配主题并且未读',prompt:'错误版只检查关键词，已读通知被计入未读。恢复两条件，验证置空或不同关键词。',starter:wrongUnread,hints:['匹配主题只是第一个条件。','未读需要 not r["已读"]。','恢复 keyword in r["主题"] and not r["已读"]。'],cases:cases([make(),make(ts,[mail('虚构','作业',true)],rs),make(ts,ms,rs,'周一','课程'),make(ts,[],rs),make([],ms,[]),make(ts,ms,rs,'周一','')])},
  {title:'恰好到期也进入汇总',prompt:'错误程序遗漏与虚拟现在相等的提醒。恢复小于等于，测不同时间和空数据。',starter:wrongDue,hints:['到期包括恰好时刻。','转换成分钟再比较。','恢复 minutes(r["时间"])<=current。'],cases:cases([make(),make(ts,ms,rs,'周一','作业','08:00'),make(ts,ms,rs,'周一','作业','07:00'),make(ts,ms,rs,'周一','作业','23:59'),make([],[],[]),make(ts,ms,rs,'周一','作业','25:00')])}
 ],
 practice:{prompt:'给自己的虚构效率项目取名，修复汇总图。设计三类合成输入、测试星期/关键词/虚拟时间以及空列表和非法字段，核对两种临时文件回读；邀请同伴以虚构数据试用，记录前后修改。禁止输入真实任务、邮件或日历。',starter:p3U4ProjectPracticeStarter}
}
