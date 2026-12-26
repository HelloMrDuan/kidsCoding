import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private divide-and-conquer prototype. Every leaf is visited; no
// unjustified speed claim over linear max.
const source=String.raw`def maximum(values,lo,hi,level,trace):
    if hi-lo == 1:
        answer = values[lo]
    else:
        mid=(lo+hi)//2
        a=maximum(values,lo,mid,level+1,trace)
        b=maximum(values,mid,hi,level+1,trace)
        answer=max(a,b)
    trace.append([lo,hi,answer,level])
    return answer

def draw_tree(trace,n):
    nodes=sorted(trace,key=lambda item:(item[3],item[0]))
    def bounds(lo,hi,level):
        return 30+420*lo//n,30+420*hi//n,30+level*65
    for lo,hi,value,level in nodes:
        x1,x2,y=bounds(lo,hi,level)
        print(f"POLYGON {x1+2},{y} {x2-2},{y} {x2-2},{y+30} {x1+2},{y+30}")
        if hi-lo>1:
            mid=(lo+hi)//2
            parent=(x1+x2)//2
            for a,b in [(lo,mid),(mid,hi)]:
                cx1,cx2,cy=bounds(a,b,level+1)
                print(f"LINE {parent} {y+30} {(cx1+cx2)//2} {cy}")

def experiment(values):
    if not values:
        print("空数组没有最大值，请输入至少一个数字。")
        return
    before=values.copy()
    trace=[]
    answer=maximum(values,0,len(values),0,trace)
    count=len(trace)
    print(f"原始：{before}")
    print(f"最大值：{answer}")
    for lo,hi,value,level in trace:
        print(f"区间 [{lo},{hi}) | 层 {level} | 最大 {value}")
    print(f"递归调用次数：{count}")
    print(f"原始列表保留：{'是' if values==before else '否'}")
    print("图按层展示左右半区间，方框宽度为区间大小；区间结果见文字。")
    draw_tree(trace,len(values))

experiment(values)`
export const p2U3L05Reference=source
const wrongZero=source.replace('answer = values[lo]','answer = max(0,values[lo])')
const ignoreRight=source.replace('answer=max(a,b)','answer=a')
export const p2U3L05PracticeStarter=source.replace('count=len(trace)','count=0  # TODO: 统计每次真实递归返回记录')
const py=(v:unknown)=>JSON.stringify(v).replaceAll(',',', ')
function oracle(input:UnitInputs){
 const values=input.values as number[],n=values.length
 if(!n)return '空数组没有最大值，请输入至少一个数字。'
 const trace:number[][]=[]
 // Independent iterative post-order traversal; max each interval directly.
 const stack:[number,number,number,boolean][]=[[0,n,0,false]]
 while(stack.length){
  const [lo,hi,level,done]=stack.pop()!
  if(done||hi-lo===1){trace.push([lo,hi,Math.max(...values.slice(lo,hi)),level]);continue}
  const mid=Math.floor((lo+hi)/2)
  stack.push([lo,hi,level,true],[mid,hi,level+1,false],[lo,mid,level+1,false])
 }
 const lines=[`原始：${py(values)}`,`最大值：${Math.max(...values)}`,...trace.map(([lo,hi,v,l])=>`区间 [${lo},${hi}) | 层 ${l} | 最大 ${v}`),`递归调用次数：${2*n-1}`,'原始列表保留：是','图按层展示左右半区间，方框宽度为区间大小；区间结果见文字。']
 const bounds=(lo:number,hi:number,l:number)=>[30+Math.floor(420*lo/n),30+Math.floor(420*hi/n),30+l*65]
 for(const [lo,hi,,l] of trace.slice().sort((a,b)=>a[3]-b[3]||a[0]-b[0])){
  const [x1,x2,y]=bounds(lo,hi,l)
  lines.push(`POLYGON ${x1+2},${y} ${x2-2},${y} ${x2-2},${y+30} ${x1+2},${y+30}`)
  if(hi-lo>1){const mid=Math.floor((lo+hi)/2),px=Math.floor((x1+x2)/2)
   for(const [a,b] of [[lo,mid],[mid,hi]]){const [c1,c2,cy]=bounds(a,b,l+1);lines.push(`LINE ${px} ${y+30} ${Math.floor((c1+c2)/2)} ${cy}`)}
  }
 }
 return lines.join('\n')
}
const make=(values:number[]):UnitInputs=>({values})
const cases=(inputs:number[][]):UnitCase[]=>inputs.map(v=>({inputs:make(v),output:oracle(make(v))}))
export const p2U3L05Lesson:PythonUnitLesson={
 id:'P2-U3-L05',title:'分治寻找最大值',minutes:35,theme:'geometry',
 recap:'汉诺塔和迷宫把大问题拆成递归的子问题。这次把匿名数字列表分成两半，分别找最大值，再合并。',
 objectives:['递归处理半开区间[lo,hi)，单个元素时返回该元素，空数组入口给明确提示。','左右子区间分别求最大，再比较两者，验证全负数组[-5,-2,-8]的最大为-2。','统计真实递归调用并解释分治树为何仍需看每个元素，不把分治说成一定比线性更快。'],
 story:'分治队拿到一组虚拟分数，需要找到最大值。两组成员各负责半段，返回局部最大值后再比较。分数也可能为负，不能擅自把0当候选。',
 concept:'区间[lo,hi)包含lo但不包含hi，mid把非空区间分成两个更小的非空部分。单项区间直接返回值；左右结果用 max 合并。空列表无最大值，应先拒绝。对n项完整分治树有n个叶、n-1个内部节点，共2n-1次调用；仍访问全体元素，比较数是n-1，不保证比线性更快。图中方框宽度为区间，不是数值，实际局部最大值在文字输出。',
 summary:'分治先拆分，递归到一个元素，再合并左右答案。全负数据也应从真实元素取值；空输入拒绝。调用次数和每次比较的真实意义比单次时间更重要。',
 next:{id:'P2-U3-L06',title:'迷宫自动寻路器'},
 fields:[{key:'values',label:'匿名数字（逗号分隔，最多12项）',kind:'numbers',initial:'-5,-2,-8'}],
 demo:{source,inputs:make([-5,-2,-8])},
 gates:[
  {title:'最大值不能凭空设成0',prompt:'错误版单元素返回 max(0,该元素)，把全负数组的最大值错成0。修复单项出口，检查负数、单个负数和空数组。',starter:wrongZero,
   hints:['最大值必须来自原始列表中的某个数字。','单个负数的最大值就是它自己。','单项递归出口恢复 answer = values[lo]，空数组仍先提示。'],
   cases:cases([[-5,-2,-8],[-9],[-1,-3,-1],[0,-2],[3,1,2],[]])},
  {title:'左右两半都需要合并',prompt:'错误版虽然递归右半却只返回左半结果；最大值在右半时错误。修复合并，测试奇数长度、重复最大值和最大值在不同位置。',starter:ignoreRight,
   hints:['递归左半与右半各得到一个局部最大值。','不能只保留左侧答案。','将 answer=a 改为 answer=max(a,b)，继续记录真实区间结果。'],
   cases:cases([[-5,-8,-2],[1,9],[4,9,2,5,12],[8,8,2],[6,2,-5],[7]])}
 ],
 practice:{prompt:'给分治实验取名，修复固定0的调用次数，使次数来自实际递归记录。比较1、3、6、12项以及全负、重复和空数组，核对2n-1和区间树，解释为何仍需访问每个元素。',starter:p2U3L05PracticeStarter}
}
