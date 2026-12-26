import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private unit capstone. Fictional grid -> adjacency graph -> search.
// 0 is unit entry cost, 1 blocked, digits 2-9 positive entry cost.
const source=String.raw`from collections import deque
from heapq import heappop, heappush
import re

def parse_grid(rows):
    if not 1<=len(rows)<=5 or not 1<=len(rows[0])<=5:
        return None
    width=len(rows[0])
    if any(len(row)!=width or any(ch not in "0123456789" for ch in row) for row in rows):
        return None
    return [[int(ch) for ch in row] for row in rows]

def cost(value):
    return 1 if value==0 else value

def graph_of(grid):
    h,w=len(grid),len(grid[0])
    graph={}
    for r in range(h):
        for c in range(w):
            if grid[r][c]==1:
                continue
            adjacent=[]
            for dr,dc in [(-1,0),(0,-1),(0,1),(1,0)]:
                nr,nc=r+dr,c+dc
                if 0<=nr<h and 0<=nc<w and grid[nr][nc]!=1:
                    adjacent.append(((nr,nc),cost(grid[nr][nc])))
            graph[(r,c)]=adjacent
    return graph

def restore(parent,target):
    path=[]
    while target is not None:
        path.append(target)
        target=parent[target]
    return list(reversed(path))

def bfs(graph,start,goals):
    queue=deque([start]);parent={start:None};seen=[]
    while queue:
        point=queue.popleft();seen.append(point)
        if point in goals:
            return restore(parent,point),seen
        for nb,weight in graph[point]:
            if nb not in parent:
                parent[nb]=point;queue.append(nb)
    return None,seen

def dijkstra(graph,start,goals):
    heap=[(0,start)];dist={start:0};parent={start:None};closed=set();seen=[]
    while heap:
        total,point=heappop(heap)
        if point in closed or total!=dist[point]:
            continue
        closed.add(point);seen.append(point)
        if point in goals:
            return restore(parent,point),seen
        for nb,weight in graph[point]:
            next_cost=total+weight
            if nb not in dist or next_cost<dist[nb]:
                dist[nb]=next_cost;parent[nb]=point;heappush(heap,(next_cost,nb))
    return None,seen

def dfs(graph,start,goals):
    seen=set()
    def visit(p):
        if p in seen:return None
        seen.add(p)
        if p in goals:return [p]
        for nb,weight in graph[p]:
            child=visit(nb)
            if child is not None:return [p]+child
        return None
    return visit(start)

def path_cost(graph,path,start,goals):
    if path is None:
        return None
    if not path or path[0]!=start or path[-1] not in goals or len(set(path))!=len(path):
        return "非法"
    result=0
    for a,b in zip(path,path[1:]):
        links=dict(graph[a])
        if b not in links:return "非法"
        result+=links[b]
    return result

def draw_map(grid,start,goals,seen,path):
    h,w=len(grid),len(grid[0]);cell=min(60,420//w,300//h)
    x0,y0=(480-cell*w)//2,(360-cell*h)//2
    def xy(r,c):return x0+c*cell+cell//2,y0+r*cell+cell//2
    for r in range(h):
        for c in range(w):
            x,y=x0+c*cell,y0+r*cell
            print(f"POLYGON {x},{y} {x+cell},{y} {x+cell},{y+cell} {x},{y+cell}")
            if grid[r][c]==1:
                print(f"LINE {x+8} {y+8} {x+cell-8} {y+cell-8}")
                print(f"LINE {x+cell-8} {y+8} {x+8} {y+cell-8}")
            elif grid[r][c]>1:
                px,py=xy(r,c);print(f"DOT {px} {py} 7")
    for point in seen:
        x,y=xy(*point);print(f"DOT {x} {y} 3")
    if path:
        for a,b in zip(path,path[1:]):
            x,y=xy(*a);nx,ny=xy(*b);print(f"LINE {x} {y} {nx} {ny}")
    x,y=xy(*start);print(f"DOT {x} {y} 14")
    for p in sorted(goals):
        x,y=xy(*p);print(f"DOT {x} {y} 10")

def experiment(rows,sr,sc,exits,mode):
    grid=parse_grid(rows)
    if grid is None:
        print("地图须为1至5行、1至5列等宽的数字字符串。")
        return
    graph=graph_of(grid);start=(sr,sc)
    if start not in graph:
        print("起点必须在地图内且可走。")
        return
    if not 1<=len(exits)<=4:
        print("请输入1至4个出口坐标（行:列）。")
        return
    goals=set()
    for goal in exits:
        pieces=goal.split(":")
        if len(pieces)!=2 or any(not re.fullmatch(r"-?[0-9]+",p) for p in pieces):
            print("出口格式须为行:列。");return
        point=tuple(map(int,pieces))
        if point not in graph:
            print("全部出口必须在地图内且可走。");return
        goals.add(point)
    if mode not in ("bfs","dijkstra"):
        print("算法请输入 bfs 或 dijkstra。");return
    if mode=="bfs" and any(v>1 for r in grid for v in r):
        print("地图有不同进入代价：请使用 dijkstra。");return
    path,seen=bfs(graph,start,goals) if mode=="bfs" else dijkstra(graph,start,goals)
    other=dfs(graph,start,goals)
    weight=path_cost(graph,path,start,goals)
    other_weight=path_cost(graph,other,start,goals)
    print(f"原始地图：{rows}")
    print(f"图节点：{len(graph)}，有向邻接边：{sum(len(v) for v in graph.values())}")
    print(f"出口：{[list(p) for p in sorted(goals)]}")
    print(f"算法：{mode} | 路径：{[list(p) for p in path] if path is not None else None}")
    print(f"步数：{len(path)-1 if path is not None else None}，总进入代价：{weight}")
    print(f"DFS参考路径：{[list(p) for p in other] if other is not None else None}，参考代价：{other_weight}")
    valid=weight!="非法" and other_weight!="非法" and (path is None)==(other is None)
    print(f"路径端点、道路与不重复校验：{'是' if valid else '否'}")
    print(f"访问数量：{len(seen)}")
    print("叉号障碍，中小点高代价格，小点探索，大圆起点/中圆出口，连线为选定路径。")
    if valid:draw_map(grid,start,goals,seen,path)

experiment(rows,sr,sc,exits,mode)`
export const p2U3ProjectReference=source
const wrongWeight=source.replace('if mode=="bfs" and any(v>1 for r in grid for v in r):','if False:')
const wrongReverse=source.replace('return list(reversed(path))','return path')
export const p2U3ProjectPracticeStarter=source.replace('for goal in exits:','for goal in exits[:1]:  # TODO: 使用所有出口')
const py=(v:unknown)=>v===null?'None':JSON.stringify(v).replaceAll(',',', ')
const pyStrings=(v:string[])=>'['+v.map(s=>"'"+s+"'").join(', ')+']'
type Pt=[number,number]
const key=(p:Pt)=>p.join(',')
function oracle(input:UnitInputs){
 const rows=input.rows as string[],sr=input.sr as number,sc=input.sc as number,exits=input.exits as string[],mode=input.mode as string
 if(!rows.length||rows.length>5||!rows[0].length||rows[0].length>5||rows.some(r=>r.length!==rows[0].length||!/^[0-9]+$/.test(r)))return '地图须为1至5行、1至5列等宽的数字字符串。'
 const h=rows.length,w=rows[0].length
 const free=(r:number,c:number)=>r>=0&&r<h&&c>=0&&c<w&&rows[r][c]!=='1'
 if(!free(sr,sc))return '起点必须在地图内且可走。'
 if(exits.length<1||exits.length>4)return '请输入1至4个出口坐标（行:列）。'
 const goals:Pt[]=[]
 for(const e of exits){if(!/^-?\d+:-?\d+$/.test(e))return '出口格式须为行:列。';const [r,c]=e.split(':').map(Number)
  if(!free(r,c))return '全部出口必须在地图内且可走。';if(!goals.some(p=>p[0]===r&&p[1]===c))goals.push([r,c])}
 goals.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 if(!['bfs','dijkstra'].includes(mode))return '算法请输入 bfs 或 dijkstra。'
 if(mode==='bfs'&&rows.some(r=>[...r].some(c=>Number(c)>1)))return '地图有不同进入代价：请使用 dijkstra。'
 const isGoal=(p:Pt)=>goals.some(g=>key(g)===key(p))
 const adjacent=(p:Pt):Pt[]=>[[-1,0],[0,-1],[0,1],[1,0]].map(([r,c])=>[p[0]+r,p[1]+c] as Pt).filter(([r,c])=>free(r,c))
 const weight=([r,c]:Pt)=>Number(rows[r][c])||1
 const points:Pt[]=[];for(let r=0;r<h;r++)for(let c=0;c<w;c++)if(free(r,c))points.push([r,c])
 const start:Pt=[sr,sc];let path:Pt[]|null=null,seen:Pt[]=[]
 if(mode==='bfs'){
  let frontier:Pt[][]=[[start]];const visited=new Set([key(start)])
  while(frontier.length&&!path){const next:Pt[][]=[]
   for(const p of frontier){const a=p.at(-1)!;seen.push(a);if(isGoal(a)){path=p;break}
    for(const b of adjacent(a))if(!visited.has(key(b))){visited.add(key(b));next.push([...p,b])}}
   frontier=next
  }
 }else{
  const distance=new Map([[key(start),0]]),paths=new Map<string,Pt[]>([[key(start),[start]]]),closed=new Set<string>()
  while(true){
   const candidates=points.filter(p=>distance.has(key(p))&&!closed.has(key(p))).sort((a,b)=>distance.get(key(a))!-distance.get(key(b))!||a[0]-b[0]||a[1]-b[1])
   if(!candidates.length)break
   const p=candidates[0],k=key(p),d=distance.get(k)!;seen.push(p);closed.add(k)
   if(isGoal(p)){path=paths.get(k)!;break}
   for(const b of adjacent(p)){const bk=key(b),cost=d+weight(b);if(!distance.has(bk)||cost<distance.get(bk)!){distance.set(bk,cost);paths.set(bk,[...paths.get(k)!,b])}}
  }
 }
 const pending:Pt[][]=[[start]],visited=new Set<string>();let other:Pt[]|null=null
 while(pending.length){const p=pending.pop()!,a=p.at(-1)!,k=key(a);if(visited.has(k))continue;visited.add(k)
  if(isGoal(a)){other=p;break}for(const b of adjacent(a).reverse())pending.push([...p,b])}
 const total=(p:Pt[]|null)=>p?p.slice(1).reduce((s,v)=>s+weight(v),0):null
 const edgeCount=points.reduce((s,p)=>s+adjacent(p).length,0)
 const lines=[`原始地图：${pyStrings(rows)}`,`图节点：${points.length}，有向邻接边：${edgeCount}`,`出口：${py(goals)}`,`算法：${mode} | 路径：${py(path)}`,`步数：${py(path?path.length-1:null)}，总进入代价：${py(total(path))}`,`DFS参考路径：${py(other)}，参考代价：${py(total(other))}`,'路径端点、道路与不重复校验：是',`访问数量：${seen.length}`,'叉号障碍，中小点高代价格，小点探索，大圆起点/中圆出口，连线为选定路径。']
 const cell=Math.min(60,Math.floor(420/w),Math.floor(300/h)),x0=Math.floor((480-cell*w)/2),y0=Math.floor((360-cell*h)/2)
 const xy=([r,c]:Pt)=>[x0+c*cell+Math.floor(cell/2),y0+r*cell+Math.floor(cell/2)]
 for(let r=0;r<h;r++)for(let c=0;c<w;c++){
  const x=x0+c*cell,y=y0+r*cell
  lines.push(`POLYGON ${x},${y} ${x+cell},${y} ${x+cell},${y+cell} ${x},${y+cell}`)
  if(rows[r][c]==='1')lines.push(`LINE ${x+8} ${y+8} ${x+cell-8} ${y+cell-8}`,`LINE ${x+cell-8} ${y+8} ${x+8} ${y+cell-8}`)
  else if(Number(rows[r][c])>1){const [cx,cy]=xy([r,c]);lines.push(`DOT ${cx} ${cy} 7`)}
 }
 for(const p of seen){const [x,y]=xy(p);lines.push(`DOT ${x} ${y} 3`)}
 if(path)for(let i=1;i<path.length;i++){const [x,y]=xy(path[i-1]),[nx,ny]=xy(path[i]);lines.push(`LINE ${x} ${y} ${nx} ${ny}`)}
 const [sx,sy]=xy(start);lines.push(`DOT ${sx} ${sy} 14`);for(const g of goals){const [gx,gy]=xy(g);lines.push(`DOT ${gx} ${gy} 10`)}
 return lines.join('\n')
}
const make=(rows:string[],sr:number,sc:number,exits:string[],mode='bfs'):UnitInputs=>({rows,sr,sc,exits,mode})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U3ProjectLesson:PythonUnitLesson={
 id:'P2-U3-PROJECT',title:'迷宫自动寻路器',minutes:45,theme:'geometry',
 recap:'本单元用递归分解树和汉诺塔、DFS回溯、BFS最短步数、分治以及Dijkstra正权图。现在做一台在虚构迷宫中自动寻路的机器人。',
 objectives:['把输入地图、建邻接图、搜索、路径校验和展示拆分；用DFS作参考路径。','等权地图用BFS最少步，不同进入代价用Dijkstra最小总成本。','个人设计多个出口和不同地图，提出正常、无解和边界测试，复查路径与两个设计决定。'],
 story:'救援机器人面对虚构地图，有平地0、障碍1、高代价地形2至9。它从起点走到任一出口，比较最少步和最小总代价，不能穿过障碍。',
 concept:'把每个非障碍格看作图节点，上下左右可走格是邻接边。进入0格代价1，进入2至9格代价等于数字，起点不收费，因此进入代价有方向。全单位代价用BFS，不同代价用Dijkstra；DFS只是可达参考。parent追溯后翻转，独立检查起点、出口、每段道路及无重复节点。多个出口按真实算法寻找最佳可达目标。',
 summary:'地图转换成图，递归DFS做可达参考，BFS或Dijkstra找合适的最短路线。用边界、权重、路径校验和多出口反例证明作品真实工作，而不是只看一张图。',
 next:{id:'P2-U4-L01',title:'为函数写测试'},
 fields:[{key:'rows',label:'地图行（0平地，1障碍，2–9进入代价）',kind:'texts',initial:'090,000'},{key:'sr',label:'起点行',kind:'number',initial:'0'},{key:'sc',label:'起点列',kind:'number',initial:'0'},{key:'exits',label:'出口行:列（最多4个）',kind:'texts',initial:'0:2'},{key:'mode',label:'bfs或dijkstra',kind:'text',initial:'dijkstra'}],
 demo:{source,inputs:make(['090','000'],0,0,['0:2'],'dijkstra')},
 gates:[
  {title:'带权地形不能冒充等权',prompt:'错误程序没有检查高代价格，BFS可能走最少步却更贵。恢复拒绝不同进入代价的BFS，改用Dijkstra试0/9地图，再用普通地图BFS。',starter:wrongWeight,
   hints:['少走两步不代表进入代价更低。','只要地图有不同进入代价，不能直接把BFS的步数认作最小总成本。','恢复 if mode=="bfs" and any(v>1 ...): 提示使用dijkstra并return。'],
   cases:cases([make(['090','000'],0,0,['0:2'],'bfs'),make(['090','000'],0,0,['0:2'],'dijkstra'),make(['020'],0,0,['0:2'],'bfs'),make(['000','010','000'],0,0,['2:2']),make(['010'],0,0,['0:2']),make(['0'],0,0,['0:0'])])},
  {title:'路径必须从起点到出口',prompt:'错误程序沿parent从出口回溯后没反转，独立路径验证捕获错误。修复顺序，核对加权路径、普通路径、多出口与不可达。',starter:wrongReverse,
   hints:['parent链是倒着走回起点的。','最终路径需要起点在第一格、出口在最后一格。','恢复 return list(reversed(path))，保留独立path_cost校验。'],
   cases:cases([make(['090','000'],0,0,['0:2'],'dijkstra'),make(['000'],0,0,['0:2']),make(['000','000'],1,2,['0:0','1:1']),make(['010'],0,0,['0:2']),make(['0'],0,0,['0:0']),make(['1'],0,0,['0:0'])])}
 ],
 practice:{prompt:'给你的自动寻路器取名，修复只看第一个出口的问题。自选等权和非等权地图，找出至少一个最少步但不是最低代价的例子，设计两个出口及不可达边界。写出拆分草图、两项选择和一次错误修复，再邀同伴用匿名地图复查。',starter:p2U3ProjectPracticeStarter}
}
