// Task-ID: P2-U1-L01. Local curriculum implementation candidate, NOT registered or released.
import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

const search = `def linear_search(books, target):
    checks = 0
    for i, book in enumerate(books):
        checks += 1
        if book == target:
            return i, checks
    return -1, checks

def binary_search(books, target):
    lo, hi = 0, len(books) - 1
    checks = 0
    while lo <= hi:
        mid = (lo + hi) // 2
        book = books[mid]
        checks += 1
        if book == target:
            return mid, checks
        if book < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1, checks

def result_label(position):
    return str(position + 1) if position >= 0 else "未找到"

def run_book_experiment(size, target, order):
    if not 0 <= size <= 200:
        print("请输入 0 到 200 本书")
        return {}
    if order not in ("ordered", "reverse"):
        print("请选择 ordered 或 reverse")
        return {}
    books = list(range(1, size + 1))
    if order == "reverse":
        books = books[::-1]
    print(f"书架：{len(books)} 本 | 目标：{target}")
    li, lc = linear_search(books, target)
    print(f"线性：{result_label(li)} | 检查 {lc} 本")
    ordered = all(books[i] <= books[i + 1] for i in range(len(books) - 1))
    if not ordered:
        print("二分：书目未按升序排列，先整理再查找")
        return {"线性检查": lc, "二分状态": "等待整理"}
    bi, bc = binary_search(books, target)
    print(f"二分：{result_label(bi)} | 检查 {bc} 本")
    if books:
        lc_all = [linear_search(books, book)[1] for book in books]
        bc_all = [binary_search(books, book)[1] for book in books]
        print(f"所有书号各找一次：线性平均 {sum(lc_all)/size:.2f} | 最多 {max(lc_all)}")
        print(f"所有书号各找一次：二分平均 {sum(bc_all)/size:.2f} | 最多 {max(bc_all)}")
    else:
        print("空书架：没有可统计的命中目标")
    return {"线性检查": lc, "二分检查": bc}

book_status = run_book_experiment(size, target, order)`

export const p2U1L01Reference = search
const wrongLast = search.replace('while lo <= hi:', 'while lo < hi:')
const noOrderGuard = search.replace('if not ordered:', 'if False and not ordered:')

