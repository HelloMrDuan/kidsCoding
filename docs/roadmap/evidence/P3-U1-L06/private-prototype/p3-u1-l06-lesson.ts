import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Private early lesson. The input and report are real temporary files in the
// isolated runtime. Fictional subject totals only; no user-selected file path.
const source=String.raw`import csv,json,re,tempfile
from pathlib import Path

def summarize(path):
    totals={};valid=0;invalid=0
    with path.open("r",encoding="utf-8",newline="") as f:
        reader=csv.DictReader(f)
        if reader.fieldnames!=["subject","minutes"]:
            return None,"表头须为subject,minutes。"
        for row in reader:
            subject=(row.get("subject") or "").strip()
            raw=(row.get("minutes") or "").strip()
            if None in row or subject not in ("Math","Read","Code") or not re.fullmatch(r"[0-9]{1,3}",raw) or not 1<=int(raw)<=180:
                invalid+=1
                continue
            minutes=int(raw)
            totals[subject]=totals.get(subject,0)+minutes
            valid+=1
    return {"totals":totals,"valid":valid,"invalid":invalid,"minutes":sum(totals.values())},""

def save_report(path,summary):
    with path.open("w",encoding="utf-8") as out:
        json.dump(summary,out,ensure_ascii=False,sort_keys=True)

def load_report(path):
    with path.open("r",encoding="utf-8") as report:
        return json.load(report)

def draw(totals):
    if not totals:return
    print("LINE 20 280 460 280")
    scale=max(totals.values())
    for i,(subject,minutes) in enumerate(sorted(totals.items())):
        x=60+i*130;y=280-200*minutes//scale
        print(f"POLYGON {x},280 {x},{y} {x+70},{y} {x+70},280")

def experiment(log_text):
    with tempfile.TemporaryDirectory(prefix="kc-study-") as folder:
        input_file=Path(folder)/"study.csv"
        report_file=Path(folder)/"report.json"
        input_file.write_text(log_text.replace("|","\n"),encoding="utf-8")
        summary,error=summarize(input_file)
        if error:print(error);return
        save_report(report_file,summary)
        try:
            recovered=load_report(report_file)
        except (ValueError,OSError):
            print("报告文件无法回读为JSON。");return
        if recovered!=summary:
            print("报告回读与统计不一致。");return
        print("真实CSV读取与JSON文件回读一致：是")
        print(f"有效记录：{recovered['valid']}，错误记录：{recovered['invalid']}")
        print(f"总学习分钟：{recovered['minutes']}")
        for subject,minutes in sorted(recovered["totals"].items()):
            print(f"{subject}：{minutes} 分钟")
        print("科目按代号排序，柱高来自文件回读的实际统计。")
        draw(recovered["totals"])

experiment(log_text)`
export const p3U1L06Reference=source
const invalidJson=source.replace('json.dump(summary,out,ensure_ascii=False,sort_keys=True)','out.write(str(summary))')
const lastOnly=source.replace('totals[subject]=totals.get(subject,0)+minutes','totals[subject]=minutes')
export const p3U1L06PracticeStarter=source.replace('draw(recovered["totals"])','pass  # TODO: 绘制回读统计')
function oracle(input:UnitInputs){
 const rows=(input.log_text as string).split('|').filter(row=>row.length)
 if(!rows.length||rows[0]!=='subject,minutes')return '表头须为subject,minutes。'
 let valid=0,invalid=0;const totals=new Map<string,number>()
 for(const row of rows.slice(1)){
  const vals=row.split(','),subject=(vals[0]??'').trim(),raw=(vals[1]??'').trim()
  if(vals.length!==2||!['Math','Read','Code'].includes(subject)||!/^\d{1,3}$/.test(raw)||Number(raw)<1||Number(raw)>180){invalid++;continue}
  valid++;totals.set(subject,(totals.get(subject)??0)+Number(raw))
 }
 const sorted=[...totals.entries()].sort((a,b)=>a[0].localeCompare(b[0])),total=sorted.reduce((v,[,n])=>v+n,0)
 const lines=['真实CSV读取与JSON文件回读一致：是',`有效记录：${valid}，错误记录：${invalid}`,`总学习分钟：${total}`,...sorted.map(([s,n])=>`${s}：${n} 分钟`),'科目按代号排序，柱高来自文件回读的实际统计。']
 if(sorted.length){
  lines.push('LINE 20 280 460 280');const scale=Math.max(...sorted.map(([,n])=>n))
  sorted.forEach(([,n],i)=>{const x=60+i*130,y=280-Math.floor(200*n/scale);lines.push(`POLYGON ${x},280 ${x},${y} ${x+70},${y} ${x+70},280`)})
 }
 return lines.join('\n')
}
const make=(rows:string[]):UnitInputs=>({log_text:['subject,minutes',...rows].join('|')})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const initial=['Math,20','Read,15','Math,10','Code,25','Read,abc']
export const p3U1L06Lesson:PythonUnitLesson={
 id:'P3-U1-L06',title:'个人学习统计器',minutes:40,theme:'geometry',
 recap:'前五课练习CSV、JSON、文件名整理和缺失值清洗。本课把虚构学习记录写成真实临时CSV文件，再读入、统计、写出JSON报告并回读。先修未正式完成，本课仅为先期验证。',
 objectives:['在隔离Python运行器真实写入和读取两个临时文件，使用with确保文件关闭。','按科目累计学习分钟，明确标记无效记录，不仅保留最后一条。','将结果写为JSON文件并回读校验，检查空文件、非法字段和重复科目。'],
 story:'虚构学习记录仅使用Math、Read、Code三种代号和1至180分钟。创建临时学习表，统计每天的总分钟，输出一个机器可读的报告。不会读取个人文件，不包含姓名或账号。临时目录自动清理。',
 concept:'文件输入到输出是三个步骤：write_text把给定CSV文本写入临时文件，DictReader从实际文件对象读内容，按同科目累计。json.dump把整个报告写入另一文件，json.load回读校验；不能用Python字典的str替代JSON。每条分数无效时计错不累加。临时目录自动删除，不使用用户设备路径、不声称永久作品文件。',
 summary:'使用真实临时文件和CSV、JSON标准库完成可重复的读写闭环，先验证字段与数据，再累计，最后回读报告。文件保存机制与课堂作品草稿保存不同。',
 next:{id:'P3-U1-PROJECT',title:'个人学习统计器（综合项目）'},
 fields:[{key:'log_text',label:'虚构CSV（竖线表示换行）',kind:'text',initial:['subject,minutes',...initial].join('|')}],
 demo:{source,inputs:make(initial)},
 gates:[
  {title:'报告必须是有效JSON文件',prompt:'错误程序把Python字典的str直接写进真实文件。使用json.dump修复，再读取有效CSV、仅表头和错误输入。',starter:invalidJson,hints:['Python字典显示与标准JSON文本不同。','json.dump把结构化数据写入文件，json.load从文件读取。','保留with文件对象，恢复json.dump(summary,out,ensure_ascii=False,sort_keys=True)。'],cases:cases([make(initial),make(['Read,1']),make([]),make(['Code,0']),{log_text:'x,y|Math,20'},{log_text:''}])},
  {title:'累计同科目，不覆盖旧记录',prompt:'错误统计每次覆盖同科目旧分钟。修复字典累计，验证重复科目、三个科目、非法分钟、空表。',starter:lastOnly,hints:['同一科目可能出现多次。','get(subject,0)读取已有累计值，没有则取0。','恢复totals[subject]=totals.get(subject,0)+minutes。'],cases:cases([make(initial),make(['Math,1','Math,180']),make(['Code,3','Read,8','Code,2']),make(['Read,0','Code,181','Math,10']),make([]),make(['Read,2'])])}
 ],
 practice:{prompt:'给虚构学习统计器取名，修复图形输出。自己设计至少三条同科目重复记录，用真实文件阅读与回读验证；修改另一份数据，测试空表、非法表头、错误分钟，说明草稿保存与临时文件不一样。',starter:p3U1L06PracticeStarter}
}
