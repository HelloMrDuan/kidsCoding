import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Inherited #352 log filtering, authentic Python logging to a temporary in-memory
// buffer using synthetic timestamps only. No machine logs, environment, or files.
const source=String.raw`import json,io,logging

LEVELS={"INFO":logging.INFO,"WARNING":logging.WARNING,"ERROR":logging.ERROR}

def read_logs(text,level):
    if level not in ("全部",*LEVELS):return None
    try:rows=json.loads(text)
    except ValueError:return None
    if not isinstance(rows,list) or len(rows)>6:return None
    for r in rows:
        if not isinstance(r,dict) or not isinstance(r.get("时间"),str) or not r["时间"].strip() or r.get("级别") not in LEVELS or not isinstance(r.get("消息"),str) or not r["消息"].strip():return None
    return rows

def select(rows,level):
    return [r for r in rows if level=="全部" or r["级别"]==level]

def record(rows):
    stream=io.StringIO()
    logger=logging.Logger("kc-demo",logging.DEBUG)
    handler=logging.StreamHandler(stream)
    handler.setFormatter(logging.Formatter("[%(stamp)s] %(levelname)s: %(message)s"))
    logger.addHandler(handler)
    try:
        for r in rows:
            logger.log(LEVELS[r["级别"]],r["消息"],extra={"stamp":r["时间"]})
        handler.flush()
        return stream.getvalue().rstrip("\n")
    finally:
        logger.removeHandler(handler);handler.close()

def experiment(text,level):
    level=level.strip();rows=read_logs(text,level)
    if rows is None:
        print("模拟日志输入错误：最多6条，时间与消息非空，级别INFO/WARNING/ERROR或全部。");return
    selected=select(rows,level)
    print("虚构日志（实际Python logging写入内存，不读系统日志或文件）")
    print("旧日志结果：")
    print(record(selected) if selected else "没有匹配的日志")
    counts=[sum(r["级别"]==k for r in selected) for k in ("INFO","WARNING","ERROR")]
    print(f"记录数：{len(selected)}；INFO={counts[0]}，WARNING={counts[1]}，ERROR={counts[2]}")
    print("三柱从左至右代表三种实际匹配级别；零记录用点。")
    print("LINE 20 280 460 280")
    peak=max(1,max(counts))
    for i,n in enumerate(counts):
        x=70+140*i;y=280-200*n//peak
        if n:print(f"POLYGON {x},280 {x},{y} {x+80},{y} {x+80},280")
        else:print(f"DOT {x+40} 280 4")

experiment(text,level)`
export const p3U4L04Reference=source
const wrongAll=source.replace('return [r for r in rows if level=="全部" or r["级别"]==level]','return rows')
const wrongThreshold=source.replace('level=="全部" or r["级别"]==level','level=="全部" or LEVELS[r["级别"]]>=LEVELS[level]')
export const p3U4L04PracticeStarter=source.replace('y=280-200*n//peak','y=200  # TODO: 依据真实计数')
const err='模拟日志输入错误：最多6条，时间与消息非空，级别INFO/WARNING/ERROR或全部。'
const levels=['INFO','WARNING','ERROR']
function oracle(input:UnitInputs){
 let data:unknown;try{data=JSON.parse(input.text as string)}catch{return err}
 const level=(input.level as string).trim()
 if(!['全部',...levels].includes(level)||!Array.isArray(data)||data.length>6)return err
 const rows:{time:string,lvl:string,msg:string}[]=[]
 for(const r of data){
  if(!r||typeof r!=='object'||Array.isArray(r)||typeof r['时间']!=='string'||!r['时间'].trim()||!levels.includes(r['级别'])||typeof r['消息']!=='string'||!r['消息'].trim())return err
  rows.push({time:r['时间'],lvl:r['级别'],msg:r['消息']})
 }
 const sel=rows.filter(r=>level==='全部'||r.lvl===level),counts=levels.map(l=>sel.filter(r=>r.lvl===l).length)
 const lines=['虚构日志（实际Python logging写入内存，不读系统日志或文件）','旧日志结果：',...(sel.length?sel.map(r=>`[${r.time}] ${r.lvl}: ${r.msg}`):['没有匹配的日志']),`记录数：${sel.length}；INFO=${counts[0]}，WARNING=${counts[1]}，ERROR=${counts[2]}`,'三柱从左至右代表三种实际匹配级别；零记录用点。','LINE 20 280 460 280']
 const peak=Math.max(1,...counts);counts.forEach((n,i)=>{const x=70+140*i,y=280-Math.floor(200*n/peak);lines.push(n?`POLYGON ${x},280 ${x},${y} ${x+80},${y} ${x+80},280`:`DOT ${x+40} 280 4`)})
 return lines.join('\n')
}
const r=(时间:string,级别:string,消息:string)=>({时间,级别,消息})
const a=r('2026-10-30 10:00','INFO','程序启动'),b=r('2026-10-30 10:01','WARNING','磁盘空间不足'),c=r('2026-10-30 10:02','ERROR','保存失败')
const make=(rows:unknown[],level='全部'):UnitInputs=>({text:JSON.stringify(rows),level})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U4L04Lesson:PythonUnitLesson={
 id:'P3-U4-L04',title:'记录程序日志',minutes:35,theme:'geometry',
 recap:'批量处理后脚本需要清楚的运行记录。本课沿用旧教案虚构INFO、WARNING、ERROR事件，真实Python logging把指定记录写入内存，不访问真实系统日志。',
 objectives:['校验虚构时间、消息和级别，理解记录的格式。','按精确级别或全部筛选，在真实内存日志中核对输出。','通过实际三类记录计数图验证筛选结果，记录正常、警告和错误测试。'],
 story:'虚构程序有启动、警告和保存失败三条记录，老师想快速查看某一级别。我们使用本地合成事件测试程序。',
 concept:'INFO、WARNING、ERROR表达不同运行情况。本课筛选的是精确级别，不是常见日志过滤器的最低级别阈值。使用独立Logger和StringIO内存Handler生成指定格式，保留虚构时间，不读取系统或用户日志。',
 summary:'日志让执行过程可查，筛选与记录必须区分。真实内存日志仅处理虚构示例，不是系统日志。',
 next:{id:'P3-U4-L05',title:'模拟定时提醒'},
 fields:[{key:'text',label:'虚构日志JSON（勿使用真实系统日志）',kind:'text',initial:JSON.stringify([a,b,c])},{key:'level',label:'全部、INFO、WARNING 或 ERROR',kind:'text',initial:'全部'}],
 demo:{source,inputs:make([a,b,c])},
 gates:[
  {title:'按指定级别筛选',prompt:'错误版返回全部。恢复选择逻辑，测试只看ERROR、WARNING、INFO、全部和无匹配。',starter:wrongAll,hints:['全部才返回全部记录。','指定级别必须匹配该条记录。','恢复 level=="全部" or r["级别"]==level。'],cases:cases([make([a,b,c],'ERROR'),make([a,b,c],'WARNING'),make([a,b,c],'INFO'),make([a,b,c],'全部'),make([a],'WARNING'),make([a],'DEBUG')])},
  {title:'精确级别不是最低级别',prompt:'错误版把指定级别当作最低阈值，WARNING时仍返回ERROR。修复等值判断，比较实际输出。',starter:wrongThreshold,hints:['本课约定精确筛选。','WARNING与ERROR不是同一级别。','使用 r["级别"]==level，不使用>=。'],cases:cases([make([a,b,c],'INFO'),make([a,b,c],'WARNING'),make([a,b,c],'ERROR'),make([a,b],'全部'),make([a],'ERROR'),make([r('虚构','DEBUG','无效')],'全部')])}
 ],
 practice:{prompt:'给虚构日志工具取名，修复固定柱高，查看全部、INFO、WARNING、ERROR；新增虚构事件、重复级别和非法字段。解释精确筛选与实际系统最低级别的区别。',starter:p3U4L04PracticeStarter}
}
