import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Historical #355: simulated clock only, no sleep, no real notifications,
// reminders, calendar, or account actions.
const source=String.raw`import json,re
from fractions import Fraction

def minutes(value):
    if not isinstance(value,str) or not re.fullmatch(r"[0-9]{2}:[0-9]{2}",value):return None
    h,m=map(int,value.split(":"))
    if h>23 or m>59:return None
    return h*60+m

def read_reminders(text,now):
    current=minutes(now)
    if current is None:return None,None
    try:rows=json.loads(text)
    except ValueError:return None,None
    if not isinstance(rows,list) or len(rows)>6:return None,None
    for r in rows:
        if not isinstance(r,dict) or minutes(r.get("时间")) is None or not isinstance(r.get("内容"),str) or not r["内容"].strip():return None,None
    return rows,current

def due_flags(rows,current):
    return [minutes(r["时间"])<=current for r in rows]

def experiment(text,now):
    rows,current=read_reminders(text,now.strip())
    if rows is None:
        print("模拟提醒输入错误：时间为HH:MM，内容非空，最多6条。");return
    flags=due_flags(rows,current)
    print("虚拟时钟模拟（不等待、不发送通知、不读日历）")
    print("旧提醒结果：")
    due=[r["时间"]+" "+r["内容"] for r,flag in zip(rows,flags) if flag]
    print("\n".join(due) if due else "暂无提醒")
    print(f"虚拟现在：{now.strip()}；到期{len(due)}条；未到期{len(rows)-len(due)}条")
    print("横轴是当天分钟数，竖线为给定现在，大圆表示到期。")
    x=lambda m:40+round(Fraction(400*m,1439))
    print(f"LINE {x(current)} 20 {x(current)} 340")
    for i,(r,flag) in enumerate(zip(rows,flags)):
        y=40+i*52
        print(f"LINE 40 {y} 440 {y}")
        print(f"DOT {x(minutes(r['时间']))} {y} {12 if flag else 6}")

experiment(text,now)`
export const p3U4L05Reference=source
const wrongEqual=source.replace('minutes(r["时间"])<=current','minutes(r["时间"])<current')
const wrongDirection=source.replace('minutes(r["时间"])<=current','minutes(r["时间"])>=current')
export const p3U4L05PracticeStarter=source.replace('print(f"DOT {x(minutes(r[\'时间\']))} {y} {12 if flag else 6}")','print(f"DOT {x(minutes(r[\'时间\']))} {y} 6")  # TODO: 标出到期')
function mins(v:unknown):number|null{
 if(typeof v!=='string'||!/^\d{2}:\d{2}$/.test(v))return null
 const [h,m]=v.split(':').map(Number);return h<24&&m<60?60*h+m:null
}
function rnd(a:number,b:number){const q=Math.floor(a/b),r=a%b;return q+(2*r>b||(2*r===b&&q%2===1)?1:0)}
const err='模拟提醒输入错误：时间为HH:MM，内容非空，最多6条。'
function oracle(input:UnitInputs){
 let data:unknown;try{data=JSON.parse(input.text as string)}catch{return err}
 const now=(input.now as string).trim(),current=mins(now)
 if(current===null||!Array.isArray(data)||data.length>6)return err
 const rows:{time:string,content:string,m:number}[]=[]
 for(const r of data){
  if(!r||typeof r!=='object'||Array.isArray(r)||mins(r['时间'])===null||typeof r['内容']!=='string'||!r['内容'].trim())return err
  rows.push({time:r['时间'],content:r['内容'],m:mins(r['时间'])!})
 }
 const due=rows.filter(r=>r.m<=current),x=(m:number)=>40+rnd(400*m,1439)
 const lines=['虚拟时钟模拟（不等待、不发送通知、不读日历）','旧提醒结果：',...(due.length?due.map(r=>r.time+' '+r.content):['暂无提醒']),`虚拟现在：${now}；到期${due.length}条；未到期${rows.length-due.length}条`,'横轴是当天分钟数，竖线为给定现在，大圆表示到期。',`LINE ${x(current)} 20 ${x(current)} 340`]
 rows.forEach((r,i)=>{const y=40+52*i;lines.push(`LINE 40 ${y} 440 ${y}`,`DOT ${x(r.m)} ${y} ${r.m<=current?12:6}`)})
 return lines.join('\n')
}
const r=(时间:string,内容:string)=>({时间,内容})
const a=r('08:00','背单词'),b=r('09:30','练琴'),c=r('10:00','喝水')
const make=(rows:unknown[],now='09:30'):UnitInputs=>({text:JSON.stringify(rows),now})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U4L05Lesson:PythonUnitLesson={
 id:'P3-U4-L05',title:'模拟定时提醒',minutes:35,theme:'geometry',
 recap:'日志关注曾发生的事件，本课观察哪些虚构提醒到了给定的时间。时间由输入提供，不读当前真实时钟，也不发送或安排提醒。',
 objectives:['严格校验24小时制HH:MM，转换成当天分钟数。','用小于等于比较到期，恰好时刻也算到期，保留原顺序。','实际绘制虚拟时钟和提醒点，比较未来、到期和错误边界。'],
 story:'给定虚构的一天任务和假设现在时间，程序在本地计算哪些提醒已经到期。',
 concept:'小时×60+分钟是当天分钟数。到期条件是提醒分钟≤虚拟现在分钟，等于时刻也到期。日期跨天是另一个问题，本课只处理一日示例。不采用系统当前时间，也不安排真实定时通知。',
 summary:'清楚区分模拟判断与真实通知。用明确输入时间和边界验证，而非等待或访问个人日历。',
 next:{id:'P3-U4-L06',title:'个人效率工具套件'},
 fields:[{key:'text',label:'虚构提醒JSON（不含真实安排）',kind:'text',initial:JSON.stringify([a,b,c])},{key:'now',label:'虚拟现在 HH:MM',kind:'text',initial:'09:30'}],
 demo:{source,inputs:make([a,b,c])},
 gates:[
  {title:'恰好时刻也到期',prompt:'错误版使用严格小于。恢复包含等于的比较，测试恰好、未来、午夜与非法输入。',starter:wrongEqual,hints:['到期指预设时刻已经到达。','包括与现在时间相等。','恢复 minutes(r["时间"])<=current。'],cases:cases([make([a,b,c]),make([a],'08:00'),make([r('00:00','虚构')],'00:00'),make([a],'07:00'),make([a],'25:00'),make([])])},
  {title:'到期方向不能反过来',prompt:'错误版选择了未来提醒。修复比较方向，检查早于、晚于、等于和非法时间。',starter:wrongDirection,hints:['早于现在已经到期。','晚于现在还没有到期。','使用提醒分钟<=当前分钟。'],cases:cases([make([a,b,c]),make([a],'07:00'),make([a],'20:00'),make([a],'08:00'),make([r('08:60','虚构')],'09:30'),make([r('23:59','虚构')],'23:59')])}
 ],
 practice:{prompt:'给虚拟提醒工具取名，修复到期图标。用同一批虚构提醒切换07:00、08:00、09:30、23:59，测试00:00和非法时间。解释为什么模拟结果不是实际通知，不输入真实日历安排。',starter:p3U4L05PracticeStarter}
}
