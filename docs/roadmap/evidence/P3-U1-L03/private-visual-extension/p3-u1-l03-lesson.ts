import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Private V2 extension of merged #274. Fictional aliases and simulated "分机"
// identifiers only, not real contact records or actual phone numbers.
const source=String.raw`import json,re

def read_cards(text):
    try:rows=json.loads(text)
    except ValueError:return None
    if not isinstance(rows,list) or not 1<=len(rows)<=6:return None
    seen=set()
    for r in rows:
        if not isinstance(r,dict) or not isinstance(r.get("姓名"),str) or not r["姓名"].strip() or r["姓名"] in seen or not isinstance(r.get("电话"),str) or not re.fullmatch(r"分机[0-9]{2,4}",r["电话"]):return None
        seen.add(r["姓名"])
    return rows

def select(rows,name):
    return next(((i,r) for i,r in enumerate(rows) if r["姓名"]==name),None)

def experiment(text,name):
    rows=read_cards(text)
    if rows is None or not name.strip():
        print("虚构通讯录输入错误：仅示例姓名与分机号，1至6张不重复卡片。");return
    chosen=select(rows,name.strip())
    if chosen is None:
        print("虚构通讯录中未找到姓名。");return
    idx,row=chosen
    # No real phone number is ever rendered by the safe reference.
    if not re.fullmatch(r"分机[0-9]{2,4}",row["电话"]):
        print("示例分机验证失败，阻止展示。");return
    print("虚构JSON通讯录（不访问真实联系人）")
    print("姓名："+row["姓名"]+"；电话："+row["电话"])
    print(f"有效示例卡片数：{len(rows)}")
    print("左边虚构卡片，右边选中卡片，圆标记查询位置。")
    for i,r in enumerate(rows):
        y=30+49*i
        print(f"POLYGON 30,{y} 210,{y} 210,{y+30} 30,{y+30}")
        if i==idx:print(f"DOT 15 {y+15} 9");print(f"LINE 210 {y+15} 290 180")
    print("POLYGON 290,150 450,150 450,210 290,210")

experiment(text,name)`
export const p3U1L03Reference=source
const wrongName=source.replace('return next(((i,r) for i,r in enumerate(rows) if r["姓名"]==name),None)','return (0,rows[0])')
const wrongExtension=source.replace('or not re.fullmatch(r"分机[0-9]{2,4}",r["电话"])','')
export const p3U1L03PracticeStarter=source.replace('if i==idx:print(f"DOT 15 {y+15} 9");print(f"LINE 210 {y+15} 290 180")','pass  # TODO: 标记选中卡片')
const err='虚构通讯录输入错误：仅示例姓名与分机号，1至6张不重复卡片。'
function oracle(input:UnitInputs){
 let data:unknown;try{data=JSON.parse(input.text as string)}catch{return err}
 const name=(input.name as string).trim()
 if(!name||!Array.isArray(data)||data.length<1||data.length>6)return err
 const seen=new Set<string>(),rows:{name:string,extension:string}[]=[]
 for(const r of data){if(!r||typeof r!=='object'||Array.isArray(r)||typeof r['姓名']!=='string'||!r['姓名'].trim()||seen.has(r['姓名'])||typeof r['电话']!=='string'||!/^分机\d{2,4}$/.test(r['电话']))return err
  seen.add(r['姓名']);rows.push({name:r['姓名'],extension:r['电话']})}
 const idx=rows.findIndex(r=>r.name===name)
 if(idx<0)return '虚构通讯录中未找到姓名。'
 const r=rows[idx],lines=['虚构JSON通讯录（不访问真实联系人）',`姓名：${r.name}；电话：${r.extension}`,`有效示例卡片数：${rows.length}`,'左边虚构卡片，右边选中卡片，圆标记查询位置。']
 rows.forEach((_,i)=>{const y=30+49*i;lines.push(`POLYGON 30,${y} 210,${y} 210,${y+30} 30,${y+30}`);if(i===idx)lines.push(`DOT 15 ${y+15} 9`,`LINE 210 ${y+15} 290 180`)})
 lines.push('POLYGON 290,150 450,150 450,210 290,210');return lines.join('\n')
}
const r=(姓名:string,电话:unknown)=>({姓名,电话}),a=r('小雨','分机101'),b=r('乐乐','分机102'),c=r('阿星','分机103')
const make=(rows:unknown[],name:string):UnitInputs=>({text:JSON.stringify(rows),name})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U1L03Lesson:PythonUnitLesson={
 id:'P3-U1-L03',title:'JSON通讯录',minutes:35,theme:'geometry',
 recap:'上一课用CSV保存虚构记录；本课继承旧通讯录作业，用JSON列表查虚构卡片。只使用示例昵称和分机，不读取真实联系人。',
 objectives:['用json.loads读虚构姓名与分机列表，拒绝无效结构。','查指定昵称与对应分机，找不到明确提示；限制输入为示例分机而非实际电话。','真实卡片图标记匹配行，理解JSON结构与原字段。'],
 story:'虚构组织的分机卡片包括小雨、乐乐和阿星。按示例昵称找卡片，不输入真实号码或联系资料。',
 concept:'JSON列表包含对象，每张卡片有姓名和电话字段；这里电话只允许课堂格式“分机101”等。真实个人信息不应进入学习数据。找到匹配项后输出虚构卡片，找不到或格式错误时提示。',
 summary:'JSON结构化查询需要检查字段和匹配条件。在课堂使用虚构分机，避免真实联系信息。',
 next:{id:'P3-U1-L04',title:'文件名批量整理'},
 fields:[{key:'text',label:'虚构JSON卡片（仅昵称和示例分机）',kind:'text',initial:JSON.stringify([a,b,c])},{key:'name',label:'虚构昵称',kind:'text',initial:'乐乐'}],
 demo:{source,inputs:make([a,b,c],'乐乐')},
 gates:[
  {title:'按姓名查指定卡片',prompt:'错误版总取第一条记录。修复匹配，验证第二个、第三个、找不到、无效JSON。',starter:wrongName,hints:['目标是输入的示例姓名。','需要逐条比较姓名。','使用 next 查找匹配项，找不到None。'],cases:cases([make([a,b],'乐乐'),make([a,b,c],'阿星'),make([a],'阿星'),make([a],'小雨'),{text:'不是 JSON',name:'小雨'},make([],'小雨')])},
  {title:'只接受课堂示例分机',prompt:'错误版不检查分机格式。恢复预校验；测试虚构非分机文本、非法类型、重复姓名及合法卡片。',starter:wrongExtension,hints:['示例分机必须是分机加2至4位数字。','不要接受任何其他号码或个人数据。','恢复 re.fullmatch(r"分机[0-9]{2,4}",r["电话"])。'],cases:cases([make([r('示例','假号码')],'示例'),make([r('示例','分机X')],'示例'),make([r('示例',123)],'示例'),make([a,a],'小雨'),make([a,b],'乐乐'),make([r('示例','分机01')],'示例')])}
 ],
 practice:{prompt:'给虚构通讯录观察器取名，修复选中标记。仅修改虚构昵称和分机（如分机103），查不同名字、测试无匹配与错误格式。不要输入真实姓名、电话号码或地址。',starter:p3U1L03PracticeStarter}
}
