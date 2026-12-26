import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private prototype: exact English whitespace tokenization and a
// transparent comparison of manually spaced Chinese words vs CJK characters.
const source=String.raw`from collections import Counter
from string import punctuation

PUNCT = punctuation + "，。！？；：“”‘’、（）《》【】"

def normalize(word):
    return word.lower().strip(PUNCT)

def tokenize(text, mode):
    tokens = []
    for raw in text.split():
        word = normalize(raw)
        if not word:
            continue
        if mode == "char":
            cleaned = "".join(ch for ch in word if ch not in PUNCT)
            if cleaned and all("\u3400" <= ch <= "\u9fff" for ch in cleaned):
                tokens.extend(cleaned)
            else:
                tokens.append(word)
        else:
            tokens.append(word)
    return tokens

def draw_frequency(rows):
    if not rows:
        return
    scale = max(count for word,count in rows)
    step = 420 // len(rows)
    bar = max(8,min(84,step-5))
    print("LINE 20 280 460 280")
    for i,(word,count) in enumerate(rows):
        x = 30+step*i+(step-bar)//2
        y = 280-25-150*count//scale
        print(f"POLYGON {x},280 {x},{y} {x+bar},{y} {x+bar},280")

def experiment(text, mode):
    if mode not in ("space", "char"):
        print("模式请输入 space 或 char。")
        return
    tokens = tokenize(text, mode)
    if len(tokens) > 24:
        print("这次最多分析24个词或字，请缩短匿名文本。")
        return
    frequency = Counter(tokens)
    rows = sorted(frequency.items(), key=lambda row: (-row[1],row[0]))
    print(f"分词方式：{'按空格' if mode == 'space' else '按汉字（字符计数）'}")
    print("词项：[" + ", ".join(tokens) + "]")
    print("词频：" + (", ".join(f"{word}:{count}" for word,count in rows) if rows else "无"))
    print(f"词项总数：{len(tokens)}，不同词项：{len(frequency)}")
    print(f"频数合计：{sum(frequency.values())}")
    print("柱形按频数降序、词项升序排列，柱高为出现次数。")
    draw_frequency(rows)

experiment(text, mode)`
export const p2U2L04Reference=source
const noLower=source.replace('word.lower().strip(PUNCT)','word.strip(PUNCT)')
const noStrip=source.replace('word.lower().strip(PUNCT)','word.lower()')
export const p2U2L04PracticeStarter=source.replace('if mode == "char":','if False:  # TODO: 允许选择按汉字计数')
const punct=new Set([...Array.from({length:94},(_,i)=>String.fromCharCode(i+33)).filter(ch=>!/^[A-Za-z0-9]$/.test(ch)),...'，。！？；：“”‘’、（）《》【】'])
const isCjk=(ch:string)=>ch>='\u3400'&&ch<='\u9fff'
function normalize(word:string){
 const chars=[...word.toLowerCase()];while(chars.length&&punct.has(chars[0]))chars.shift();while(chars.length&&punct.has(chars[chars.length-1]))chars.pop();return chars.join('')
}
function oracle(input:UnitInputs){
 const text=input.text as string,mode=input.mode as string
 if(!['space','char'].includes(mode))return '模式请输入 space 或 char。'
 const words=text.trim()?text.trim().split(/\s+/):[]
 const tokens=words.flatMap(raw=>{
  const word=normalize(raw);if(!word)return []
  if(mode==='char'){const c=[...word].filter(x=>!punct.has(x));if(c.length&&c.every(isCjk))return c}
  return [word]
 })
 if(tokens.length>24)return '这次最多分析24个词或字，请缩短匿名文本。'
 const rows=[...new Set(tokens)].map(w=>[w,tokens.filter(t=>t===w).length] as const).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:a[0]>b[0]?1:0))
 const lines=[`分词方式：${mode==='space'?'按空格':'按汉字（字符计数）'}`,`词项：[${tokens.join(', ')}]`,`词频：${rows.length?rows.map(([w,c])=>w+':'+c).join(', '):'无'}`,`词项总数：${tokens.length}，不同词项：${rows.length}`,`频数合计：${tokens.length}`,'柱形按频数降序、词项升序排列，柱高为出现次数。']
 if(rows.length){
  const scale=rows[0][1],step=Math.floor(420/rows.length),bar=Math.max(8,Math.min(84,step-5))
  lines.push('LINE 20 280 460 280');rows.forEach(([,count],i)=>{const x=30+step*i+Math.floor((step-bar)/2),y=280-25-Math.floor(150*count/scale)
   lines.push(`POLYGON ${x},280 ${x},${y} ${x+bar},${y} ${x+bar},280`)})
 }
 return lines.join('\n')
}
const make=(text:string,mode='space'):UnitInputs=>({text,mode})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U2L04Lesson:PythonUnitLesson={
 id:'P2-U2-L04',title:'词频字典',minutes:35,theme:'geometry',
 recap:'上一课用集合保留唯一项目、用字典记录次数。本课把一段匿名词语拆成词项，再用 Counter 计算词频。',
 objectives:['按空格拆分词项，用 lower 统一大小写和 strip 去除前后标点，去掉空词项。','使用 Counter 计算出现次数，按频数降序、词项升序稳定显示，验证 apple apple orange。','比较人工空格标词和按汉字字符计数的差异，理解字符计数不是完整中文自然分词。'],
 story:'老师想看看一段自己编的练习短文里哪些词出现最多。我们只用苹果、橙子等虚构文本，不分析真实学生记录。',
 concept:'split() 拆分空格、换行等空白；lower() 统一大小写，strip 指定前后标点；中间的连字符不随意删除。Counter 的键是词项、值是出现频数，展示时按次数降序再按词项排序。普通空格方案把 Apple! 和 apple 变成同一词。中文可先人为标注空格的词边界；对纯汉字段落也可以选择逐汉字计数，结果是字符频率，不等于词义或自动分词。为保留课堂运行与图形预算，最多24词项。柱高是实际词频。',
 summary:'先规范化再计数，排序让结果清楚可重现。比较词项总数和频数之和；中文的不同切分规则会产生不同统计结果，不能混为一种词频。',
 next:{id:'P2-U2-L05',title:'二维地图数组'},
 fields:[{key:'text',label:'匿名练习短文（最多160字符）',kind:'raw-text',initial:'apple apple orange'},{key:'mode',label:'space空格 / char按汉字',kind:'text',initial:'space'}],
 demo:{source,inputs:make('apple apple orange')},
 gates:[
  {title:'大小写相同的词合并',prompt:'错误程序没有 lower，Apple 和 apple 分开。修复规范化，然后比较混合大小写、前后标点、空文本和相同频数。',starter:noLower,
   hints:['Apple 和 apple 在本课应算作同一个词。','先 lower 再 strip 前后标点。','在 normalize 中恢复 return word.lower().strip(PUNCT)。'],
   cases:cases([make('Apple apple ORANGE'),make('APPLE! apple, orange'),make('A a B b B'),make('Apple'),make('apple apple orange'),make('')])},
  {title:'前后标点不是词的一部分',prompt:'错误程序只 lower 但没 strip，apple! 和 apple 被分开，纯标点也成了词。修复并保留词中间的连字符；检验空文本和中文预分词。',starter:noStrip,
   hints:['观察 apple! 与 apple 的尾端标点。','strip(PUNCT) 只去两端，不删除词中间连字符。','把 return word.lower() 改为 return word.lower().strip(PUNCT)，保留 tokenize 中的空词过滤。'],
   cases:cases([make('!Apple, apple. orange?'),make('... apple ...'),make('co-op co-op!'),make('苹果， 苹果 橙子。'),make('...'),make('apple apple orange')])}
 ],
 practice:{prompt:'给匿名词频工具取名，修复按汉字模式被禁用的问题。用“苹果 苹果 橙子”分别以 space 与 char 运行，比较人工词边界和汉字计数；再试含大小写、标点和空文本的英文短句，解释频数和为什么不同切分不能直接混比。',starter:p2U2L04PracticeStarter}
}
