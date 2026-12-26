import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private real-assertion exercise. A fixed seeded random extension
// evaluates actual inputs; it is not a proof of all possible inputs.
const source=String.raw`from collections import Counter
from random import Random

def sort_values(values):
    a=values.copy()
    for end in range(len(a)-1,0,-1):
        for j in range(end):
            if a[j]>a[j+1]:
                a[j],a[j+1]=a[j+1],a[j]
    return a

def one_pass(values):
    a=values.copy()
    for j in range(len(a)-1):
        if a[j]>a[j+1]:
            a[j],a[j+1]=a[j+1],a[j]
    return a

def lose_duplicates(values):
    return sorted(set(values))

def build_cases(values,seed,extra):
    cases=[("空",[]),("单项",[5]),("重复",[3,1,3,2]),("逆序",[4,3,2,1]),("自定义",values)]
    if extra:
        rng=Random(seed)
        for i in range(8):
            case=[rng.randrange(-3,4) for _ in range(rng.randrange(0,7))]
            cases.append((f"随机{i+1}",case))
    return cases

def run_suite(fn,cases):
    failed=[]
    for name,values in cases:
        original=values.copy()
        working=values.copy()
        actual=fn(working)
        try:
            assert actual==sorted(original) and Counter(actual)==Counter(original)
            assert working==original
        except AssertionError:
            failed.append(name)
    return len(cases),failed

def show(items):
    return "["+", ".join(items)+"]"

def draw(results):
    scale=max(r[0] for r in results) or 1
    print("LINE 20 280 460 280")
    for i,(total,failed) in enumerate(results):
        for j,value in enumerate([total-len(failed),len(failed)]):
            x=40+i*145+j*58;h=20+180*value//scale
            print(f"POLYGON {x},280 {x},{280-h} {x+48},{280-h} {x+48},280")

def experiment(values,seed,extra):
    if extra not in (0,1):
        print("随机测试开关请输入0或1。");return
    cases=build_cases(values,seed,extra)
    good=run_suite(sort_values,cases)
    first=run_suite(one_pass,cases)
    second=run_suite(lose_duplicates,cases)
    names=[name for name,v in cases]
    print(f"用例：{show(names)}")
    print(f"四类确定用例齐全：{'是' if all(k in names for k in ['空','单项','重复','逆序']) else '否'}")
    print(f"正确排序：{good[0]-len(good[1])}/{good[0]}，失败 {show(good[1])}")
    print(f"只做一趟：{first[0]-len(first[1])}/{first[0]}，失败 {show(first[1])}")
    print(f"错误去重：{second[0]-len(second[1])}/{second[0]}，失败 {show(second[1])}")
    print(f"检测两种错误：{'是' if first[1] and second[1] else '否'}")
    print(f"实际随机用例数：{sum(name.startswith('随机') for name in names)}")
    print("左/中/右三组为正确、只一趟、错误去重；每组左通过右失败。")
    draw([good,first,second])

experiment(values,seed,extra)`
export const p2U4L04Reference=source
const weakCases=source.replace('cases=[("空",[]),("单项",[5]),("重复",[3,1,3,2]),("逆序",[4,3,2,1]),("自定义",values)]','cases=[("已排序",[1,2,3])]')
const weakAssert=source.replace('assert actual==sorted(original) and Counter(actual)==Counter(original)','assert actual==sorted(actual)')
export const p2U4L04PracticeStarter=source.replace('if extra:','if False:  # TODO: 启用固定种子随机用例')
const py=(a:string[])=>`[${a.join(', ')}]`
function oracle(input:UnitInputs){
 const extra=input.extra as number,values=input.values as number[]
 if(extra!==0)return '随机测试开关请输入0或1。'
 const cases:[string,number[]][]=[['空',[]],['单项',[5]],['重复',[3,1,3,2]],['逆序',[4,3,2,1]],['自定义',values]]
 const ordered=(v:number[])=>v.slice().sort((a,b)=>a-b)
 const equal=(a:number[],b:number[])=>JSON.stringify(a)===JSON.stringify(b)
 const passOnce=(v:number[])=>{const a=v.slice();for(let j=0;j<a.length-1;j++)if(a[j]>a[j+1]){const x=a[j];a[j]=a[j+1];a[j+1]=x}return a}
 const first=cases.filter(([,v])=>!equal(ordered(v),passOnce(v))).map(([n])=>n)
 const second=cases.filter(([,v])=>!equal(ordered(v),ordered([...new Set(v)]))).map(([n])=>n)
 const lines=[`用例：${py(cases.map(([n])=>n))}`,'四类确定用例齐全：是','正确排序：5/5，失败 []',`只做一趟：${5-first.length}/5，失败 ${py(first)}`,`错误去重：${5-second.length}/5，失败 ${py(second)}`,'检测两种错误：是','实际随机用例数：0','左/中/右三组为正确、只一趟、错误去重；每组左通过右失败。','LINE 20 280 460 280']
 for(const [i,n] of [[0,0],[1,first.length],[2,second.length]] as const)[5-n,n].forEach((v,j)=>{
  const x=40+i*145+j*58,y=280-20-Math.floor(180*v/5)
  lines.push(`POLYGON ${x},280 ${x},${y} ${x+48},${y} ${x+48},280`)
 })
 return lines.join('\n')
}
const make=(values:number[]):UnitInputs=>({values,seed:42,extra:0})
const cases=(inputs:number[][]):UnitCase[]=>inputs.map(v=>({inputs:make(v),output:oracle(make(v))}))
export const p2U4L04Lesson:PythonUnitLesson={
 id:'P2-U4-L04',title:'验证算法正确性',minutes:35,theme:'geometry',
 recap:'为加法写测试、构造异常输入和清洗CSV后，本节用真实断言检查排序函数，不能只选已经排好的样例。',
 objectives:['为空数组、单项、重复、逆序四类输入设计断言，还要检查原始排列不丢元素。','让正确排序全部通过，并检测只做一趟和错误去重两种实际错误。','添加固定随机种子的自动测试，理解随机通过不等于证明所有输入。'],
 story:'算法设计师准备检查排序机器人。第一个坏机器人只做一趟，第二个把重复数删除；如果只看[1,2,3]，两种错误都可能隐藏。',
 concept:'每次复制原始列表，实际排序后用 sorted 比较顺序、Counter 比较多重集，再核对原始没有被改写。测试用例覆盖空、单项、重复、逆序，再加自己选择的数据；用固定随机种子生成最多8组小数组，便于复现。图左/中/右显示真实通过和失败数，不是算法耗时。仅检查actual等于sorted(actual)不保证原始数据不丢失。',
 summary:'排序正确必须有结果、元素和输入保留的依据。确定性边界加随机测试能发现实际错误，故意错误实现的失败证明测试有用，但有限测试不是数学证明。',
 next:{id:'P2-U4-L05',title:'比较内存耗用'},
 fields:[{key:'values',label:'自定义匿名数组（最多12项）',kind:'numbers',initial:'3,2,3,1'},{key:'seed',label:'随机测试种子',kind:'number',initial:'42'},{key:'extra',label:'随机开关（0关1开）',kind:'number',initial:'0'}],
 demo:{source,inputs:make([3,2,3,1])},
 gates:[
  {title:'只有已排序样例不够',prompt:'错误测试只用[1,2,3]，导致两个坏实现都可能通过。补上空、单项、重复和逆序，再加入自定义数组。',starter:weakCases,
   hints:['一趟错误在已排序列表里看不出来。','丢重错误在没有重复的列表里也看不出来。','恢复空[]、单项[5]、重复[3,1,3,2]、逆序[4,3,2,1]和自定义用例。'],
   cases:cases([[3,2,3,1],[],[5],[3,3],[1,2,3],[-3,-1,-2]])},
  {title:'有序还不够，元素也要完整',prompt:'弱断言只验证输出已经有序，删掉重复元素也会通过。修复比较原始sorted结果和多重集。',starter:weakAssert,
   hints:['[1,2]是有序的，但若原始为[1,1,2]就丢了一项。','核对排序结果和原始元素出现次数。','恢复 assert actual==sorted(original) and Counter(actual)==Counter(original)，保留输入不变检查。'],
   cases:cases([[3,1,3],[-5,-2,-5,0],[4,3,2,1],[],[1,1,1],[1,2]])}
 ],
 practice:{prompt:'给排序测试报告取名，修复不加入随机用例的问题。使用相同种子两次，比较实际用例及失败名单，再改种子和自定义数组；解释为什么必须保留确定的重复与逆序用例。',starter:p2U4L04PracticeStarter}
}
