import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Private visual extension of #348 CSV->JSON batch conversion. Only supplied
// fictional table strings; no actual files, services or accounts.
const source=String.raw`import csv,io,json

def read_table(text):
    reader=csv.DictReader(io.StringIO(text.replace("|","\n")))
    fields=reader.fieldnames
    if not fields or len(fields)>5 or len(set(fields))!=len(fields) or any(not v.strip() for v in fields):return None,None
    rows=list(reader)
    if not 1<=len(rows)<=6:return None,None
    for row in rows:
        if None in row or any(row.get(k) is None for k in fields):return None,None
    return fields,rows

def encode(rows):
    return json.dumps(rows,ensure_ascii=False)

def experiment(text):
    fields,rows=read_table(text)
    if rows is None:
        print("表格错误：需不重复非空表头、1至6条完整记录，最多5列。");return
    result=encode(rows)
    try:recovered=json.loads(result)
    except ValueError:
        print("批量转换失败：输出不是JSON。");return
    if recovered!=rows:
        print("批量转换失败：回读记录不一致。");return
    print("虚构表格转换（本地文本）")
    print("旧JSON结果：")
    print(result)
    print(f"表头数：{len(fields)}；输入记录数：{len(rows)}；回读记录数：{len(recovered)}")
    print("值保持原字符串，左边CSV行、右边JSON记录；实际每行转换一次。")
    for i in range(len(rows)):
        y=30+49*i
        print(f"POLYGON 40,{y} 170,{y} 170,{y+30} 40,{y+30}")
        print(f"LINE 170 {y+15} 310 {y+15}")
        print(f"POLYGON 310,{y} 440,{y} 440,{y+30} 310,{y+30}")

experiment(text)`
export const p3U4L03Reference=source
const wrongJson=source.replace('return json.dumps(rows,ensure_ascii=False)','return str(rows)')
const wrongRows=source.replace('if None in row or any(row.get(k) is None for k in fields):return None,None','if False:return None,None')
export const p3U4L03PracticeStarter=source.replace('print(f"LINE 170 {y+15} 310 {y+15}")','pass  # TODO: 连接实际转换行')
const err='表格错误：需不重复非空表头、1至6条完整记录，最多5列。'
function split(line:string):string[]|null{
 const result:string[]=[];let part='',quoted=false,closed=false
 for(let i=0;i<line.length;i++){const c=line[i];if(quoted){if(c==='"'&&line[i+1]==='"'){part+='"';i++}else if(c==='"'){quoted=false;closed=true}else part+=c}
  else if(c===','){result.push(part);part='';closed=false}
  else if(c==='"'&&!part&&!closed)quoted=true
  else if(closed)return null
  else part+=c
 }
 if(quoted)return null;result.push(part);return result
}
function spaced(value:unknown):string{
 if(Array.isArray(value))return '['+value.map(spaced).join(', ')+']'
 if(value&&typeof value==='object')return '{'+Object.entries(value).map(([k,v])=>JSON.stringify(k)+': '+spaced(v)).join(', ')+'}'
 return JSON.stringify(value)
}
function oracle(input:UnitInputs){
 const raw=(input.text as string).split('|').filter(r=>r.length)
 const fields=raw.length?split(raw[0]):null
 if(!fields||fields.length>5||new Set(fields).size!==fields.length||fields.some(a=>!a.trim())||raw.length<2||raw.length>7)return err
 const rows:Record<string,string>[]=[]
 for(const line of raw.slice(1)){
  const values=split(line);if(!values||values.length!==fields.length)return err
  rows.push(Object.fromEntries(fields.map((k,i)=>[k,values[i]])))
 }
 const lines=['虚构表格转换（本地文本）','旧JSON结果：',spaced(rows),`表头数：${fields.length}；输入记录数：${rows.length}；回读记录数：${rows.length}`,'值保持原字符串，左边CSV行、右边JSON记录；实际每行转换一次。']
 for(let i=0;i<rows.length;i++){const y=30+49*i;lines.push(`POLYGON 40,${y} 170,${y} 170,${y+30} 40,${y+30}`,`LINE 170 ${y+15} 310 ${y+15}`,`POLYGON 310,${y} 440,${y} 440,${y+30} 310,${y+30}`)}
 return lines.join('\n')
}
const make=(text:string):UnitInputs=>({text})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const initial='项目,数值|跑步,30|游泳,10'
export const p3U4L03Lesson:PythonUnitLesson={
 id:'P3-U4-L03',title:'表格批量转换',minutes:35,theme:'geometry',
 recap:'之前按条件筛虚构数据；本课把完整CSV表格批量转成JSON，真实执行和回读测试保证记录没有丢失。',
 objectives:['用csv.DictReader读多列、多行、合法引号并拒绝缺字段或重复表头。','保留原CSV读出的字符串，以json.dumps批量编码并json.loads回读核对。','用真实每行转换对应图验证记录数，测试空表、缺字段和转换错误。'],
 story:'虚构活动统计有一张CSV表，另一个工具需要JSON。将每一行和表头变成一条对应记录。',
 concept:'CSV表头对应JSON字典的键，记录字段数必须一致；数据值保持原CSV字符串。Python字典的str不是合法JSON，必须用json库编码，再回读比较。字段位置存在的空字符串按原文本保留，本课只拒绝缺字段。',
 summary:'批量转换必须保留表头、行顺序和原值；回读校验和测试比只看一张图更可靠。',
 next:{id:'P3-U4-L04',title:'记录程序日志'},
 fields:[{key:'text',label:'虚构CSV（竖线分行，不含真实数据）',kind:'text',initial}],
 demo:{source,inputs:make(initial)},
 gates:[
  {title:'使用真正的JSON编码',prompt:'错误程序直接用str输出Python字典。修复json.dumps并回读，检查多行、引号和无效表格。',starter:wrongJson,hints:['Python显示字典的文本不一定是JSON。','使用json.dumps生成标准JSON。','恢复 return json.dumps(rows,ensure_ascii=False)。'],cases:cases([make(initial),make('项目,数值|跑步,30'),make('项目,说明|A,"练习,测试"'),make('项目,说明|A,'),make(''),make('项目,数值')])},
  {title:'完整行字段必须验证',prompt:'错误版跳过行长度检查，可能生成缺列或多列。恢复字段完整性校验。',starter:wrongRows,hints:['每行应与表头对应。','DictReader缺值为None，多出的字段使用None键。','恢复 if None in row or any(row.get(k) is None for k in fields)。'],cases:cases([make('项目,数值|跑步'),make('项目,数值|跑步,30,额外'),make('A,A|1,2'),make('项目,数值|跑步,30'),make('项目,数值'),make('项目,数值|跑步,')])}
 ],
 practice:{prompt:'给虚构表格转换工具取名，修复实际行的连接线。改变表头与多条记录、使用带逗号引号、测试空表、缺字段、多字段、重复表头，验证真实转换前后记录数一致。',starter:p3U4L03PracticeStarter}
}
