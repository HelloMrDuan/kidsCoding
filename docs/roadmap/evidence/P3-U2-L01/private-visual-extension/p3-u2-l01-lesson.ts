import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early V2 visual extension of the inherited PR #300 avg_median contract.
// Integer fixtures and 0..2 decimal places make the visual teaching example
// bounded; this does not modify the old branch or replace its broader prompt.
const source=String.raw`import json
from fractions import Fraction

def parse(text,digits):
    try:
        values=json.loads(text)
    except (ValueError,TypeError):
        return None
    if digits not in (0,1,2) or not isinstance(values,list) or not 1<=len(values)<=12:
        return None
    if any(type(v) is not int or abs(v)>1000 for v in values):
        return None
    return values

def avg_median(values):
    ordered=sorted(values)
    n=len(values)
    avg=Fraction(sum(values),n)
    if n%2:
        med=Fraction(ordered[n//2])
    else:
        med=Fraction(ordered[n//2-1]+ordered[n//2],2)
    return avg,med,ordered

def decimal(value,d):
    scale=10**d
    rounded=round(value*scale)
    sign="-" if rounded<0 else ""
    n=abs(rounded)
    return sign+str(n//scale)+(f".{n%scale:0{d}d}" if d else "")

def draw(ordered,avg,med):
    scale=max(1,max(abs(v) for v in ordered))
    y=lambda x:180-round(Fraction(130)*x/scale)
    print("LINE 20 180 460 180")
    for i,v in enumerate(ordered):
        x=30+i*33;end=y(v)
        # Zero has a dot rather than a degenerate polygon.
        if v==0:print(f"DOT {x+10} 180 4")
        else:print(f"POLYGON {x},180 {x},{end} {x+20},{end} {x+20},180")
    print(f"DOT 440 {y(avg)} 6")
    print(f"DOT 460 {y(med)} 10")

def experiment(text,digits):
    values=parse(text,digits)
    if values is None:
        print("输入须为1至12个-1000至1000整数的JSON列表，小数位0至2。");return
    avg,med,ordered=avg_median(values)
    print("排序："+", ".join(map(str,ordered)))
    print(f"样本数：{len(values)}，总和：{sum(values)}")
    print("平均："+decimal(avg,digits)+"；中位数："+decimal(med,digits))
    print("平均精确值："+str(avg)+"；中位数精确值："+str(med))
    print("柱按排序显示，小圆(右侧440)为平均，大圆(右侧460)为中位数。")
    draw(ordered,avg,med)

experiment(text,digits)`
export const p3U2L01Reference=source
const wrongAvg=source.replace('avg=Fraction(sum(values),n)','avg=Fraction(sum(values)//n)')
const wrongMed=source.replace('ordered[n//2]','values[n//2]').replace('ordered[n//2-1]+ordered[n//2]','values[n//2-1]+values[n//2]')
export const p3U2L01PracticeStarter=source.replace('    draw(ordered,avg,med)','    pass  # TODO: 绘制真实聚合结果')
function gcd(a:number,b:number):number{return b?gcd(b,a%b):Math.abs(a)}
function fraction(a:number,b:number){const g=gcd(a,b);return b/g===1?String(a/g):`${a/g}/${b/g}`}
function halfEven(a:number,b:number){const sign=a<0?-1:1,n=Math.abs(a),q=Math.floor(n/b),r=n%b;return sign*(q+(2*r>b||(2*r===b&&q%2===1)?1:0))}
function formatted(a:number,b:number,d:number){const k=10**d,n=halfEven(a*k,b),value=Math.abs(n),sign=n<0?'-':'';return sign+Math.floor(value/k)+(d?'.'+String(value%k).padStart(d,'0'):'')}
function oracle(input:UnitInputs):string{
 const d=input.digits as number;let v:unknown
 try{v=JSON.parse(input.text as string)}catch{return '输入须为1至12个-1000至1000整数的JSON列表，小数位0至2。'}
 if(![0,1,2].includes(d)||!Array.isArray(v)||!v.length||v.length>12||v.some(x=>typeof x!=='number'||!Number.isInteger(x)||Math.abs(x)>1000))return '输入须为1至12个-1000至1000整数的JSON列表，小数位0至2。'
 const a=(v as number[]).slice().sort((x,y)=>x-y),sum=a.reduce((x,y)=>x+y,0),n=a.length,mn=n%2?a[(n-1)/2]:a[n/2-1]+a[n/2],md=n%2?1:2
 const lines=['排序：'+a.join(', '),`样本数：${n}，总和：${sum}`,`平均：${formatted(sum,n,d)}；中位数：${formatted(mn,md,d)}`,`平均精确值：${fraction(sum,n)}；中位数精确值：${fraction(mn,md)}`,'柱按排序显示，小圆(右侧440)为平均，大圆(右侧460)为中位数。','LINE 20 180 460 180']
 const scale=Math.max(1,...a.map(Math.abs)),y=(num:number,den=1)=>180-halfEven(130*num,den*scale)
 a.forEach((v,i)=>{const x=30+33*i,end=y(v);lines.push(v===0?`DOT ${x+10} 180 4`:`POLYGON ${x},180 ${x},${end} ${x+20},${end} ${x+20},180`)})
 lines.push(`DOT 440 ${y(sum,n)} 6`,`DOT 460 ${y(mn,md)} 10`)
 return lines.join('\n')
}
const make=(text:string,digits=1):UnitInputs=>({text,digits})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U2L01Lesson:PythonUnitLesson={
 id:'P3-U2-L01',title:'计算平均与中位数',minutes:35,theme:'geometry',
 recap:'上一单元从虚构学习记录统计总分钟。本课继承旧教案的JSON列表聚合练习，比较平均数与中位数，并让真实柱形和标记随输入变化。',
 objectives:['用JSON解析有界整数列表，验证空值、非数字与小数位。','理解平均数为总和除以个数，中位数先排序，再取中间一个或两个平均。','在真实排序柱形上比较平均与中位数；观察极端值对两者的影响，并用精确分数核对。'],
 story:'用虚构活动数据比较典型数值。输入可以有负数与0，添加一个特别大的数后观察平均和中位数各怎样变化。',
 concept:'平均数需要除法，不能直接用整除；中位数先排序，奇数个取正中间，偶数个平均中间两个。用Fraction保持真实精确值，按选定0至2位四舍五入（遇正好一半取偶数，和Python规则一致）。柱形依据排序数值绘制，右侧两个不同大小圆分别标平均和中位数。',
 summary:'平均数反映总和和样本数，中位数反映排序位置。对同一个数组先验空输入和无效数字，再比较真实结果和图形。',
 next:{id:'P3-U2-L02',title:'天气数据折线图'},
 fields:[{key:'text',label:'JSON整数列表（最多12个）',kind:'text',initial:'[5, 1, 9, 3]'},{key:'digits',label:'保留小数位（0至2）',kind:'number',initial:'1'}],
 demo:{source,inputs:make('[5, 1, 9, 3]')},
 gates:[
  {title:'平均数不能用整除',prompt:'错误代码向下取整，丢失平均数的小数。修改为精确总和/数量，再验证旧教案的四元素例子、负数与错误输入。',starter:wrongAvg,hints:['平均数即总和除以个数。','整除会失去小数，负数也可能向下取整。','恢复 avg=Fraction(sum(values),n)，保留精确值。'],cases:cases([make('[5, 1, 9, 3]'),make('[7,3,9]'),make('[-5,0]'),make('[10,20,30]'),make('[]'),make('[10,"a"]')])},
  {title:'中位数要使用排序后的中间',prompt:'错误代码直接取得原顺序中间位置。恢复排序后取中位，分别检验奇数和偶数数组及原旧输入反例。',starter:wrongMed,hints:['原排列顺序与中位数无关。','先排序，奇数个取正中间；偶数个平均中间两个。','恢复 ordered[n//2] 及 ordered[n//2-1]+ordered[n//2]。'],cases:cases([make('[5,1,9,3]'),make('[9,1,3]'),make('[100,2,1,3,4]'),make('[10,20]'),make('[0]'),make('[10,"a"]')])}
 ],
 practice:{prompt:'给作品取名，修复统计图显示。运行[1,2,3,4,5]再换成[1,2,3,4,100]，比较两指标；尝试负数、0、偶数个、空数组，解释为什么不能用平均代替中位数。',starter:p3U2L01PracticeStarter}
}
