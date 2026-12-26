import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private prototype. A local deliberately thrown RuntimeError is used
// to verify exception scope, not a real resource or system failure.
const source=String.raw`import re

def parse_int(text,signed):
    value_text=text.strip()
    rule=r"[+-]?[0-9]+" if signed else r"[0-9]+"
    if not re.fullmatch(rule,value_text):
        raise ValueError("请输入合法整数")
    value=int(value_text)
    if not -1000 <= value <= 1000:
        raise ValueError("整数须在-1000至1000之间")
    return value

def safe_parse(text,signed,parser=parse_int):
    try:
        value=parser(text,signed)
        return f"成功 int {value}"
    except ValueError as error:
        return "输入错误："+str(error)

def programming_error(text,signed):
    raise RuntimeError("模拟编程错误")

def experiment(text,signed):
    if signed not in (0,1):
        print("有符号开关请输入0或1。");return
    enabled=bool(signed)
    print(f"当前输入：{text!r}")
    print(f"当前结果：{safe_parse(text,enabled)}")
    print("固定边界测试：")
    for sample in ["42","abc","1000","-1000","1001","-1001","+7","99999999999999",""]:
        print(f"{sample!r} → {safe_parse(sample,enabled)}")
    try:
        result=safe_parse("7",enabled,programming_error)
        print("意外编程错误未吞掉：否")
    except RuntimeError:
        print("意外编程错误未吞掉：是")
    print("说明：只在输入转换处捕获预期 ValueError；其他错误由调试或上层处理，不伪装成输入错误。")

experiment(raw_score,signed)`
export const p2U4L02Reference=source
const broad=source.replace('except ValueError as error:','except Exception as error:')
const badRange=source.replace('if not -1000 <= value <= 1000:','if False:')
export const p2U4L02PracticeStarter=source.replace('enabled=bool(signed)','enabled=False  # TODO: 根据输入开关支持有符号整数')
function repr(s:string){
 // Python uses single quotes unless only a single quote requires double.
 const quote=s.includes("'")&&!s.includes('"')?'"':"'"
 const text=s.replaceAll('\\','\\\\').replaceAll('\n','\\n').replaceAll('\r','\\r').replaceAll('\t','\\t').replaceAll(quote,'\\'+quote)
 return quote+text+quote
}
function result(text:string,signed:boolean){
 const t=text.trim(),rule=signed?/^[+-]?[0-9]+$/:/^[0-9]+$/
 if(!rule.test(t))return '输入错误：请输入合法整数'
 const n=BigInt(t);if(n < -1000n || n > 1000n)return '输入错误：整数须在-1000至1000之间'
 return '成功 int '+n.toString()
}
function oracle(input:UnitInputs){
 const text=input.raw_score as string,signed=input.signed as number
 if(signed!==0&&signed!==1)return '有符号开关请输入0或1。'
 return [`当前输入：${repr(text)}`,`当前结果：${result(text,!!signed)}`,'固定边界测试：',...['42','abc','1000','-1000','1001','-1001','+7','99999999999999',''].map(s=>`${repr(s)} → ${result(s,!!signed)}`),'意外编程错误未吞掉：是','说明：只在输入转换处捕获预期 ValueError；其他错误由调试或上层处理，不伪装成输入错误。'].join('\n')
}
const make=(text:string,signed=1):UnitInputs=>({raw_score:text,signed})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U4L02Lesson:PythonUnitLesson={
 id:'P2-U4-L02',title:'设计异常输入',minutes:35,theme:'validation',
 recap:'上一课的unittest告诉我们正常与错误用例都重要。用户输入不总是数字，本节先校验合法整数，再只捕获预期的转换异常。',
 objectives:['定义 parse_int，返回真正的int并限制-1000至1000；非法字符串和极大数抛ValueError。','只捕获预期ValueError，不用宽泛except吞掉其他编程错误。','使用有符号开关比较+和-输入，验证空、边界、空白及非法情况。'],
 story:'虚拟输入窗口需要一个范围内的整数。有人输入42、abc、空文本或很大的数字，程序要说明输入为何无效，不用假值替代真实转换。',
 concept:'先strip空白，用正则限定ASCII十进制数字；开启有符号时接受一个前置+或-。转换为int再检查-1000至1000范围，无效输入由parse_int抛ValueError，safe_parse只捕获它。其他编程错误不属于输入异常，示范用一个本机模拟RuntimeError证明不会被吞掉，不真制造内存错误。合法输入返回真实int；提示只面向输入错误。',
 summary:'正确边界与明确异常同样重要。限制规则、测试合法和非法输入，只捕获预期ValueError。有符号整数需要明确模式，不把程序故障伪装成用户输入错。',
 next:{id:'P2-U4-L03',title:'读取CSV数据'},
 fields:[{key:'raw_score',label:'模拟输入字符串（可含空白）',kind:'raw-text',initial:'  +42  '},{key:'signed',label:'接受有符号整数（0关1开）',kind:'number',initial:'1'}],
 demo:{source,inputs:make('  +42  ')},
 gates:[
  {title:'只捕获预期输入异常',prompt:'错误代码捕获所有Exception，连模拟编程错误也被隐藏。修复为只捕获ValueError，并验证正常输入、abc、空和极大值。',starter:broad,
   hints:['ValueError表示这里的输入值无效。','RuntimeError不应被转换成“输入错误”。','改回 except ValueError as error:，保留上层独立的RuntimeError检验。'],
   cases:cases([make('42'),make('abc'),make(''),make('99999999999999'),make('-5'),make('  0  ',0)])},
  {title:'合法整数也要检查范围',prompt:'错误版没有真正限制整数范围。因此极端数值被误接受。恢复范围条件，核对边界、越界、符号和非数字。',starter:badRange,
   hints:['能 int 转换不表示符合本项目范围。','-1000和1000可接受，再大或小就不行。','恢复 if not -1000 <= value <= 1000: raise ValueError(...)。'],
   cases:cases([make('1001'),make('-1001'),make('1000'),make('-1000'),make('+7',0),make('12.3')])}
 ],
 practice:{prompt:'给输入校验器取名，修复有符号开关固定关闭的问题。对 +7、-7、--7、空白、0、边界与越界分别测试开和关，展示错误类型而不是假装转换成功；解释为何RuntimeError应留给调试。',starter:p2U4L02PracticeStarter}
}
