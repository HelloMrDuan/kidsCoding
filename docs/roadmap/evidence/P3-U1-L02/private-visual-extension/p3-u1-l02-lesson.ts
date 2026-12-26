import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Private V2 extension of merged #270: exact CSV quoting, normalized amount
// and actual CSV readback, all fictional ledger data.
const source=String.raw`import csv,io,re
from decimal import Decimal

def prepare(item,amount,category):
    item=item.strip();category=category.strip();amount=amount.strip()
    if not item or not category or not re.fullmatch(r"-?[0-9]{1,5}(?:\.[0-9]{1,4})?",amount):return None
    v=Decimal(amount)
    if abs(v)>10000:return None
    return item,v,category

def ledger_row(item,amount,category):
    target=io.StringIO()
    writer=csv.writer(target,lineterminator="\n")
    writer.writerow([item,f"{amount:.2f}",category])
    return target.getvalue().rstrip("\n")

def experiment(item,amount,category):
    parsed=prepare(item,amount,category)
    if parsed is None:
        print("虚构记账输入错误：项目、类别非空，金额需有界十进制数字。");return
    item,v,category=parsed
    line=ledger_row(item,v,category)
    reader=list(csv.reader(io.StringIO(line)))
    if reader!=[[item,f"{v:.2f}",category]]:
        print("CSV回读失败：字段必须完整且金额保留两位。");return
    print("虚构记账行（不读取真实账目）")
    print("旧CSV结果：")
    print(line)
    print("真实CSV回读：3个字段，金额两位小数。")
    print("从左到右：项目、金额、类别；圆标记为已格式化金额。")
    for i in range(3):
        x=30+i*145
        print(f"POLYGON {x},100 {x+110},100 {x+110},205 {x},205")
    print("DOT 230 80 12")

experiment(item,amount,category)`
export const p3U1L02Reference=source
const wrongQuote=source.replace('return target.getvalue().rstrip("\\n")','return item+","+f"{amount:.2f}"+","+category')
const wrongPrecision=source.replace('writer.writerow([item,f"{amount:.2f}",category])','writer.writerow([item,str(amount),category])')
export const p3U1L02PracticeStarter=source.replace('print("DOT 230 80 12")','print("DOT 85 80 12")  # TODO: 标记金额字段')
const err='虚构记账输入错误：项目、类别非空，金额需有界十进制数字。'
const quote=(s:string)=>/[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s
function fixed(s:string){
 const sign=s.startsWith('-')?'-':'',x=s.replace(/^-/,'').split('.'),a=Number(x[0]),f=(x[1]??'').padEnd(4,'0'),units0=a*100+Number(f.slice(0,2)),rest=Number(f.slice(2)),units=units0+(rest>50||(rest===50&&units0%2===1)?1:0)
 return sign+Math.floor(units/100)+'.'+String(units%100).padStart(2,'0')
}
function oracle(input:UnitInputs){
 const item=(input.item as string).trim(),category=(input.category as string).trim(),amount=(input.amount as string).trim()
 if(!item||!category||!/^[-]?\d{1,5}(?:\.\d{1,4})?$/.test(amount)||Math.abs(Number(amount))>10000)return err
 const line=[item,fixed(amount),category].map(quote).join(',')
 return ['虚构记账行（不读取真实账目）','旧CSV结果：',line,'真实CSV回读：3个字段，金额两位小数。','从左到右：项目、金额、类别；圆标记为已格式化金额。','POLYGON 30,100 140,100 140,205 30,205','POLYGON 175,100 285,100 285,205 175,205','POLYGON 320,100 430,100 430,205 320,205','DOT 230 80 12'].join('\n')
}
const make=(item:string,amount:string,category:string):UnitInputs=>({item,amount,category})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p3U1L02Lesson:PythonUnitLesson={
 id:'P3-U1-L02',title:'制作CSV记账表',minutes:35,theme:'geometry',
 recap:'上一课从虚构日记CSV读写选中行。本课继续继承原已合并的记账练习，处理含逗号项目和金额两位。',
 objectives:['格式化虚构金额为两位小数，校验项目、类别与十进制输入。','使用csv.writer而不是手工拼逗号，实际csv.reader回读三字段。','在真实课堂图中核对字段位置和显示结果，验证正常及错误输入。'],
 story:'虚构练习账目记录早餐、书和学习用品等信息。项目名可能有逗号，必须正确写成CSV。',
 concept:'CSV writer自动引用带逗号或引号的字段，金额使用Decimal保留两位（半偶舍入），再csv.reader实际读取并检查三列。只在本地内存中处理虚构账目。',
 summary:'格式化数据和CSV转义都需要使用正确的工具。写出后回读，验证项目、金额和类别准确。',
 next:{id:'P3-U1-L03',title:'JSON通讯录'},
 fields:[{key:'item',label:'虚构项目',kind:'text',initial:'书,笔记本'},{key:'amount',label:'金额（十进制文本）',kind:'text',initial:'30'},{key:'category',label:'虚构类别',kind:'text',initial:'学习'}],
 demo:{source,inputs:make('书,笔记本','30','学习')},
 gates:[
  {title:'项目逗号不是字段分隔符',prompt:'错误程序直接拼逗号，含逗号或引号时字段会坏。恢复实际writer，核对回读。',starter:wrongQuote,hints:['项目中可以有逗号。','CSV引用由csv.writer处理。','恢复 return target.getvalue().rstrip("\\n")。'],cases:cases([make('书,笔记本','30','学习'),make('示例"书"','10','学习'),make('早餐','12.5','饮食'),make('','10','饮食'),make('午餐','abc','饮食'),make('书','5','学习,示例')])},
  {title:'金额统一保留两位',prompt:'错误版直接str(Decimal)，没有统一两位。恢复格式化，检验整数、一位、四位以及无效值。',starter:wrongPrecision,hints:['字符串12.5应该显示12.50。','格式化为两位小数。','writer.writerow使用 f"{amount:.2f}"。'],cases:cases([make('早餐','12.5','饮食'),make('书','30','学习'),make('虚构','1.2345','学习'),make('虚构','-0.5','学习'),make('虚构','1.20','学习'),make('虚构','NaN','学习')])}
 ],
 practice:{prompt:'给虚构记账工具取名，修复金额标记。自选带逗号或引号的虚构项目，尝试整数、一位小数、负额及无效金额。检查实际回读三个字段和金额两位。',starter:p3U1L02PracticeStarter}
}
