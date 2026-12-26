// Task-ID: P2-U1-L03. Early local prototype only. P2-U1-L02 prerequisite is not formally accepted.
import type { PythonUnitLesson, UnitInputs, UnitCase } from './p0-u2-unit-model'

const source = `def bubble_sort(values):
    a = values.copy()
    passes = []
    frames = [(0, -1, -1, False, a.copy())]
    for p in range(len(a) - 1):
        exchanged = []
        for j in range(len(a) - 1 - p):
            swapped = a[j] > a[j + 1]
            if swapped:
                a[j], a[j + 1] = a[j + 1], a[j]
                exchanged.append([j, j + 1])
            frames.append((p + 1, j, j + 1, swapped, a.copy()))
        passes.append(exchanged)
    return a, passes, frames

def draw_frame(items, lo, hi, left, right):
    print("LINE 20 280 460 280")
    step = 420 // max(1, len(items))
    bar = max(12, min(84, step - 10))
    for i, value in enumerate(items):
        x = 30 + step * i + (step - bar) // 2
        h = 40 + (160 * (value - lo) // (hi - lo) if hi > lo else 80)
        y = 280 - h
        print(f"POLYGON {x},280 {x},{y} {x+bar},{y} {x+bar},280")
        if i in (left, right):
            print(f"DOT {x+bar//2} {y-12} 5")

def experiment(values, frame):
    result, passes, frames = bubble_sort(values)
    print(f"原始：{values}")
    print(f"结果：{result}")
    for p, pairs in enumerate(passes, 1):
        print(f"第 {p} 趟交换：{pairs}")
    total = sum(len(pairs) for pairs in passes)
    print(f"总交换次数：{total}")
    if not 0 <= frame < len(frames):
        print(f"帧号范围：0 到 {len(frames)-1}")
        return
    p, left, right, swapped, items = frames[frame]
    label = "起点" if p == 0 else ("交换" if swapped else "不交换")
    print(f"帧 {frame}/{len(frames)-1} | 第 {p} 趟 | {label} | {items}")
    draw_frame(items, min(values, default=0), max(values, default=0), left, right)

experiment(values, frame)`

export const p2U1L03Reference=source
const earlyStop=source.replace('for p in range(len(a) - 1):','for p in range(min(1, len(a) - 1)):')
const mutateOriginal=source.replace('a = values.copy()','a = values')
export const p2U1L03PracticeStarter=source.replace('total = sum(len(pairs) for pairs in passes)','total = 0  # TODO: 从各趟交换记录累计次数')

