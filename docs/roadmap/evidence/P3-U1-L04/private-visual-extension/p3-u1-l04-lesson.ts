import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Extend existing open draft #529: fictional filename labels only; no rename,
// read/write of any user files, path traversal, or real filesystem access.
const source=String.raw`import json,re

def parse(text,sep):
    if sep not in ("_","-"):return None
    try:rows=json.loads(text)
    except ValueError:return None
    if not isinstance(rows,list) or not 1<=len(rows)<=6 or any(not isinstance(v,str) for v in rows):return None
    return rows

def clean_filenames(names,sep):
    result=[]
    for name in names:
        cleaned=name.strip().replace(" ",sep)
        cleaned=re.sub(r'[/\\:*?"<>|]',"",cleaned)
        if not cleaned or cleaned in (".",".."):return None
        result.append(cleaned)
    return result

def experiment(text,sep):
    rows=parse(text,sep)
    if rows is None:
        print("虚构文件名输入错误：1至6项JSON字符串列表，分隔符_或-。");return
    result=clean_filenames(rows,sep)
    if result is None or len(result)!=len(rows):
        print("清理失败：空名称或符号占满，不得丢弃记录。");return
    print("虚构文件名清理（仅文本，不访问或重命名任何实际文件）")
    print("旧JSON结果：")
    print(json.dumps(result,ensure_ascii=False))
    changed=sum(a!=b for a,b in zip(rows,result))
    print(f"清理前{len(rows)}项；清理后{len(result)}项；修改{changed}项")
    print("左原标签、右清理标签，圆表示该项改变。")
    for i,(a,b) in enumerate(zip(rows,result)):
        y=30+49*i
        print(f"POLYGON 30,{y} 190,{y} 190,{y+30} 30,{y+30}")
        print(f"LINE 190 {y+15} 290 {y+15}")
        print(f"POLYGON 290,{y} 450,{y} 450,{y+30} 290,{y+30}")
        if a!=b:print(f"DOT 240 {y+15} 8")

experiment(text,sep)`
export const p3U1L04Reference=source
const wrongChars=source.replace('cleaned=re.sub(r\'[/\\\\:*?"<>|]\',"",cleaned)','cleaned=cleaned')
const wrongEmpty=source.replace('if not cleaned or cleaned in (".",".."):return None','if not cleaned or cleaned in (".",".."):cleaned="未命名"')
export const p3U1L04PracticeStarter=source.replace('if a!=b:print(f"DOT 240 {y+15} 8")','pass  # TODO: 标记改变')
const err='虚构文件名输入错误：1至6项JSON字符串列表，分隔符_或-。'
function oracle(input:UnitInputs){
 let value:unknown;try{value=JSON.parse(input.text as string)}catch{return err}
 const sep=input.sep as string
 if(!['_','-'].includes(sep)||!Array.isArray(value)||value.length<1||value.length>6||value.some(x=>typeof x!=='string'))return err
 const rows=value as string[],cleaned=rows.map(s=>s.trim().replaceAll(' ',sep).replace(/[/\\:*?"<>|]/g,''))
 if(cleaned.some(s=>!s||s==='.'||s==='..'))return '清理失败：空名称或符号占满，不得丢弃记录。'
 const lines=['虚构文件名清理（仅文本，不访问或重命名任何实际文件）','旧JSON结果：','['+cleaned.map(s=>JSON.stringify(s)).join(', ')+']',`清理前${rows.length}项；清理后${cleaned.length}项；修改${rows.filter((v,i)=>v!==cleaned[i]).length}项`,'左原标签、右清理标签，圆表示该项改变。']
 rows.forEach((a,i)=>{const y=30+49*i;lines.push(`POLYGON 30,${y} 190,${y} 190,${y+30} 30,${y+30}`,`LINE 190 ${y+15} 290 ${y+15}`,`POLYGON 290,${y} 450,${y} 450,${y+30} 290,${y+30}`);if(a!==cleaned[i])lines.push(`DOT 240 ${y+15} 8`)})
 return lines.join('\n')
}
const make=(text:string,sep='_'):UnitInputs=>({text,sep})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const initial='["我的 日记.txt","报告 2026 v1.md","a/b:c*.txt"]'
export const p3U1L04Lesson:PythonUnitLesson={
 id:'P3-U1-L04',title:'文件名批量整理',minutes:35,theme:'geometry',
 recap:'从JSON通讯录进到JSON驱动的批量整理。本课沿用旧稿的字符串清理和列表回写，不动任何真实文件。',
 objectives:['用json.loads读取虚构文件名列表，验证列表和分隔符。','移除不合规则字符、替换空格、处理空名称，保持数量与顺序。','用真实Python输出的JSON和改变标记核对批量转换，不执行实际文件改名。'],
 story:'一组虚构文件标签有空格和特殊字符，先生成一份整理候选清单供比较，而不是直接更改设备文件。',
 concept:'JSON列表解析后逐项清理，裁掉首尾空格、把空格换作_或-并去掉示例非法字符。清理后空名称或点名称应提示，不默默丢记录或替换。这里只改文本标签，未验证真实系统的全部命名限制，不执行rename。',
 summary:'批量转换保持原数量和顺序，始终要检查错误记录；真实文件操作另需明确授权，不在课堂执行。',
 next:{id:'P3-U1-L05',title:'数据清洗缺失值'},
 fields:[{key:'text',label:'虚构文件名JSON（不是实际路径）',kind:'text',initial},{key:'sep',label:'分隔符_或-',kind:'text',initial:'_'}],
 demo:{source,inputs:make(initial)},
 gates:[
  {title:'移除示例特殊字符',prompt:'错误版只处理空格，未去非法字符。恢复文本过滤，验证多项名单和错误输入。',starter:wrongChars,hints:['空格替换与非法字符清理是不同步骤。','去掉课内给定的特殊字符。','恢复 re.sub 的过滤行，不执行文件改名。'],cases:cases([make(initial),make('["照片 1.png","笔记:草稿.md"]','-'),make('["///"]'),make('["文件.txt"]'),make('不是 JSON'),make('{"文件":"a.txt"}')])},
  {title:'空名称必须报告错误',prompt:'错误程序擅自把清理后空的名称改成未命名，可能掩盖错误。恢复明确提示，验证空项与合法项。',starter:wrongEmpty,hints:['改名建议应可解释。','清理结果为空或点名称时停止。','恢复 if not cleaned or cleaned in (".",".."):return None。'],cases:cases([make('["///"]'),make('[" "]'),make('["."]'),make('["照片 1.png"]','-'),make('["文件.txt"]',''),make('["a/b:c*.txt"]')])}
 ],
 practice:{prompt:'给虚构文件标签整理工具取名，修复改动标记。设计包含空格、冒号、引号的虚构标签，比较_和-、验证数量及顺序不变；测试空或纯符号名称，不选择真正文件或实际路径。',starter:p3U1L04PracticeStarter}
}
