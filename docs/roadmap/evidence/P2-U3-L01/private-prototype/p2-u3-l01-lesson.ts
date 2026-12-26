import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early local-only recursive drawing prototype. Keep the actual sandbox
// timeout/trace unchanged; a finite local recursion guard protects wrong code.
const source=String.raw`from math import sin, cos, radians, floor

def pixel(value):
    return floor(value + 0.500000001)

def branches(depth,length,x,y,heading,angle,fuel=8):
    if fuel <= 0:
        raise ValueError("递归层数预算停止：检查入口和出口。")
    theta = radians(heading)
    nx = pixel(x + length*cos(theta))
    ny = pixel(y + length*sin(theta))
    segment = (length,x,y,nx,ny)
    if depth == 0:
        return [segment]
    child = max(1,length*2//3)
    left = branches(depth-1,child,nx,ny,heading-angle,angle,fuel-1)
    right = branches(depth-1,child,nx,ny,heading+angle,angle,fuel-1)
    return [segment] + left + right

def experiment(depth,angle):
    if not 0 <= depth <= 5:
        print("深度须在0至5之间；负深度不递归。")
        return
    if not 10 <= angle <= 65:
        print("分枝角须在10至65度之间。")
        return
    spread = angle
    try:
        tree = branches(depth,80,240,300,-90,spread)
    except ValueError as error:
        print(str(error))
        return
    print(f"深度：{depth}，分枝角：{spread}度")
    print(f"树枝数：{len(tree)}")
    print(f"长度列表：{[length for length,x,y,nx,ny in tree]}")
    print("每个父枝末端连接两根较短子枝，深度0只画当前枝。")
    for length,x,y,nx,ny in tree:
        print(f"LINE {x} {y} {nx} {ny}")

experiment(depth,angle)`
export const p2U3L01Reference=source
const wrongBase=source.replace('if depth == 0:','if depth < 0:')
const wrongEntry=source.replace('if not 0 <= depth <= 5:','if depth > 5:')
export const p2U3L01PracticeStarter=source.replace('spread = angle','spread = 30  # TODO: 同一个递归参数读取用户选择的分枝角')
function oracle(input:UnitInputs){
 const depth=input.depth as number,angle=input.angle as number
 if(depth<0||depth>5)return '深度须在0至5之间；负深度不递归。'
 if(angle<10||angle>65)return '分枝角须在10至65度之间。'
 // Independent iterative depth-first stack; the learner uses true recursion.
 const jobs=[[depth,80,240,300,-90]],segments:number[][]=[]
 while(jobs.length){
  const [d,len,x,y,heading]=jobs.pop()!
  const theta=heading*Math.PI/180
  const nx=Math.floor(x+len*Math.cos(theta)+0.500000001),ny=Math.floor(y+len*Math.sin(theta)+0.500000001)
  segments.push([len,x,y,nx,ny])
  if(d>0){
   const child=Math.max(1,Math.floor(len*2/3))
   jobs.push([d-1,child,nx,ny,heading+angle],[d-1,child,nx,ny,heading-angle])
  }
 }
 return [`深度：${depth}，分枝角：${angle}度`,`树枝数：${2**(depth+1)-1}`,`长度列表：${JSON.stringify(segments.map(s=>s[0])).replaceAll(',',', ')}`,'每个父枝末端连接两根较短子枝，深度0只画当前枝。',...segments.map(([,x,y,nx,ny])=>`LINE ${x} ${y} ${nx} ${ny}`)].join('\n')
}
const make=(depth:number,angle:number):UnitInputs=>({depth,angle})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U3L01Lesson:PythonUnitLesson={
 id:'P2-U3-L01',title:'树枝递归绘图',minutes:35,theme:'geometry',
 recap:'上一单元用数据结构把模拟消息处理拆成小步骤。现在用递归让每根树枝分出两根更短的子枝；每次调用必须离出口更近。',
 objectives:['把树枝拆成画当前枝、判断深度0、递归画左右子枝。','深度0只有主干，深度3有15段，负深度在入口拒绝。','用角度参数调节实际分枝方向，并用深度、数量和长度列表验证自己的图形。'],
 story:'分形树枝总是从父枝末端长出两根较短的枝。你只写一次规则，程序在每层重复规则，直到深度0就不再分枝。',
 concept:'递归函数先画自己的线段。深度等于0就返回当前线段列表，不再调用自己；否则用 depth-1 和较短长度递归产生左右两棵子树。深度0、1、2、3对应1、3、7、15段。负深度入口拒绝，额外有限递归预算用于发现错误程序并停止，不修改课堂共享超时。角度决定左右方向，坐标由本机Python三角函数计算，长度列表与图形来自真实递归。',
 summary:'递归有入口、出口和逐渐缩小的子问题。深度0只一枝，每次把深度减1。用段数和长度列表验证结构，再用角度参数设计不同分形。',
 next:{id:'P2-U3-L02',title:'汉诺塔实验'},
 fields:[{key:'depth',label:'深度（0至5）',kind:'number',initial:'3'},{key:'angle',label:'分枝角（10至65度）',kind:'number',initial:'30'}],
 demo:{source,inputs:make(3,30)},
 gates:[
  {title:'深度0是出口',prompt:'错误递归在深度小于0才停，所以深度0还生成子枝。修复出口为 depth == 0，检查深度0,1,2,3及最大5。',starter:wrongBase,
   hints:['画当前枝，不代表还要生成子枝。','深度0应该直接返回当前这一段。','将 if depth < 0: 改为 if depth == 0:，继续保留 depth-1。'],
   cases:cases([make(0,30),make(1,30),make(2,30),make(3,30),make(4,45),make(5,20)])},
  {title:'入口拒绝负深度',prompt:'错误版只拒绝太大深度，负数每次减1永远到不了0。额外预算会安全停止以示错误。修复入口，测试-1、-3、6和有效深度。',starter:wrongEntry,
   hints:['深度-1再减1是-2，不会到达0。','开始之前必须检查深度上下界。','恢复 if not 0 <= depth <= 5:，负深度直接说明错误，不运行递归。'],
   cases:cases([make(-1,30),make(-3,40),make(6,30),make(0,45),make(3,30),make(2,5)])}
 ],
 practice:{prompt:'为递归树作品加自己的标题，修复分枝角固定为30的问题，使输入参数实际影响绘图。比较深度0与3，固定深度比较20、45和60度，确认段数和长度相同、实际方向不同；再测试负深度与不合法角度。',starter:p2U3L01PracticeStarter}
}
