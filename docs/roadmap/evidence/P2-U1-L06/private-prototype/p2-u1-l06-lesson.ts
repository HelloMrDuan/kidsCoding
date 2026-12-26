import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Anonymized local-only prototype. Keep every record including identical
// names/scores; Python stable sort preserves initial order of identical keys.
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

def draw_row(values, baseline):
    print(f"LINE 20 {baseline} 460 {baseline}")
    step = 420 // max(1, len(values))
    bar = max(12, min(84, step - 10))
    for i, score in enumerate(values):
        x = 30 + step*i + (step-bar)//2
        y = baseline - (22 + 72*score//100)
        print(f"POLYGON {x},{baseline} {x},{y} {x+bar},{y} {x+bar},{baseline}")

def experiment(names, scores):
    if len(names) != len(scores):
        print("代号和分数数量必须相同。")
        return
    if any(not 0 <= score <= 100 for score in scores):
        print("分数必须在 0 到 100 之间。")
        return
    records = [(name, score, i+1) for i, (name, score) in enumerate(zip(names, scores))]
    original = records.copy()
    ranked = rank_scores(records)
    print("原始记录（输入序号）：")
    for name, score, tag in original:
        print(f"#{tag} {name} {score} 分")
    print("名次（分数降序，同分代号升序）：")
    for rank, name, score, tag in ranked:
        print(f"第 {rank} 名 | {name} | {score} 分 | #{tag}")
    conserved = records == original and len(ranked) == len(original) and Counter((name,score,tag) for rank,name,score,tag in ranked) == Counter(original)
    print(f"保留全部记录及原始顺序：{'是' if conserved else '否'}")
    top = ranked[:10]
    print("前十条记录：" + (", ".join(f"{r}:{name}" for r,name,score,tag in top) if top else "无"))
    average = f"{sum(scores)/len(scores):.2f}" if scores else "无"
    print(f"平均分：{average}")
    print("上排：输入顺序；下排：排名顺序（柱高为分数）")
    draw_row(scores,125)
    draw_row([score for rank,name,score,tag in ranked],275)

experiment(names, scores)`
export const p2U1L06Reference=source
const unsortedTie=source.replace('key=lambda row: (-row[1], row[0])','key=lambda row: -row[1]')
const wrongRank=source.replace('if score != previous:','if True:')
export const p2U1L06PracticeStarter=source.replace('top = ranked[:10]','top = ranked[:3]  # TODO: 输出前十条记录').replace('average = f"{sum(scores)/len(scores):.2f}" if scores else "无"','average = "待计算"  # TODO: 输出平均分并处理零记录')

type Entry=[string,number,number]
function oracle(input:UnitInputs){
 const names=input.names as string[],scores=input.scores as number[]
 if(names.length!==scores.length)return '代号和分数数量必须相同。'
 if(scores.some(v=>v<0||v>100))return '分数必须在 0 到 100 之间。'
 const original:Entry[]=names.map((n,i)=>[n,scores[i],i+1])
 const ordered=original.slice().sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:a[0]>b[0]?1:a[2]-b[2]))
 // Competition rank is one plus the number of records with strictly greater
 // score, independently of previous-row tracking in the implementation.
 const rank=(score:number)=>1+scores.filter(s=>s>score).length
 const lines=['原始记录（输入序号）：',...original.map(([name,score,tag])=>`#${tag} ${name} ${score} 分`),'名次（分数降序，同分代号升序）：',...ordered.map(([name,score,tag])=>`第 ${rank(score)} 名 | ${name} | ${score} 分 | #${tag}`),'保留全部记录及原始顺序：是',`前十条记录：${ordered.length?ordered.slice(0,10).map(([name,score])=>`${rank(score)}:${name}`).join(', '):'无'}`,`平均分：${scores.length?(scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(2):'无'}`,'上排：输入顺序；下排：排名顺序（柱高为分数）']
 for(const [values,base] of [[scores,125],[ordered.map(x=>x[1]),275]] as const){
  lines.push(`LINE 20 ${base} 460 ${base}`)
  const step=Math.floor(420/Math.max(1,values.length)),bar=Math.max(12,Math.min(84,step-10))
  values.forEach((score,i)=>{
   const x=30+step*i+Math.floor((step-bar)/2),y=base-22-Math.floor(72*score/100)
   lines.push(`POLYGON ${x},${base} ${x},${y} ${x+bar},${y} ${x+bar},${base}`)
  })
 }
 return lines.join('\n')
}
const make=(names:string[],scores:number[]):UnitInputs=>({names,scores})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U1L06Lesson:PythonUnitLesson={
 id:'P2-U1-L06',title:'整理全班成绩',minutes:40,theme:'geometry',
 recap:'上一课用真实比较次数和重复计时研究排序。现在用匿名代号和虚拟分数整理排名，一位选手对应一条记录，即便同分也不能丢失。',
 objectives:['将同分的匿名成绩按分数降序、代号字符串升序稳定排序，保留全部记录与输入序号。','使用竞赛排名口径，同分同名次、下一名次按人数顺延，并验证缺少二级排序和错误名次的结果。','独立输出前十条记录与平均分，展示前后数据图和至少一个并列边界。'],
 story:'班级模拟竞赛成绩包含并列。用 A、B 等匿名代号替代真实姓名，给每条记录原始序号，再整理一张可解释、可检查的排行榜。',
 concept:'先把代号、分数和输入序号合成记录，再用 (-分数, 代号) 作为排序键。分数降序，同分按代号字符串升序；两个键完全相同，Python 稳定排序保持输入顺序。名次等于分数严格高于当前记录的人数加1，例如100、90、90、80的名次1、2、2、4。图上排原始分数，下排排名，前十以记录数为口径，平均分来自全部有效记录，无记录时没有平均分。仅使用匿名测试数据。',
 summary:'完整记录、确定的二级规则、同分名次口径一起保证结果可复现。先排名，再取前十条记录和计算全体平均；检查同分、空列表、数量不一致和越界分数。',
 next:{id:'P2-U2-L01',title:'用栈撤销操作'},
 fields:[{key:'names',label:'匿名代号（逗号分隔，最多12项）',kind:'texts',initial:'D,B,A,C'},{key:'scores',label:'对应虚拟分数（0至100）',kind:'numbers',initial:'100,90,90,80'}],
 demo:{source,inputs:make(['D','B','A','C'],[100,90,90,80])},
 gates:[
  {title:'同分按确定的二级规则排列',prompt:'错误程序只按分数降序，同分代号顺序取决于输入。补上代号升序键，保留全部相同代号与相同分数的原序号。',starter:unsortedTie,
   hints:['同分的 B、A 应按 A、B 展示，名次相同。','一个排序键可以是包含两项的元组。','将 key=lambda row: -row[1] 改为 key=lambda row: (-row[1], row[0])；Python 稳定排序保留完全相同键的输入顺序。'],
   cases:cases([make(['D','B','A','C'],[100,90,90,80]),make(['C','B','A'],[90,90,90]),make(['B','A','A'],[70,70,70]),make(['X','Y'],[0,100]),make([],[]),make(['A'],[100])])},
  {title:'并列同名次，下一名顺延',prompt:'错误程序每条记录直接使用当前位置作为不同名次，并列时会产生错误。只在分数变化时更新名次；检查重复、缺少记录和越界。',starter:wrongRank,
   hints:['100、90、90、80应为1、2、2、4。','同分时沿用上一条名次，分数改变才更新。','恢复 if score != previous: rank = position。保留输入数量及0–100范围检查。'],
   cases:cases([make(['D','B','A','C'],[100,90,90,80]),make(['A','B','C','D'],[0,0,0,0]),make(['A','A','B'],[100,100,90]),make(['A','B'],[100]),make(['A','B'],[101,0]),make(['A'],[33])])}
 ],
 practice:{prompt:'给匿名排行榜取自定标题，修复前十条和平均分两处。用12条虚拟记录检查只显示前十条但平均分覆盖所有记录，再用并列及相同代号、空列表、不匹配数量和非法分数复查。解释同分名次和稳定排序，不输入真实学生姓名或分数。',starter:p2U1L06PracticeStarter}
}
