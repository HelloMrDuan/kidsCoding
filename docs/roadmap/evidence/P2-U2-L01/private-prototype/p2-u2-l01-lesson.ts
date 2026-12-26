import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private prototype: real LIFO undo/redo model, original bounded drawing
// stage receives only commands printed from active stack entries.
const source=String.raw`def show(stack):
    return "[" + ", ".join(stack) + "]"

def run_actions(commands):
    history = []
    undone = []
    messages = []
    for raw in commands:
        action = raw.upper()
        if action in ("A","B","C","D"):
            history.append(action)
            undone.clear()
            event = "绘制 " + action
        elif action == "UNDO":
            if history:
                undone.append(history.pop())
                event = "撤销 " + undone[-1]
            else:
                event = "空栈，不能撤销"
        elif action == "REDO":
            if undone:
                history.append(undone.pop())
                event = "重做 " + history[-1]
            else:
                event = "无可重做动作"
        else:
            event = "未知操作，保持不变"
        messages.append(f"{action}：{event} | 动作 {show(history)} | 重做 {show(undone)}")
    return history, undone, messages

def draw(history):
    for i, shape in enumerate(history):
        x = 25 + (i % 4) * 112
        y = 25 + (i // 4) * 110
        if shape == "A":
            print(f"POLYGON {x},{y+66} {x+38},{y} {x+76},{y+66}")
        elif shape == "B":
            print(f"POLYGON {x},{y} {x+76},{y} {x+76},{y+66} {x},{y+66}")
        elif shape == "C":
            print(f"DOT {x+38} {y+33} 18")
        elif shape == "D":
            print(f"LINE {x} {y+66} {x+76} {y}")

def experiment(commands):
    history, undone, messages = run_actions(commands)
    for message in messages:
        print(message)
    print(f"最终动作：{show(history)}")
    print(f"可重做：{show(undone)}")
    print(f"画板：{len(history)} 个图形")
    draw(history)

experiment(commands)`
export const p2U2L01Reference=source
const wrongOld=source.replace('undone.append(history.pop())','undone.append(history.pop(0))')
const wrongBoundary=source.replace('if history:','if len(history) > 1:')
export const p2U2L01PracticeStarter=source.replace('undone.clear()','pass  # TODO: 新绘画后清空旧重做栈')
function oracle(input:UnitInputs){
 const commands=input.commands as string[]
 let h:string[]=[],r:string[]=[]
 const lines:string[]=[];const show=(x:string[])=>`[${x.join(', ')}]`
 for(const raw of commands){
  const a=raw.toUpperCase();let event:string
  if(['A','B','C','D'].includes(a)){h=[...h,a];r=[];event='绘制 '+a}
  else if(a==='UNDO'){
   if(h.length){const x=h.at(-1)!;h=h.slice(0,-1);r=[...r,x];event='撤销 '+x}
   else event='空栈，不能撤销'
  }else if(a==='REDO'){
   if(r.length){const x=r.at(-1)!;r=r.slice(0,-1);h=[...h,x];event='重做 '+x}
   else event='无可重做动作'
  }else event='未知操作，保持不变'
  lines.push(`${a}：${event} | 动作 ${show(h)} | 重做 ${show(r)}`)
 }
 lines.push(`最终动作：${show(h)}`,`可重做：${show(r)}`,`画板：${h.length} 个图形`)
 h.forEach((shape,i)=>{
  const x=25+i%4*112,y=25+Math.floor(i/4)*110
  if(shape==='A')lines.push(`POLYGON ${x},${y+66} ${x+38},${y} ${x+76},${y+66}`)
  else if(shape==='B')lines.push(`POLYGON ${x},${y} ${x+76},${y} ${x+76},${y+66} ${x},${y+66}`)
  else if(shape==='C')lines.push(`DOT ${x+38} ${y+33} 18`)
  else if(shape==='D')lines.push(`LINE ${x} ${y+66} ${x+76} ${y}`)
 })
 return lines.join('\n')
}
const make=(commands:string[]):UnitInputs=>({commands})
const cases=(inputs:string[][]):UnitCase[]=>inputs.map(commands=>({inputs:make(commands),output:oracle(make(commands))}))
export const p2U2L01Lesson:PythonUnitLesson={
 id:'P2-U2-L01',title:'用栈撤销操作',minutes:35,theme:'geometry',
 recap:'之前把输入拆成不同排序和查找规则。今天画板里最后画的图形要最先撤销，这个后进先出的结构叫栈。',
 objectives:['把绘画拆成动作入栈、撤销弹栈和根据现存动作重画三个部分。','执行 A、B、C 再 UNDO 得到 A、B，空栈撤销安全无报错。','探索 REDO 重做和新绘画清除旧重做动作，编排原创图形序列。'],
 story:'画板上 A 画三角形，B 画方块，C 画圆点，D 画斜线。每个动作入栈；画错时撤销最近的一笔，而不是最早的一笔。',
 concept:'Python 列表末尾是栈顶。append 把新动作推入栈顶，pop() 取走最后一项，pop(0) 反而取走最早的动作。弹出前先检查列表非空。撤销的动作进入另一份重做栈，REDO 从其栈顶恢复；如果先画了新图形，旧的重做路径要清空。图形由当前保存的真实动作重画，不是预先做好的画。',
 summary:'栈是后进先出。撤销和重做都先检查是否有元素，重做栈只记录可恢复的路径；新动作会切断原路径。用真实动作列表解释画板的所有变化。',
 next:{id:'P2-U2-L02',title:'排队取号系统'},
 fields:[{key:'commands',label:'动作序列（A/B/C/D/UNDO/REDO，最多12项）',kind:'texts',initial:'A,B,C,UNDO'}],
 demo:{source,inputs:make(['A','B','C','UNDO'])},
 gates:[
  {title:'最后画的最先撤销',prompt:'错误代码用了 pop(0)，撤销的是第一笔。改为从栈顶弹出，并观察 A、B、C 撤销后仍是 A、B；再次撤销或重做也要符合后进先出。',starter:wrongOld,
   hints:['第一笔在列表下标0；最后一笔在末尾。','pop(0) 取走最早一项。','用 history.pop()，把弹出的实际栈顶存进 undone 重做栈。'],
   cases:cases([['A','B','C','UNDO'],['A','B','C','UNDO','UNDO'],['D','C','UNDO','REDO'],['A','A','B','UNDO'],['UNDO'],[]])},
  {title:'处理最后一个动作与空栈',prompt:'错误版本只有至少两笔时才撤销，最后一笔一直留在画板。修复条件为非空即可，连续撤销到空画板并再撤销一次，确保无报错和新动作可重做。',starter:wrongBoundary,
   hints:['只有一笔时仍然有栈顶。','检查条件是有没有元素，不是有几笔。','使用 if history:，空栈时进入提示分支，不执行 pop()。'],
   cases:cases([['A','UNDO'],['A','B','UNDO','UNDO','UNDO'],['C','UNDO','REDO'],['UNDO','REDO'],['A','UNDO','B','UNDO'],[]])}
 ],
 practice:{prompt:'给自己的画板取名。修复新绘画后没有清空重做栈的问题，比较 A,B,UNDO,REDO 和 A,B,UNDO,C,REDO 两条路径，自己用 A/B/C/D 编排图形及撤销重做流程。试空列表和未知命令，说明为什么新动作后不能恢复旧路径。',starter:p2U2L01PracticeStarter}
}
