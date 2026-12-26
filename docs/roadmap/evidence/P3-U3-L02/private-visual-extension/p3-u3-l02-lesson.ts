import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Historical #325 contract: local synthetic JSON only; no live HTTP proof.
const source=String.raw`import json,re

def read_weather(text):
    try:data=json.loads(text)
    except ValueError:return None
    if not isinstance(data,dict) or not isinstance(data.get("天气"),list):return None
    records=data["天气"]
    if not 1<=len(records)<=6:return None
    days=set()
    for row in records:
        if not isinstance(row,dict):return None
        if not isinstance(row.get("日期"),str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}",row["日期"]) or row["日期"] in days:return None
        if type(row.get("温度")) is not int or not -50<=row["温度"]<=60:return None
        if row.get("状况") not in ("晴","雨","阴","雪","多云"):return None
        days.add(row["日期"])
    return records

def select(records,date):
    return next(((i,row) for i,row in enumerate(records) if row["日期"]==date),None)

def experiment(text,date):
    records=read_weather(text)
    if records is None or not date.strip():
        print("模拟JSON输入错误：检查天气列表、日期、整数温度及状况。");return
    selected=select(records,date.strip())
    if selected is None:
        print("模拟数据中未找到该日期。");return
    idx,row=selected
    print("本地模拟接口返回（不联网，不代表实时天气）")
    print(f"有效记录数：{len(records)}")
    print(f"{row['日期']}：{row['状况']}，{row['温度']}度")
    print("柱为虚构温度值，顶部大圆标记查询记录；零温用小圆。")
    print("LINE 20 180 460 180")
    for i,r in enumerate(records):
        x=40+i*65;temp=r["温度"];y=180-2*temp
        if temp:print(f"POLYGON {x},180 {x},{y} {x+38},{y} {x+38},180")
        else:print(f"DOT {x+19} 180 4")
    print(f"DOT {59+65*idx} 35 12")

experiment(text,date)`
export const p3U3L02Reference=source
const wrongDate=source.replace('return next(((i,row) for i,row in enumerate(records) if row["日期"]==date),None)','return (0,records[0])')
const wrongBool=source.replace('type(row.get("温度")) is not int','not isinstance(row.get("温度"),int)')
export const p3U3L02PracticeStarter=source.replace('print(f"DOT {59+65*idx} 35 12")','print("DOT 59 35 12")  # TODO: 查询位置')
const err='模拟JSON输入错误：检查天气列表、日期、整数温度及状况。'
function oracle(input:UnitInputs){
 let data:unknown;try{data=JSON.parse(input.text as string)}catch{return err}
 if(!data||typeof data!=='object'||Array.isArray(data))return err
 const rows=(data as Record<string,unknown>)['天气'],date=(input.date as string).trim()
 if(!Array.isArray(rows)||rows.length<1||rows.length>6||!date)return err
 const days=new Set<string>(),records:{day:string,temp:number,condition:string}[]=[]
 for(const a of rows){
  if(!a||typeof a!=='object'||Array.isArray(a))return err
  const r=a as Record<string,unknown>,day=r['日期'],temp=r['温度'],condition=r['状况']
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||days.has(day)||typeof temp!=='number'||!Number.isInteger(temp)||temp< -50||temp>60||typeof condition!=='string'||!['晴','雨','阴','雪','多云'].includes(condition))return err
  days.add(day);records.push({day,temp,condition})
 }
 const idx=records.findIndex(r=>r.day===date)
 if(idx<0)return '模拟数据中未找到该日期。'
 const r=records[idx],lines=['本地模拟接口返回（不联网，不代表实时天气）',`有效记录数：${records.length}`,`${r.day}：${r.condition}，${r.temp}度`,'柱为虚构温度值，顶部大圆标记查询记录；零温用小圆。','LINE 20 180 460 180']
 records.forEach((r,i)=>{const x=40+i*65,y=180-2*r.temp;lines.push(r.temp?`POLYGON ${x},180 ${x},${y} ${x+38},${y} ${x+38},180`:`DOT ${x+19} 180 4`)})
 lines.push(`DOT ${59+65*idx} 35 12`)
 return lines.join('\n')
}
const mk=(records:unknown[],date:string):UnitInputs=>({text:JSON.stringify({天气:records}),date})
const row=(日期:string,温度:unknown,状况:unknown)=>({日期,温度,状况})
const r1=row('2026-10-01',20,'晴'),r2=row('2026-10-02',18,'雨'),r3=row('2026-10-03',-5,'雪')
const make=(text:string,date:string):UnitInputs=>({text,date})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U3L02Lesson:PythonUnitLesson={
 id:'P3-U3-L02',title:'读取公共天气接口',minutes:35,theme:'geometry',
 recap:'上一节解析虚构HTTP响应。本课读给定的模拟天气JSON，按日期查询；真实Python在隔离运行器执行，但没有连接公共接口，也不提供实时天气。',
 objectives:['从模拟接口JSON读取对象与天气列表，校验日期、温度整数和状况。','按日期找记录并处理查无数据，布尔值不能冒充温度。','用真实数据柱和选中标记观察查询结果，理解模拟响应与实时API证明的区别。'],
 story:'虚构天气接口准备了一张JSON响应卡片。学生查询某个日期的天气，观察原始列表各温度与选中的记录。',
 concept:'接口常用JSON传输结构化数据。先确认整个对象和记录字段；温度类型必须严格为整数，因为在Python布尔值通常算int的子类，不能用它表示温度。查询指定日期，找不到要明确提示。本课禁止实际联网，不输入真实网址或密钥。',
 summary:'真正的JSON解析与日期查找在Python离线运行，结果只来自指定模拟数据；不能把它当实时天气接口。',
 next:{id:'P3-U3-L03',title:'处理网络超时'},
 fields:[{key:'text',label:'模拟天气JSON（仅虚构示例）',kind:'text',initial:JSON.stringify({天气:[r1,r2,r3]})},{key:'date',label:'日期（如2026-10-02）',kind:'text',initial:'2026-10-02'}],
 demo:{source,inputs:mk([r1,r2,r3],'2026-10-02')},
 gates:[
  {title:'按指定日期查找',prompt:'错误版总返回第一天。修复日期查询，验证第二天、第三天、找不到日期和错误JSON。',starter:wrongDate,hints:['数据列表中每项有独立日期。','查询日期必须与记录日期一致。','使用next查找匹配项，找不到返回None。'],cases:cases([mk([r1,r2],'2026-10-02'),mk([r1,r2,r3],'2026-10-03'),mk([r1],'2026-10-09'),mk([r1],'2026-10-01'),make('不是 JSON','2026-10-01'),make('{"城市":"虚构"}','2026-10-01')])},
  {title:'布尔值不是温度',prompt:'错误版用isinstance(int)允许true和false。恢复严格整数类型，检查非法值、空字段和正常零温。',starter:wrongBool,hints:['Python bool是int的子类。','JSON true不是气温。','使用 type(row.get("温度")) is not int 来拒绝。'],cases:cases([mk([row('2026-10-01',true,'晴')],'2026-10-01'),mk([row('2026-10-01',false,'晴')],'2026-10-01'),mk([row('2026-10-01',0,'雪')],'2026-10-01'),mk([row('2026-10-01','20','晴')],'2026-10-01'),mk([r1,r2],'2026-10-02'),mk([r1,r1],'2026-10-01')])}
 ],
 practice:{prompt:'给天气查询器取名，修复始终标记第一项的问题。使用虚构JSON换日期、加入零温、负温和非法记录；检查结果与图标一致，说明不是实时天气服务。',starter:p3U3L02PracticeStarter}
}
