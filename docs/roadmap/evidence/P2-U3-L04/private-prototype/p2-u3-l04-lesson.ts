import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private unweighted grid search. BFS parent map is set when enqueued;
// DFS is an independent comparison path, not a guaranteed shortest route.
const source=String.raw`from collections import deque
import re

def parse_grid(rows):
    if not 1<=len(rows)<=5 or not 1<=len(rows[0])<=5:
        return None
    width=len(rows[0])
    if any(len(r)!=width or any(ch not in "01" for ch in r) for r in rows):
        return None
    return [[int(ch) for ch in r] for r in rows]

def walkable(grid,r,c):
    return 0<=r<len(grid) and 0<=c<len(grid[0]) and grid[r][c]==0

def neighbors(grid,point):
    r,c=point
    return [(r+dr,c+dc) for dr,dc in [(-1,0),(0,-1),(0,1),(1,0)] if walkable(grid,r+dr,c+dc)]

def bfs(grid,start,goals):
    queue=deque([start])
    parent={start:None}
    explored=[]
    while queue:
        point=queue.popleft()
        explored.append(list(point))
        if point in goals:
            path=[]
            p=point
            while p is not None:
                path.append(list(p))
                p=parent[p]
            return list(reversed(path)),explored
        for nb in neighbors(grid,point):
            if nb not in parent:
                parent[nb]=point
                queue.append(nb)
    return None,explored

def dfs(grid,start,goals):
    visited=set()
    def visit(point):
        if point in visited:
            return None
        visited.add(point)
        if point in goals:
            return [list(point)]
        for nb in neighbors(grid,point):
            child=visit(nb)
            if child is not None:
                return [list(point)]+child
        return None
    return visit(start)

def draw_map(grid,start,goals,explored,path):
    h,w=len(grid),len(grid[0]);cell=min(60,420//w,300//h)
    x0,y0=(480-cell*w)//2,(360-cell*h)//2
    def xy(r,c):return x0+c*cell+cell//2,y0+r*cell+cell//2
    for r in range(h):
        for c in range(w):
            b=grid[r][c]
            x,y=x0+c*cell,y0+r*cell
            print(f"POLYGON {x},{y} {x+cell},{y} {x+cell},{y+cell} {x},{y+cell}")
            if b:
                print(f"LINE {x+8} {y+8} {x+cell-8} {y+cell-8}")
                print(f"LINE {x+cell-8} {y+8} {x+8} {y+cell-8}")
    for r,c in explored:
        x,y=xy(r,c);print(f"DOT {x} {y} 4")
    if path:
        for a,b in zip(path,path[1:]):
            x,y=xy(*a);nx,ny=xy(*b);print(f"LINE {x} {y} {nx} {ny}")
    x,y=xy(*start);print(f"DOT {x} {y} 14")
    for point in sorted(goals):
        x,y=xy(*point);print(f"DOT {x} {y} 10")

def experiment(rows,sr,sc,exits):
    grid=parse_grid(rows)
    if grid is None:
        print("地图须为1至5行、1至5列等宽的0/1字符串。")
        return
    if not walkable(grid,sr,sc):
        print("起点必须在地图内且可走。")
        return
    if not 1<=len(exits)<=4:
        print("请输入1至4个出口坐标（行:列）。")
        return
    goals=set()
    for goal in exits:
        pieces=goal.split(":")
        if len(pieces)!=2 or any(not re.fullmatch(r"-?[0-9]+",p) for p in pieces):
            print("出口格式须为行:列。")
            return
        r,c=map(int,pieces)
        if not walkable(grid,r,c):
            print("全部出口必须在地图内且可走。")
            return
        goals.add((r,c))
    path,explored=bfs(grid,(sr,sc),goals)
    other=dfs(grid,(sr,sc),goals)
    pl=len(path)-1 if path is not None else None
    dl=len(other)-1 if other is not None else None
    print(f"出口：{[list(p) for p in sorted(goals)]}")
    print(f"BFS路径：{path}")
    print(f"DFS路径：{other}")
    print(f"BFS步数：{pl}，DFS步数：{dl}")
    print(f"BFS不长于DFS：{'同无解' if pl is None and dl is None else '是' if pl is not None and dl is not None and pl<=dl else '否'}")
    print(f"BFS探索顺序：{explored}")
    print("叉号障碍，小点探索，大圆起点，中圆出口，连线是BFS路径。")
    draw_map(grid,(sr,sc),goals,explored,path)

experiment(rows,sr,sc,exits)`
export const p2U3L04Reference=source
const stack=source.replace('point=queue.popleft()','point=queue.pop()')
const reverse=source.replace('return list(reversed(path)),explored','return path,explored')
export const p2U3L04PracticeStarter=source.replace('for goal in exits:','for goal in exits[:1]:  # TODO: 比较所有有效出口')
const py=(v:unknown)=>v===null?'None':JSON.stringify(v).replaceAll(',',', ')
function oracle(input:UnitInputs){
 const rows=input.rows as string[],sr=input.sr as number,sc=input.sc as number,exits=input.exits as string[]
 if(!rows.length||rows.length>5||!rows[0].length||rows[0].length>5||rows.some(r=>r.length!==rows[0].length||!/^[01]+$/.test(r)))return '地图须为1至5行、1至5列等宽的0/1字符串。'
 const h=rows.length,w=rows[0].length
 const free=(r:number,c:number)=>r>=0&&r<h&&c>=0&&c<w&&rows[r][c]==='0'
 if(!free(sr,sc))return '起点必须在地图内且可走。'
 if(exits.length<1||exits.length>4)return '请输入1至4个出口坐标（行:列）。'
 const goals:number[][]=[]
 for(const exit of exits){
  if(!/^-?\d+:-?\d+$/.test(exit))return '出口格式须为行:列。'
  const [r,c]=exit.split(':').map(Number);if(!free(r,c))return '全部出口必须在地图内且可走。'
  if(!goals.some(([a,b])=>a===r&&b===c))goals.push([r,c])
 }
 goals.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const isGoal=(r:number,c:number)=>goals.some(([a,b])=>a===r&&b===c)
 const adjacent=(r:number,c:number)=>[[-1,0],[0,-1],[0,1],[1,0]].map(([dr,dc])=>[r+dr,c+dc]).filter(([a,b])=>free(a,b))
 // Independent breadth levels and immutable paths rather than deque + parent.
 let frontier=[[[sr,sc]]],seen=new Set([sr+','+sc]),path:number[][]|null=null
 const explored:number[][]=[]
 while(frontier.length&&!path){
  const next:number[][][]=[]
  for(const p of frontier){
   const [r,c]=p.at(-1)!;explored.push([r,c])
   if(isGoal(r,c)){path=p;break}
   for(const [a,b] of adjacent(r,c))if(!seen.has(a+','+b)){seen.add(a+','+b);next.push([...p,[a,b]])}
  }
  frontier=next
 }
 const pending=[[[sr,sc]]],visited=new Set<string>();let other:number[][]|null=null
 while(pending.length){
  const p=pending.pop()!,[r,c]=p.at(-1)!
  if(visited.has(r+','+c))continue;visited.add(r+','+c)
  if(isGoal(r,c)){other=p;break}
  for(const nb of adjacent(r,c).reverse())pending.push([...p,nb])
 }
 const pl=path?path.length-1:null,dl=other?other.length-1:null
 const lines=[`出口：${py(goals)}`,`BFS路径：${py(path)}`,`DFS路径：${py(other)}`,`BFS步数：${py(pl)}，DFS步数：${py(dl)}`,`BFS不长于DFS：${pl===null&&dl===null?'同无解':pl!==null&&dl!==null&&pl<=dl?'是':'否'}`,`BFS探索顺序：${py(explored)}`,'叉号障碍，小点探索，大圆起点，中圆出口，连线是BFS路径。']
 const cell=Math.min(60,Math.floor(420/w),Math.floor(300/h)),x0=Math.floor((480-cell*w)/2),y0=Math.floor((360-cell*h)/2)
 const xy=(r:number,c:number)=>[x0+c*cell+Math.floor(cell/2),y0+r*cell+Math.floor(cell/2)]
 for(let r=0;r<h;r++)for(let c=0;c<w;c++){
  const x=x0+c*cell,y=y0+r*cell
  lines.push(`POLYGON ${x},${y} ${x+cell},${y} ${x+cell},${y+cell} ${x},${y+cell}`)
  if(rows[r][c]==='1')lines.push(`LINE ${x+8} ${y+8} ${x+cell-8} ${y+cell-8}`,`LINE ${x+cell-8} ${y+8} ${x+8} ${y+cell-8}`)
 }
 for(const [r,c] of explored){const [x,y]=xy(r,c);lines.push(`DOT ${x} ${y} 4`)}
 if(path)for(let i=1;i<path.length;i++){const [x,y]=xy(path[i-1][0],path[i-1][1]),[nx,ny]=xy(path[i][0],path[i][1]);lines.push(`LINE ${x} ${y} ${nx} ${ny}`)}
 const [sx,sy]=xy(sr,sc);lines.push(`DOT ${sx} ${sy} 14`);for(const [r,c] of goals){const [x,y]=xy(r,c);lines.push(`DOT ${x} ${y} 10`)}
 return lines.join('\n')
}
const make=(rows:string[],sr:number,sc:number,exits:string[]):UnitInputs=>({rows,sr,sc,exits})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U3L04Lesson:PythonUnitLesson={
 id:'P2-U3-L04',title:'广度优先找最短路',minutes:40,theme:'geometry',
 recap:'DFS回溯可以找到可达出口，但不一定是最短路线。救援机器人在每一步代价相同的网格里希望走最少的格子。',
 objectives:['用FIFO队列按距离一层层访问，入队时记录 parent。','从出口沿 parent 反向追溯并翻转为起点至出口的合法路径，比较DFS。','添加多个候选出口，选择最近的任意出口；测试同起点、无解与边界。'],
 story:'机器人要救援迷路伙伴。每次移动到相邻空格消耗相同的一步；可以比较深度优先找到的路径与广度优先找到的最短路径。',
 concept:'BFS从起点按层访问，利用deque append/popleft保证先发现的先处理。首次入队就记录父节点；第一次处理任一出口时，路径步数已经是等权网格的最少步数。沿父节点从出口回到起点后要反转。DFS按深度可能走远路，stack pop不是BFS。多个出口取距离最小，若同距按固定遍历次序选其中一个。无解两者None。',
 summary:'FIFO确保按距离一层层扩展，parent保证可回溯路径。最短结论只用于每步等权的地图；多出口先找到任一出口即可。',
 next:{id:'P2-U3-L05',title:'分治寻找最大值'},
 fields:[{key:'rows',label:'迷宫行（0可走1障碍，最多5×5）',kind:'texts',initial:'000,010,000'},{key:'sr',label:'起点行',kind:'number',initial:'0'},{key:'sc',label:'起点列',kind:'number',initial:'0'},{key:'exits',label:'出口行:列（逗号分隔，最多4个）',kind:'texts',initial:'0:2'}],
 demo:{source,inputs:make(['000','010','000'],0,0,['0:2'])},
 gates:[
  {title:'从队首取出，而不是栈顶',prompt:'错误 BFS 使用 pop，会优先深入较晚发现的节点；在有绕路的迷宫可能不是最短。改回 popleft，比较实际路径和探索次序。',starter:stack,
   hints:['BFS的关键是按层访问。','pop 是后进先出，可能越过更近的等待节点。','使用 queue.popleft()，继续在入队时设置 parent。'],
   cases:cases([make(['000','000','000'],0,0,['0:2']),make(['000','010','000'],0,0,['0:2']),make(['000','000'],0,0,['1:2']),make(['010'],0,0,['0:2']),make(['0'],0,0,['0:0']),make(['000'],0,0,['0:2'])])},
  {title:'父节点路径要反转',prompt:'错误程序从出口沿父节点直接输出，路径开头变成出口。修复反转，核对第一格是起点、最后格是出口、长度与DFS。',starter:reverse,
   hints:['parent记录前一个位置。','从出口追溯会先得到出口，再得到起点。','return list(reversed(path)), explored，保留 None 无解分支。'],
   cases:cases([make(['000','010','000'],0,0,['2:2']),make(['000'],0,0,['0:2']),make(['000','000'],1,2,['0:0']),make(['010'],0,0,['0:2']),make(['0'],0,0,['0:0']),make(['000'],0,0,['0:2','0:1'])])}
 ],
 practice:{prompt:'给救援机器人取名，修复只读第一个出口的错误，比较列表中较远的第一个出口与较近的第二个出口。自行设计一张有两条可行路径的地图，说明何时DFS绕远、BFS如何按层找到出口，再测试无解与无效出口。',starter:p2U3L04PracticeStarter}
}
