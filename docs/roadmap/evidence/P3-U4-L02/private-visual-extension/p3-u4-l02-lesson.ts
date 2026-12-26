import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Historical #346 fictional mail fixtures; no mailbox, actual messages,
// real recipients, sending, or external account access.
const source=String.raw`import json

def read_mails(text,keyword,mode):
    if not keyword or mode not in ("全部","未读"):return None
    try:rows=json.loads(text)
    except ValueError:return None
    if not isinstance(rows,list) or len(rows)>6:return None
    for r in rows:
        if not isinstance(r,dict) or not isinstance(r.get("发件人"),str) or not r["发件人"].strip() or not isinstance(r.get("主题"),str) or not r["主题"].strip() or type(r.get("已读")) is not bool:return None
    return rows

def select(rows,keyword,mode):
    return [r for r in rows if keyword in r["主题"] and (mode=="全部" or not r["已读"])]

def experiment(text,keyword,mode):
    keyword=keyword.strip();mode=mode.strip()
    rows=read_mails(text,keyword,mode)
    if rows is None:
        print("模拟邮件输入错误：非空关键词、全部/未读、最多6条虚构邮件及布尔已读状态。");return
    selected=select(rows,keyword,mode)
    print("本地模拟邮件筛选（未连接真实邮箱）")
    print("旧筛选结果：")
    for r in selected:print(r["发件人"]+"："+r["主题"])
    if not selected:print("没有匹配的邮件")
    unread=sum(not r["已读"] for r in selected)
    print(f"匹配数：{len(selected)}；匹配的未读：{unread}")
    print("每个方块对应匹配示例邮件，大圆标记未读。")
    for i,r in enumerate(selected):
        x=35+i*70
        print(f"POLYGON {x},105 {x+55},105 {x+55},175 {x},175")
        if not r["已读"]:print(f"DOT {x+27} 80 12")

experiment(text,keyword,mode)`
export const p3U4L02Reference=source
const wrongKeyword=source.replace('keyword in r["主题"] and (mode=="全部" or not r["已读"])','mode=="全部" or not r["已读"]')
const wrongUnread=source.replace('keyword in r["主题"] and (mode=="全部" or not r["已读"])','keyword in r["主题"]')
export const p3U4L02PracticeStarter=source.replace('if not r["已读"]:print(f"DOT {x+27} 80 12")','pass  # TODO: 显示未读标记')
const err='模拟邮件输入错误：非空关键词、全部/未读、最多6条虚构邮件及布尔已读状态。'
function oracle(input:UnitInputs){
 let data:unknown;try{data=JSON.parse(input.text as string)}catch{return err}
 const keyword=(input.keyword as string).trim(),mode=(input.mode as string).trim()
 if(!keyword||!['全部','未读'].includes(mode)||!Array.isArray(data)||data.length>6)return err
 const rows:{sender:string,subject:string,read:boolean}[]=[]
 for(const r of data){
  if(!r||typeof r!=='object'||Array.isArray(r)||typeof r['发件人']!=='string'||!r['发件人'].trim()||typeof r['主题']!=='string'||!r['主题'].trim()||typeof r['已读']!=='boolean')return err
  rows.push({sender:r['发件人'],subject:r['主题'],read:r['已读']})
 }
 const sel=rows.filter(r=>r.subject.includes(keyword)&&(mode==='全部'||!r.read)),unread=sel.filter(r=>!r.read).length
 const lines=['本地模拟邮件筛选（未连接真实邮箱）','旧筛选结果：',...(sel.length?sel.map(r=>r.sender+'：'+r.subject):['没有匹配的邮件']),`匹配数：${sel.length}；匹配的未读：${unread}`,'每个方块对应匹配示例邮件，大圆标记未读。']
 sel.forEach((r,i)=>{const x=35+70*i;lines.push(`POLYGON ${x},105 ${x+55},105 ${x+55},175 ${x},175`);if(!r.read)lines.push(`DOT ${x+27} 80 12`)})
 return lines.join('\n')
}
const msg=(发件人:string,主题:string,已读:unknown)=>({发件人,主题,已读})
const a=msg('老师','作业提醒',false),b=msg('班长','课程通知',true),c=msg('同学','作业答案',false),e=msg('班长','作业通知',true)
const make=(rows:unknown[],keyword='作业',mode='全部'):UnitInputs=>({text:JSON.stringify(rows),keyword,mode})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U4L02Lesson:PythonUnitLesson={
 id:'P3-U4-L02',title:'筛选邮件模拟数据',minutes:35,theme:'geometry',
 recap:'按星期筛虚构任务后，再学习两条件筛选。这里使用合成邮件示例，不连接真实邮箱，也不发送任何消息。',
 objectives:['验证虚构邮件JSON结构、主题与布尔已读状态。','主题包含关键词且满足全部/未读模式；保持原记录顺序。','比较筛选前后和匹配未读数，真实图形验证两个条件。'],
 story:'虚构组员收到几张合成通知卡片，用关键词和已读状态找出需要查看的示例。不会读任何真实邮箱。',
 concept:'关键词匹配只检查主题，未读模式还必须满足已读为false；两个条件用and结合。全模式不限制已读状态。空关键词或非法模式应提示，未匹配不代表错误。',
 summary:'组合条件可精确筛选，原始合成记录不改，不连接邮箱、不读取个人通信。',
 next:{id:'P3-U4-L03',title:'表格批量转换'},
 fields:[{key:'text',label:'仅虚构邮件JSON（勿粘贴真实邮件）',kind:'text',initial:JSON.stringify([a,b,c])},{key:'keyword',label:'主题关键词',kind:'text',initial:'作业'},{key:'mode',label:'全部或未读',kind:'text',initial:'全部'}],
 demo:{source,inputs:make([a,b,c])},
 gates:[
  {title:'必须检查主题关键词',prompt:'错误程序只看已读条件，没有查关键词。恢复主题包含条件；测试匹配和不匹配。',starter:wrongKeyword,hints:['关键词只能匹配主题。','符合模式还要符合关键词。','恢复 keyword in r["主题"] and (...)。'],cases:cases([make([a,b,c]),make([a,b],'课程','全部'),make([a,b],'课程','未读'),make([a],'新闻','全部'),make([a],'作业','全部'),make([a],'','全部')])},
  {title:'未读模式只留未读邮件',prompt:'错误程序忽略模式。修复条件，检查已读匹配不应在未读模式显示。',starter:wrongUnread,hints:['全部模式不限已读。','未读模式要求 not r["已读"]。','关键词和模式条件同时满足。'],cases:cases([make([a,e],'作业','未读'),make([a,e],'作业','全部'),make([b],'课程','未读'),make([a],'作业','随便'),make([msg('假名','作业',1)],'作业','未读'),make([],'作业','全部')])}
 ],
 practice:{prompt:'给模拟邮件筛选器取名，修复未读图标显示。仅修改虚构记录，比较多个关键词与全部/未读模式；测试无匹配、错误模式和不正确的布尔值，不输入真实邮件或账号。',starter:p3U4L02PracticeStarter}
}
