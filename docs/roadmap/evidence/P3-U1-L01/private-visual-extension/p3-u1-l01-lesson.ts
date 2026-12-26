import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Private V2 extension of merged #243, preserves exact CSV diary roundtrip
// fixtures and original standard route, fictional examples only.
const source=String.raw`import csv,io,re

FIELDS=["日期","心情","日记"]

def read_diary(text):
    reader=csv.DictReader(io.StringIO(text.replace("|","\n")))
    if reader.fieldnames!=FIELDS:return None
    rows=list(reader)
    if not 1<=len(rows)<=5:return None
    seen=set()
    for row in rows:
        if None in row or any(row.get(k) is None for k in FIELDS) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}",row["日期"]) or row["日期"] in seen:return None
        seen.add(row["日期"])
    return rows

def select(rows,date):
    return next(((i,row) for i,row in enumerate(rows) if row["日期"]==date),None)

def write_diary(row):
    target=io.StringIO()
    writer=csv.DictWriter(target,fieldnames=FIELDS,lineterminator="\n")
    writer.writeheader();writer.writerow(row)
    return target.getvalue()

def experiment(text,date):
    rows=read_diary(text)
    if rows is None or not date.strip():
        print("虚构日记CSV错误：需要表头日期,心情,日记，1至5条完整记录。");return
    chosen=select(rows,date.strip())
    if chosen is None:
        print("虚构记录中找不到日期。");return
    idx,row=chosen
    result=write_diary(row)
    reader=csv.DictReader(io.StringIO(result));back=list(reader)
    if reader.fieldnames!=FIELDS or back!=[row]:
        print("CSV回读失败：字段或文本未保持。");return
    print("虚构日记文本（仅示例，不使用真实个人日记）")
    print("旧CSV结果：")
    print(result,end="")
    print("CSV回读一致，原记录数："+str(len(rows)))
    print("左边原记录、右边选中记录，大圆标记行。")
    for i,r in enumerate(rows):
        y=35+57*i
        print(f"POLYGON 30,{y} 210,{y} 210,{y+35} 30,{y+35}")
        if i==idx:print(f"DOT 15 {y+17} 10");print(f"LINE 210 {y+17} 290 180")
    print("POLYGON 290,155 450,155 450,205 290,205")

experiment(text,date)`
export const p3U1L01Reference=source
const wrongDate=source.replace('return next(((i,row) for i,row in enumerate(rows) if row["日期"]==date),None)','return (0,rows[0])')
const wrongQuote=source.replace('return target.getvalue()','return ",".join(FIELDS)+"\\n"+",".join(row[k] for k in FIELDS)+"\\n"')
export const p3U1L01PracticeStarter=source.replace('if i==idx:print(f"DOT 15 {y+17} 10");print(f"LINE 210 {y+17} 290 180")','pass  # TODO: 连接选中日期')
const error='虚构日记CSV错误：需要表头日期,心情,日记，1至5条完整记录。'
function split(line:string):string[]|null{
 const result:string[]=[];let value='',quoted=false,closed=false
 for(let i=0;i<line.length;i++){const c=line[i];if(quoted){if(c==='"'&&line[i+1]==='"'){value+='"';i++}else if(c==='"'){quoted=false;closed=true}else value+=c}
  else if(c===','){result.push(value);value='';closed=false}
  else if(c==='"'&&!value&&!closed)quoted=true
  else if(closed)return null
  else value+=c
 }
 if(quoted)return null;result.push(value);return result
}
const quote=(s:string)=>/[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s
function oracle(input:UnitInputs){
 const lines0=(input.text as string).split('|').filter(r=>r.length),date=(input.date as string).trim()
 if(lines0[0]!=='日期,心情,日记'||lines0.length<2||lines0.length>6||!date)return error
 const rows:string[][]=[],seen=new Set<string>()
 for(const l of lines0.slice(1)){const v=split(l);if(!v||v.length!==3||!/^\d{4}-\d{2}-\d{2}$/.test(v[0])||seen.has(v[0]))return error;seen.add(v[0]);rows.push(v)}
 const idx=rows.findIndex(r=>r[0]===date)
 if(idx<0)return '虚构记录中找不到日期。'
 const lines=['虚构日记文本（仅示例，不使用真实个人日记）','旧CSV结果：','日期,心情,日记',rows[idx].map(quote).join(','),'CSV回读一致，原记录数：'+rows.length,'左边原记录、右边选中记录，大圆标记行。']
 rows.forEach((_,i)=>{const y=35+i*57;lines.push(`POLYGON 30,${y} 210,${y} 210,${y+35} 30,${y+35}`);if(i===idx)lines.push(`DOT 15 ${y+17} 10`,`LINE 210 ${y+17} 290 180`)})
 lines.push('POLYGON 290,155 450,155 450,205 290,205');return lines.join('\n')
}
const sample='日期,心情,日记|2026-10-01,开心,今天学会了CSV|2026-10-02,平静,"复习了昨天的笔记, 还画了图"'
const make=(text:string,date='2026-10-01'):UnitInputs=>({text,date})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U1L01Lesson:PythonUnitLesson={
 id:'P3-U1-L01',title:'读写日记文本',minutes:35,theme:'geometry',
 recap:'本课继承原来已通过真实测试的CSV日记练习，增加原V2故事、实际选中记录图与回读核对。仅使用虚构例子，不写个人真实日记。',
 objectives:['用DictReader读取日期、心情、日记列的虚构CSV，按日期查找。','用DictWriter写出指定行，正确处理含逗号和引号的字段；回读确保没有丢列。','通过实际标记图看见被选中记录，验证找不到日期和空表。'],
 story:'虚构学习日记有两天，第二天的内容含英文逗号。学生选择想查看的示例日期，程序输出准确的单条CSV。',
 concept:'第一行是字段名，后面是记录。DictReader从CSV文本读取字典，选择日期相同的一条。DictWriter负责规范转义逗号和引号，不手工拼接；回读比较原始记录。课堂处理内存CSV文本，不打开真实个人文件。',
 summary:'从CSV按日期找记录，再写出CSV并回读。正确引用格式比手工拼逗号可靠；找不到日期时应明确停止。',
 next:{id:'P3-U1-L02',title:'制作CSV记账表'},
 fields:[{key:'text',label:'虚构日记CSV（竖线分行，勿填真实日记）',kind:'text',initial:sample},{key:'date',label:'示例日期',kind:'text',initial:'2026-10-02'}],
 demo:{source,inputs:make(sample,'2026-10-02')},
 gates:[
  {title:'按日期选中记录',prompt:'错误程序总返回第一条，修复匹配日期。检查第二天、找不到和空表。',starter:wrongDate,hints:['每条记录包含自己的日期。','只选择日期与输入相同的项。','使用next查找，找不到时返回None。'],cases:cases([make(sample,'2026-10-02'),make(sample,'2026-10-03'),make(sample),make('日期,心情,日记|2026-10-01,开心,示例','2026-10-02'),make(''),make('日期,心情,日记')])},
  {title:'逗号与引号需要标准CSV写入',prompt:'错误程序手工拼逗号，含逗号的日记会多出字段。恢复DictWriter的实际输出，再回读验证。',starter:wrongQuote,hints:['CSV字段里的英文逗号需要引号。','DictWriter自动处理规范引号。','返回target.getvalue()，保留回读检查。'],cases:cases([make(sample,'2026-10-02'),make('日期,心情,日记|2026-10-01,平静,"示例""引号"""'),make(sample),make('日期,心情,日记|2026-10-01,平静,普通文字'),make('日期,心情,日记'),make(sample,'2026-10-08')])}
 ],
 practice:{prompt:'给虚构日记观察器取名，修复选中连接图。修改示例日期与逗号/引号字段、测试不存在日期和空表；确保CSV回读一致，不使用真实个人日记。',starter:p3U1L01PracticeStarter}
}