// Expected results calculated independently from the teaching algorithm:
// linear position/count by sorted/reverse index; aggregate binary comparisons
// by recursively assigning each tree pivot its depth, rather than reusing student code.
function twoDecimalEven(numerator:number, denominator:number): string {
  // Exact integer rounding, independent of the runtime implementation.
  const scaled=numerator*100, base=Math.floor(scaled/denominator), rem=scaled%denominator
  const rounded=base+(2*rem>denominator||(2*rem===denominator&&base%2===1)?1:0)
  return `${Math.floor(rounded/100)}.${String(rounded%100).padStart(2,'0')}`
}
function oracle(inputs: UnitInputs): string {
  const n=inputs.size as number, target=inputs.target as number, order=inputs.order as string
  if(n<0||n>200)return '请输入 0 到 200 本书'
  if(order!=='ordered'&&order!=='reverse')return '请选择 ordered 或 reverse'
  const found=target>=1&&target<=n
  const linear=found?(order==='ordered'?target:n-target+1):n
  const prefix=`书架：${n} 本 | 目标：${target}\n线性：${found?linear:'未找到'} | 检查 ${linear} 本`
  if(order==='reverse'&&n>1)return prefix+'\n二分：书目未按升序排列，先整理再查找'
  const depths=new Map<number,number>()
  function split(start:number,end:number,depth:number){
    if(start>end)return
    const pivot=Math.floor((start+end)/2)
    depths.set(pivot,depth);split(start,pivot-1,depth+1);split(pivot+1,end,depth+1)
  }
  split(1,n,1)
  let bc=found?depths.get(target)!:n===0?0:depths.get(target<1?1:n)!
  const combined=prefix+`\n二分：${found?target:'未找到'} | 检查 ${bc} 本`
  if(n===0)return combined+'\n空书架：没有可统计的命中目标'
  const sum=[...depths.values()].reduce((a,b)=>a+b,0),max=Math.max(...depths.values())
  return combined+`\n所有书号各找一次：线性平均 ${twoDecimalEven(n+1,2)} | 最多 ${n}\n所有书号各找一次：二分平均 ${twoDecimalEven(sum,n)} | 最多 ${max}`
}
const cases = (inputs: UnitInputs[]): UnitCase[] => inputs.map(input=>({inputs:input,output:oracle(input)}))
export const p2U1L01Lesson: PythonUnitLesson = {
  id:'P2-U1-L01',title:'比较两种找书方法',minutes:35,theme:'library',
  recap:'把名单存在列表里，已经可以用循环逐项检查。今天不改书号，只比较找到同一本书要查看多少本。',
  objectives:['用同一个有序书架和目标比较逐本查找与二分查找。','区分一次查找的检查数、所有目标的平均检查数和最坏检查数。','遇到无序书架先检查排序前提，再用自己选择的书架规模做实验。'],
  story:'图书管理员要在200本书中快速找一册编号书。请你帮助管理员用同一份书架做公平的策略实验。',
  concept:'每查看一个书目就记一次，不把 Python 运算符次数或耗时混在一起。逐本查从左端开始，二分每次查看当前范围中间的书；只有书号按升序排列才能决定丢掉哪一半。排队整理和检查顺序也需要工作，本实验只统计整理完成后的查找探查次数。目标是第一本时线性可能更快；比较所有命中目标的平均和最坏情况，而不是断言每一次都更快。',
  summary:'用相同书架和目标比较探查次数。有序前提不满足时先整理，不用错误的二分结果。平均和最坏次数描述多次实验，不等于每一个目标；整理本身也需要成本。',
  next:{id:'P2-U1-L02',title:'线性与二分查找'},
  fields:[{key:'size',label:'书架本数（0–200）',kind:'number',initial:'200'},{key:'target',label:'目标书号',kind:'number',initial:'1'},{key:'order',label:'排列方式（ordered 升序 / reverse 倒序）',kind:'text',initial:'ordered'}],
  demo:{source:search,inputs:{size:200,target:1,order:'ordered'}},
  gates:[
    {title:'最后一本也不能漏掉',prompt:'二分程序把范围缩到只剩一本时，循环过早停了。先找最后一本，再找第一本和不存在的书，修改循环边界。观察目标第一本时两种检查次数，再看平均和最多次数。',
     starter:wrongLast,hints:['当 lo 和 hi 指向同一本书，范围是空的吗？','范围含左右端点，lo 等于 hi 时仍需要检查一次。','把循环条件 while lo < hi 改为 while lo <= hi，保持每次检查计数不变。'],
     cases:cases([{size:1,target:1,order:'ordered'},{size:8,target:8,order:'ordered'},{size:200,target:1,order:'ordered'},{size:0,target:1,order:'ordered'},{size:8,target:9,order:'ordered'}])},
    {title:'先确认书目有序',prompt:'把书架改为 reverse 并查找同一本书。错误版本仍执行二分，即使结果偶然正确也不能信任。修复前提检查：倒序时保留真实线性结果，但不要输出二分结果，整理升序后再比较。',
     starter:noOrderGuard,hints:['看 ordered 变量，它检查相邻书号是否按升序排列。','如果 ordered 为 False，就输出整理提示并结束本次二分。','将 if False and not ordered 改成 if not ordered，保留检查顺序本身的独立成本。'],
     cases:cases([{size:8,target:1,order:'reverse'},{size:200,target:172,order:'reverse'},{size:8,target:1,order:'ordered'},{size:1,target:1,order:'reverse'},{size:201,target:1,order:'ordered'}])}
  ],
  practice:{prompt:'选择两种不同规模（例如20本和200本），分别查第一本、最后一本以及一个不存在的编号。修改程序给实验加上自定名称或统计说明，记录平均和最坏检查次数，并解释为什么不能说二分每次都更快。再把书架倒序，确认提示先整理、线性仍能找到。',starter:search}
}
