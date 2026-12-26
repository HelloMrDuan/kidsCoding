import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Historical #335 simplified local robots example. No URL, crawler, actual
// website access or permission inference. A toy path match is not authorization.
const source=String.raw`import re

def path_ok(path):
    return bool(re.fullmatch(r"/[A-Za-z0-9/_-]*",path)) and "//" not in path

def read_groups(text):
    groups={};agent=None
    for line in text.replace("|","\n").splitlines():
        line=line.strip()
        if not line:agent=None;continue
        key,sep,value=line.partition(":")
        if not sep:return None
        key=key.strip().lower();value=value.strip()
        if key=="user-agent":
            if not value:return None
            agent=value.lower();groups.setdefault(agent,[])
        elif key in ("allow","disallow") and agent is not None:
            if not value:continue
            if not path_ok(value):return None
            groups[agent].append((key,value))
        else:return None
    return groups

def decide(groups,path,agent):
    key=agent.lower() if agent.lower() in groups else "*" if "*" in groups else None
    rules=groups.get(key,[])
    matches=[(rule,p) for rule,p in rules if path.startswith(p)]
    chosen=max(matches,key=lambda x:(len(x[1]),x[0]=="allow")) if matches else None
    allowed=chosen is None or chosen[0]=="allow"
    return key,matches,chosen,allowed

def experiment(text,path,agent):
    groups=read_groups(text)
    if groups is None or not path_ok(path) or not agent.strip():
        print("模拟规则输入错误：仅本地示例规则和斜杠开头的简化路径，不输入真实网址。");return
    group,matches,chosen,allowed=decide(groups,path,agent.strip())
    print("离线示例规则判断（没有网站请求）")
    print("使用分组："+(group if group else "无"))
    print(f"匹配规则数量：{len(matches)}")
    for rule,p in matches:print(f"{rule} {p}")
    print("生效规则："+(chosen[0]+" "+chosen[1] if chosen else "无"))
    print("结果："+("允许" if allowed else "禁止"))
    print("允许不等于获得真实访问授权；实际访问还需网站许可与规则，课堂不执行。")
    print("LINE 20 180 460 180")
    for i,(rule,p) in enumerate(matches[:8]):
        x=40+i*48;y=180-min(130,8*len(p))
        print(f"POLYGON {x},180 {x},{y} {x+30},{y} {x+30},180")
        if chosen==(rule,p):print(f"DOT {x+15} 35 10")

experiment(text,path,agent)`
export const p3U3L05Reference=source
const wrongGroup=source.replace('key=agent.lower() if agent.lower() in groups else "*" if "*" in groups else None','key="*" if "*" in groups else agent.lower() if agent.lower() in groups else None')
const wrongMatch=source.replace('max(matches,key=lambda x:(len(x[1]),x[0]=="allow"))','min(matches,key=lambda x:(len(x[1]),x[0]=="allow"))')
export const p3U3L05PracticeStarter=source.replace('if chosen==(rule,p):print(f"DOT {x+15} 35 10")','pass  # TODO: 标记生效规则')
const err='模拟规则输入错误：仅本地示例规则和斜杠开头的简化路径，不输入真实网址。'
const validPath=(s:string)=>/^\/[A-Za-z0-9/_-]*$/.test(s)&&!s.includes('//')
function oracle(input:UnitInputs){
 const path=input.path as string,agent=(input.agent as string).trim().toLowerCase(),text=input.text as string,groups=new Map<string,[string,string][]>()
 let group:string|null=null
 for(const raw of text.split('|')){
  const line=raw.trim();if(!line){group=null;continue}
  const i=line.indexOf(':');if(i<0)return err
  const key=line.slice(0,i).trim().toLowerCase(),v=line.slice(i+1).trim()
  if(key==='user-agent'){if(!v)return err;group=v.toLowerCase();if(!groups.has(group))groups.set(group,[])}
  else if(['allow','disallow'].includes(key)&&group!==null){if(!v)continue;if(!validPath(v))return err;groups.get(group)!.push([key,v])}
  else return err
 }
 if(!validPath(path)||!agent)return err
 const g=groups.has(agent)?agent:groups.has('*')?'*':null
 const matches=(g?groups.get(g)!:[]).filter(([,p])=>path.startsWith(p))
 let chosen:[string,string]|undefined
 for(const item of matches)if(!chosen||item[1].length>chosen[1].length||(item[1].length===chosen[1].length&&item[0]==='allow'))chosen=item
 const allowed=!chosen||chosen[0]==='allow'
 const lines=['离线示例规则判断（没有网站请求）','使用分组：'+(g??'无'),`匹配规则数量：${matches.length}`,...matches.map(([k,v])=>k+' '+v),'生效规则：'+(chosen?chosen.join(' '):'无'),'结果：'+(allowed?'允许':'禁止'),'允许不等于获得真实访问授权；实际访问还需网站许可与规则，课堂不执行。','LINE 20 180 460 180']
 matches.slice(0,8).forEach(([rule,p],i)=>{const x=40+i*48,y=180-Math.min(130,8*p.length);lines.push(`POLYGON ${x},180 ${x},${y} ${x+30},${y} ${x+30},180`);if(chosen&&chosen[0]===rule&&chosen[1]===p)lines.push(`DOT ${x+15} 35 10`)})
 return lines.join('\n')
}
const make=(text:string,path:string,agent='*'):UnitInputs=>({text,path,agent})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const sample='User-agent: *|Disallow: /private/|Allow: /private/public/'
const groups='User-agent: 小爬虫|Disallow: /a/||User-agent: *|Disallow: /b/'
export const p3U3L05Lesson:PythonUnitLesson={
 id:'P3-U3-L05',title:'遵守网站访问规则',minutes:35,theme:'geometry',
 recap:'上一课保护自己的虚构密钥；本课学习尊重网站规则。用固定格式的虚构规则和本地路径示例，绝不访问真实网站。',
 objectives:['识别简化的User-agent、Allow、Disallow文本，先选择对应分组。','判断本地示例路径的最长匹配规则，同长时Allow优先，空规则不禁止。','理解即使规则示例允许，也不意味着取得真实访问授权；课堂不执行网站请求。'],
 story:'一张虚构网站规则卡片标明允许和禁止区域。学生判断一个本地示例路径并解释理由，而不会实际访问它。',
 concept:'简化教学规则：先找指定agent组，否则使用星号组；匹配的是路径前缀，最长匹配生效，同长Allow优先；空Disallow不禁止。实际robots标准还包含其他语法，本课程不是爬虫、也不提供访问操作或绕过限制。',
 summary:'先看规则，尊重禁止；使用本地假数据验证判断逻辑。规则允许不是授权，真实访问另需遵守网站许可、频率限制和法规。',
 next:{id:'P3-U3-L06',title:'制作天气提醒助手'},
 fields:[{key:'text',label:'本地虚构规则（竖线分行）',kind:'text',initial:sample},{key:'path',label:'本地示例路径（不是网址）',kind:'text',initial:'/private/public/page'},{key:'agent',label:'虚构分组名称',kind:'text',initial:'*'}],
 demo:{source,inputs:make(sample,'/private/public/page')},
 gates:[
  {title:'优先使用指定分组',prompt:'错误版总选择星号组。按示例规则恢复指定分组优先，并验证未匹配的分组、星号规则和无效路径。',starter:wrongGroup,hints:['每组规则对应其名称。','已存在指定组时不用通配组。','恢复先查 agent.lower() 是否在groups，再查星号。'],cases:cases([make(groups,'/b/page','小爬虫'),make(groups,'/a/page','小爬虫'),make(groups,'/b/page','其他'),make(sample,'/private/data'),make(sample,'/public/page'),make(sample,'private/data')])},
  {title:'最长匹配规则说了算',prompt:'错误版使用最短路径规则，可能误判明确禁止或允许。修复最长匹配与同长Allow优先；所有行为只在虚构文本中验证。',starter:wrongMatch,hints:['同时匹配多个前缀时，较长的路径更具体。','同样长的规则按课内约定Allow优先。','恢复 max(matches,key=lambda x:(len(x[1]),x[0]=="allow"))。'],cases:cases([make(sample,'/private/public/page'),make('User-agent: *|Allow: /a/|Disallow: /a/hidden/','/a/hidden/item'),make('User-agent: *|Disallow: /a/|Allow: /a/','/a/x'),make(sample,'/private/data'),make('User-agent: *|Disallow:','/a'),make(sample,'/public/page')])}
 ],
 practice:{prompt:'给规则观察器取名，修复生效规则标记。仅使用虚构文本，比较指定组、星号、最长前缀、同长、空规则和无效路径；解释禁止时应停止，允许也不代表真实访问授权。',starter:p3U3L05PracticeStarter}
}
