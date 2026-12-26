import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early local-only set exercise. Never rely on the implementation's hash
// traversal order to judge a direct-set negative; the output contract is list.
const source=String.raw`def unique_names(items):
    return sorted(set(items))

def count_names(items):
    counts = {}
    for item in items:
        counts[item] = counts.get(item, 0) + 1
    return counts

def show(items):
    return "[" + ", ".join(items) + "]"

def draw_counts(names, counts):
    if not names:
        return
    scale = max(counts.get(name,0) for name in names) or 1
    step = 420 // len(names)
    bar = max(12,min(84,step-10))
    print("LINE 20 280 460 280")
    for i,name in enumerate(names):
        x = 30+step*i+(step-bar)//2
        h = 25+150*counts.get(name,0)//scale
        y = 280-h
        print(f"POLYGON {x},280 {x},{y} {x+bar},{y} {x+bar},280")

def experiment(items):
    before = items.copy()
    unique = unique_names(items)
    print(f"原始报名：{show(before)}")
    if type(unique) is not list:
        print("展示需要有序列表：集合不保证遍历顺序。")
        return
    print(f"稳定去重：{show(unique)}")
    proper = sorted(set(items)) == unique
    print(f"成员唯一且按规则排列：{'是' if proper else '否'}")
    print(f"原始记录保留：{'是' if before == items else '否'}")
    print(f"报名次数：{len(items)}，不同项目：{len(unique)}")
    counts = count_names(items)
    print("各项次数：" + (", ".join(f"{name}={counts[name]}" for name in unique) if unique else "无"))
    print(f"频数之和：{sum(counts.values())}")
    print("柱形按稳定项目列表排列，柱高是实际出现次数。")
    draw_counts(unique, counts)

experiment(items)`
export const p2U2L03Reference=source
const unordered=source.replace('return sorted(set(items))','return set(items)')
const notUnique=source.replace('return sorted(set(items))','return sorted(items)')
export const p2U2L03PracticeStarter=source.replace('counts[item] = counts.get(item, 0) + 1','counts[item] = 1  # TODO: 在原次数上累加')
function oracle(input:UnitInputs):string{
 const items=input.items as string[],unique=[...new Set(items)].sort((a,b)=>a<b?-1:a>b?1:0)
 const show=(names:string[])=>`[${names.join(', ')}]`
 const count=(name:string)=>items.filter(v=>v===name).length
 const lines=[`原始报名：${show(items)}`,`稳定去重：${show(unique)}`,'成员唯一且按规则排列：是','原始记录保留：是',`报名次数：${items.length}，不同项目：${unique.length}`,`各项次数：${unique.length?unique.map(n=>n+'='+count(n)).join(', '):'无'}`,`频数之和：${items.length}`,'柱形按稳定项目列表排列，柱高是实际出现次数。']
 if(unique.length){
  const scale=Math.max(...unique.map(count)),step=Math.floor(420/unique.length),bar=Math.max(12,Math.min(84,step-10))
  lines.push('LINE 20 280 460 280')
  unique.forEach((n,i)=>{
   const x=30+step*i+Math.floor((step-bar)/2),y=280-25-Math.floor(150*count(n)/scale)
   lines.push(`POLYGON ${x},280 ${x},${y} ${x+bar},${y} ${x+bar},280`)
  })
 }
 return lines.join('\n')
}
const make=(items:string[]):UnitInputs=>({items})
const cases=(inputs:string[][]):UnitCase[]=>inputs.map(items=>({inputs:make(items),output:oracle(make(items))}))
export const p2U2L03Lesson:PythonUnitLesson={
 id:'P2-U2-L03',title:'集合去重',minutes:30,theme:'geometry',
 recap:'队列让每张票按到达顺序服务。报名系统有另一个需求：重复项目只显示一次，不必保留插入顺序。',
 objectives:['用 set 让重复项目只保留一个成员。','用 sorted 明确生成稳定有序列表，不依赖集合遍历顺序；保持原始报名记录。','统计实际出现次数，比较总报名数和不同项目数，并验证空列表。'],
 story:'社团模拟报名出现 A、B、A 多条项目名。报名次数有3次，项目只有A、B两种，整理一张稳定的列表和匿名频数图。',
 concept:'集合保证成员唯一，不保证展示顺序。先 set(items)，再 sorted(...) 返回有序列表，原始报名明细仍保留。相同字母严格区分大小写。展示前应检查有序列表类型；即使某次集合遍历恰好看起来有序，也不能依赖它。统计每个项目的出现次数需要从原列表累加，而不是在去重后的列表上计数。',
 summary:'唯一成员和稳定展示是两个不同任务，set 去重、sorted 排序。原始报名保留用于统计，总次数与不同项目数不是同一个数。',
 next:{id:'P2-U2-L04',title:'词频字典'},
 fields:[{key:'items',label:'匿名项目（逗号分隔，最多12项）',kind:'texts',initial:'A,B,A'}],
 demo:{source,inputs:make(['A','B','A'])},
 gates:[
  {title:'集合不是有序展示列表',prompt:'错误程序直接返回 set。即使某次看起来顺序正确，集合也没有保证；修复为排序后的有序列表。',starter:unordered,
   hints:['集合只有唯一成员规则。','展示需要一个确定顺序的列表。','将 return set(items) 改为 return sorted(set(items))。'],
   cases:cases([['A','B','A'],['C','B','A'],['Z','A','M','Z'],['a','A','a'],['A'],[]])},
  {title:'排序不等于去重',prompt:'错误程序只调用 sorted，所以 A、B、A 排完后仍有两个 A。补 set 去重并且保留原始三条报名，以便统计频数。',starter:notUnique,
   hints:['排序会改变顺序，不会减少元素。','集合才负责去掉相同成员。','调用 sorted(set(items))，原始 items 不要被覆盖。'],
   cases:cases([['A','B','A'],['A','A','A'],['C','B','C','A'],['a','A','a'],['B','A'],[]])}
 ],
 practice:{prompt:'给匿名社团作品取名，修复每项次数始终为1的错误，让次数来自原始记录的逐次累加。自选重复项目、大小写不同、全部相等、空报名和另一种输入顺序，比较去重结果与实际频数。',starter:p2U2L03PracticeStarter}
}
