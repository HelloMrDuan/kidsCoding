import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// V2 visual extension of closed draft #305; old exact text fixture preserved.
const source=String.raw`import csv,io,re
from fractions import Fraction

def read_counts(text,width):
    if not 5<=width<=40:return None
    reader=csv.DictReader(io.StringIO(text.replace("|","\n")))
    if reader.fieldnames!=["项目","人数"]:return None
    rows=[]
    for row in reader:
        name=(row.get("项目") or "").strip()
        raw=(row.get("人数") or "").strip()
        if not name or any(k==name for k,v in rows) or None in row or not re.fullmatch(r"[0-9]{1,4}",raw) or int(raw)>1000:return None
        rows.append((name,int(raw)))
    if not 2<=len(rows)<=8:return None
    return rows

def lengths(rows,width):
    peak=max(v for k,v in rows)
    if not peak:return [0 for k,v in rows]
    return [max(1,round(Fraction(v*width,peak))) if v else 0 for k,v in rows]

def experiment(text,width):
    rows=read_counts(text,width)
    if rows is None:
        print("需2至8条不同项目记录，人数0至1000整数，满格5至40。");return
    sizes=lengths(rows,width)
    print("旧文本柱图：")
    for (label,n),size in zip(rows,sizes):print(f"{label}：{'#'*size} ({n})")
    print("横向柱宽由真实人数比例与显示格数确定；零人数只有标记。")
    print("LINE 40 20 40 340")
    for i,size in enumerate(sizes):
        y=35+i*39
        if not size:print(f"DOT 40 {y+10} 4")
        else:
            x=40+round(Fraction(400*size,width))
            print(f"POLYGON 40,{y} {x},{y} {x},{y+22} 40,{y+22}")

experiment(text,width)`
export const p3U2L03Reference=source
const wrongScale=source.replace('peak=max(v for k,v in rows)','peak=sum(v for k,v in rows)')
const wrongRound=source.replace('round(Fraction(v*width,peak))','v*width//peak')
export const p3U2L03PracticeStarter=source.replace('x=40+round(Fraction(400*size,width))','x=80  # TODO: 根据实际格数画柱')
function rnd(a:number,b:number){const q=Math.floor(a/b),r=a%b;return q+(2*r>b||(2*r===b&&q%2===1)?1:0)}
const error='需2至8条不同项目记录，人数0至1000整数，满格5至40。'
function oracle(input:UnitInputs){
 const width=input.width as number,raws=(input.text as string).split('|').filter(r=>r.length)
 if(width<5||width>40||raws[0]!=='项目,人数')return error
 const rows:[string,number][]=[]
 for(const row of raws.slice(1)){
  const [k0,v0,...extra]=row.split(','),k=(k0??'').trim(),v=(v0??'').trim()
  if(extra.length||!k||rows.some(([t])=>t===k)||!/^\d{1,4}$/.test(v)||Number(v)>1000)return error
  rows.push([k,Number(v)])
 }
 if(rows.length<2||rows.length>8)return error
 const peak=Math.max(...rows.map(([,v])=>v)),sizes=rows.map(([,v])=>v?Math.max(1,rnd(v*width,peak)):0)
 const lines=['旧文本柱图：',...rows.map(([k,v],i)=>`${k}：${'#'.repeat(sizes[i])} (${v})`),'横向柱宽由真实人数比例与显示格数确定；零人数只有标记。','LINE 40 20 40 340']
 sizes.forEach((size,i)=>{const y=35+i*39,x=40+rnd(400*size,width);lines.push(size?`POLYGON 40,${y} ${x},${y} ${x},${y+22} 40,${y+22}`:`DOT 40 ${y+10} 4`)})
 return lines.join('\n')
}
const make=(rows:string[],width=20):UnitInputs=>({text:['项目,人数',...rows].join('|'),width})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const demo=['跑步,30','跳绳,20','游泳,10']
export const p3U2L03Lesson:PythonUnitLesson={
 id:'P3-U2-L03',title:'班级运动柱状图',minutes:35,theme:'geometry',
 recap:'上一课按日期连折线；本课比较虚构运动人数。继承旧草稿的按比例井号柱图，用相同实际格数绘制真正的横向柱形。',
 objectives:['用CSV读取虚构项目人数，拒绝缺失、重复或非法人数。','以最高人数为满格，按人数比例四舍五入，非零数据至少一格。','比较相同数据不同满格的量化精度，输入变化时真实几何柱长变化。'],
 story:'虚构运动活动有跑步、跳绳和游泳等项目，人数不同。柱形让我们一眼比较哪个项目更多。',
 concept:'比例格数为人数除以最大人数乘满格。最大人数必须画满，不应除以总人数；小数按最近整数取格数，非零最少一格。零值不画柱，全部为零时用零标记避免除零。实际横向几何以格数为依据。',
 summary:'柱形图用于比较数量，而格数是显示精度，不改变真实人数；保持同一最大值比例和零值规则。',
 next:{id:'P3-U2-L04',title:'预算组成饼图'},
 fields:[{key:'text',label:'虚构运动CSV（竖线分行）',kind:'text',initial:['项目,人数',...demo].join('|')},{key:'width',label:'满格数（5至40）',kind:'number',initial:'20'}],
 demo:{source,inputs:make(demo)},
 gates:[
  {title:'最大人数必须画满',prompt:'错误程序用总人数作分母。修复最大值比例，检查相同人数、零和缺失记录。',starter:wrongScale,hints:['柱形比较的是相对最大值。','最高人数对应全部width格。','恢复 peak=max(v for k,v in rows)，保留全零处理。'],cases:cases([make(demo),make(['篮球,5','足球,15'],10),make(['A,5','B,5'],10),make(['A,0','B,0']),make(['A,30','B,']),make(['A,30','B,abc'])])},
  {title:'比例格数不应总是向下取整',prompt:'错误代码使用整除，某些柱长度偏短。按最近整数四舍五入，非零至少一格。',starter:wrongRound,hints:['10/30×20=6.666…应显示7格。','取最近整数，恰好一半遵循Python round。','恢复 round(Fraction(v*width,peak))。'],cases:cases([make(demo),make(['A,2','B,3'],7),make(['A,1','B,100'],5),make(['A,0','B,5']),make(['A,30','B,20'],2),make(['A,3','B,7'],11)])}
 ],
 practice:{prompt:'给自定义运动柱图取名，修复固定宽度。先用真实人数比较20格和10格，再改变人数、加入零值、测试全零和非法数据。解释为什么同一图中的比例必须一致。',starter:p3U2L03PracticeStarter}
}
