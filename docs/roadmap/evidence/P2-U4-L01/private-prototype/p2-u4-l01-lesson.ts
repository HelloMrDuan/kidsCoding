import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private testing lesson: use actual unittest, not a mock pass count.
// The intentional subtraction mutant is a local pure teaching function.
const source=String.raw`import unittest
import io

def add(a,b):
    return a+b

def mutant(a,b):
    return a-b

def run_tests(fn,values,extra):
    probes=[0]
    class AddTests(unittest.TestCase):
        def test_normal(self):
            self.assertEqual(fn(2,3),5)
        def test_negative(self):
            self.assertEqual(fn(-4,-6),-10)
        def test_boundary(self):
            self.assertEqual(fn(10000,0),10000)
        def test_commutative(self):
            for a in values:
                for b in values:
                    probes[0] += 1
                    self.assertEqual(fn(a,b),fn(b,a))
    names=["test_normal","test_negative","test_boundary"]
    if extra:
        names.append("test_commutative")
    suite=unittest.TestSuite(AddTests(name) for name in names)
    result=unittest.TextTestRunner(stream=io.StringIO(),verbosity=0).run(suite)
    failed=sorted(t._testMethodName for t,trace in result.failures)
    errors=sorted(t._testMethodName for t,trace in result.errors)
    return result.testsRun,failed,errors,result.wasSuccessful(),probes[0]

def show(names):
    return "["+", ".join(names)+"]"

def draw(result1,result2):
    print("LINE 20 280 460 280")
    total=max(result1[0],result2[0],1)
    for i,r in enumerate([result1,result2]):
        passed=r[0]-len(r[1])-len(r[2]);bad=len(r[1])+len(r[2])
        for j,value in enumerate([passed,bad]):
            x=70+i*220+j*72
            h=20+180*value//total
            print(f"POLYGON {x},280 {x},{280-h} {x+56},{280-h} {x+56},280")
def experiment(values,extra):
    if extra not in (0,1):
        print("属性测试开关请输入0或1。");return
    good=run_tests(add,values,extra)
    bad=run_tests(mutant,values,extra)
    print(f"正确函数：运行 {good[0]}，失败 {len(good[1])}，错误 {len(good[2])}")
    print(f"正确函数失败项：{show(good[1]+good[2])}")
    print(f"故意减法：运行 {bad[0]}，失败 {len(bad[1])}，错误 {len(bad[2])}")
    print(f"减法失败项：{show(bad[1]+bad[2])}")
    print(f"正确实现全部通过：{'是' if good[3] else '否'}")
    print(f"能检出故意错误：{'是' if not bad[3] else '否'}")
    print(f"属性实际组合数：正确 {good[4]}，故意错误 {bad[4]}")
    print("左组正确函数，右组故意错误；每组左列通过，右列失败或报错。")
    draw(good,bad)

experiment(values,extra)`
export const p2U4L01Reference=source
const trueTests=source.replace('self.assertEqual(fn(2,3),5)','self.assertTrue(True)').replace('self.assertEqual(fn(-4,-6),-10)','self.assertTrue(True)').replace('self.assertEqual(fn(10000,0),10000)','self.assertTrue(True)')
const subtract=source.replace('return a+b','return a-b')
export const p2U4L01PracticeStarter=source.replace('if extra:\n        names.append','if False:  # TODO: 允许选择交换律属性测试\n        names.append')
function oracle(input:UnitInputs){
 const values=input.values as number[],extra=input.extra as number
 if(extra!==0&&extra!==1)return '属性测试开关请输入0或1。'
 const tests=3+extra,failed=['test_negative','test_normal']
 const different=values.findIndex(v=>v!==values[0]),goodProbes=extra?values.length**2:0,badProbes=extra?(different>=0?different+1:values.length**2):0
 if(extra&&new Set(values).size>1)failed.push('test_commutative')
 failed.sort();const lines=[`正确函数：运行 ${tests}，失败 0，错误 0`,'正确函数失败项：[]',`故意减法：运行 ${tests}，失败 ${failed.length}，错误 0`,`减法失败项：[${failed.join(', ')}]`,'正确实现全部通过：是','能检出故意错误：是',`属性实际组合数：正确 ${goodProbes}，故意错误 ${badProbes}`,'左组正确函数，右组故意错误；每组左列通过，右列失败或报错。','LINE 20 280 460 280']
 for(const [i,counts] of [[0,[tests,0]],[1,[tests-failed.length,failed.length]]] as const)counts.forEach((v,j)=>{
  const x=70+i*220+j*72,y=280-20-Math.floor(180*v/tests)
  lines.push(`POLYGON ${x},280 ${x},${y} ${x+56},${y} ${x+56},280`)
 })
 return lines.join('\n')
}
const make=(values:number[],extra=0):UnitInputs=>({values,extra})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U4L01Lesson:PythonUnitLesson={
 id:'P2-U4-L01',title:'为函数写测试',minutes:35,theme:'geometry',
 recap:'上一单元的路径算法靠正常、空和边界测试证明功能。本单元让程序自己运行断言，验证一个小小的加法函数。',
 objectives:['用 unittest.TestCase 为正常、负数和边界输入写3条真实断言。','让正确加法全部通过，故意减法至少一项失败；识别永真表达式不是有效测试。','添加可选的交换律属性测试，比较不同匿名数字组合，但清楚属性测试不是万能证明。'],
 story:'小测试员收到加法函数，希望检查它不只是碰巧对一个样例。再故意制造减法版本，程序应该能自动发现错误。',
 concept:'unittest.TestSuite 每次创建独立测试集，TextTestRunner实际运行断言，结果包括执行/失败/错误。正常2+3=5、负数-4+-6=-10、边界10000+0=10000。只 assertTrue(True) 不会调用函数，错误实现也可能通过。交换律要求 a+b=b+a，属性测试遍历给定小列表的所有组合，因此也需要具体值断言。图左组正确、右组故意错误，组内左通过右失败或错误。',
 summary:'测试的价值是发现错，而不只是给绿灯。用可重复的具体断言和属性，故意换成错误实现检查测试能检错；不能因几个通过就宣称所有输入绝对正确。',
 next:{id:'P2-U4-L02',title:'设计异常输入'},
 fields:[{key:'values',label:'匿名属性测试数字（最多12项）',kind:'numbers',initial:'-2,0,3'},{key:'extra',label:'属性测试开关（0关1开）',kind:'number',initial:'0'}],
 demo:{source,inputs:make([-2,0,3],0)},
 gates:[
  {title:'永真断言不会发现错误',prompt:'错误测试只 assertTrue(True)，故意减法也全通过。改成三条具体 assertEqual，确认正确实现通过且减法有失败。',starter:trueTests,
   hints:['断言必须调用正在测试的函数。','给出输入和预期结果，而不是永真的True。','恢复正常、负数、边界三条 self.assertEqual(fn(...),expected)。'],
   cases:cases([make([-2,0,3]),make([]),make([0]),make([-5,-2]),make([3,3]),make([10000,-10000])])},
  {title:'测试还要检查正确实现',prompt:'正确函数错误地返回减法，正常与负数用例失败。修复 add，保留故意减法作为独立负例；可打开属性测试。',starter:subtract,
   hints:['先区分正确函数add与故意错误mutant。','正常2和3应返回5，不是-1。','只修 add 的 return a+b，mutant保持a-b，用测试证明差异。'],
   cases:cases([make([-2,0,3]),make([-2,0,3],1),make([4,4],1),make([],1),make([-1,1],1),make([1],0)])}
 ],
 practice:{prompt:'给测试报告取名，修复属性测试开关，使 extra=1 时实际加入 test_commutative。选择不同/相同数字和空列表，比较断言次数、正确和错误实现。解释为什么只有交换律还不能证明全部加法结果正确。',starter:p2U4L01PracticeStarter}
}
