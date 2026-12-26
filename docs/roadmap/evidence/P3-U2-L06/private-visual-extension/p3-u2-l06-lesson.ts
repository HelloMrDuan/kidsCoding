import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// V2 graphical composite of the old #318 exact campus_report fixtures.
// Synthetic bounded integers, corrected shares, true output coordinates.
const source=String.raw`import csv,io,re,math
from fractions import Fraction

def parse(text,threshold,digits):
    if digits not in (0,1,2) or not re.fullmatch(r"[0-9](?:\.[0-9]{1,2})?",threshold):return None,None
    t=Fraction(threshold)
    if not Fraction(1,10)<=t<=5:return None,None
    reader=csv.DictReader(io.StringIO(text.replace("|","\n")))
    if reader.fieldnames!=["项目","数值"]:return None,None
    rows=[]
    for row in reader:
        k=(row.get("项目") or "").strip();raw=(row.get("数值") or "").strip()
        if None in row or not k or any(a==k for a,b in rows) or not re.fullmatch(r"[0-9]{1,4}",raw) or int(raw)>1000:return None,None
        rows.append((k,int(raw)))
    if not 3<=len(rows)<=6 or not sum(v for k,v in rows) or len({v for k,v in rows})==1:return None,None
    return rows,t

def calculate(rows,t,digits):
    values=[v for k,v in rows];ordered=sorted(values);n=len(values);total=sum(values)
    avg=Fraction(total,n);med=Fraction(ordered[n//2]) if n%2 else Fraction(ordered[n//2-1]+ordered[n//2],2)
    var=sum((v-avg)**2 for v in values)/n
    flags=[(v-avg)**2>t*t*var for v in values]
    whole=100*10**digits
    units=[round(Fraction(v*whole,total)) for v in values]
    best=values.index(max(values))
    units[best]+=whole-sum(units)
    bars=[max(1,round(Fraction(v*20,max(values)))) if v else 0 for v in values]
    return avg,med,units,bars,flags

def fmt(v,digits):
    k=10**digits;x=round(v*k)
    return str(x//k)+(f".{x%k:0{digits}d}" if digits else "")

def draw(rows,avg,units,bars,flags,digits):
    print("LINE 20 20 20 230")
    for i,b in enumerate(bars):
        y=30+i*32
        if not b:print(f"DOT 20 {y+9} 4")
        else:
            x=20+10*b
            print(f"POLYGON 20,{y} {x},{y} {x},{y+20} 20,{y+20}")
    whole=100*10**digits;pos=0
    for size in units:
        if not size:continue
        steps=max(1,math.ceil(size*30/whole));points=["355,120"]
        for j in range(steps+1):
            a=-math.pi/2+2*math.pi*(pos+size*j/steps)/whole
            points.append(f"{math.floor(355+90*math.cos(a)+0.5)},{math.floor(120+90*math.sin(a)+0.5)}")
        print("POLYGON "+" ".join(points));pos+=size
    values=[v for k,v in rows];lo=min(values);hi=max(values)
    y=lambda v:330-round(Fraction(70)*(v-lo)/(hi-lo))
    print(f"LINE 20 {y(avg)} 460 {y(avg)}")
    for i,(v,flag) in enumerate(zip(values,flags)):
        x=40+round(Fraction(400*i,len(values)-1))
        print(f"DOT {x} {y(v)} {12 if flag else 6}")

def experiment(text,threshold,digits):
    rows,t=parse(text,threshold,digits)
    if rows is None:
        print("需3至6项不同项目，数值0至1000整数且有差异、总额大于0；阈值0.1至5、小数位0至2。");return
    avg,med,units,bars,flags=calculate(rows,t,digits)
    print(f"平均：{fmt(avg,digits)}；中位数：{fmt(med,digits)}")
    print("占比：")
    for (name,v),u in zip(rows,units):print(f"{name}：{v} ({fmt(Fraction(u,10**digits),digits)}%)")
    print("柱状：")
    for (name,v),b in zip(rows,bars):print(f"{name}：{'#'*b} ({v})")
    print("异常：")
    selected=[f"{k}：{v}" for (k,v),flag in zip(rows,flags) if flag]
    print("\n".join(selected) if selected else "无异常")
    print("占比合计："+fmt(Fraction(sum(units),10**digits),digits)+"%")
    print("左为柱形、右为饼形、下方横线和圆为异常图；全部来自同一数据。")
    draw(rows,avg,units,bars,flags,digits)

experiment(text,threshold,digits)`
export const p3U2L06Reference=source
const wrongShare=source.replace('units[best]+=whole-sum(units)','pass')
const wrongFlag=source.replace('(v-avg)**2>t*t*var','(v-avg)**2>=t*t*var')
export const p3U2L06PracticeStarter=source.replace('    draw(rows,avg,units,bars,flags,digits)','    pass  # TODO: 绘制三份实际图形')
function rnd(a:number,b:number){const q=Math.floor(a/b),r=a%b;return q+(2*r>b||(2*r===b&&q%2===1)?1:0)}
const error='需3至6项不同项目，数值0至1000整数且有差异、总额大于0；阈值0.1至5、小数位0至2。'
function oracle(input:UnitInputs){
 const t0=input.threshold as string,d=input.digits as number,raws=(input.text as string).split('|').filter(r=>r.length)
 if(![0,1,2].includes(d)||!/^\d(?:\.\d{1,2})?$/.test(t0)||Number(t0)<0.1||Number(t0)>5||raws[0]!=='项目,数值')return error
 const rows:[string,number][]=[]
 for(const row of raws.slice(1)){
  const [k0,v0,...extra]=row.split(','),k=(k0??'').trim(),v=(v0??'').trim()
  if(extra.length||!k||rows.some(([x])=>x===k)||!/^\d{1,4}$/.test(v)||Number(v)>1000)return error
  rows.push([k,Number(v)])
 }
 const vs=rows.map(([,v])=>v),n=vs.length,sorted=[...vs].sort((a,b)=>a-b),sum=vs.reduce((a,b)=>a+b,0)
 if(n<3||n>6||!sum||new Set(vs).size===1)return error
 const scale=10**d,whole=100*scale,mn=n%2?sorted[(n-1)/2]:sorted[n/2-1]+sorted[n/2],md=n%2?1:2
 const fmt=(a:number,b=1)=>{const x=rnd(a*scale,b);return Math.floor(x/scale)+(d?'.'+String(x%scale).padStart(d,'0'):'')}
 const vn=vs.reduce((s,v)=>s+(n*v-sum)**2,0),t=Math.round(Number(t0)*100),flags=vs.map(v=>(n*v-sum)**2*n*10000>t*t*vn)
 const units=vs.map(v=>rnd(v*whole,sum)),best=vs.indexOf(Math.max(...vs));units[best]+=whole-units.reduce((a,b)=>a+b,0)
 const bars=vs.map(v=>v?Math.max(1,rnd(20*v,Math.max(...vs))):0)
 const selected=rows.filter((_,i)=>flags[i]).map(([k,v])=>`${k}：${v}`)
 const lines=[`平均：${fmt(sum,n)}；中位数：${fmt(mn,md)}`,'占比：',...rows.map(([k,v],i)=>`${k}：${v} (${fmt(units[i],scale)}%)`),'柱状：',...rows.map(([k,v],i)=>`${k}：${'#'.repeat(bars[i])} (${v})`),'异常：',...(selected.length?selected:['无异常']),'占比合计：'+fmt(units.reduce((a,b)=>a+b,0),scale)+'%','左为柱形、右为饼形、下方横线和圆为异常图；全部来自同一数据。','LINE 20 20 20 230']
 bars.forEach((b,i)=>{const y=30+i*32,x=20+10*b;lines.push(b?`POLYGON 20,${y} ${x},${y} ${x},${y+20} 20,${y+20}`:`DOT 20 ${y+9} 4`)})
 let pos=0;for(const size of units){if(!size)continue;const steps=Math.max(1,Math.ceil(size*30/whole)),pts=['355,120'];for(let j=0;j<=steps;j++){const a=-Math.PI/2+2*Math.PI*(pos+size*j/steps)/whole;pts.push(Math.floor(355+90*Math.cos(a)+0.5)+','+Math.floor(120+90*Math.sin(a)+0.5))}lines.push('POLYGON '+pts.join(' '));pos+=size}
 const lo=Math.min(...vs),hi=Math.max(...vs),y=(a:number,b=1)=>330-rnd(70*(a-lo*b),(hi-lo)*b)
 lines.push(`LINE 20 ${y(sum,n)} 460 ${y(sum,n)}`)
 vs.forEach((v,i)=>lines.push(`DOT ${40+rnd(400*i,n-1)} ${y(v)} ${flags[i]?12:6}`))
 return lines.join('\n')
}
const make=(rows:string[],threshold='1',digits=1):UnitInputs=>({text:['项目,数值',...rows].join('|'),threshold,digits})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const demo=['跑步,30','跳绳,20','游泳,10']
export const p3U2L06Lesson:PythonUnitLesson={
 id:'P3-U2-L06',title:'生成校园数据报告',minutes:45,theme:'geometry',
 recap:'本单元旧整合教案已有平均与中位、占比、柱状和异常文本报告。现在保留原结果，把三种图形由同一份虚构数据实时生成。',
 objectives:['从一份虚构CSV数据计算原教案四项真实统计结果。','用实际数值比例绘制柱形、饼形及异常点图，检查占比总和和阈值。','修改输入和阈值，比对不同图形的用途，保留验证证据。'],
 story:'虚构校园活动数据可用多种图说明不同的问题。将真实统计结果整合为一个报告，避免每张图用不同输入。',
 concept:'柱图比较大小，饼图展示部分占整体，异常图比较偏离平均。占比舍入差额补到最大项；异常使用严格大于总体标准差倍数。每种图形直接来自同一份实际计算，不把文本图误认作交互图。',
 summary:'用同一份输入计算平均、中位数、占比、柱形和异常标记。真实图形帮助理解，但仍需读具体数值和边界。',
 next:{id:'P3-U2-PROJECT',title:'生成校园数据报告（综合项目）'},
 fields:[{key:'text',label:'虚构校园CSV（竖线分行）',kind:'text',initial:['项目,数值',...demo].join('|')},{key:'threshold',label:'异常阈值（0.1至5）',kind:'text',initial:'1'},{key:'digits',label:'小数位（0至2）',kind:'number',initial:'1'}],
 demo:{source,inputs:make(demo)},
 gates:[
  {title:'占比必须合计100%',prompt:'错误程序遗漏舍入差额。恢复最大项补齐，核对不同数据、精度和非法输入。',starter:wrongShare,hints:['舍入后合计不一定100%。','取合计差额修正最大项。','恢复units[best]+=whole-sum(units)。'],cases:cases([make(['A,1','B,1','C,4']),make(['A,2','B,2','C,3']),make(['A,1','B,1','C,4'],'1',0),make(demo),make(['A,10','B,abc','C,12']),make(['A,1','B,1','C,1'])])},
  {title:'异常是严格超过阈值',prompt:'错误程序把刚好等于阈值的点也判成异常。恢复严格大于，用边界与正常/异常数据检验。',starter:wrongFlag,hints:['规则是超过，而不是达到。','精确比较平方和总体方差倍数。','恢复(v-avg)**2>t*t*var，保留真实圆大小。'],cases:cases([make(['A,1','B,1','C,3','D,3']),make(['A,2','B,4','C,2','D,4']),make(demo),make(['A,10','B,11','C,12','D,13'],'2'),make(['A,10','B,','C,12']),make(demo,'abc')])}
 ],
 practice:{prompt:'给校园数据报告取名，修复三图显示。修改同一份虚构数据，观察左柱、右饼、下方异常点；比较阈值和小数位，验证零值、无变化、非法值，写出两项图表选择理由。',starter:p3U2L06PracticeStarter}
}
