import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// V2 visual extension of old closed draft #310 percentage arithmetic.
// True sector polygons derived from the corrected percentages; no static art.
const source=String.raw`import csv,io,re,math
from fractions import Fraction

def read_budget(text,digits):
    if digits not in (0,1,2):return None
    reader=csv.DictReader(io.StringIO(text.replace("|","\n")))
    if reader.fieldnames!=["项目","金额"]:return None
    rows=[]
    for row in reader:
        name=(row.get("项目") or "").strip()
        raw=(row.get("金额") or "").strip()
        if None in row or not name or any(k==name for k,v in rows) or not re.fullmatch(r"[0-9]{1,5}",raw) or int(raw)>10000:return None
        rows.append((name,int(raw)))
    if not 2<=len(rows)<=8 or not sum(v for k,v in rows):return None
    return rows

def shares(rows,digits):
    scale=10**digits
    total=sum(v for k,v in rows)
    units=[round(Fraction(v*100*scale,total)) for k,v in rows]
    best=max(range(len(rows)),key=lambda i:rows[i][1])
    units[best]+=100*scale-sum(units)
    return units

def decimal(units,d):
    scale=10**d
    return str(units//scale)+(("." +str(units%scale).zfill(d)) if d else "")

def draw(units,total_units):
    pos=0
    for value in units:
        size=value
        if not size:continue
        steps=max(1,math.ceil(size*36/total_units))
        points=["240,180"]
        for j in range(steps+1):
            angle=-math.pi/2+2*math.pi*(pos+size*j/steps)/total_units
            x=math.floor(240+120*math.cos(angle)+0.5)
            y=math.floor(180+120*math.sin(angle)+0.5)
            points.append(f"{x},{y}")
        print("POLYGON "+" ".join(points))
        pos+=size

def experiment(text,digits):
    rows=read_budget(text,digits)
    if rows is None:
        print("需2至8项不同的虚构预算，金额0至10000整数且总额大于0，小数位0至2。");return
    units=shares(rows,digits)
    print("旧占比结果：")
    for (name,value),p in zip(rows,units):print(f"{name}：{value} ({decimal(p,digits)}%)")
    print(f"合计：{decimal(sum(units),digits)}%")
    print("从顶部顺时针按占比绘制，零份额无扇区；很小角度可能低于像素分辨率。")
    draw(units,100*10**digits)

experiment(text,digits)`
export const p3U2L04Reference=source
const wrongBalance=source.replace('units[best]+=100*scale-sum(units)','pass')
const wrongItem=source.replace('units[best]+=100*scale-sum(units)','units[0]+=100*scale-sum(units)')
export const p3U2L04PracticeStarter=source.replace('size=value','size=total_units//len(units)  # TODO: 真实份额')
function rnd(a:number,b:number){const q=Math.floor(a/b),r=a%b;return q+(2*r>b||(2*r===b&&q%2===1)?1:0)}
const error='需2至8项不同的虚构预算，金额0至10000整数且总额大于0，小数位0至2。'
function oracle(input:UnitInputs){
 const d=input.digits as number,raws=(input.text as string).split('|').filter(r=>r.length)
 if(![0,1,2].includes(d)||raws[0]!=='项目,金额')return error
 const rows:[string,number][]=[]
 for(const row of raws.slice(1)){
  const [k0,v0,...extra]=row.split(','),k=(k0??'').trim(),v=(v0??'').trim()
  if(extra.length||!k||rows.some(([t])=>t===k)||!/^\d{1,5}$/.test(v)||Number(v)>10000)return error
  rows.push([k,Number(v)])
 }
 const total=rows.reduce((n,[,v])=>n+v,0)
 if(rows.length<2||rows.length>8||!total)return error
 const scale=10**d,whole=100*scale,units=rows.map(([,v])=>rnd(v*whole,total))
 const best=rows.findIndex(([,v])=>v===Math.max(...rows.map(([,x])=>x)))
 units[best]+=whole-units.reduce((sum,n)=>sum+n,0)
 const dec=(n:number)=>String(Math.floor(n/scale))+(d?'.'+String(n%scale).padStart(d,'0'):'')
 const lines=['旧占比结果：',...rows.map(([k,v],i)=>`${k}：${v} (${dec(units[i])}%)`),`合计：${dec(units.reduce((a,b)=>a+b,0))}%`,'从顶部顺时针按占比绘制，零份额无扇区；很小角度可能低于像素分辨率。']
 let pos=0
 for(const size of units){
  if(!size)continue
  const steps=Math.max(1,Math.ceil(size*36/whole)),points=['240,180']
  for(let j=0;j<=steps;j++){
   const angle=-Math.PI/2+2*Math.PI*(pos+size*j/steps)/whole
   points.push(Math.floor(240+120*Math.cos(angle)+0.5)+','+Math.floor(180+120*Math.sin(angle)+0.5))
  }
  lines.push('POLYGON '+points.join(' '));pos+=size
 }
 return lines.join('\n')
}
const make=(rows:string[],digits=1):UnitInputs=>({text:['项目,金额',...rows].join('|'),digits})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const demo=['餐饮,300','交通,200','学习,500']
export const p3U2L04Lesson:PythonUnitLesson={
 id:'P3-U2-L04',title:'预算组成饼图',minutes:40,theme:'geometry',
 recap:'旧教案会计算预算的百分比，并把四舍五入差额补到最大项。本课保留原结果，用真实百分比计算圆的扇区，看到部分与整体的关系。',
 objectives:['读入虚构预算CSV，计算每项占比与总额。','按指定小数位舍入，差额补给最大金额的第一项，合计100%。','从真实百分比生成实际扇区坐标；改变金额、精度和零项观察占比。'],
 story:'虚构小组把预算分给学习、餐饮和交通。用饼图显示全部金额的组成，比较不同支出的部分。',
 concept:'份额等于金额/总额×100；四舍五入后合计未必100%，将差额补到最大金额的第一项（相同最大取最先出现），使显示占比合计100%。圆的各扇区按修正后的实际占比，从顶端顺时针计算角度；零份额不画，微小份额可能像素不可见。',
 summary:'饼图将百分比变成圆的角度，所有显示份额合计100%。调整舍入差额不改变实际金额，解释修正规则和量化限制。',
 next:{id:'P3-U2-L05',title:'识别异常数据'},
 fields:[{key:'text',label:'虚构预算CSV（竖线分行）',kind:'text',initial:['项目,金额',...demo].join('|')},{key:'digits',label:'百分比小数位（0至2）',kind:'number',initial:'1'}],
 demo:{source,inputs:make(demo)},
 gates:[
  {title:'舍入后仍需合计100%',prompt:'错误程序只做四舍五入，没有补齐差额。修复旧教案三等份、不同份额及错误边界。',starter:wrongBalance,hints:['单份舍入可能导致总和99.9或100.1。','计算100%-各份额合计的差额。','恢复 units[best]+=100*scale-sum(units)。'],cases:cases([make(['零食,1','文具,1','交通,1']),make(['A,1','B,1','C,4']),make(['A,2','B,2','C,3']),make(demo),make(['A,0','B,0']),make(['A,10','B,'])])},
  {title:'差额补给最大金额的第一项',prompt:'错误程序总把差额补第一项，即使它不是最大金额。恢复最大项规则，比较不同排序。',starter:wrongItem,hints:['第一项并不一定金额最大。','max对相同最大值取最先出现的索引。','恢复 units[best] 的补齐索引，而非固定0。'],cases:cases([make(['A,1','B,1','C,4']),make(['A,2','B,2','C,3']),make(['A,1','B,4','C,1']),make(['A,1','B,1','C,1']),make(['A,0','B,100']),make(demo)])}
 ],
 practice:{prompt:'给你的预算饼图取名，修复固定等分扇区。分别运行300/200/500、三个1、带零值及金额变化；切换0/1/2位，检查百分比是否合计100%、角度与实际占比一致。',starter:p3U2L04PracticeStarter}
}