// Independent expected values: use immutable list transitions and inversion
// count, rather than deriving final correctness from the learner algorithm.
function oracle(input:UnitInputs):string{
 const values=input.values as number[], frame=input.frame as number
 let current=values.slice()
 const swaps:number[][][]=[], states:[number,number,number,boolean,number[]][]=[[0,-1,-1,false,current.slice()]]
 for(let end=values.length-1;end>0;end--){
   const pairs:number[][]=[],p=values.length-end
   for(let left=0;left<end;left++){
     const right=left+1, exchanged=current[left]>current[right]
     if(exchanged){
       current=[...current.slice(0,left),current[right],current[left],...current.slice(right+1)]
       pairs.push([left,right])
     }
     states.push([p,left,right,exchanged,current.slice()])
   }
   swaps.push(pairs)
 }
 const py=(a:unknown):string=>JSON.stringify(a).replaceAll(',',', ')
 const inversionCount=values.reduce((sum,v,i)=>sum+values.slice(i+1).filter(w=>w<v).length,0)
 const lines=[`原始：${py(values)}`,`结果：${py(values.slice().sort((a,b)=>a-b))}`,...swaps.map((a,i)=>`第 ${i+1} 趟交换：${py(a)}`),`总交换次数：${inversionCount}`]
 if(frame<0||frame>=states.length)return [...lines,`帧号范围：0 到 ${states.length-1}`].join('\n')
 const [p,left,right,swapped,items]=states[frame]
 lines.push(`帧 ${frame}/${states.length-1} | 第 ${p} 趟 | ${p===0?'起点':swapped?'交换':'不交换'} | ${py(items)}`,'LINE 20 280 460 280')
 const lo=values.length?Math.min(...values):0,hi=values.length?Math.max(...values):0
 const step=Math.floor(420/Math.max(1,items.length)),bar=Math.max(12,Math.min(84,step-10))
 items.forEach((v,i)=>{
   const x=30+step*i+Math.floor((step-bar)/2),h=40+(hi>lo?Math.floor(160*(v-lo)/(hi-lo)):80),y=280-h
   lines.push(`POLYGON ${x},280 ${x},${y} ${x+bar},${y} ${x+bar},280`)
   if(i===left||i===right)lines.push(`DOT ${x+Math.floor(bar/2)} ${y-12} 5`)
 })
 return lines.join('\n')
}
const make=(values:number[],frame:number):UnitInputs=>({values,frame})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U1L03Lesson:PythonUnitLesson={
 id:'P2-U1-L03',title:'冒泡排序动画',minutes:35,theme:'geometry',
 recap:'上两节从有序列表中查找线索。现在排序机器人先把任意的数字整理成从小到大的顺序，原始列表必须留下。',
 objectives:['把排序任务拆成复制、每趟相邻比较、必要时交换、记录变化与输出。','让 [3,1,2] 排为 [1,2,3]，保留原始列表，识别只做一趟的错误。','选择帧号观察真实柱形变化，自选数据统计交换次数并解释哪一趟不再需要交换。'],
 story:'排序机器人只会比较相邻两个数字，较大的往右移动。让机器人一趟一趟检查，并保留工作前的原始数字。',
 concept:'每趟相邻比较会把本趟最大的元素推到未排序区的右边，下一趟只检查剩余区。完整基础版本最多 n−1 趟；大小相同不用交换。先复制输入，结果和原始是两份列表。每次比较后记录一份快照，不管是否交换；逐帧选择就能看到真实中间状态。柱高依原始最小最大数统一缩放，相等时同高，圆点标记当前比较位置，柱色不是数字的身份。这里逐帧运行由孩子手动选择，不声称自动动画。',
 summary:'拆成多趟和相邻比较，让大数逐步向右。用副本排序，记录每趟真实交换和每次比较后的状态；交换总数是各趟记录之和。结果与原始列表都要检查。',
 next:{id:'P2-U1-L04',title:'选择与插入排序'},
 fields:[{key:'values',label:'原始数字（逗号分隔，最多12项）',kind:'numbers',initial:'3,1,2'},{key:'frame',label:'比较后帧号（0为起点）',kind:'number',initial:'1'}],
 demo:{source,inputs:make([3,1,2],1)},
 gates:[
  {title:'一趟不一定够',prompt:'错误版本只执行一趟，在 [3,2,1] 中仍有两个数字顺序相反。改为完整的 n−1 趟，选0、1、2或最后一帧看真实变化。',starter:earlyStop,
   hints:['第一趟把本趟最大数推到右端。','只完成一趟时，左边还可能乱序。','将 range(min(1, len(a) - 1)) 改为 range(len(a) - 1)，内层保持缩短范围。'],
   cases:cases([make([3,1,2],3),make([3,2,1],3),make([4,3,2,1],6),make([2,2,1],1),make([1,2,3],0),make([],0)])},
  {title:'原始列表不能被改写',prompt:'错误版本让排序工作列表和原始列表指向同一份数据。修复复制，让原始顺序保持，检查重复、负数、零、单个和超出帧号。',starter:mutateOriginal,
   hints:['a = values 不是复制，而是引用同一个列表。','需要新列表，交换时才能保护旧输入。','改为 a = values.copy()，保留每次记录的 a.copy()。'],
   cases:cases([make([3,1,2],0),make([3,1,2],2),make([-2,4,-2,0],4),make([5,5,5],3),make([7],0),make([2,1],2)])}
 ],
 practice:{prompt:'给排序机器人取自定任务名，修复 total = 0 使总交换次数来自各趟记录。选择逆序与已排序两组数字比较交换次数，再选含重复或负数的列表，逐次查看比较帧0和后续帧，记录相邻交换、原始列表和最后结果。',starter:p2U1L03PracticeStarter}
}
