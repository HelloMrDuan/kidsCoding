import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private unit project. Search index and score ranking are separate
// views of the same anonymized records, never sorted/modified in place.
const source=String.raw`from collections import Counter

def rank_scores(records):
    ordered = sorted(records, key=lambda row: (-row[1], row[0]))
    result = []
    previous = None
    rank = 0
    for position, (name, score, tag) in enumerate(ordered, 1):
        if score != previous:
            rank = position
        result.append((rank, name, score, tag))
        previous = score
    return result

def name_index(records):
    return sorted(records, key=lambda row: row[0])

def linear_first(indexed, target):
    probes = 0
    for i, row in enumerate(indexed):
        probes += 1
        if row[0] == target:
            return i, probes
    return -1, probes

def binary_first(indexed, target):
    low, high = 0, len(indexed) - 1
    found = -1
    probes = 0
    while low <= high:
        middle = (low + high) // 2
        probes += 1
        name = indexed[middle][0]
        if name < target:
            low = middle + 1
        elif name > target:
            high = middle - 1
        else:
            found = middle
            high = middle - 1
    return found, probes

def draw_row(values, baseline):
    print(f"LINE 20 {baseline} 460 {baseline}")
    step = 420 // max(1, len(values))
    bar = max(12, min(84, step - 10))
    for i, score in enumerate(values):
        x = 30 + step*i + (step-bar)//2
        y = baseline - (22 + 72*score//100)
        print(f"POLYGON {x},{baseline} {x},{y} {x+bar},{y} {x+bar},{baseline}")

def experiment(names, scores, target, limit):
    if len(names) != len(scores):
        print("代号和分数数量必须相同。")
        return
    if any(not 0 <= score <= 100 for score in scores):
        print("分数必须在 0 到 100 之间。")
        return
    if not 1 <= limit <= 12:
        print("展示条数必须在 1 到 12 之间。")
        return
    records = [(name, score, i+1) for i, (name, score) in enumerate(zip(names, scores))]
    original = records.copy()
    ranked = rank_scores(records)
    indexed = name_index(records)
    linear, l_steps = linear_first(indexed, target)
    binary, b_steps = binary_first(indexed, target)
    print("名次（分数降序，同分代号升序）：")
    for rank, name, score, tag in ranked:
        print(f"第 {rank} 名 | {name} | {score} 分 | #{tag}")
    print("按代号升序的检索索引：" + (", ".join(f"{name}#{tag}" for name,score,tag in indexed) if indexed else "无"))
    print(f"查找 {target}：线性索引 {linear}（探测 {l_steps} 次），二分索引 {binary}（探测 {b_steps} 次）")
    if binary >= 0:
        name, score, tag = indexed[binary]
        print(f"第一条匹配：{name} {score} 分 | #{tag}")
    else:
        print("第一条匹配：不存在")
    conserved = records == original and len(ranked) == len(indexed) == len(original)
    conserved = conserved and Counter((name,score,tag) for rank,name,score,tag in ranked) == Counter(indexed) == Counter(original)
    print(f"两份视图保留全部记录与原始数据：{'是' if conserved else '否'}")
    print(f"两种查找索引一致：{'是' if linear == binary else '否'}")
    top = ranked[:limit]
    print("展示记录：" + (", ".join(f"{r}:{name}" for r,name,score,tag in top) if top else "无"))
    average = f"{sum(scores)/len(scores):.2f}" if scores else "无"
    print(f"平均分：{average}")
    print("上排：输入顺序；下排：排名顺序（柱高为分数）")
    draw_row(scores,125)
    draw_row([score for rank,name,score,tag in ranked],275)

experiment(names, scores, target, limit)`
export const p2U1ProjectReference=source
const wrongIndex=source.replace('return sorted(records, key=lambda row: row[0])','return sorted(records, key=lambda row: -row[1])')
const anyDuplicate=source.replace('found = middle\n            high = middle - 1','return middle, probes')
export const p2U1ProjectPracticeStarter=source.replace('top = ranked[:limit]','top = ranked[:3]  # TODO: 使用孩子输入的展示条数')
type Entry=[string,number,number]
function oracle(input:UnitInputs){
 const names=input.names as string[],scores=input.scores as number[],target=input.target as string,limit=input.limit as number
 if(names.length!==scores.length)return '代号和分数数量必须相同。'
 if(scores.some(v=>v<0||v>100))return '分数必须在 0 到 100 之间。'
 if(limit<1||limit>12)return '展示条数必须在 1 到 12 之间。'
 const original:Entry[]=names.map((n,i)=>[n,scores[i],i+1])
 const cmp=(a:Entry,b:Entry)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[2]-b[2]
 const ranked=original.slice().sort((a,b)=>b[1]-a[1]||cmp(a,b))
 const indexed=original.slice().sort(cmp)
 const rank=(score:number)=>1+scores.filter(s=>s>score).length
 const linear=indexed.findIndex(row=>row[0]===target)
 const linearProbes=linear<0?indexed.length:linear+1
 // Recursive probe count independent of learner's iterative lower-bound loop.
 function search(lo:number,hi:number):[number,number]{
  if(lo>hi)return [-1,0]
  const mid=Math.floor((lo+hi)/2),name=indexed[mid][0]
  if(name<target){const [i,n]=search(mid+1,hi);return [i,n+1]}
  const [i,n]=search(lo,mid-1)
  return [i>=0?i:name===target?mid:-1,n+1]
 }
 const [binary,binaryProbes]=search(0,indexed.length-1)
 const lines=['名次（分数降序，同分代号升序）：',...ranked.map(([name,score,tag])=>`第 ${rank(score)} 名 | ${name} | ${score} 分 | #${tag}`),`按代号升序的检索索引：${indexed.length?indexed.map(([n,,t])=>`${n}#${t}`).join(', '):'无'}`,`查找 ${target}：线性索引 ${linear}（探测 ${linearProbes} 次），二分索引 ${binary}（探测 ${binaryProbes} 次）`,binary>=0?`第一条匹配：${indexed[binary][0]} ${indexed[binary][1]} 分 | #${indexed[binary][2]}`:'第一条匹配：不存在','两份视图保留全部记录与原始数据：是','两种查找索引一致：是',`展示记录：${ranked.length?ranked.slice(0,limit).map(([n,s])=>`${rank(s)}:${n}`).join(', '):'无'}`,`平均分：${scores.length?(scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(2):'无'}`,'上排：输入顺序；下排：排名顺序（柱高为分数）']
 for(const [values,base] of [[scores,125],[ranked.map(x=>x[1]),275]] as const){
  lines.push(`LINE 20 ${base} 460 ${base}`)
  const step=Math.floor(420/Math.max(1,values.length)),bar=Math.max(12,Math.min(84,step-10))
  values.forEach((score,i)=>{
   const x=30+step*i+Math.floor((step-bar)/2),y=base-22-Math.floor(72*score/100)
   lines.push(`POLYGON ${x},${base} ${x},${y} ${x+bar},${y} ${x+bar},${base}`)
  })
 }
 return lines.join('\n')
}
const make=(names:string[],scores:number[],target:string,limit=10):UnitInputs=>({names,scores,target,limit})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U1ProjectLesson:PythonUnitLesson={
 id:'P2-U1-PROJECT',title:'整理全班成绩',minutes:45,theme:'geometry',
 recap:'本单元比较线性与二分查找、三种排序、算法复杂度和并列名次规则。把这些组合成匿名排行榜作品。',
 objectives:['拆成输入检查、成绩排名、独立检索索引和输出四步，两份视图都要保存完整记录。','按代号升序后比较线性与二分的首次匹配和探测次数，验证空输入、缺失目标、同代号。','选择自己的展示条数和匿名测试，写下目标、边界预期、两个设计决定及一个改进。'],
 story:'给模拟竞赛小组做匿名成绩工具：既要按分数看排名，也要用代号找到一条记录；同伴将拿匿名示例检查两种查询是否一致。',
 concept:'同一份原始记录复制出两个不同的排序视图：排名按分数降序和代号升序稳定排列；检索索引单独按代号升序，不能直接在分数排序的数据上二分查找。同代号时线性和二分都返回索引第一条；二分命中后继续向左。探测次数是实际查看的条目数，不保证二分在每个目标上更少。空列表、找不到目标、相同代号和非法分数都需验证。',
 summary:'排序决定可见次序，二分依赖正确的检索次序，分解让两个视图互不改写。检查三类输入和每条记录身份，解释并列排名、首次命中及一次边界修复。',
 next:{id:'P2-U2-L01',title:'用栈撤销操作'},
 fields:[{key:'names',label:'匿名代号（逗号分隔，最多12项）',kind:'texts',initial:'D,B,A,B,C'},{key:'scores',label:'对应虚拟分数（0至100）',kind:'numbers',initial:'100,90,90,70,80'},{key:'target',label:'要查找的匿名代号',kind:'text',initial:'B'},{key:'limit',label:'展示前几条（1至12）',kind:'number',initial:'10'}],
 demo:{source,inputs:make(['D','B','A','B','C'],[100,90,90,70,80],'B')},
 gates:[
  {title:'排名和检索顺序不能混用',prompt:'错误索引按照分数排序，二分查找代号可能找错。修复索引为代号升序，同时保持原排行榜次序与原始数据。',starter:wrongIndex,
   hints:['排名表和查找表不是同一个次序。','二分查找要在用相同规则排序的索引中执行。','只改 name_index 的 key 为 lambda row: row[0]；不要改变 rank_scores。'],
   cases:cases([make(['D','B','A','B','C'],[100,90,90,70,80],'B'),make(['C','A','B'],[0,50,100],'A'),make(['A','B','C'],[15,40,90],'C'),make(['B','A','B'],[10,10,20],'Z'),make([],[],'A'),make(['X'],[42],'X')])},
  {title:'重复代号要返回第一条',prompt:'二分查找错误地一命中就返回，会返回较后重复代号。修复后和线性首个索引比较，并验证空目标、没有匹配、数量不一致与越界分数。',starter:anyDuplicate,
   hints:['命中重复代号后，左侧可能还有更早的同代号。','先记录当前命中位置，再只在左半区继续。','恢复 found = middle 和 high = middle - 1，不在命中时直接 return；循环结束后返回 found。'],
   cases:cases([make(['D','B','A','B','C'],[100,90,90,70,80],'B'),make(['B','B','B','A'],[4,3,2,1],'B'),make(['A','A','A'],[2,1,0],'A'),make(['A','B'],[100,50],''),make(['A','B'],[90],'B'),make(['A'],[110],'A')])}
 ],
 practice:{prompt:'为匿名排行榜取自定标题，修复固定前三条为自行设置的展示条数。写清楚目标与拆分草图，选择正常、空输入、重复代号或找不到目标三组实验，比较实际索引、探测次数与排名。记录一条错误修复和两个设计决定；之后邀请同伴用匿名数据复查。',starter:p2U1ProjectPracticeStarter}
}
