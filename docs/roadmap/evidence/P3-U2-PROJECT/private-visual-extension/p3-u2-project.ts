import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Distinct capstone: compare two fictional measurements per project, not
// the L06 single-dataset report, with common scales and after-share geometry.
const source=String.raw`import csv,io,re,math
from fractions import Fraction

def parse(text,threshold):
    if not re.fullmatch(r"[0-9](?:\.[0-9]{1,2})?",threshold):return None,None
    t=Fraction(threshold)
    if not Fraction(1,10)<=t<=5:return None,None
    reader=csv.DictReader(io.StringIO(text.replace("|","\n")))
    if reader.fieldnames!=["项目","前","后"]:return None,None
    rows=[]
    for row in reader:
        k=(row.get("项目") or "").strip();a=(row.get("前") or "").strip();b=(row.get("后") or "").strip()
        if None in row or not k or any(n==k for n,*_ in rows) or any(not re.fullmatch(r"[0-9]{1,4}",v) or int(v)>1000 for v in (a,b)):return None,None
        rows.append((k,int(a),int(b)))
    if not 3<=len(rows)<=5 or not sum(b for k,a,b in rows):return None,None
    return rows,t

def calculate(rows,t):
    delta=[b-a for k,a,b in rows]
    n=len(delta);avg=Fraction(sum(delta),n);ordered=sorted(delta)
    med=Fraction(ordered[n//2]) if n%2 else Fraction(ordered[n//2-1]+ordered[n//2],2)
    var=sum((v-avg)**2 for v in delta)/n
    flags=[var>0 and (v-avg)**2>t*t*var for v in delta]
    after=[b for k,a,b in rows];total=sum(after)
    units=[round(Fraction(b*1000,total)) for b in after]
    best=after.index(max(after))
    units[best]+=1000-sum(units)
    return delta,avg,med,flags,units

def draw(rows,delta,avg,flags,units):
    peak=max(max(a,b) for k,a,b in rows)
    print("LINE 20 15 20 230")
    for i,(k,a,b) in enumerate(rows):
        y=25+39*i
        for j,v in enumerate((a,b)):
            yy=y+j*16;x=20+round(Fraction(200*v,peak))
            if not v:print(f"DOT 20 {yy+6} 3")
            else:print(f"POLYGON 20,{yy} {x},{yy} {x},{yy+13} 20,{yy+13}")
    pos=0
    for u in units:
        if not u:continue
        steps=max(1,math.ceil(u*30/1000));pts=["355,120"]
        for j in range(steps+1):
            a=-math.pi/2+2*math.pi*(pos+u*j/steps)/1000
            pts.append(f"{math.floor(355+90*math.cos(a)+0.5)},{math.floor(120+90*math.sin(a)+0.5)}")
        print("POLYGON "+" ".join(pts));pos+=u
    scale=max(1,max(abs(d) for d in delta))
    y=lambda v:290-round(Fraction(50)*v/scale)
    print("LINE 20 290 460 290")
    print(f"LINE 20 {y(avg)} 460 {y(avg)}")
    for i,(v,flag) in enumerate(zip(delta,flags)):
        x=40+round(Fraction(400*i,len(rows)-1))
        print(f"DOT {x} {y(v)} {12 if flag else 6}")

def experiment(text,threshold):
    rows,t=parse(text,threshold)
    if rows is None:
        print("需3至5项不同虚构项目，前后0至1000整数且后总额大于0，阈值0.1至5。");return
    delta,avg,med,flags,units=calculate(rows,t)
    before=sum(a for k,a,b in rows);after=sum(b for k,a,b in rows)
    print(f"前合计：{before}；后合计：{after}；变化合计：{sum(delta)}")
    print("平均变化："+str(avg)+"；中位变化："+str(med))
    for (k,a,b),d,u,flag in zip(rows,delta,units,flags):
        print(f"{k}：{a}→{b}，变化 {d}，后占比 {u//10}.{u%10}%"+("，异常变化" if flag else ""))
    print(f"后占比合计：{sum(units)//10}.{sum(units)%10}%")
    print("变化值全相同时无异常；标记不代表有害或删除。")
    print("左侧成对柱同尺度，右侧后占比，底部变化点和两条基准线。")
    draw(rows,delta,avg,flags,units)

experiment(text,threshold)`
export const p3U2ProjectReference=source
const wrongDelta=source.replace('delta=[b-a for k,a,b in rows]','delta=[a-b for k,a,b in rows]')
const wrongShare=source.replace('units[best]+=1000-sum(units)','pass')
export const p3U2ProjectPracticeStarter=source.replace('    draw(rows,delta,avg,flags,units)','    pass  # TODO: 输出自己的比较图')
function rnd(a:number,b:number){const q=Math.floor(a/b),r=a%b;return q+(2*r>b||(2*r===b&&q%2===1)?1:0)}
function gcd(a:number,b:number):number{return b?gcd(b,a%b):Math.abs(a)}
function frac(a:number,b:number){const g=gcd(a,b);return b/g===1?String(a/g):`${a/g}/${b/g}`}
const error='需3至5项不同虚构项目，前后0至1000整数且后总额大于0，阈值0.1至5。'
function oracle(input:UnitInputs){
 const t0=input.threshold as string,raws=(input.text as string).split('|').filter(r=>r.length)
 if(!/^\d(?:\.\d{1,2})?$/.test(t0)||Number(t0)<0.1||Number(t0)>5||raws[0]!=='项目,前,后')return error
 const rows:[string,number,number][]=[]
 for(const row of raws.slice(1)){
  const [k0,a0,b0,...extra]=row.split(','),k=(k0??'').trim(),a=(a0??'').trim(),b=(b0??'').trim()
  if(extra.length||!k||rows.some(([x])=>x===k)||[a,b].some(v=>!/^\d{1,4}$/.test(v)||Number(v)>1000))return error
  rows.push([k,Number(a),Number(b)])
 }
 const n=rows.length,before=rows.reduce((s,[,a])=>s+a,0),after=rows.reduce((s,[,,b])=>s+b,0)
 if(n<3||n>5||!after)return error
 const delta=rows.map(([,a,b])=>b-a),sum=delta.reduce((s,v)=>s+v,0),ordered=[...delta].sort((a,b)=>a-b),mn=n%2?ordered[(n-1)/2]:ordered[n/2-1]+ordered[n/2],md=n%2?1:2
 const variance=delta.reduce((s,v)=>s+(n*v-sum)**2,0),t=Math.round(Number(t0)*100),flags=delta.map(v=>variance>0&&(v*n-sum)**2*n*10000>t*t*variance)
 const units=rows.map(([,,b])=>rnd(1000*b,after)),best=rows.findIndex(([,,b])=>b===Math.max(...rows.map(([,,a])=>a)));units[best]+=1000-units.reduce((s,v)=>s+v,0)
 const lines=[`前合计：${before}；后合计：${after}；变化合计：${sum}`,`平均变化：${frac(sum,n)}；中位变化：${frac(mn,md)}`,...rows.map(([k,a,b],i)=>`${k}：${a}→${b}，变化 ${delta[i]}，后占比 ${Math.floor(units[i]/10)}.${units[i]%10}%${flags[i]?'，异常变化':''}`),`后占比合计：${Math.floor(units.reduce((s,v)=>s+v,0)/10)}.${units.reduce((s,v)=>s+v,0)%10}%`,'变化值全相同时无异常；标记不代表有害或删除。','左侧成对柱同尺度，右侧后占比，底部变化点和两条基准线。','LINE 20 15 20 230']
 const peak=Math.max(...rows.flatMap(([,a,b])=>[a,b]))
 rows.forEach(([,a,b],i)=>{[a,b].forEach((v,j)=>{const y=25+39*i+j*16,x=20+rnd(200*v,peak);lines.push(v?`POLYGON 20,${y} ${x},${y} ${x},${y+13} 20,${y+13}`:`DOT 20 ${y+6} 3`)})})
 let pos=0;for(const u of units){if(!u)continue;const steps=Math.max(1,Math.ceil(u*30/1000)),pts=['355,120'];for(let j=0;j<=steps;j++){const a=-Math.PI/2+2*Math.PI*(pos+u*j/steps)/1000;pts.push(Math.floor(355+90*Math.cos(a)+0.5)+','+Math.floor(120+90*Math.sin(a)+0.5))}lines.push('POLYGON '+pts.join(' '));pos+=u}
 const scale=Math.max(1,...delta.map(Math.abs)),y=(a:number,b=1)=>290-rnd(50*a,scale*b)
 lines.push('LINE 20 290 460 290',`LINE 20 ${y(sum,n)} 460 ${y(sum,n)}`)
 delta.forEach((v,i)=>lines.push(`DOT ${40+rnd(400*i,n-1)} ${y(v)} ${flags[i]?12:6}`))
 return lines.join('\n')
}
const make=(rows:string[],threshold='1'):UnitInputs=>({text:['项目,前,后',...rows].join('|'),threshold})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const demo=['跑步,20,30','跳绳,25,20','游泳,10,10']
export const p3U2ProjectLesson:PythonUnitLesson={
 id:'P3-U2-PROJECT',title:'生成校园数据报告',minutes:45,theme:'geometry',
 recap:'与L06单次统计不同，本项目对同一虚构项目比较前后两组数据，输出成对柱、后一组饼图、变化异常图。',
 objectives:['设计自己的前后两组虚构数据，保持同一比例尺以公平比较。','计算后减前、平均与中位变化，后占比正确补齐，统计异常阈值。','保留正常、零、边界和无变化验证，写出两种图形选择和同伴反馈。'],
 story:'虚构校园活动两次调查，比较各项目数量变化，而不是把两次图用不同尺度造成误导。',
 concept:'变化=后减前，正值表示增加、负值减少；柱形同一最大值比例，后份额合计100%，变化点的异常基于总体标准差。全相同变化时无异常。图形均来自计算结果，输入只包含虚构项目，不含姓名或账号。',
 summary:'用同一数据表回答大小、构成、变化三个问题。真实前后统计与对应图形、独立测试和同伴反馈共同证明作品有效。',
 next:{id:'P3-U3-L01',title:'理解请求与响应'},
 fields:[{key:'text',label:'虚构前后CSV（竖线分行）',kind:'text',initial:['项目,前,后',...demo].join('|')},{key:'threshold',label:'变化异常阈值（0.1至5）',kind:'text',initial:'1'}],
 demo:{source,inputs:make(demo)},
 gates:[
  {title:'变化方向应该是后减前',prompt:'错误程序使用前减后，增加变减少。修复变化方向，检验正负零和无效输入。',starter:wrongDelta,hints:['后更大代表增加。','每行变化为后值减前值。','恢复 delta=[b-a for k,a,b in rows]。'],cases:cases([make(demo),make(['A,1,10','B,3,2','C,1,1']),make(['A,2,1','B,3,2','C,4,3']),make(['A,0,1','B,0,1','C,0,1']),make(['A,1,0','B,2,0','C,3,0']),make(['A,1,abc','B,2,10','C,3,3'])])},
  {title:'后占比合计100%',prompt:'错误程序没有补齐舍入误差。修复最大项差额，检验三等份与最大项不是首项。',starter:wrongShare,hints:['小数位舍入使合计可能不是100%。','计算1000个0.1百分点格的差额。','恢复 units[best]+=1000-sum(units)。'],cases:cases([make(['A,0,1','B,0,1','C,0,1']),make(['A,1,1','B,2,1','C,3,4']),make(['A,1,2','B,2,2','C,3,3']),make(demo),make(['A,0,0','B,0,8','C,0,4']),make(demo,'abc')])}
 ],
 practice:{prompt:'给比较报告取名，修复真实图形显示。自主设计前后数据，含增加、减少、零；比较阈值1和2，测试全相同变化、后总额为0、非法字段。写出输入输出草图和一条真实修复；邀请同伴试用匿名数据保留反馈。',starter:p3U2ProjectPracticeStarter}
}
