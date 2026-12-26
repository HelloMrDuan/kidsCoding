import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private graph experiment; fictional A-L nodes only, positive weights.
// BFS explicitly refuses a weighted graph; Dijkstra is a real extension.
const source=String.raw`import re
from collections import deque
from heapq import heappush, heappop

def build_graph(nodes,edges):
    if not 1<=len(nodes)<=12 or len(set(nodes))!=len(nodes) or any(not re.fullmatch(r"[A-L]",n) for n in nodes):
        return None,[],"节点须为不重复的A至L（至少1个）。"
    graph={n:[] for n in sorted(nodes)}
    normalized={}
    for line in edges:
        match=re.fullmatch(r"([A-L])-([A-L])(?::([1-9]))?",line)
        if not match:
            return None,[],"道路格式为A-B或A-B:1至9。"
        a,b,raw=match.groups()
        if a==b or a not in graph or b not in graph:
            return None,[],"道路端点必须是两个不同的已知节点。"
        key=tuple(sorted((a,b)))
        if key in normalized:
            return None,[],"道路不能重复。"
        normalized[key]=int(raw or 1)
    for (a,b),weight in sorted(normalized.items()):
        graph[a].append((b,weight));graph[b].append((a,weight))
    for n in graph:graph[n].sort()
    return graph,[(a,b,w) for (a,b),w in sorted(normalized.items())],""

def restore(parent,target):
    path=[];p=target
    while p is not None:
        path.append(p);p=parent[p]
    return list(reversed(path))

def bfs(graph,start,target):
    queue=deque([start]);parent={start:None};explored=[]
    while queue:
        node=queue.popleft();explored.append(node)
        if node==target:
            path=restore(parent,target)
            return path,len(path)-1,explored
        for nb,weight in graph[node]:
            if nb not in parent:
                parent[nb]=node;queue.append(nb)
    return None,None,explored

def dijkstra(graph,start,target):
    heap=[(0,start)];dist={start:0};parent={start:None};expanded=set();explored=[]
    while heap:
        total,node=heappop(heap)
        if node in expanded or total!=dist[node]:
            continue
        expanded.add(node);explored.append(node)
        if node==target:
            return restore(parent,target),total,explored
        for nb,weight in graph[node]:
            cost=total+weight
            if nb not in dist or cost<dist[nb]:
                dist[nb]=cost;parent[nb]=node
                heappush(heap,(cost,nb))
    return None,None,explored

def show(items):
    return "["+", ".join(items)+"]"

def draw(graph,edges,path):
    pos={n:(55+120*(i%4),60+110*(i//4)) for i,n in enumerate(graph)}
    print("节点坐标：" + ", ".join(f"{n}@{pos[n]}" for n in graph))
    for a,b,weight in edges:
        x,y=pos[a];nx,ny=pos[b];print(f"LINE {x} {y} {nx} {ny}")
    for node,(x,y) in pos.items():
        radius=14 if path is not None and node in path else 6
        print(f"DOT {x} {y} {radius}")

def experiment(nodes,edges,start,target,mode):
    graph,roads,error=build_graph(nodes,edges)
    if error:
        print(error);return
    if start not in graph or target not in graph:
        print("起点和终点须为已知节点。");return
    if mode not in ("bfs","dijkstra"):
        print("算法请输入 bfs 或 dijkstra。");return
    if mode == "bfs" and any(weight != 1 for a,b,weight in roads):
        print("道路不全等权：不能声称BFS最短权重，请选dijkstra。");return
    path,cost,explored=bfs(graph,start,target) if mode=="bfs" else dijkstra(graph,start,target)
    print("邻接表（双向道路）：")
    for node,links in graph.items():
        print(node+": "+(", ".join(f"{n}({w})" for n,w in links) if links else "无"))
    print(f"方法：{mode} | 路径：{show(path) if path is not None else 'None'}")
    print(f"边数：{len(path)-1 if path is not None else 'None'} | 总权重：{cost if cost is not None else 'None'}")
    print(f"访问顺序：{show(explored)}")
    print("大圆表示路径中的节点，连线为所有道路。")
    draw(graph,roads,path)

experiment(nodes,edges,start,target,mode)`
export const p2U3L06Reference=source
const wrongWeight=source.replace('if mode == "bfs" and any(weight != 1 for a,b,weight in roads):','if False:')
const wrongStack=source.replace('node=queue.popleft()','node=queue.pop()')
export const p2U3L06PracticeStarter=source.replace('if mode not in ("bfs","dijkstra"):','mode = "bfs"  # TODO: 使用实际选择的算法\n    if mode not in ("bfs","dijkstra"):')
const show=(a:string[])=>`[${a.join(', ')}]`
function oracle(input:UnitInputs){
 const nodes=input.nodes as string[],edges=input.edges as string[],start=input.start as string,target=input.target as string,mode=input.mode as string
 if(nodes.length<1||nodes.length>12||new Set(nodes).size!==nodes.length||nodes.some(n=>!/^[A-L]$/.test(n)))return '节点须为不重复的A至L（至少1个）。'
 const sorted=nodes.slice().sort(),graph=new Map<string,[string,number][]>(sorted.map(n=>[n,[]])),roadsMap=new Map<string,number>()
 for(const e of edges){
  const m=e.match(/^([A-L])-([A-L])(?::([1-9]))?$/)
  if(!m)return '道路格式为A-B或A-B:1至9。'
  const [,a,b,raw]=m
  if(a===b||!graph.has(a)||!graph.has(b))return '道路端点必须是两个不同的已知节点。'
  const k=[a,b].sort().join('-');if(roadsMap.has(k))return '道路不能重复。'
  roadsMap.set(k,Number(raw??1))
 }
 const roads=[...roadsMap.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([key,w])=>[...key.split('-'),w] as [string,string,number])
 for(const [a,b,w] of roads){graph.get(a)!.push([b,w]);graph.get(b)!.push([a,w])}
 for(const links of graph.values())links.sort((a,b)=>a[0].localeCompare(b[0]))
 if(!graph.has(start)||!graph.has(target))return '起点和终点须为已知节点。'
 if(!['bfs','dijkstra'].includes(mode))return '算法请输入 bfs 或 dijkstra。'
 if(mode==='bfs'&&roads.some(e=>e[2]!==1))return '道路不全等权：不能声称BFS最短权重，请选dijkstra。'
 let path:string[]|null=null,cost:number|null=null,explored:string[]=[]
 if(mode==='bfs'){
  let frontier=[[start]],seen=new Set([start])
  while(frontier.length&&!path){
   const next:string[][]=[]
   for(const p of frontier){
    const n=p.at(-1)!;explored.push(n)
    if(n===target){path=p;cost=p.length-1;break}
    for(const [b] of graph.get(n)!)if(!seen.has(b)){seen.add(b);next.push([...p,b])}
   }
   frontier=next
  }
 }else{
  // Independent sorted unsettled list instead of min heap.
  const distances=new Map([[start,0]]),paths=new Map([[start,[start]]]),settled=new Set<string>()
  while(true){
   const candidates=[...distances].filter(([n])=>!settled.has(n)).sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]))
   if(!candidates.length)break
   const [n,d]=candidates[0];settled.add(n);explored.push(n)
   if(n===target){path=paths.get(n)!;cost=d;break}
   for(const [b,w] of graph.get(n)!)if(!distances.has(b)||d+w<distances.get(b)!){distances.set(b,d+w);paths.set(b,[...paths.get(n)!,b])}
  }
 }
 const lines=['邻接表（双向道路）：',...sorted.map(n=>n+': '+(graph.get(n)!.length?graph.get(n)!.map(([b,w])=>b+'('+w+')').join(', '):'无')),`方法：${mode} | 路径：${path?show(path):'None'}`,`边数：${path?path.length-1:'None'} | 总权重：${cost??'None'}`,`访问顺序：${show(explored)}`,'大圆表示路径中的节点，连线为所有道路。']
 const xy=(n:string)=>{const i=sorted.indexOf(n);return [55+120*(i%4),60+110*Math.floor(i/4)]}
 lines.push('节点坐标：'+sorted.map(n=>{const [x,y]=xy(n);return `${n}@(${x}, ${y})`}).join(', '))
 for(const [a,b] of roads){const [x,y]=xy(a),[nx,ny]=xy(b);lines.push(`LINE ${x} ${y} ${nx} ${ny}`)}
 for(const n of sorted){const [x,y]=xy(n);lines.push(`DOT ${x} ${y} ${path?.includes(n)?14:6}`)}
 return lines.join('\n')
}
const make=(nodes:string[],edges:string[],start:string,target:string,mode='bfs'):UnitInputs=>({nodes,edges,start,target,mode})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
const standard=['A','B','C','D','E','F'],simple=['A-B','B-C','A-D','D-E','E-C']
export const p2U3L06Lesson:PythonUnitLesson={
 id:'P2-U3-L06',title:'迷宫自动寻路器',minutes:40,theme:'geometry',
 recap:'从二维迷宫的BFS转到一般图：节点和道路存成邻接表，等权图按边数找最短路。不同道路长度时需要另一种最短路规则。',
 objectives:['建双向邻接表并验证节点和道路，BFS在等权图中找到A至C两步，不可达返回None。','明确BFS只保证等权最短路径，发现带权边时拒绝错误声明。','扩展Dijkstra按累计权重优先访问，比较边数最少与总路长最短。'],
 story:'冒险地图的节点A、B、C等通过双向道路连通。原来每条通道都等长，智能向导按层找最少步；如果路长不同，必须考虑总路长。',
 concept:'每个节点的邻接表记录能直接到达的节点和路长。无权或全权重1时BFS的第一条到达路径边数最少；非等权时不能据此给最短总路长，本课明确拒绝。Dijkstra使用最小堆，选择当前已知累计距离最小的节点，只在找到更短值时更新父节点；这里所有路长都是正整数1至9，不处理负权。图上圆点是节点，大圆在找到的实际路径中，坐标和完整路径见输出。',
 summary:'邻接表存图，先检查是否等权再选算法。BFS计算最少边数，Dijkstra比较正权累计距离。不可达、起终点相等、重复或未知道路都应明确处理。',
 next:{id:'P2-U4-L01',title:'为函数写测试'},
 fields:[{key:'nodes',label:'节点A至L（逗号分隔）',kind:'texts',initial:'A,B,C,D,E,F'},{key:'edges',label:'双向路A-B或A-B:3（逗号分隔）',kind:'texts',initial:'A-B,B-C,A-D,D-E,E-C'},{key:'start',label:'起点',kind:'text',initial:'A'},{key:'target',label:'终点',kind:'text',initial:'C'},{key:'mode',label:'bfs或dijkstra',kind:'text',initial:'bfs'}],
 demo:{source,inputs:make(standard,simple,'A','C')},
 gates:[
  {title:'带权道路不能当等权',prompt:'错误代码忽略权重检查，直接用BFS声称最短。修复拒绝不同路长的BFS；选dijkstra验证直达3与绕行1+1的取舍。',starter:wrongWeight,
   hints:['最少边数不一定是最短总路长。','检查邻接表里是否所有路长等于1。','恢复 if mode == "bfs" and any(weight != 1 ...): 提示选择 dijkstra 并 return。'],
   cases:cases([make(['A','B','C'],['A-C:3','A-B','B-C'],'A','C'),make(['A','B','C'],['A-C:3','A-B','B-C'],'A','C','dijkstra'),make(['A','B'],['A-B:2'],'A','B'),make(standard,simple,'A','C'),make(standard,simple,'A','F'),make(['A'],[],'A','A')])},
  {title:'等权也必须按层访问',prompt:'错误BFS从队尾pop，可能先找到绕远路。改回popleft，验证A至C最短2步、无路点、起终点相同与无效图。',starter:wrongStack,
   hints:['BFS队首还未处理时，不能先从队尾深入。','固定按层访问才保证等权最短边数。','恢复 node=queue.popleft()，保留入队时记录parent。'],
   cases:cases([make(standard,simple,'A','C'),make(['A','B','C','D','E'],['A-B','B-E','A-C','C-D','D-E'],'A','E'),make(standard,simple,'A','F'),make(['A'],[],'A','A'),make(['A','B'],['A-B','B-A'],'A','B'),make(['A','B'],['A-C'],'A','B')])}
 ],
 practice:{prompt:'给自己的地图向导取名，修复算法被固定为bfs的问题。用等权图验证A至C两步，再使用带权A-C:3、A-B:1、B-C:1，比较BFS明确拒绝和Dijkstra选择权重2，设计一种新的道路或不可达案例，说明边数与累计路长的区别。',starter:p2U3L06PracticeStarter}
}
