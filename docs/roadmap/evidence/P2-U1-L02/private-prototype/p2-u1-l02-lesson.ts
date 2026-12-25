// Task-ID: P2-U1-L02. Early local prototype, not registered or released.
// The formal prerequisite P2-U1-L01 remains unaccepted.
import type { PythonUnitLesson, UnitInputs, UnitCase } from './p0-u2-unit-model'

const source = `def linear_search(items, target, visits=None):
    for i, item in enumerate(items):
        if visits is not None:
            visits.append(i)
        if item == target:
            return i
    return -1

def binary_search(items, target, visits=None):
    lo, hi = 0, len(items) - 1
    first = -1
    while lo <= hi:
        mid = (lo + hi) // 2
        if visits is not None:
            visits.append(mid)
        if items[mid] == target:
            first = mid
            hi = mid - 1
        elif items[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return first

def investigate(labels, clue, mode):
    if mode == "number":
        try:
            items = [int(label) for label in labels]
            target = int(clue)
        except ValueError:
            print("编号必须是整数")
            return
    elif mode == "words":
        items = labels
        target = clue
    else:
        print("请选择 number 或 words")
        return
    linear_visits, binary_visits = [], []
    a = linear_search(items, target, linear_visits)
    print(f"线性：索引 {a} | 探查 {len(linear_visits)} 次")
    if any(items[i] > items[i + 1] for i in range(len(items) - 1)):
        print("二分：先按同一规则升序排列，再查找")
        return
    b = binary_search(items, target, binary_visits)
    print(f"二分：索引 {b} | 探查 {len(binary_visits)} 次")
    print(f"二分访问索引：{binary_visits}")

investigate(labels, clue, mode)`
export const p2U1L02Reference=source
const wrongLinear=source.replace('for i, item in enumerate(items):','for i in range(len(items) - 1, -1, -1):\n        item = items[i]')
const wrongBinary=source.replace('first = mid\n            hi = mid - 1','return mid')
export const p2U1L02PracticeStarter=source.replace('elif mode == "words":','elif mode == "todo-words":')

// A separate oracle derives the first position using indexOf and probe positions
// recursively over slices, rather than executing the learner implementation.
function oracle(input:UnitInputs):string{
  const labels=input.labels as string[], clue=input.clue as string, mode=input.mode
  let a:(number|string)[], target:number|string
  if(mode==='number'){
    if(![...labels,clue].every(s=>/^[+-]?\d+$/.test(s)))return '编号必须是整数'
    a=labels.map(Number);target=Number(clue)
  }else if(mode==='words'){a=labels;target=clue}else return '请选择 number 或 words'
  const first=a.indexOf(target)
  const linear=`线性：索引 ${first} | 探查 ${first===-1?a.length:first+1} 次`
  if(a.some((v,i)=>i>0&&a[i-1]>v))return linear+'\n二分：先按同一规则升序排列，再查找'
  const visits:number[]=[]
  function walk(slice:(number|string)[],offset:number){
    if(!slice.length)return
    const middle=Math.floor((slice.length-1)/2)
    visits.push(offset+middle)
    if(slice[middle]<target)walk(slice.slice(middle+1),offset+middle+1)
    else walk(slice.slice(0,middle),offset)
  }
  walk(a,0)
  return linear+`\n二分：索引 ${first} | 探查 ${visits.length} 次\n二分访问索引：[${visits.join(', ')}]`
}
const make=(labels:string[],clue:string,mode='number'):UnitInputs=>({labels,clue,mode})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U1L02Lesson:PythonUnitLesson={
 id:'P2-U1-L02',title:'线性与二分查找',minutes:35,theme:'library',
 recap:'上节用同一书架比较探查次数。这次侦探遇到重复编号，必须交回最靠左的匹配索引，而不只是随便找到一个。',
 objectives:['编写 linear_search 与 binary_search，返回从0开始的第一个匹配索引，找不到返回 -1。','通过重复编号和空列表找出提前返回的错误，命中后继续向左收缩。','观察访问索引和探查次数，解释线性最坏 O(n)、二分最坏 O(log n)，并尝试同一规则的词典序查找。'],
 story:'侦探在按编号排好的箱子里找线索。编号相同的箱子可能有多个，必须记录最先出现的那个位置。',
 concept:'索引从0开始，-1代表没有找到。线性从左到右，第一次命中即可返回；二分每步缩小范围，命中后先记下位置，再继续查左半段。探查次数只统计读取的候选箱子，不含检查升序的成本，后者仍要线性扫描；已排序前提下二分最坏探查次数为 O(log n)，线性最坏 O(n)。词典序用 Python 字符串的字典顺序，和整数大小不是同一排序规则。',
 summary:'重复编号也要返回最左索引；二分命中后继续向左，找不到为-1。有序是二分前提，比较次数是查找阶段的数量，不代表包括排序检查在内的总时间。词典序同样遵守一致的比较规则。',
 next:{id:'P2-U1-L03',title:'冒泡排序动画'},
 fields:[{key:'labels',label:'箱子编号 / 单词（逗号分隔，最多12项）',kind:'texts',initial:'1,3,3,3,8,10'},{key:'clue',label:'目标线索',kind:'text',initial:'3'},{key:'mode',label:'number 编号 / words 词典序',kind:'text',initial:'number'}],
 demo:{source,inputs:make(['1','3','3','3','8','10'],'3')},
 gates:[
  {title:'从左边找到第一箱',prompt:'错误版本从右向左找箱子，重复编号会返回后面的索引。改成从左向右，不修改列表；试试重复值、空列表、首尾和不存在的线索。',starter:wrongLinear,
   hints:['索引0代表最左边的箱子。','需要第一次出现的索引，不是最后一次。','使用 for i, item in enumerate(items)，删除反向循环里的 item = items[i]。'],
   cases:cases([make(['1','3','3','3','8','10'],'3'),make(['5','5','5','5'],'5'),make(['-2','0','10'],'-2'),make(['-2','0','10'],'10'),make([],'1'),make(['1','4','9'],'5')])},
  {title:'二分命中还要继续向左',prompt:'即使命中中间箱子，也不能提前返回。修复后观察访问索引，验证全部相同、无目标、未排序以及不同比较规则的列表。',starter:wrongBinary,
   hints:['命中的 mid 可能不是最左匹配。','先把 mid 记在 first，再继续搜索更小索引。','将 return mid 替换为 first = mid 和 hi = mid - 1；循环结束返回 first。'],
   cases:cases([make(['1','3','3','3','8','10'],'3'),make(['2','2','2','2','2','2','2'],'2'),make(['1','2','3','4','5'],'6'),make(['1','10','2'],'2'),make(['ant','bee','bee','cat'],'bee','words'),make(['7'],'7'),make(['1','x'],'1')])}
 ],
 practice:{prompt:'自定一个侦探任务名称，添加词典序模式（修复 todo-words 标签）。设计含重复编号和不存在的编号两个不同目标，再设计含重复单词的升序列表，并尝试不符合词典序的顺序。记录两个函数返回的索引和查找探查次数，解释为什么第一次命中不一定是第一个索引。',starter:p2U1L02PracticeStarter}
}
