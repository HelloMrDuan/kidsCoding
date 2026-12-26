import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Private V2 extension of open #280: whole-table CSV cleaning and actual
// readback, not one scalar replacement; fictional input only.
const source=String.raw`import csv,io

def read_table(text):
    reader=csv.DictReader(io.StringIO(text.replace("|","\n")))
    fields=reader.fieldnames
    if not fields or len(fields)>5 or len(set(fields))!=len(fields) or any(not k.strip() for k in fields):return None,None
    rows=list(reader)
    if not 1<=len(rows)<=6:return None,None
    if any(None in row or any(row.get(k) is None for k in fields) for row in rows):return None,None
    return fields,rows

def clean(rows,fields,fill):
    return [{k:row[k].strip() or fill for k in fields} for row in rows]

def write(fields,rows):
    target=io.StringIO()
    writer=csv.DictWriter(target,fieldnames=fields,lineterminator="\n")
    writer.writeheader();writer.writerows(rows)
    return target.getvalue()

def experiment(text,fill):
    fill=fill.strip();fields,rows=read_table(text)
    if not fill or rows is None:
        print("虚构表格输入错误：完整表头和1至6条记录，最多5列，填充值非空。");return
    cleaned=clean(rows,fields,fill)
    result=write(fields,cleaned)
    reader=csv.DictReader(io.StringIO(result));back=list(reader)
    if reader.fieldnames!=fields or len(back)!=len(rows) or back!=cleaned:
        print("整表回读失败：记录数或字段不一致。");return
    print("虚构CSV清洗（本地文本，不访问真实文件）")
    print("旧CSV结果：")
    print(result,end="")
    changed=sum(a[k]!=b[k] for a,b in zip(rows,cleaned) for k in fields)
    print(f"清洗前{len(rows)}行；回读{len(back)}行；实际改变格数{changed}")
    print("左侧原行，右侧清洗后行；圆标记有变化的行。")
    for i,(a,b) in enumerate(zip(rows,cleaned)):
        y=28+49*i
        print(f"POLYGON 30,{y} 190,{y} 190,{y+30} 30,{y+30}")
        print(f"LINE 190 {y+15} 290 {y+15}")
        print(f"POLYGON 290,{y} 450,{y} 450,{y+30} 290,{y+30}")
        if a!=b:print(f"DOT 240 {y+15} 8")

experiment(text,fill)`
export const p3U1L05Reference=source
const wrongBlank=source.replace('row[k].strip() or fill','row[k].strip()')
const wrongCount=source.replace('for row in rows]\n','for row in rows[:1]]\n')
export const p3U1L05PracticeStarter=source.replace('if a!=b:print(f"DOT 240 {y+15} 8")','pass  # TODO: 标记变化行')
const err='虚构表格输入错误：完整表头和1至6条记录，最多5列，填充值非空。'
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
 const fill=(input.fill as string).trim(),lines0=(input.text as string).split('|').filter(s=>s.length),fields=lines0.length?split(lines0[0]):null
 if(!fill||!fields||fields.length>5||new Set(fields).size!==fields.length||fields.some(a=>!a.trim())||lines0.length<2||lines0.length>7)return err
 const rows:string[][]=[]
 for(const l of lines0.slice(1)){const values=split(l);if(!values||values.length!==fields.length)return err;rows.push(values)}
 const cleaned=rows.map(r=>r.map(v=>v.trim()||fill))
 const changed=rows.reduce((s,r,i)=>s+r.filter((v,j)=>v!==cleaned[i][j]).length,0)
 const lines=['虚构CSV清洗（本地文本，不访问真实文件）','旧CSV结果：',fields.map(quote).join(','),...cleaned.map(r=>r.map(quote).join(',')),`清洗前${rows.length}行；回读${cleaned.length}行；实际改变格数${changed}`,'左侧原行，右侧清洗后行；圆标记有变化的行。']
 rows.forEach((r,i)=>{const y=28+i*49;lines.push(`POLYGON 30,${y} 190,${y} 190,${y+30} 30,${y+30}`,`LINE 190 ${y+15} 290 ${y+15}`,`POLYGON 290,${y} 450,${y} 450,${y+30} 290,${y+30}`);if(r.some((v,j)=>v!==cleaned[i][j]))lines.push(`DOT 240 ${y+15} 8`)})
 return lines.join('\n')
}
const make=(text:string,fill='0'):UnitInputs=>({text,fill})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const initial='姓名,分数|小雨,90|乐乐,|阿星,85'
export const p3U1L05Lesson:PythonUnitLesson={
 id:'P3-U1-L05',title:'数据清洗缺失值',minutes:35,theme:'geometry',
 recap:'上一课清理整个虚构标签列表，本课沿用旧稿的完整CSV表格清洗，把缺失格填为示例值、其余去首尾空格，再实际回读。',
 objectives:['读取整张虚构CSV表，检查表头和行结构。','逐行逐列替换空字符串或空格，不只清洗一个值；保留其他字段及行顺序。','写回真实CSV文本，回读检查行数和标签，并用图形标记发生变化的行。'],
 story:'虚构数据表中有空格或缺失分数，统一按明确的课堂填充规则处理；不编辑真实报表或个人成绩。',
 concept:'字段存在但为空可以按约定填充，记录缺字段则数据结构错误；清洗其他值仅去首尾空格。使用DictReader/Writer处理整表，回读验证数量、格式和顺序。',
 summary:'批量清洗要保证整表结构及每条输入都有对应输出。记录实际改变格数，清洗不等于随意改真实数据。',
 next:{id:'P3-U1-L06',title:'个人学习统计器'},
 fields:[{key:'text',label:'虚构CSV表（竖线换行）',kind:'text',initial},{key:'fill',label:'缺失格填充值',kind:'text',initial:'0'}],
 demo:{source,inputs:make(initial)},
 gates:[
  {title:'空格和空字符串都需填充',prompt:'错误版只去空格而不填缺失，修复整表清洗；测试空格、空字符串、正常值及错误填充值。',starter:wrongBlank,hints:['去空格后的空值应填指定值。','每格都需要处理。','恢复 row[k].strip() or fill。'],cases:cases([make(initial),make('姓名,城市,分数|小雨,,90|乐乐,北京,','未知'),make('项目,数值|A,  ','0'),make('项目,数值|A,10'),make('', '0'),make('项目,数值|A,10','')])},
  {title:'整表处理不能只清洗第一行',prompt:'错误版只处理了第一行，回读记录数不一致。恢复全表遍历，验证不同记录数量和缺字段。',starter:wrongCount,hints:['任务要求整表清洗。','每个行字典都要参与。','恢复 for row in rows，无切片限制。'],cases:cases([make(initial),make('项目,数值|A,|B,2'),make('项目,数值|A,1|B,2|C,3'),make('项目,数值|A,1'),make('项目,数值|A'),make('项目,数值')])}
 ],
 practice:{prompt:'为虚构整表清洗器取名，修复改变行的标记。尝试空格、空字符串、多条数据、含逗号引号及空填充值；检查行数不变、正常值仅去首尾空格。不要输入真实个人成绩或报表。',starter:p3U1L05PracticeStarter}
}
