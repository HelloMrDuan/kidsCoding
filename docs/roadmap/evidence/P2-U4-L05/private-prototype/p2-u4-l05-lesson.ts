import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private experiment. All peaks come from actual tracemalloc windows,
// not historical native measurements or an estimate of full browser memory.
const source=String.raw`from statistics import median
try:
    import tracemalloc
except ImportError:
    tracemalloc=None

def list_sum(n):
    return sum([x*x for x in range(n)])

def stream_sum(n):
    return sum(x*x for x in range(n))

def measure(fn,n):
    if tracemalloc.is_tracing():
        raise RuntimeError("内存跟踪已开启，无法建立独立测量窗口。")
    tracemalloc.start()
    try:
        value=fn(n)
        current,peak=tracemalloc.get_traced_memory()
        return value,peak
    finally:
        tracemalloc.stop()

def trials(n,repeats):
    records={"list":[],"stream":[]}
    other_n=n
    for i in range(repeats):
        order=["list","stream"] if i%2==0 else ["stream","list"]
        for name in order:
            fn=list_sum if name=="list" else stream_sum
            size=n if name=="list" else other_n
            value,peak=measure(fn,size)
            records[name].append((size,value,peak))
    return records

def draw_peaks(points):
    if not points:return
    scale=max(max(x) for x in points) or 1
    print("LINE 20 285 460 285")
    for j in (0,1):
        coords=[(70+i*170,285-(18+210*pair[j]//scale)) for i,pair in enumerate(points)]
        for (x,y),(nx,ny) in zip(coords,coords[1:]):
            print(f"LINE {x} {y} {nx} {ny}")
        for x,y in coords:
            print(f"DOT {x} {y} {5 if j==0 else 9}")

def experiment(base,show):
    if not 5<=base<=40 or show not in (0,1):
        print("基础规模请输入5至40，显示实测请输入0或1。")
        return
    if tracemalloc is None:
        print("本运行环境不支持 tracemalloc，不能提供实际峰值。")
        return
    repeats=3
    points=[]
    try:
        for n in (base,2*base,4*base):
            records=trials(n,repeats)
            a,b=records["list"],records["stream"]
            expected=n*(n-1)*(2*n-1)//6
            same_size=all(size==n for size,v,p in a+b)
            same_result=len({v for size,v,p in a+b})==1
            correct=all(v==expected for size,v,p in a+b)
            nonnegative=all(p>=0 for size,v,p in a+b)
            print(f"规模 {n} | 列表和 {a[0][1]} | 流式和 {b[0][1]} | 同规模：{'是' if same_size else '否'}")
            print(f"结果相同：{'是' if same_result else '否'} | 结果正确：{'是' if correct else '否'} | 重复：{len(a)}/{len(b)} | 峰值非负：{'是' if nonnegative else '否'}")
            la=[p for size,v,p in a];lb=[p for size,v,p in b]
            ma,mb=int(median(la)),int(median(lb))
            points.append((ma,mb))
            if show:
                print(f"实测字节：列表 {la} 中位数 {ma}；流式 {lb} 中位数 {mb}")
        if show:
            print("折线为本次Python跟踪峰值中位数，小圆列表，大圆流式。")
            draw_peaks(points)
    except RuntimeError as error:
        print("测量未完成："+str(error))
    print("同规模、分别跟踪、重复测量；一次峰值不是数学证明。")

experiment(base,show)`
export const p2U4L05Reference=source
const single=source.replace('repeats=3','repeats=1')
const different=source.replace('other_n=n','other_n=n+1')
export const p2U4L05PracticeStarter=source.replace('repeats=3\n    points=[]','repeats=3\n    show=0  # TODO: 使用实际显示开关\n    points=[]')
function oracle(input:UnitInputs){
 const base=input.base as number,show=input.show as number
 if(base<5||base>40||(show!==0&&show!==1))return '基础规模请输入5至40，显示实测请输入0或1。'
 const lines:string[]=[]
 for(const n of [base,2*base,4*base]){
  const expected=n*(n-1)*(2*n-1)/6
  lines.push(`规模 ${n} | 列表和 ${expected} | 流式和 ${expected} | 同规模：是`)
  lines.push('结果相同：是 | 结果正确：是 | 重复：3/3 | 峰值非负：是')
 }
 lines.push('同规模、分别跟踪、重复测量；一次峰值不是数学证明。')
 return lines.join('\n')
}
const make=(base:number):UnitInputs=>({base,show:0})
const cases=(inputs:number[]):UnitCase[]=>inputs.map(i=>({inputs:make(i),output:oracle(make(i))}))
export const p2U4L05Lesson:PythonUnitLesson={
 id:'P2-U4-L05',title:'比较内存耗用',minutes:35,theme:'geometry',
 recap:'上节用实际测试证明不同排序正确。优化也要先确认两种实现结果一致，再在相同条件下测量成本。',
 objectives:['用tracemalloc在独立窗口测量同样规模的列表与生成器平方和。','比较真实非负峰值字节，交替顺序重复3次取中位数，不把一次大小当成绝对证明。','展示三种输入规模实际峰值折线，并先核对两实现平方和相同。'],
 story:'社团要计算一串数字的平方和。列表会先保存所有平方值，生成器按需产生平方；让实际Python内存跟踪工具帮我们观察成本。',
 concept:'tracemalloc.start()在每种实现开始前单独开启，get_traced_memory()获得本次跟踪峰值，finally stop()避免前次污染。每次相同输入量，列表和流式结果先校验相同；交替顺序多次取中位数。峰值是当前Python分配跟踪量，不是整个浏览器或设备内存，受运行环境影响，不能当成永久固定字节数。若运行器不支持真实tracemalloc，必须明确提示而不是编造。左到右三组规模n、2n、4n，折线小圆列表、大圆流式。',
 summary:'优化实验先验证相同结果，再控制输入与测量窗口，重复观察而不是用一次绝对峰值。报告真实非负字节与环境，不夸大趋势。',
 next:{id:'P2-U4-L06',title:'智能班级排课原型'},
 fields:[{key:'base',label:'基础规模（5至40，本课n/2n/4n）',kind:'number',initial:'10'},{key:'show',label:'显示实测字节与折线（0关1开）',kind:'number',initial:'1'}],
 demo:{source,inputs:{base:10,show:1}},
 gates:[
  {title:'一次峰值不能证明全部',prompt:'错误程序只测一次。修复为三次独立窗口，交替顺序并取中位数。关卡校验实际重复次数，不要求测得固定字节。',starter:single,
   hints:['Python分配、缓存与平台状态会波动。','先关闭一次跟踪再开始下一次。','将 repeats=1 恢复为 repeats=3，保留 measure 的 start/stop 和 median。'],
   cases:cases([5,6,8,10,12,15])},
  {title:'两种算法必须处理同规模',prompt:'错误程序让流式实现多处理一个数，结果和内存不公平。修复同规模，检查两份平方和均正确且真实峰值非负。',starter:different,
   hints:['规模n对应0到n-1。','不能给流式多一个元素。','将 other_n=n+1 改为 other_n=n，保留相同结果与规模校验。'],
   cases:cases([5,7,9,11,13,16])}
 ],
 practice:{prompt:'给内存实验取名，修复不输出真实样本的问题。用基础规模5、10、20运行，观察每种三次峰值、其中位数和实际折线；比较同样平方和，说明本机测量并非数学证明。',starter:p2U4L05PracticeStarter}
}
