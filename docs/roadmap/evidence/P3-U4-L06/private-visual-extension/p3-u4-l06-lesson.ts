import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Historical #358 task + virtual due reminder report. Pure local synthetic
// data; no actual reminders, calendar, mail, filesystem or real clock.
const source=String.raw`import json,re
from fractions import Fraction
DAYS=("周一","周二","周三","周四","周五","周六","周日")

def minutes(value):
    if not isinstance(value,str) or not re.fullmatch(r"[0-9]{2}:[0-9]{2}",value):return None
    h,m=map(int,value.split(":"))
    return h*60+m if h<24 and m<60 else None

def read(tasks,day,reminders,now):
    current=minutes(now)
    if day not in DAYS or current is None:return None,None,None
    try:ts=json.loads(tasks);rs=json.loads(reminders)
    except ValueError:return None,None,None
    if not isinstance(ts,list) or not isinstance(rs,list) or len(ts)>6 or len(rs)>6:return None,None,None
    for r in ts:
        if not isinstance(r,dict) or not isinstance(r.get("任务"),str) or not r["任务"].strip() or r.get("星期") not in DAYS or type(r.get("完成")) is not bool:return None,None,None
    for r in rs:
        if not isinstance(r,dict) or minutes(r.get("时间")) is None or not isinstance(r.get("内容"),str) or not r["内容"].strip():return None,None,None
    return ts,rs,current

def select_tasks(tasks,day):
    return [r for r in tasks if r["星期"]==day]

def due_flags(reminders,current):
    return [minutes(r["时间"])<=current for r in reminders]

def draw(tasks,reminders,flags,current):
    for i,r in enumerate(tasks):
        x=35+70*i
        print(f"POLYGON {x},45 {x+55},45 {x+55},105 {x},105")
        if r["完成"]:print(f"DOT {x+27} 25 10")
    x=lambda m:40+round(Fraction(400*m,1439))
    print(f"LINE {x(current)} 130 {x(current)} 345")
    for i,(r,flag) in enumerate(zip(reminders,flags)):
        y=145+35*i
        print(f"LINE 40 {y} 440 {y}")
        print(f"DOT {x(minutes(r['时间']))} {y} {10 if flag else 5}")

def experiment(tasks,day,reminders,now):
    day=day.strip();now=now.strip()
    ts,rs,current=read(tasks,day,reminders,now)
    if ts is None:
        print("虚构工具输入错误：校验星期、HH:MM、任务及提醒结构，每类最多6条。");return
    chosen=select_tasks(ts,day);flags=due_flags(rs,current)
    due=[r for r,flag in zip(rs,flags) if flag]
    print("虚构个人效率报告（不读取日历，不发送通知）")
    print("任务：")
    if not chosen:print("本日无任务")
    for r in chosen:print(("已完成：" if r["完成"] else "未完成：")+r["任务"])
    print("提醒：")
    if not due:print("暂无提醒")
    for r in due:print(r["时间"]+" "+r["内容"])
    print(f"汇总：今日任务：{len(chosen)} 项，已完成 {sum(r['完成'] for r in chosen)} 项；到期提醒：{len(due)} 条")
    print("上方为当天任务及完成标记，下方为全部虚构提醒的时间位置，到期用大圆。")
    draw(chosen,rs,flags,current)

experiment(tasks,day,reminders,now)`
export const p3U4L06Reference=source
const wrongDone=source.replace('if r["星期"]==day]','if r["星期"]==day and not r["完成"]]')
const wrongEqual=source.replace('minutes(r["时间"])<=current','minutes(r["时间"])<current')
export const p3U4L06PracticeStarter=source.replace('    draw(chosen,rs,flags,current)','    pass  # TODO: 绘制实际任务与时间图')
const days=['周一','周二','周三','周四','周五','周六','周日']
const err='虚构工具输入错误：校验星期、HH:MM、任务及提醒结构，每类最多6条。'
function mins(v:unknown):number|null{if(typeof v!=='string'||!/^\d{2}:\d{2}$/.test(v))return null;const [h,m]=v.split(':').map(Number);return h<24&&m<60?h*60+m:null}
function rnd(a:number,b:number){const q=Math.floor(a/b),r=a%b;return q+(2*r>b||(2*r===b&&q%2===1)?1:0)}
function oracle(input:UnitInputs){
 const day=(input.day as string).trim(),now=(input.now as string).trim(),current=mins(now)
 let ts:unknown,rs:unknown;try{ts=JSON.parse(input.tasks as string);rs=JSON.parse(input.reminders as string)}catch{return err}
 if(!days.includes(day)||current===null||!Array.isArray(ts)||!Array.isArray(rs)||ts.length>6||rs.length>6)return err
 const tasks:{name:string,day:string,done:boolean}[]=[],reminders:{time:string,content:string,m:number}[]=[]
 for(const r of ts){if(!r||typeof r!=='object'||Array.isArray(r)||typeof r['任务']!=='string'||!r['任务'].trim()||!days.includes(r['星期'])||typeof r['完成']!=='boolean')return err;tasks.push({name:r['任务'],day:r['星期'],done:r['完成']})}
 for(const r of rs){if(!r||typeof r!=='object'||Array.isArray(r)||mins(r['时间'])===null||typeof r['内容']!=='string'||!r['内容'].trim())return err;reminders.push({time:r['时间'],content:r['内容'],m:mins(r['时间'])!})}
 const chosen=tasks.filter(r=>r.day===day),due=reminders.filter(r=>r.m<=current)
 const lines=['虚构个人效率报告（不读取日历，不发送通知）','任务：',...(chosen.length?chosen.map(r=>(r.done?'已完成：':'未完成：')+r.name):['本日无任务']),'提醒：',...(due.length?due.map(r=>r.time+' '+r.content):['暂无提醒']),`汇总：今日任务：${chosen.length} 项，已完成 ${chosen.filter(r=>r.done).length} 项；到期提醒：${due.length} 条`,'上方为当天任务及完成标记，下方为全部虚构提醒的时间位置，到期用大圆。']
 chosen.forEach((r,i)=>{const x=35+70*i;lines.push(`POLYGON ${x},45 ${x+55},45 ${x+55},105 ${x},105`);if(r.done)lines.push(`DOT ${x+27} 25 10`)})
 const x=(m:number)=>40+rnd(400*m,1439);lines.push(`LINE ${x(current)} 130 ${x(current)} 345`)
 reminders.forEach((r,i)=>{const y=145+35*i;lines.push(`LINE 40 ${y} 440 ${y}`,`DOT ${x(r.m)} ${y} ${r.m<=current?10:5}`)})
 return lines.join('\n')
}
const task=(任务:string,星期:string,完成:boolean)=>({任务,星期,完成}),r=(时间:string,内容:string)=>({时间,内容})
const a=task('数学作业','周一',false),b=task('读英语','周一',true),c=task('跑步','周二',false),ra=r('08:00','背单词'),rb=r('09:30','练琴'),rc=r('10:00','喝水')
const make=(tasks:unknown[],day:string,reminders:unknown[],now:string):UnitInputs=>({tasks:JSON.stringify(tasks),day,reminders:JSON.stringify(reminders),now})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U4L06Lesson:PythonUnitLesson={
 id:'P3-U4-L06',title:'个人效率工具套件',minutes:45,theme:'geometry',
 recap:'旧稿整合任务清单与虚拟提醒两个模块，形成固定顺序汇总。邮件、转换、日志保留各独立课，本课不声称把所有工具合进一个函数。',
 objectives:['对两份虚构JSON分别校验任务和提醒，按指定星期及虚拟时刻筛选。','正确计入已完成任务、未完成任务和到期提醒（含等于）。','用实际任务图和虚拟时间图检查汇总，解释模拟报告与个人真实工具的区别。'],
 story:'一份虚构任务列表和模拟提醒列表，生成一个简单的一日效率报告展示实际数量。',
 concept:'模块化验证两份输入，先筛选当天任务（无论完成状态），再按分钟计算到期提醒。不真实安排、读取或发送通知；保留数据原顺序与完整汇总。',
 summary:'个人效率工具的第一版连接任务和虚拟提醒。每个模块的真实Python结果在同一报告中验证，不访问实际账号。',
 next:{id:'P3-U4-PROJECT',title:'个人效率工具套件（综合项目）'},
 fields:[{key:'tasks',label:'虚构任务JSON（不含个人安排）',kind:'text',initial:JSON.stringify([a,b,c])},{key:'day',label:'星期',kind:'text',initial:'周一'},{key:'reminders',label:'虚构提醒JSON',kind:'text',initial:JSON.stringify([ra,rb,rc])},{key:'now',label:'虚拟现在 HH:MM',kind:'text',initial:'09:30'}],
 demo:{source,inputs:make([a,b,c],'周一',[ra,rb,rc],'09:30')},
 gates:[
  {title:'已完成也属于当天任务',prompt:'错误版筛选时删除已完成任务，导致报告统计错误。恢复当天所有状态，验证不同星期。',starter:wrongDone,hints:['当天任务包含已完成与未完成两种。','筛选条件只有星期。','恢复 if r["星期"]==day，另外统计完成数。'],cases:cases([make([a,b,c],'周一',[ra,rb],'09:30'),make([b],'周一',[ra],'08:00'),make([a],'周三',[ra],'07:00'),make([c],'周二',[ra],'09:30'),make([a],'周八',[ra],'09:30'),make([],'周一',[],'09:30')])},
  {title:'恰好到时的虚拟提醒也应包含',prompt:'错误版遗漏等于虚拟现在的提醒。恢复小于等于，核对当时和未来，并验证非法时间。',starter:wrongEqual,hints:['到期包含等于现在。','先转换成分钟再比较。','恢复 minutes(r["时间"])<=current。'],cases:cases([make([a,b],'周一',[ra,rb,rc],'09:30'),make([a],'周一',[ra],'08:00'),make([a],'周一',[ra],'07:00'),make([a],'周一',[ra],'25:00'),make([a],'周一',[r('08:60','假值')],'09:30'),make([],'周日',[r('00:00','假值')],'00:00')])}
 ],
 practice:{prompt:'给虚构个人效率报告取名，修复图形。自选虚构任务与提醒、星期与模拟现在，测试完成数、到期数、空输入、非法字段。说明模块化设计与真实个人工具的区别。',starter:p3U4L06PracticeStarter}
}
