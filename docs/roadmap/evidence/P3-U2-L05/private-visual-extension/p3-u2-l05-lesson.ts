import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Visual extension of historical closed draft #314. Exact squared comparison
// preserves population-standard-deviation semantics without floating boundary drift.
const source=String.raw`import csv,io,re
from fractions import Fraction

def parse(text,threshold):
    if not re.fullmatch(r"[0-9](?:\.[0-9]{1,2})?",threshold):return None,None
    t=Fraction(threshold)
    if not Fraction(1,10)<=t<=5:return None,None
    reader=csv.DictReader(io.StringIO(text.replace("|","\n")))
    if reader.fieldnames!=["项目","数值"]:return None,None
    rows=[]
    for row in reader:
        name=(row.get("项目") or "").strip()
        raw=(row.get("数值") or "").strip()
        if None in row or not name or any(k==name for k,v in rows) or not re.fullmatch(r"-?[0-9]{1,4}",raw) or abs(int(raw))>1000:return None,None
        rows.append((name,int(raw)))
    if not 3<=len(rows)<=8 or len({v for k,v in rows})==1:return None,None
    return rows,t

def detect(rows,t):
    values=[v for k,v in rows]
    avg=Fraction(sum(values),len(values))
    var=sum((v-avg)**2 for v in values)/len(values)
    flags=[(v-avg)**2>t*t*var for v in values]
    return avg,var,flags

def experiment(text,threshold):
    rows,t=parse(text,threshold)
    if rows is None:
        print("需3至8项不同名称、-1000至1000整数且非全部相同；阈值0.1至5。");return
    avg,var,flags=detect(rows,t)
    print("旧异常结果：")
    out=[f"{k}：{v}" for (k,v),flag in zip(rows,flags) if flag]
    print("\n".join(out) if out else "无异常")
    print("平均精确值："+str(avg)+"；总体方差："+str(var))
    print("阈值："+str(t)+" 倍总体标准差；只有严格大于阈值的偏离才标记。")
    print("横线为平均值，大圆表示异常，小圆表示正常；横轴按原项目顺序。")
    lo=min(v for k,v in rows);hi=max(v for k,v in rows)
    y=lambda v:300-round(Fraction(240)*(v-lo)/(hi-lo))
    print(f"LINE 20 {y(avg)} 460 {y(avg)}")
    for i,((name,v),flag) in enumerate(zip(rows,flags)):
        x=40+round(Fraction(400*i,len(rows)-1))
        print(f"DOT {x} {y(v)} {12 if flag else 6}")

experiment(text,threshold)`
export const p3U2L05Reference=source
const wrongSide=source.replace('(v-avg)**2>t*t*var','v>=avg and (v-avg)**2>t*t*var')
const wrongEquality=source.replace('(v-avg)**2>t*t*var','(v-avg)**2>=t*t*var')
export const p3U2L05PracticeStarter=source.replace('print(f"DOT {x} {y(v)} {12 if flag else 6}")','print(f"DOT {x} {y(v)} 6")  # TODO: 异常点使用大圆')
function gcd(a:number,b:number):number{return b?gcd(b,a%b):Math.abs(a)}
function frac(a:number,b:number){const g=gcd(a,b);return b/g===1?String(a/g):`${a/g}/${b/g}`}
function rnd(a:number,b:number){const q=Math.floor(a/b),r=a%b;return q+(2*r>b||(2*r===b&&q%2===1)?1:0)}
const err='需3至8项不同名称、-1000至1000整数且非全部相同；阈值0.1至5。'
function oracle(input:UnitInputs){
 const threshold=input.threshold as string,raws=(input.text as string).split('|').filter(r=>r.length)
 if(!/^[0-9](?:\.\d{1,2})?$/.test(threshold)||Number(threshold)<0.1||Number(threshold)>5||raws[0]!=='项目,数值')return err
 const rows:[string,number][]=[]
 for(const row of raws.slice(1)){
  const [k0,v0,...extra]=row.split(','),k=(k0??'').trim(),v=(v0??'').trim()
  if(extra.length||!k||rows.some(([t])=>t===k)||!/^[-]?\d{1,4}$/.test(v)||Math.abs(Number(v))>1000)return err
  rows.push([k,Number(v)])
 }
 const n=rows.length,values=rows.map(([,v])=>v)
 if(n<3||n>8||Math.min(...values)===Math.max(...values))return err
 const sum=values.reduce((a,b)=>a+b,0),vnum=values.reduce((s,v)=>s+(n*v-sum)**2,0),vden=n**3
 const t=Math.round(Number(threshold)*100),flags=values.map(v=>(v*n-sum)**2*n*10000>t*t*vnum)
 const out=rows.filter((_,i)=>flags[i]).map(([k,v])=>`${k}：${v}`)
 const lines=['旧异常结果：',...(out.length?out:['无异常']),`平均精确值：${frac(sum,n)}；总体方差：${frac(vnum,vden)}`,`阈值：${frac(t,100)} 倍总体标准差；只有严格大于阈值的偏离才标记。`,'横线为平均值，大圆表示异常，小圆表示正常；横轴按原项目顺序。']
 const lo=Math.min(...values),hi=Math.max(...values),y=(num:number,den=1)=>300-rnd(240*(num-lo*den),(hi-lo)*den)
 lines.push(`LINE 20 ${y(sum,n)} 460 ${y(sum,n)}`)
 values.forEach((v,i)=>lines.push(`DOT ${40+rnd(400*i,n-1)} ${y(v)} ${flags[i]?12:6}`))
 return lines.join('\n')
}
const make=(rows:string[],threshold='1'):UnitInputs=>({text:['项目,数值',...rows].join('|'),threshold})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const demo=['A,10','B,11','C,10','D,12','E,100']
export const p3U2L05Lesson:PythonUnitLesson={
 id:'P3-U2-L05',title:'识别异常数据',minutes:40,theme:'geometry',
 recap:'前面做过数值聚合和图表。本课继承旧稿统计标准差的真实规则，用点图显示相对平均值偏离的项目。',
 objectives:['读取虚构测量数据，计算平均、总体方差和总体标准差的意义。','检测两侧异常：绝对偏离严格大于阈值倍总体标准差；用平方比较避免边界误差。','实际图形显示平均横线和异常大圆，修改阈值观察哪些点被标记。'],
 story:'虚构观察记录中有几项离正常范围较远。找出这些点，保留原值而不是静默删除，使用可解释的统计规则。',
 concept:'总体方差是每个数和平均值差的平方的平均，总体标准差为其平方根。若阈值t为正，绝对偏离>t×标准差等价于偏离平方>t²×方差，用精确分数比较。高端和低端都可能异常；恰好等于阈值不标。全部相等没有非零标准差，本课明确拒绝。',
 summary:'异常标记依赖数据分布和阈值，既不是删除数据，也不是给真实个人定性。真实图形和实际原数值/阈值一起解释。',
 next:{id:'P3-U2-L06',title:'生成校园数据报告'},
 fields:[{key:'text',label:'虚构测量CSV（竖线分行）',kind:'text',initial:['项目,数值',...demo].join('|')},{key:'threshold',label:'标准差倍数（0.1至5）',kind:'text',initial:'1'}],
 demo:{source,inputs:make(demo)},
 gates:[
  {title:'低端偏离也是异常',prompt:'错误程序只检测高于平均的数据。恢复双侧偏离判断，用高端和低端异常、正常以及非法输入检验。',starter:wrongSide,hints:['偏离大小看绝对值。','平方会消除正负号，低端高端同样检测。','恢复 (v-avg)**2>t*t*var。'],cases:cases([make(['A,-100','B,10','C,11','D,12']),make(['A,1','B,10','C,12','D,100']),make(demo),make(['A,-5','B,5','C,-5','D,5'],'0.9'),make(['A,10','B,abc','C,12']),make(['A,1','B,1','C,1'])])},
  {title:'恰好等于阈值不属于异常',prompt:'错误程序使用>=，和旧教案的严格大于不一致。恢复严格条件，测试正反边界。',starter:wrongEquality,hints:['阈值是严格大于，不是大于等于。','当[1,1,3,3]平均2、方差1、阈值1，所有偏离刚好1。','恢复 > 而不是 >=，保留精确分数。'],cases:cases([make(['A,1','B,1','C,3','D,3']),make(['A,-1','B,1','C,-1','D,1']),make(['A,0','B,0','C,2','D,2'],'0.5'),make(demo),make(['A,10','B,11','C,12','D,13'],'2'),make(demo,'abc')])}
 ],
 practice:{prompt:'给自己的异常点图取名，修复所有点同样大小的问题。设计高端和低端异常，变化阈值0.5、1、2；测试恰好等于阈值、零方差、非法数据，解释为什么标记不等于自动删除。',starter:p3U2L05PracticeStarter}
}
