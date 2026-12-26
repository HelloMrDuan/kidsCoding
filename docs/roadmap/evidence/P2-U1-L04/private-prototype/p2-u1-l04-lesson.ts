import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private prototype only. Do not register, release, or treat predecessor
// tasks as accepted. Both algorithms work on tagged copies of the same inputs.
const source=String.raw`from collections import Counter

def selection_sort(items):
    a = items.copy()
    frames = [a.copy()]
    for i in range(len(a) - 1):
        smallest = i
        for j in range(i + 1, len(a)):
            if a[j][0] < a[smallest][0]:
                smallest = j
        a[i], a[smallest] = a[smallest], a[i]
        frames.append(a.copy())
    return a, frames

def insertion_sort(items):
    a = items.copy()
    frames = [a.copy()]
    for i in range(1, len(a)):
        item = a[i]
        j = i - 1
        while j >= 0 and a[j][0] > item[0]:
            a[j + 1] = a[j]
            j -= 1
        a[j + 1] = item
        frames.append(a.copy())
    return a, frames

def scores(items):
    return [score for score, tag in items]

def frequencies(items):
    return [[key, count] for key, count in sorted(Counter(scores(items)).items())]

def is_stable(items):
    groups = {}
    for score, tag in items:
        groups.setdefault(score, []).append(tag)
    return all(tags == sorted(tags) for tags in groups.values())

def draw_row(items, baseline, lo, hi):
    print(f"LINE 20 {baseline} 460 {baseline}")
    step = 420 // max(1, len(items))
    bar = max(12, min(84, step - 10))
    for i, (score, tag) in enumerate(items):
        x = 30 + step * i + (step - bar) // 2
        height = 22 + (72 * (score - lo) // (hi - lo) if hi > lo else 36)
        y = baseline - height
        print(f"POLYGON {x},{baseline} {x},{y} {x+bar},{y} {x+bar},{baseline}")

def experiment(values, frame):
    original = [(score, i + 1) for i, score in enumerate(values)]
    selected, s_frames = selection_sort(original)
    inserted, i_frames = insertion_sort(original)
    print(f"原始：{values}")
    print(f"选择结果：{scores(selected)}")
    print(f"插入结果：{scores(inserted)}")
    print(f"原始频数：{frequencies(original)}")
    print(f"选择频数：{frequencies(selected)}")
    print(f"插入频数：{frequencies(inserted)}")
    keep_selection = len(selected) == len(original) and Counter(selected) == Counter(original)
    keep_insertion = len(inserted) == len(original) and Counter(inserted) == Counter(original)
    print(f"选择长度与元素保持：{'是' if keep_selection else '否'}")
    print(f"插入长度与元素保持：{'是' if keep_insertion else '否'}")
    print(f"选择标签：{[tag for score, tag in selected]}")
    print(f"插入标签：{[tag for score, tag in inserted]}")
    stable_selection = is_stable(selected)
    stable_insert = is_stable(inserted)
    print(f"选择保留同分顺序：{'是' if stable_selection else '否'}")
    print(f"插入保留同分顺序：{'是' if stable_insert else '否'}")
    limit = min(len(s_frames), len(i_frames)) - 1
    if not 0 <= frame <= limit:
        print(f"帧号范围：0 到 {limit}")
        return
    print(f"帧 {frame}/{limit} | 上排选择 {scores(s_frames[frame])} | 下排插入 {scores(i_frames[frame])}")
    lo, hi = min(values, default=0), max(values, default=0)
    draw_row(s_frames[frame], 125, lo, hi)
    draw_row(i_frames[frame], 275, lo, hi)

experiment(values, frame)`

export const p2U1L04Reference=source
const dropDuplicates=source.replace('a = items.copy()', 'a = list({score: (score, tag) for score, tag in items}.values())')
const skipFirst=source.replace('while j >= 0 and a[j][0] > item[0]:','while j > 0 and a[j][0] > item[0]:')
export const p2U1L04PracticeStarter=source.replace('stable_insert = is_stable(inserted)','stable_insert = False  # TODO: 根据同分标签顺序计算')

