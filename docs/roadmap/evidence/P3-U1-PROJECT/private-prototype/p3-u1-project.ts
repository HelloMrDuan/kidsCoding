import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Separate capstone: aggregate a chosen day or full week; produce real CSV
// and JSON reports in a fixed temporary directory, independently read both.
const source=String.raw`import csv,json,re,tempfile
from pathlib import Path

def clean_label(label):
    value=re.sub(r'[/\\:*?"<>|]','',label.strip().replace(" ","_"))
    if not value or value in (".",".."):
        return None
    return value

def read_log(path,selected):
    totals={};valid=invalid=other=0
    with path.open("r",encoding="utf-8",newline="") as file:
        reader=csv.DictReader(file)
        if reader.fieldnames!=["day","subject","minutes"]:
            return None,"表头须为day,subject,minutes。"
        for row in reader:
            day=(row.get("day") or "").strip()
            subject=(row.get("subject") or "").strip()
            raw=(row.get("minutes") or "").strip()
            if None in row or not re.fullmatch(r"D[1-7]",day) or subject not in ("Math","Read","Code") or not re.fullmatch(r"[0-9]{1,3}",raw) or not 1<=int(raw)<=180:
                invalid+=1
                continue
            if selected!="ALL" and day!=selected:
                other+=1
                continue
            valid+=1
            totals[subject]=totals.get(subject,0)+int(raw)
    return {"totals":totals,"valid":valid,"invalid":invalid,"other":other,"minutes":sum(totals.values())},""

def save_reports(csv_path,json_path,summary):
    with csv_path.open("w",encoding="utf-8",newline="") as f:
        writer=csv.writer(f,lineterminator="\n")
        writer.writerow(["subject","minutes"])
        writer.writerows(sorted(summary["totals"].items()))
    with json_path.open("w",encoding="utf-8") as f:
        json.dump(summary,f,ensure_ascii=False,sort_keys=True)

def read_reports(csv_path,json_path):
    with csv_path.open("r",encoding="utf-8",newline="") as f:
        data={row["subject"]:int(row["minutes"]) for row in csv.DictReader(f)}
    with json_path.open("r",encoding="utf-8") as f:
        summary=json.load(f)
    return data,summary

def experiment(log_text,selected,label):
    if selected!="ALL" and not re.fullmatch(r"D[1-7]",selected):
        print("范围须为ALL或D1至D7。");return
    name=clean_label(label)
    if name is None:print("报告名称清理后不能为空。");return
    with tempfile.TemporaryDirectory(prefix="kc-week-") as folder:
        root=Path(folder);inp=root/"study.csv";out_csv=root/"totals.csv";out_json=root/"summary.json"
        inp.write_text(log_text.replace("|","\n"),encoding="utf-8")
        summary,error=read_log(inp,selected)
        if error:print(error);return
        save_reports(out_csv,out_json,summary)
        table,recovered=read_reports(out_csv,out_json)
        if table!=recovered["totals"] or recovered!=summary:
            print("CSV与JSON报告回读不一致。");return
        print("报告显示名称："+name)
        print("范围："+selected)
        print(f"有效记录：{recovered['valid']}，错误记录：{recovered['invalid']}，范围外有效记录：{recovered['other']}")
        print(f"合计：{recovered['minutes']} 分钟")
        for subject,minutes in sorted(table.items()):print(f"{subject}：{minutes} 分钟")
        print("真实CSV与JSON文件回读一致：是")
        if table:
            print("LINE 20 280 460 280")
            scale=max(table.values())
            for i,(subject,minutes) in enumerate(sorted(table.items())):
                x=60+i*130;y=280-200*minutes//scale
                print(f"POLYGON {x},280 {x},{y} {x+70},{y} {x+70},280")

experiment(log_text,selected,label)`
export const p3U1ProjectReference=source
const wrongFilter=source.replace('if selected!="ALL" and day!=selected:','if False:')
const wrongReport=source.replace('writer.writerows(sorted(summary["totals"].items()))','writer.writerows((subject,minutes+1) for subject,minutes in sorted(summary["totals"].items()))')
export const p3U1ProjectPracticeStarter=source.replace('name=clean_label(label)','name=clean_label("默认报告")  # TODO: 使用自己的展示名称')
function oracle(input:UnitInputs){
 const selected=input.selected as string,label=input.label as string
 if(selected!=='ALL'&&!/^D[1-7]$/.test(selected))return '范围须为ALL或D1至D7。'
 const name=label.trim().replaceAll(' ','_').replace(/[/\\:*?"<>|]/g,'')
 if(!name||name==='.'||name==='..')return '报告名称清理后不能为空。'
 const rows=(input.log_text as string).split('|').filter(r=>r.length)
 if(!rows.length||rows[0]!=='day,subject,minutes')return '表头须为day,subject,minutes。'
 let valid=0,invalid=0,other=0;const totals=new Map<string,number>()
 for(const row of rows.slice(1)){
  const vals=row.split(','),day=(vals[0]??'').trim(),subject=(vals[1]??'').trim(),raw=(vals[2]??'').trim()
  if(vals.length!==3||!/^D[1-7]$/.test(day)||!['Math','Read','Code'].includes(subject)||!/^\d{1,3}$/.test(raw)||Number(raw)<1||Number(raw)>180){invalid++;continue}
  if(selected!=='ALL'&&selected!==day){other++;continue}
  valid++;totals.set(subject,(totals.get(subject)??0)+Number(raw))
 }
 const sorted=[...totals.entries()].sort((a,b)=>a[0].localeCompare(b[0])),total=sorted.reduce((n,[,v])=>n+v,0)
 const lines=['报告显示名称：'+name,'范围：'+selected,`有效记录：${valid}，错误记录：${invalid}，范围外有效记录：${other}`,`合计：${total} 分钟`,...sorted.map(([s,n])=>`${s}：${n} 分钟`),'真实CSV与JSON文件回读一致：是']
 if(sorted.length){lines.push('LINE 20 280 460 280');const scale=Math.max(...sorted.map(([,n])=>n));sorted.forEach(([,n],i)=>{const x=60+i*130,y=280-Math.floor(200*n/scale);lines.push(`POLYGON ${x},280 ${x},${y} ${x+70},${y} ${x+70},280`)})}
 return lines.join('\n')
}
const make=(rows:string[],selected='ALL',label='本周 学习'):UnitInputs=>({log_text:['day,subject,minutes',...rows].join('|'),selected,label})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const initial=['D1,Math,20','D1,Read,15','D2,Math,10','D2,Code,25','D3,Read,abc']
export const p3U1ProjectLesson:PythonUnitLesson={
 id:'P3-U1-PROJECT',title:'个人学习统计器',minutes:45,theme:'geometry',
 recap:'用虚构记录设计每周学习统计器：输入CSV、日期范围、清理显示名称，分别创建真实CSV与JSON报告并交叉校验。',
 objectives:['拆分CSV输入、清洗、范围筛选、累计和双格式报告回读。','用同一批虚构数据比较全周与某日，记录无效和范围外有效项目。','自己设计报告名称和数据、正常/空/错误测试、解释两项选择和同伴修改记录。'],
 story:'每个匿名学习记录仅有D1至D7、科目和分钟数。学生制作自己的统计器，可选择某一天或整周。报告名只用于展示，实际文件固定保存在隔离临时目录，无用户文件路径。',
 concept:'先读取CSV真实文件与校验字段；分钟缺失或非法计为错误，不静默修正；日期合法但不在选择范围内单独计数。总分钟按科目累加，写出CSV明细与JSON结构化摘要，再分别回读检查一致。清理展示名称不是直接使用路径，临时文件自动删除。',
 summary:'用真实文件/CSV/JSON完成输入、清洗、筛选、统计、双格式输出和交叉校验；单日和整周可比较。保存原课堂草稿用于重开，正式作品及独立同伴验收仍需完成。',
 next:{id:'P3-U2-L01',title:'计算平均与中位数'},
 fields:[{key:'log_text',label:'虚构CSV（竖线分行）',kind:'text',initial:['day,subject,minutes',...initial].join('|')},{key:'selected',label:'ALL或D1至D7',kind:'text',initial:'ALL'},{key:'label',label:'展示名称（非路径）',kind:'text',initial:'本周 学习'}],
 demo:{source,inputs:make(initial)},
 gates:[
  {title:'筛选范围不是忽略其他记录',prompt:'错误程序不筛选日期。修复选择D1/D2的范围判断，保持无效记录计数与范围外有效记录区分。',starter:wrongFilter,hints:['缺失记录和日期在范围外不是一回事。','ALL不筛选；其他范围只统计相同的day。','恢复 if selected!="ALL" and day!=selected: other+=1; continue。'],cases:cases([make(initial,'D1'),make(initial,'D2'),make(initial,'D7'),make(initial),make([],'D1'),make(initial,'D0')])},
  {title:'两份报告必须一致',prompt:'错误程序写CSV时多加1分钟。修复实际CSV写入，保留JSON回读和双格式一致性校验。',starter:wrongReport,hints:['CSV和JSON从同一份统计产生。','独立回读能验证文件输出真实准确。','writer.writerows(sorted(summary["totals"].items()))，不要改分钟。'],cases:cases([make(initial),make(initial,'D1'),make(['D7,Code,180'],'D7'),make([]),make(['D1,Math,0']),make(initial,'ALL','///')])}
 ],
 practice:{prompt:'给自己的统计器取一个展示名称，修复默认名称覆盖。设计至少三天记录，比较ALL与单日，测试空表、非法输入及空名称。写输入/处理/输出草图、两项技术选择和一次修复，请同伴使用匿名数据试验并保留前后记录。',starter:p3U1ProjectPracticeStarter}
}
