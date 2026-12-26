import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// V2 extension of old closed #342. Fictional JSON task list only;
// no real calendar, account or reminder action.
const source=String.raw`import json

DAYS=("周一","周二","周三","周四","周五","周六","周日")

def read_tasks(text,day):
    if day not in DAYS:return None
    try:rows=json.loads(text)
    except ValueError:return None
    if not isinstance(rows,list) or len(rows)>6:return None
    for r in rows:
        if not isinstance(r,dict) or not isinstance(r.get("任务"),str) or not r["任务"].strip() or r.get("星期") not in DAYS or type(r.get("完成")) is not bool:return None
    return rows

def select(rows,day):
    return [r for r in rows if r["星期"]==day]

def experiment(text,day):
    day=day.strip()
    rows=read_tasks(text,day)
    if rows is None:
        print("模拟任务输入错误：星期周一至周日，任务为非空文本，完成须为布尔值，最多6项。");return
    selected=select(rows,day)
    print("虚构每周任务（未读取真实日历）")
    print("旧清单结果：")
    for r in selected:print(("已完成：" if r["完成"] else "未完成：")+r["任务"])
    if not selected:print("本日无任务")
    done=sum(r["完成"] for r in selected)
    print(f"{day}：任务{len(selected)}项，已完成{done}项，未完成{len(selected)-done}项")
    print("每个方块对应当天实际任务，大圆标记已完成。")
    for i,r in enumerate(selected):
        x=35+i*70
        print(f"POLYGON {x},100 {x+55},100 {x+55},170 {x},170")
        if r["完成"]:print(f"DOT {x+27} 80 12")

experiment(text,day)`
export const p3U4L01Reference=source
const wrongDay=source.replace('return [r for r in rows if r["星期"]==day]','return rows')
const wrongBool=source.replace('type(r.get("完成")) is not bool','not isinstance(r.get("完成"),(bool,int))')
export const p3U4L01PracticeStarter=source.replace('if r["完成"]:print(f"DOT {x+27} 80 12")','pass  # TODO: 显示已完成标记')
const days=['周一','周二','周三','周四','周五','周六','周日']
const err='模拟任务输入错误：星期周一至周日，任务为非空文本，完成须为布尔值，最多6项。'
function oracle(input:UnitInputs){
 let data:unknown;try{data=JSON.parse(input.text as string)}catch{return err}
 const day=(input.day as string).trim()
 if(!days.includes(day)||!Array.isArray(data)||data.length>6)return err
 const rows:{task:string,day:string,done:boolean}[]=[]
 for(const r of data){
  if(!r||typeof r!=='object'||Array.isArray(r)||typeof r['任务']!=='string'||!r['任务'].trim()||!days.includes(r['星期'])||typeof r['完成']!=='boolean')return err
  rows.push({task:r['任务'],day:r['星期'],done:r['完成']})
 }
 const sel=rows.filter(r=>r.day===day),done=sel.filter(r=>r.done).length
 const lines=['虚构每周任务（未读取真实日历）','旧清单结果：',...(sel.length?sel.map(r=>(r.done?'已完成：':'未完成：')+r.task):['本日无任务']),`${day}：任务${sel.length}项，已完成${done}项，未完成${sel.length-done}项`,'每个方块对应当天实际任务，大圆标记已完成。']
 sel.forEach((r,i)=>{const x=35+i*70;lines.push(`POLYGON ${x},100 ${x+55},100 ${x+55},170 ${x},170`);if(r.done)lines.push(`DOT ${x+27} 80 12`)})
 return lines.join('\n')
}
const task=(任务:string,星期:string,完成:unknown)=>({任务,星期,完成})
const a=task('数学作业','周一',false),b=task('读英语','周一',true),c=task('跑步','周二',false)
const make=(rows:unknown[],day='周一'):UnitInputs=>({text:JSON.stringify(rows),day})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U4L01Lesson:PythonUnitLesson={
 id:'P3-U4-L01',title:'每周任务清单',minutes:35,theme:'geometry',
 recap:'上一单元用离线模拟方式处理接口与安全条件。接下来使用虚构本地数据做效率工具，先筛选每周任务。',
 objectives:['用JSON读取给定的虚构任务列表，严格校验星期及完成布尔值。','按指定星期保留同日任务、原始顺序和已完成状态；无匹配明确提示。','用真实任务方块和完成标记检查结果，不读取真实日历或安排提醒。'],
 story:'虚构学习小组周一、周二有不同任务。选星期，看到当天任务和完成状态。',
 concept:'按星期筛选是检查每条记录，只留下匹配当前条件的记录。完成应为true或false，不要把数字或文本当作布尔值。保留原顺序，并用统计总数检查结果。',
 summary:'先校验数据，再按明确条件筛选，真实任务数和完成数来自实际JSON。课堂是虚构清单，与个人日历无关。',
 next:{id:'P3-U4-L02',title:'筛选邮件模拟数据'},
 fields:[{key:'text',label:'虚构任务JSON（不含个人数据）',kind:'text',initial:JSON.stringify([a,b,c])},{key:'day',label:'星期（周一至周日）',kind:'text',initial:'周一'}],
 demo:{source,inputs:make([a,b,c])},
 gates:[
  {title:'只选当天任务',prompt:'错误版返回全部任务，恢复星期条件；检查不同天、无任务及非法星期。',starter:wrongDay,hints:['每项记录有自己的星期。','只保留 r["星期"]==day。','恢复列表筛选，保留原标题和完成状态。'],cases:cases([make([a,b,c],'周一'),make([a,b,c],'周二'),make([a],'周三'),make([a],'周一'),make([a],'周八'),make([],'周一')])},
  {title:'完成状态必须为布尔值',prompt:'错误版接受数字当完成状态，修复类型检查。测试1、0、字符串和正确true/false。',starter:wrongBool,hints:['布尔和数字含义不同。','JSON true/false是布尔值，不是数字。','恢复 type(r.get("完成")) is not bool。'],cases:cases([make([task('假任务','周一',1)]),make([task('假任务','周一',0)]),make([task('假任务','周一','true')]),make([a,b]),make([{'任务':'无状态','星期':'周一'}]),{text:'不是 JSON',day:'周一'}])}
 ],
 practice:{prompt:'给虚构清单取名，修复已完成标记。设计三项不同星期和状态的数据，切换星期，观察完成数和图形；测试空清单、非法状态及星期。不要填真实学生或个人任务。',starter:p3U4L01PracticeStarter}
}
