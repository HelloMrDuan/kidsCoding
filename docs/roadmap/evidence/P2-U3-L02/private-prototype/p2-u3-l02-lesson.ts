import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Local-only early prototype: real recursive moves, independently validated
// before visualizing only actual legal intermediate peg state.
const source=String.raw`def hanoi(n,source,target,spare):
    if n == 0:
        return []
    return hanoi(n-1,source,spare,target) + [(n,source,target)] + hanoi(n-1,spare,target,source)

def validate(n,moves):
    pegs = {"A":list(range(n,0,-1)),"B":[],"C":[]}
    frames = [{name:stack.copy() for name,stack in pegs.items()}]
    for step,(disk,source,target) in enumerate(moves,1):
        if source == target or not pegs[source] or pegs[source][-1] != disk:
            return False,frames,f"第{step}步非法：只能移动源柱顶部盘子。"
        if pegs[target] and pegs[target][-1] < disk:
            return False,frames,f"第{step}步非法：大盘不能压小盘。"
        pegs[source].pop()
        pegs[target].append(disk)
        frames.append({name:stack.copy() for name,stack in pegs.items()})
    complete = pegs["A"] == [] and pegs["B"] == [] and pegs["C"] == list(range(n,0,-1))
    return complete,frames,"" if complete else "尚未把所有盘子移到C柱。"

def draw(pegs):
    print("LINE 20 285 460 285")
    for x,name in [(80,"A"),(240,"B"),(400,"C")]:
        print(f"LINE {x} 105 {x} 285")
        for level,disk in enumerate(pegs[name]):
            half=10+10*disk
            top=285-(level+1)*24
            bottom=top+20
            print(f"POLYGON {x-half},{bottom} {x-half},{top} {x+half},{top} {x+half},{bottom}")

def experiment(n,frame):
    if not 0 <= n <= 5:
        print("盘子数须在0至5之间。")
        return
    moves=hanoi(n,"A","C","B")
    valid,frames,reason=validate(n,moves)
    print(f"盘子数：{n}")
    print(f"计划步数：{len(moves)}")
    for i,(disk,source,target) in enumerate(moves,1):
        print(f"第{i}步：盘{disk} {source}→{target}")
    print(f"步骤合法且全部到达C柱：{'是' if valid else '否'}")
    if not valid:
        print(reason)
        return
    if not 0 <= frame < len(frames):
        print(f"帧号范围：0 到 {len(frames)-1}")
        return
    chosen=frame
    pegs=frames[chosen]
    print(f"帧 {chosen}/{len(frames)-1} | A {pegs['A']} | B {pegs['B']} | C {pegs['C']}")
    print("左A、中B、右C；柱底到顶部依次显示。")
    draw(pegs)

experiment(n,frame)`
export const p2U3L02Reference=source
const bottom=source.replace('return hanoi(n-1,source,spare,target) + [(n,source,target)] + hanoi(n-1,spare,target,source)','return [(n,source,target)]')
const wrongSecond=source.replace('hanoi(n-1,spare,target,source)','hanoi(n-1,source,target,spare)')
export const p2U3L02PracticeStarter=source.replace('chosen=frame','chosen=0  # TODO: 使用实际选择的帧号')
type Move=[number,string,string]
const py=(v:unknown)=>JSON.stringify(v).replaceAll(',',', ')
function oracle(input:UnitInputs){
 const n=input.n as number,frame=input.frame as number
 if(n<0||n>5)return '盘子数须在0至5之间。'
 // Independent iterative legal schedule: every odd turn moves disk1 in
 // the parity-dependent cycle; every even turn is the only legal other move.
 const pegs:Record<string,number[]>={A:Array.from({length:n},(_,i)=>n-i),B:[],C:[]}
 const snap=()=>Object.fromEntries(Object.entries(pegs).map(([k,v])=>[k,v.slice()]))
 const frames=[snap()],moves:Move[]=[]
 const order=n%2===1?['A','C','B']:['A','B','C']
 let position=0
 const move=(a:string,b:string)=>{
   const disk=pegs[a].pop()!
   if(pegs[b].length&&pegs[b].at(-1)!<disk)throw Error('oracle illegal')
   pegs[b].push(disk);moves.push([disk,a,b]);frames.push(snap())
 }
 for(let turn=1;turn<2**n;turn++){
  if(turn%2===1){const a=order[position];position=(position+1)%3;move(a,order[position])}
  else{
   const [a,b]=order.filter(k=>k!==order[position])
   const x=pegs[a].at(-1)??Infinity,y=pegs[b].at(-1)??Infinity
   x<y?move(a,b):move(b,a)
  }
 }
 const lines=[`盘子数：${n}`,`计划步数：${moves.length}`,...moves.map(([disk,a,b],i)=>`第${i+1}步：盘${disk} ${a}→${b}`),'步骤合法且全部到达C柱：是']
 if(frame<0||frame>=frames.length)return [...lines,`帧号范围：0 到 ${frames.length-1}`].join('\n')
 const f=frames[frame]
 lines.push(`帧 ${frame}/${frames.length-1} | A ${py(f.A)} | B ${py(f.B)} | C ${py(f.C)}`,'左A、中B、右C；柱底到顶部依次显示。','LINE 20 285 460 285')
 ;([[80,'A'],[240,'B'],[400,'C']] as const).forEach(([x,name])=>{
  lines.push(`LINE ${x} 105 ${x} 285`)
  f[name].forEach((disk,level)=>{
   const half=10+10*disk,top=285-(level+1)*24,bottom=top+20
   lines.push(`POLYGON ${x-half},${bottom} ${x-half},${top} ${x+half},${top} ${x+half},${bottom}`)
  })
 })
 return lines.join('\n')
}
const make=(n:number,frame:number):UnitInputs=>({n,frame})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U3L02Lesson:PythonUnitLesson={
 id:'P2-U3-L02',title:'汉诺塔实验',minutes:35,theme:'geometry',
 recap:'树枝递归用深度减一生成两个小分支。汉诺塔也把大任务拆成两个更小的移动任务，中间再移动最大的盘。',
 objectives:['用递归生成从A柱到C柱的移动，理解 n=0 的出口。','逐步检查只移动柱顶且大盘不压小盘，n=3恰好7步到达C。','比较n=3与4的步数，手动选择真实移动帧观察不同柱状态。'],
 story:'古塔管理员要将小盘叠在大盘上的三层盘子从A柱移到C柱，B柱作为临时位置。每次只能动一块顶部盘。',
 concept:'先把 n-1 个小盘从源柱移到辅助柱，再把盘n从源柱移到目标柱，最后把小盘从辅助柱移到目标柱。n=0无需移动。先生成移动列表，再用三个栈独立检查每一步顶部与大小；非法时停止，不能用错误动画假装成功。合法最少步数为2的n次方减1，深度上限5，手动帧号展示真实验证记录。左A、中B、右C。',
 summary:'Hanoi 是递归拆解与栈验证结合。先让小盘让路，再移动大盘，最后恢复小盘；两次规模减1加中间一动。用真实移动检查合法性，n=3为7步，n=4为15步。',
 next:{id:'P2-U3-L03',title:'走迷宫回溯'},
 fields:[{key:'n',label:'盘子数（0至5）',kind:'number',initial:'3'},{key:'frame',label:'移动后帧号（0为起点）',kind:'number',initial:'4'}],
 demo:{source,inputs:make(3,4)},
 gates:[
  {title:'先移动上面的小盘',prompt:'错误程序直接移动盘n，三盘时底层不是顶部。修复递归生成步骤，每步必须经三个栈的验证。',starter:bottom,
   hints:['最大的盘上面还有小盘。','先把 n-1 个盘移到辅助柱。','恢复两次 hanoi(n-1,...) 和中间 [(n,source,target)] 的组合；n=0返回空列表。'],
   cases:cases([make(3,7),make(2,3),make(4,8),make(1,1),make(0,0),make(5,31)])},
  {title:'第二次递归从辅助柱开始',prompt:'错误版最后一次递归又从源柱移动小盘，导致源柱空或顶部不对。修复为从辅助柱移到目标柱，核对 n=1、多个盘与越界帧。',starter:wrongSecond,
   hints:['大盘已经移到目标柱。','小盘现在位于辅助柱，不在原来的源柱。','最后一次调用应为 hanoi(n-1,spare,target,source)。'],
   cases:cases([make(3,4),make(4,15),make(2,1),make(1,0),make(0,0),make(3,8)])}
 ],
 practice:{prompt:'给自己的汉诺塔作品取名，修复帧号固定为0的问题。比较3盘7步和4盘15步，观察第0、1、中间与最后一帧，确认盘子实际移动且合法；自行试5盘和超出帧号/盘数的情况。',starter:p2U3L02PracticeStarter}
}
