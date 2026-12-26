import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private prototype: only fictional CSV string in memory, no real file
// paths or student records. "|" denotes a line break in the single-line card.
const source=String.raw`import csv
import io
import re

def read_scores(csv_text):
    records,errors=[],[]
    reader=csv.DictReader(io.StringIO(csv_text.replace("|","\n")),strict=True)
    try:
        fields=reader.fieldnames
        if fields is None:
            return records,errors
        if len(set(fields))!=len(fields) or not {"id","score"}.issubset(fields):
            errors.append("第1行：缺少必需字段或字段名重复。")
            return records,errors
        for row in reader:
            number=reader.line_num
            name=row.get("id")
            score_text=row.get("score")
            if None in row or name is None or score_text is None or not name.strip() or not score_text.strip():
                errors.append(f"第{number}行：缺少字段或多余列。")
                continue
            if not re.fullmatch(r"[0-9]+",score_text.strip()):
                errors.append(f"第{number}行：分数不是整数。")
                continue
            score=int(score_text)
            if not 0<=score<=100:
                errors.append(f"第{number}行：分数须在0至100之间。")
                continue
            records.append((name.strip(),score))
    except csv.Error:
        errors.append(f"第{reader.line_num}行：CSV格式错误。")
    return records,errors

def draw(records):
    if not records:return
    print("LINE 20 280 460 280")
    step=420//max(1,len(records))
    bar=max(8,min(84,step-8))
    for i,(name,score) in enumerate(records):
        x=30+i*step+(step-bar)//2
        y=280-20-180*score//100
        print(f"POLYGON {x},280 {x},{y} {x+bar},{y} {x+bar},280")

def experiment(csv_text):
    records,errors=read_scores(csv_text)
    print("有效记录：")
    for name,score in records:
        print(f"{name}: {score}")
    print("错误记录：")
    for error in errors:
        print(error)
    print(f"有效数：{len(records)}，错误数：{len(errors)}")
    average=f"{sum(score for name,score in records)/len(records):.2f}" if records else "无数据"
    print(f"平均分：{average}")
    print("柱形仅对应有效匿名记录，按输入顺序。")
    draw(records)

experiment(csv_text)`
export const p2U4L03Reference=source
// Intentionally bad header handling demonstrates why a missing required
// column must be reported before direct DictReader row indexing.
const missingHeader=source.replace('if len(set(fields))!=len(fields) or not {"id","score"}.issubset(fields):','if False:').replace('score_text=row.get("score")','score_text=row["score"]')
const badRange=source.replace('if not 0<=score<=100:','if False:')
export const p2U4L03PracticeStarter=source.replace('    draw(records)\n\nexperiment','    pass  # TODO: 绘制有效匿名记录\n\nexperiment')
type RecordRow=[string,number]
function fixture(csv_text:string,records:RecordRow[],errors:string[]):UnitCase{
 const average=records.length?(records.reduce((s,r)=>s+r[1],0)/records.length).toFixed(2):'无数据'
 const lines=['有效记录：',...records.map(([n,v])=>n+': '+v),'错误记录：',...errors,`有效数：${records.length}，错误数：${errors.length}`,`平均分：${average}`,'柱形仅对应有效匿名记录，按输入顺序。']
 if(records.length){
  lines.push('LINE 20 280 460 280')
  const step=Math.floor(420/records.length),bar=Math.max(8,Math.min(84,step-8))
  records.forEach(([,score],i)=>{const x=30+i*step+Math.floor((step-bar)/2),y=280-20-Math.floor(180*score/100)
   lines.push(`POLYGON ${x},280 ${x},${y} ${x+bar},${y} ${x+bar},280`)})
 }
 return {inputs:{csv_text},output:lines.join('\n')}
}
const header='第1行：缺少必需字段或字段名重复。'
export const p2U4L03Lesson:PythonUnitLesson={
 id:'P2-U4-L03',title:'读取CSV数据',minutes:40,theme:'geometry',
 recap:'上一课用异常测试区分输入错误和程序错误。模拟CSV成绩表也需要先检查字段，再统计有效记录。',
 objectives:['用csv.DictReader读取内存中的匿名CSV，检查id和score两个必需字段。','筛选缺失、多余列、非法或越界分数，报告实际行号并统计有效分数和平均。','显示有效匿名记录图，测试空CSV、缺列、有引号字段及无效行。'],
 story:'虚拟学校数据员拿到一份用代号替代姓名的CSV样例：A,80 和 B,90 两条有效分数平均85。空表应显示无数据；坏行需要说明原因。',
 concept:'本课堂单行实验卡以 | 表示CSV换行，在内存中把它转换为换行后，用io.StringIO与csv.DictReader实际解析CSV，不读取任何真实文件。检查表头包含id和score且无重名；每行检查字段、0到100整数，使用 reader.line_num 报告行号。只累计有效分数，空有效集显示无数据。真实CSV支持带引号逗号，但本课只用模拟代号和分数。',
 summary:'先校验表头，再逐行清洗，再统计有效记录；保留实际错误行号，空数据不除零。图形只展示有效匿名分数。',
 next:{id:'P2-U4-L04',title:'验证算法正确性'},
 fields:[{key:'csv_text',label:'模拟CSV（|表示换行，最多160字符）',kind:'raw-text',initial:'id,score|A,80|B,90|C,abc|D,101'}],
 demo:{source,inputs:{csv_text:'id,score|A,80|B,90|C,abc|D,101'}},
 gates:[
  {title:'先检查CSV必需列',prompt:'错误程序跳过表头检查并直接读取score，CSV缺列时可能KeyError。恢复表头校验及安全取值，报告第1行和实际坏行。',starter:missingHeader,
   hints:['DictReader的fieldnames告诉我们列名。','表头缺少id或score时应该先报告第1行。','恢复必需字段检查并使用 row.get("score")，别直接访问可能没有的列。'],
   cases:[fixture('id|A',[],[header]),fixture('name,points|A,80',[],[header]),fixture('id,id,score|A,B,90',[],[header]),fixture('id,score|A,80|B,90',[['A',80],['B',90]],[]),fixture('',[],[]),fixture('id,score|A|B,90',[['B',90]],['第2行：缺少字段或多余列。'])]},
  {title:'只统计有效分数',prompt:'错误版没有0至100范围检查，会把101分当有效。补范围判断、保留实际行号，验证空有效集、合法分数与额外列。',starter:badRange,
   hints:['能转换成整数不等于合理分数。','本次合规分数为0至100。','恢复 if not 0<=score<=100:，记录行号并 continue。'],
   cases:[fixture('id,score|A,80|B,90|C,101',[['A',80],['B',90]],['第4行：分数须在0至100之间。']),fixture('id,score|A,abc|B,100',[['B',100]],['第2行：分数不是整数。']),fixture('id,score|A,1001',[],['第2行：分数须在0至100之间。']),fixture('id,score|A,0|B,100',[['A',0],['B',100]],[]),fixture('id,score|A,80,extra',[],['第2行：缺少字段或多余列。']),fixture('id,score',[],[])]}
 ],
 practice:{prompt:'给匿名数据统计工具取名，修复最后未执行 draw(records) 的地方。自选模拟CSV，包含有效分数、缺失字段、非法分数、空表和带逗号的引号代号；比较错误行号与只统计有效数据的平均分。不得输入真实学生信息。',starter:p2U4L03PracticeStarter}
}
