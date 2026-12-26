import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Private V2 extension of historical draft #321. No requests, URL or network.
// All HTTP response text is a supplied fictional fixture.
const source=String.raw`import re

def parse_response(raw):
    text=raw.replace("|","\n").replace("\r\n","\n")
    head,separator,body=text.partition("\n\n")
    if not separator:return None
    lines=head.split("\n")
    m=re.fullmatch(r"HTTP/[0-9]+(?:\.[0-9]+)? ([1-5][0-9]{2}) (.+)",lines[0])
    if not m:return None
    headers={}
    for line in lines[1:]:
        key,sep,value=line.partition(":")
        if not sep or not re.fullmatch(r"[A-Za-z0-9-]+",key):return None
        name=key.lower()
        if name in headers:return None
        headers[name]=value.strip()
    return m.group(1),m.group(2),headers,body

def lookup(response,query):
    code,status,headers,body=response
    if query=="状态码":return code
    if query=="状态文本":return status
    if query=="正文":return body
    return headers.get(query.lower())

def experiment(raw,query):
    response=parse_response(raw)
    if response is None or not query.strip():
        print("输入错误：需要虚构HTTP状态行、响应头、空行和查询。");return
    code,status,headers,body=response
    result=lookup(response,query.strip())
    if result is None:
        print("查询错误：响应头不存在。");return
    print("模拟响应（本地解析，未联网）")
    print(f"状态：{code} {status}")
    print(f"响应头数量：{len(headers)}；正文字数：{len(body)}")
    print("查询结果：")
    print(result)
    print("从左到右：状态行、响应头、正文；圆标记表示查询位置。")
    for i in range(3):
        x=30+i*145
        print(f"POLYGON {x},100 {x+110},100 {x+110},210 {x},210")
    print("LINE 140 155 175 155")
    print("LINE 285 155 320 155")
    marker=0 if query.strip() in ("状态码","状态文本") else 2 if query.strip()=="正文" else 1
    print(f"DOT {85+145*marker} 80 12")

experiment(raw,query)`
export const p3U3L01Reference=source
const wrongHeader=source.replace('headers.get(query.lower())','headers.get(query)')
const wrongBody=source.replace('if query=="正文":return body','if query=="正文":return body.split("\\n")[0]')
export const p3U3L01PracticeStarter=source.replace('marker=0 if query.strip() in ("状态码","状态文本") else 2 if query.strip()=="正文" else 1','marker=0  # TODO: 根据真实查询位置')
const invalid='输入错误：需要虚构HTTP状态行、响应头、空行和查询。'
function oracle(input:UnitInputs){
 const text=(input.raw as string).replaceAll('|','\n').replaceAll('\r\n','\n'),query=(input.query as string).trim(),i=text.indexOf('\n\n')
 if(i<0||!query)return invalid
 const lines=text.slice(0,i).split('\n'),body=text.slice(i+2),m=lines[0].match(/^HTTP\/\d+(?:\.\d+)? ([1-5]\d{2}) (.+)$/)
 if(!m)return invalid
 const headers=new Map<string,string>()
 for(const line of lines.slice(1)){
  const j=line.indexOf(':'),key=line.slice(0,j)
  if(j<0||!/^[A-Za-z0-9-]+$/.test(key)||headers.has(key.toLowerCase()))return invalid
  headers.set(key.toLowerCase(),line.slice(j+1).trim())
 }
 const result=query==='状态码'?m[1]:query==='状态文本'?m[2]:query==='正文'?body:headers.get(query.toLowerCase())
 if(result===undefined)return '查询错误：响应头不存在。'
 const marker=['状态码','状态文本'].includes(query)?0:query==='正文'?2:1
 return ['模拟响应（本地解析，未联网）',`状态：${m[1]} ${m[2]}`,`响应头数量：${headers.size}；正文字数：${[...body].length}`,'查询结果：',result,'从左到右：状态行、响应头、正文；圆标记表示查询位置。','POLYGON 30,100 140,100 140,210 30,210','POLYGON 175,100 285,100 285,210 175,210','POLYGON 320,100 430,100 430,210 320,210','LINE 140 155 175 155','LINE 285 155 320 155',`DOT ${85+145*marker} 80 12`].join('\n')
}
const make=(raw:string,query:string):UnitInputs=>({raw,query})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const ok='HTTP/1.1 200 OK|Content-Type: application/json||{"天气": "晴"}'
const missing='HTTP/1.1 404 Not Found|Content-Type: text/plain||找不到页面'
export const p3U3L01Lesson:PythonUnitLesson={
 id:'P3-U3-L01',title:'理解请求与响应',minutes:35,theme:'geometry',
 recap:'上一单元分析本地数据。网络接口往往返回状态、响应头和正文，本课只解析准备好的虚构HTTP响应文本，不联网、不访问真实网址。',
 objectives:['识别HTTP响应的状态行、响应头、空行和正文。','用真实Python文本解析查状态与响应头（大小写不敏感），验证缺失与非法格式。','区分请求和响应，明确图示来自本地模拟响应而不是真实网络。'],
 story:'小小天气展示员拿到一张虚构响应卡片：状态200说明模拟成功，Content-Type说明正文格式，正文可能是JSON。我们用代码拆解卡片。',
 concept:'HTTP响应状态行包含版本、状态码和状态文本；头是名字:值，空行分隔头和正文。头名字不区分大小写，正文可有多行且不能只取第一行。请求是客户端发送的内容，本课不实际发送请求，只在离线Python中验证合成响应。',
 summary:'理解响应结构，按字段查询并处理错误。真实解析本地模拟文本不是向网络发请求，也不证明真实接口可用。',
 next:{id:'P3-U3-L02',title:'读取公共天气接口'},
 fields:[{key:'raw',label:'虚构HTTP响应（竖线分行，双竖线为空行）',kind:'text',initial:ok},{key:'query',label:'状态码、状态文本、正文或响应头名',kind:'text',initial:'状态码'}],
 demo:{source,inputs:make(ok,'状态码')},
 gates:[
  {title:'响应头名不区分大小写',prompt:'错误程序查询时未转为小写，修复后按不同大小写读Content-Type，并检查缺失和错误状态行。',starter:wrongHeader,hints:['保存头名时已统一为小写。','查询也必须统一为小写。','恢复 headers.get(query.lower())。'],cases:cases([make(ok,'Content-Type'),make(ok,'CONTENT-TYPE'),make(ok,'content-type'),make(ok,'状态码'),make(ok,'X-Missing'),make('不是 HTTP','状态码')])},
  {title:'空行后是整个正文',prompt:'错误程序只读取正文第一行。保留多行正文，查询状态文本、单行和空正文，检查非法响应。',starter:wrongBody,hints:['第一个空行分隔头与正文。','正文可以有多行。','恢复正文查询 return body，不把后续行丢掉。'],cases:cases([make('HTTP/1.1 200 OK|Content-Type: text/plain||第一行|第二行','正文'),make('HTTP/1.1 200 OK||A|B|C','正文'),make(ok,'正文'),make(missing,'状态文本'),make('HTTP/1.1 204 No Content||','正文'),make('HTTP/1.1 200 OK|bad||X','正文')])}
 ],
 practice:{prompt:'给虚构响应观察器取名，修复查询标记。尝试状态200、404、缺少响应头、多行和空正文；说明图上三部分与查询结果的关系，不能输入真实地址、账号或密钥。',starter:p3U3L01PracticeStarter}
}