type Tagged=[number,number]
const py=(v:unknown)=>JSON.stringify(v).replaceAll(',',', ')
const score=(items:Tagged[])=>items.map(([v])=>v)
const labels=(items:Tagged[])=>items.map(([,tag])=>tag)
function freq(items:Tagged[]){
 return [...new Set(score(items))].sort((a,b)=>a-b).map(v=>[v,items.filter(x=>x[0]===v).length])
}
function stable(items:Tagged[]){
 return items.every(([scoreValue,tag],i)=>!items.slice(0,i).some(([v,t])=>v===scoreValue&&t>tag))
}
// Independent oracle: immutable selection transitions, and stable built-in
// prefix sorting for insertion snapshots. Final numeric order uses JS sort.
function oracle(input:UnitInputs):string{
 const values=input.values as number[],frame=input.frame as number
 const original:Tagged[]=values.map((v,i)=>[v,i+1])
 const sFrames:Tagged[][]=[original.slice()], iFrames:Tagged[][]=[original.slice()]
 let selected=original.slice()
 for(let i=0;i<values.length-1;i++){
   const min=Math.min(...selected.slice(i).map(x=>x[0]))
   const j=selected.findIndex((x,k)=>k>=i&&x[0]===min)
   const next=selected.slice()
   next[i]=selected[j];next[j]=selected[i];selected=next;sFrames.push(next)
 }
 for(let i=1;i<values.length;i++){
   const prefix=original.slice(0,i+1).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
   iFrames.push([...prefix,...original.slice(i+1)])
 }
 const inserted=iFrames.at(-1)!
 const expected=values.slice().sort((a,b)=>a-b)
 const lines=[`原始：${py(values)}`,`选择结果：${py(expected)}`,`插入结果：${py(expected)}`,`原始频数：${py(freq(original))}`,`选择频数：${py(freq(original))}`,`插入频数：${py(freq(original))}`,'选择长度与元素保持：是','插入长度与元素保持：是',`选择标签：${py(labels(selected))}`,`插入标签：${py(labels(inserted))}`,`选择保留同分顺序：${stable(selected)?'是':'否'}`,`插入保留同分顺序：${stable(inserted)?'是':'否'}`]
 const limit=Math.max(0,values.length-1)
 if(frame<0||frame>limit)return [...lines,`帧号范围：0 到 ${limit}`].join('\n')
 lines.push(`帧 ${frame}/${limit} | 上排选择 ${py(score(sFrames[frame]))} | 下排插入 ${py(score(iFrames[frame]))}`)
 const lo=values.length?Math.min(...values):0,hi=values.length?Math.max(...values):0
 for(const [items,base] of [[sFrames[frame],125],[iFrames[frame],275]] as const){
   lines.push(`LINE 20 ${base} 460 ${base}`)
   const step=Math.floor(420/Math.max(1,items.length)),bar=Math.max(12,Math.min(84,step-10))
   items.forEach(([v],i)=>{
    const x=30+step*i+Math.floor((step-bar)/2),height=22+(hi>lo?Math.floor(72*(v-lo)/(hi-lo)):36),y=base-height
    lines.push(`POLYGON ${x},${base} ${x},${y} ${x+bar},${y} ${x+bar},${base}`)
   })
 }
 return lines.join('\n')
}
const make=(values:number[],frame:number):UnitInputs=>({values,frame})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))

export const p2U1L04Lesson:PythonUnitLesson={
 id:'P2-U1-L04',title:'选择与插入排序',minutes:35,theme:'geometry',
 recap:'上一课的冒泡排序每趟相邻交换。选拔赛要用同一份匿名分数比较另外两种排序方法；同分选手不能丢，也不能改写原始数据。',
 objectives:['把任务分解为保留原始数据、选择最小项、插入合适位置和检查结果。','让两种排序都与 sorted 一致，并用元素频数与原始标签检查重复分数没有丢失。','逐帧比较两种真实中间状态；同分时观察标签顺序为何可能不同。'],
 story:'选拔赛有 5、2、5、1、4、2 六个匿名分数。先给每个分数贴上原来的序号，再比较选择排序和插入排序，不用任何真实学生信息。',
 concept:'选择排序在未排序区找最小项放到当前前端，每趟固定一个位置；插入排序从第二项开始，把当前分数插入左边已经排好的区间。复制数据给两种算法。频数和标签都保留才能说明没有丢元素。标签表示输入顺序；选择交换可能改变同分顺序，插入只移动严格更大的值时保持同分顺序。图上排为选择，下排为插入；同尺度柱高表示分数，序号只在输出中显示。每次运行手动选择一趟后的真实状态。',
 summary:'两种方法都把排序拆成若干小步骤。选择找最小值再交换，插入向左移动较大值再放入当前项。核对最终顺序、长度、频数和原始标签；稳定性只关心相同分数的相对顺序。',
 next:{id:'P2-U1-L05',title:'算法耗时实验'},
 fields:[{key:'values',label:'匿名分数（逗号分隔，最多12项）',kind:'numbers',initial:'5,2,5,1,4,2'},{key:'frame',label:'趟后帧号（0为起点）',kind:'number',initial:'1'}],
 demo:{source,inputs:make([5,2,5,1,4,2],1)},
 gates:[
  {title:'同分也要保留下来',prompt:'选择排序错误地用分数作字典键，把同分选手覆盖了。修复工作列表的复制，让选择与插入两种结果和 sorted 一致，统计频数、长度和标签。',starter:dropDuplicates,
   hints:['两名选手同为 5 分，仍然是两项。','字典中同一个键只保留一个值；不能用分数键去重。','把 selection_sort 中错误的字典转换改为 a = items.copy()，依然保留每项的原标签。'],
   cases:cases([make([5,2,5,1,4,2],5),make([2,2,1],2),make([0,0,0],0),make([-2,3,-2,0],3),make([7],0),make([],0)])},
  {title:'插入可以到最左端',prompt:'第二个错误只检查索引大于0的位置，可能把最小分数留在第二位。修复边界并保持严格大于条件；检查逆序、同分、负数和非重复列表。',starter:skipFirst,
   hints:['左边已排序区包含索引 0。','j 等于 0 时仍需要比较；j 等于 -1 才表示已移到最左端。','将 while j > 0 改为 while j >= 0，并保留 a[j][0] > item[0]。相等时不移动，才能保持同分顺序。'],
   cases:cases([make([3,2,1],2),make([2,2,1],1),make([-1,3,-2,0],3),make([5,2,5,1,4,2],5),make([1,2,3],0),make([],0)])}
 ],
 practice:{prompt:'给匿名成绩分析作品取自定名称，修复 stable_insert = False 使稳定性来自真实标签。用 [2,2,1] 和已排序的 [1,2,2] 两组数据比较两种方法的标签顺序，再自选含重复的分数和有效帧号观察实际变化，说明为什么选择交换可能打乱同分标签、插入严格大于不会。',starter:p2U1L04PracticeStarter}
}
