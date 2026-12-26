import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// V2 visual extension of the already merged #303 line_chart text algorithm.
// The original PythonMultiLab route and historical work are unchanged.
const source=String.raw`import csv,io,re
from fractions import Fraction

def read_weather(text,height):
    if not 2<=height<=8:return None,None
    reader=csv.DictReader(io.StringIO(text.replace("|","\n")))
    if reader.fieldnames!=["日期","温度"]:return None,None
    days=[];values=[]
    for row in reader:
        day=(row.get("日期") or "").strip()
        raw=(row.get("温度") or "").strip()
        if None in row or not day or day in days or not re.fullmatch(r"-?[0-9]{1,2}",raw) or not -50<=int(raw)<=60:return None,None
        days.append(day);values.append(int(raw))
    if not 2<=len(values)<=8 or min(values)==max(values):return None,None
    return days,values

def normalize(values,height):
    lo=min(values);hi=max(values)
    return [round(Fraction((v-lo)*(height-1),hi-lo)) for v in values]

def experiment(text,height):
    days,values=read_weather(text,height)
    if days is None:
        print("需2至8条虚构日期/温度记录，温度-50至60整数且有不同值，高度2至8。");return
    rows=normalize(values,height)
    print("日期顺序："+", ".join(days))
    print("温度顺序："+", ".join(map(str,values)))
    print("归一化行（底0）："+", ".join(map(str,rows)))
    print("旧文本图：")
    for h in range(height-1,-1,-1):
        print("".join("*" if row==h else " " for row in rows).rstrip())
    print("连线保持原日期顺序，点在实际归一化行。")
    coords=[(40+round(Fraction(400*i,len(rows)-1)),300-round(Fraction(240*r,height-1))) for i,r in enumerate(rows)]
    print("LINE 20 300 460 300")
    for (x,y),(nx,ny) in zip(coords,coords[1:]):print(f"LINE {x} {y} {nx} {ny}")
    for x,y in coords:print(f"DOT {x} {y} 7")

experiment(text,height)`
export const p3U2L02Reference=source
const wrongDirection=source.replace('(v-lo)*(height-1)','(hi-v)*(height-1)')
const wrongOrder=source.replace('rows=normalize(values,height)','rows=normalize(sorted(values),height)')
export const p3U2L02PracticeStarter=source.replace('for (x,y),(nx,ny) in zip(coords,coords[1:]):print', 'for (x,y),(nx,ny) in []:print')
function rnd(a:number,b:number){const q=Math.floor(a/b),r=a%b;return q+(2*r>b||(2*r===b&&q%2===1)?1:0)}
const error='需2至8条虚构日期/温度记录，温度-50至60整数且有不同值，高度2至8。'
function oracle(input:UnitInputs){
 const height=input.height as number
 const rows=(input.text as string).split('|').filter(r=>r.length)
 if(height<2||height>8||rows[0]!=='日期,温度')return error
 const days:string[]=[],values:number[]=[]
 for(const row of rows.slice(1)){
  const [day0,raw0,...extra]=row.split(','),day=(day0??'').trim(),raw=(raw0??'').trim()
  if(extra.length||!day||days.includes(day)||!/^[-]?\d{1,2}$/.test(raw)||Number(raw)<-50||Number(raw)>60)return error
  days.push(day);values.push(Number(raw))
 }
 if(values.length<2||values.length>8||Math.min(...values)===Math.max(...values))return error
 const lo=Math.min(...values),hi=Math.max(...values),normalized=values.map(v=>rnd((v-lo)*(height-1),hi-lo))
 const lines=['日期顺序：'+days.join(', '),'温度顺序：'+values.join(', '),'归一化行（底0）：'+normalized.join(', '),'旧文本图：']
 for(let h=height-1;h>=0;h--)lines.push(normalized.map(r=>r===h?'*':' ').join('').trimEnd())
 lines.push('连线保持原日期顺序，点在实际归一化行。','LINE 20 300 460 300')
 const coords=normalized.map((r,i)=>[40+rnd(400*i,normalized.length-1),300-rnd(240*r,height-1)])
 for(let i=0;i<coords.length-1;i++)lines.push('LINE '+[...coords[i],...coords[i+1]].join(' '))
 for(const [x,y] of coords)lines.push(`DOT ${x} ${y} 7`)
 return lines.join('\n')
}
const make=(rows:string[],height=5):UnitInputs=>({text:['日期,温度',...rows].join('|'),height})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const demo=['2026-10-01,20','2026-10-02,23','2026-10-03,26','2026-10-04,29','2026-10-05,32']
export const p3U2L02Lesson:PythonUnitLesson={
 id:'P3-U2-L02',title:'天气数据折线图',minutes:35,theme:'geometry',
 recap:'旧教案的文本折线图根据虚构温度归一化画点。本课保留真实算法和旧文本图，同时用Python画出真正按日期顺序连起来的折线。',
 objectives:['读取虚构日期和整数温度，验证缺值、非法输入、恒定温度和高度。','理解最低温在底、最高温在顶，中间按比例四舍五入。本例使用相同温度尺度。','保持时间顺序连线而非按温度排序；自定义升降变化并比较图形。'],
 story:'用五天虚构天气记录观察变化，既保留原文字图，也从真实归一化数据生成坐标并连接。',
 concept:'把温度范围缩放到0至h-1的行号，低温底0，高温顶h-1。由于整数行的量化，不同低温可能落同一行。按照原始时间顺序画点并连接，不能排序温度。温度相同无法用本规则归一化，明确提示。',
 summary:'图形坐标来自CSV真实归一化。日期顺序不能被数值大小取代，改变高度会改变量化精度，不应误读为不同温度。',
 next:{id:'P3-U2-L03',title:'班级运动柱状图'},
 fields:[{key:'text',label:'虚构天气CSV（竖线表示换行）',kind:'text',initial:['日期,温度',...demo].join('|')},{key:'height',label:'归一化行数（2至8）',kind:'number',initial:'5'}],
 demo:{source,inputs:make(demo)},
 gates:[
  {title:'高温在上，低温在下',prompt:'错误程序颠倒归一化方向，修复高低温位置，检查上升、下降、负温和非法数据。',starter:wrongDirection,hints:['底行编号为0。','温度减最低值后，除温度范围，再乘h-1。','恢复 (v-lo)*(height-1)，保持Fraction精确计算。'],cases:cases([make(demo),make(['D1,30','D2,28','D3,26'],3),make(['D1,-10','D2,0','D3,10'],7),make(['D1,20','D2,']),make(['D1,20','D2,abc']),make(['D1,20','D2,23'],1)])},
  {title:'折线必须按时间顺序连接',prompt:'错误代码对温度排序后才画图，掩盖真实升降。恢复原始输入顺序，检查先升后降、先降后升、相同温度与重复日期。',starter:wrongOrder,hints:['日期顺序代表时间，不是温度排名。','归一化每个原位置的温度。','恢复 rows=normalize(values,height)，按原索引连接。'],cases:cases([make(['D1,20','D2,35','D3,22']),make(['D1,30','D2,15','D3,28']),make(['D1,40','D2,20']),make(demo),make(['D1,20','D2,20']),make(['D1,20','D1,25'])])}
 ],
 practice:{prompt:'给天气折线作品取名，修复连线。先设计先升后降天气，再修改其中一日温度或图的高度，看真实图形变化。测试缺值、全相同、重复日期与低温。',starter:p3U2L02PracticeStarter}
}
