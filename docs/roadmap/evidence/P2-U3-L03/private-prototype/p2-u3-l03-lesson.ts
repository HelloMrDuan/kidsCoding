import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early local-only maze. DFS explores bounded grid states, guards faulty
// repeated calls without weakening the existing classroom sandbox budget.
const source=String.raw`def parse_grid(rows):
    if not 1 <= len(rows) <= 5 or not 1 <= len(rows[0]) <= 5:
        return None
    width=len(rows[0])
    if any(len(line)!=width or any(ch not in "01" for ch in line) for line in rows):
        return None
    return [[int(ch) for ch in line] for line in rows]

def solve(grid,start,goal):
    h,w=len(grid),len(grid[0])
    visited=set()
    explored=[]
    budget=4*h*w+1
    def dfs(row,col):
        nonlocal budget
        if budget <= 0:
            raise ValueError("探索预算停止：检查是否遗漏 visited。")
        budget -= 1
        if not 0 <= row < h or not 0 <= col < w or grid[row][col] == 1:
            return None
        point=(row,col)
        if point in visited:
            return None
        visited.add(point)
        explored.append([row,col])
        if point == goal:
            return [[row,col]]
        for dr,dc in [(-1,0),(0,-1),(0,1),(1,0)]:
            child=dfs(row+dr,col+dc)
            if child is not None:
                return [[row,col]]+child
        return None
    path=dfs(*start)
    return path,explored

def draw_map(grid,start,goal,explored,path):
    h,w=len(grid),len(grid[0])
    cell=min(60,420//w,300//h)
    x0,y0=(480-cell*w)//2,(360-cell*h)//2
    def xy(r,c):
        return x0+c*cell+cell//2,y0+r*cell+cell//2
    for r in range(h):
        for c in range(w):
            x,y=x0+c*cell,y0+r*cell
            print(f"POLYGON {x},{y} {x+cell},{y} {x+cell},{y+cell} {x},{y+cell}")
            if grid[r][c]:
                print(f"LINE {x+8} {y+8} {x+cell-8} {y+cell-8}")
                print(f"LINE {x+cell-8} {y+8} {x+8} {y+cell-8}")
    for r,c in explored:
        x,y=xy(r,c)
        print(f"DOT {x} {y} 4")
    if path:
        for a,b in zip(path,path[1:]):
            x,y=xy(*a);nx,ny=xy(*b)
            print(f"LINE {x} {y} {nx} {ny}")
    x,y=xy(*start);print(f"DOT {x} {y} 14")
    x,y=xy(*goal);print(f"DOT {x} {y} 10")

def experiment(rows,sr,sc,gr,gc):
    grid=parse_grid(rows)
    if grid is None:
        print("地图须为1至5行、1至5列等宽的0/1字符串。")
        return
    h,w=len(grid),len(grid[0])
    if not(0<=sr<h and 0<=sc<w and 0<=gr<h and 0<=gc<w):
        print("起点或出口越界。")
        return
    if grid[sr][sc] or grid[gr][gc]:
        print("起点或出口是障碍。")
        return
    try:
        path,explored=solve(grid,(sr,sc),(gr,gc))
    except ValueError as error:
        print(str(error))
        return
    steps=len(explored)
    print(f"起点：[{sr}, {sc}]，出口：[{gr}, {gc}]")
    print(f"路径：{path}")
    print(f"探索顺序：{explored}")
    print(f"探索步数：{steps}")
    print(f"路径移动步数：{len(path)-1 if path is not None else '无解'}")
    print("叉号障碍、小点已探索、大圆起点/中圆出口、连线为找到的路径。")
    draw_map(grid,(sr,sc),(gr,gc),explored,path)

experiment(rows,sr,sc,gr,gc)`
export const p2U3L03Reference=source
const noVisited=source.replace('if point in visited:','if False:')
const earlyReturn=source.replace('if child is not None:\n                return [[row,col]]+child','return [[row,col]]+child if child is not None else None')
export const p2U3L03PracticeStarter=source.replace('steps=len(explored)','steps=0  # TODO: 根据实际探索记录统计步数')
const py=(v:unknown)=>JSON.stringify(v).replaceAll(',',', ')
function oracle(input:UnitInputs):string{
 const rows=input.rows as string[],sr=input.sr as number,sc=input.sc as number,gr=input.gr as number,gc=input.gc as number
 if(!rows.length||rows.length>5||!rows[0].length||rows[0].length>5||rows.some(r=>r.length!==rows[0].length||!/^[01]+$/.test(r)))return '地图须为1至5行、1至5列等宽的0/1字符串。'
 const h=rows.length,w=rows[0].length
 if(sr<0||sr>=h||sc<0||sc>=w||gr<0||gr>=h||gc<0||gc>=w)return '起点或出口越界。'
 if(rows[sr][sc]!=='0'||rows[gr][gc]!=='0')return '起点或出口是障碍。'
 // Independent iterative stack with reverse push order to match DFS exploration.
 const stack=[{r:sr,c:sc,path:[[sr,sc]]}],seen=new Set<string>(),explored:number[][]=[]
 let found:number[][]|null=null
 while(stack.length){
  const {r,c,path}=stack.pop()!
  if(r<0||r>=h||c<0||c>=w||rows[r][c]!=='0'||seen.has(r+','+c))continue
  seen.add(r+','+c);explored.push([r,c])
  if(r===gr&&c===gc){found=path;break}
  for(const [dr,dc] of [[1,0],[0,1],[0,-1],[-1,0]])stack.push({r:r+dr,c:c+dc,path:[...path,[r+dr,c+dc]]})
 }
 const lines=[`起点：[${sr}, ${sc}]，出口：[${gr}, ${gc}]`,`路径：${found?py(found):'None'}`,`探索顺序：${py(explored)}`,`探索步数：${explored.length}`,`路径移动步数：${found?found.length-1:'无解'}`,'叉号障碍、小点已探索、大圆起点/中圆出口、连线为找到的路径。']
 const cell=Math.min(60,Math.floor(420/w),Math.floor(300/h)),x0=Math.floor((480-cell*w)/2),y0=Math.floor((360-cell*h)/2)
 const xy=(r:number,c:number)=>[x0+c*cell+Math.floor(cell/2),y0+r*cell+Math.floor(cell/2)]
 for(let r=0;r<h;r++)for(let c=0;c<w;c++){
  const x=x0+c*cell,y=y0+r*cell
  lines.push(`POLYGON ${x},${y} ${x+cell},${y} ${x+cell},${y+cell} ${x},${y+cell}`)
  if(rows[r][c]==='1')lines.push(`LINE ${x+8} ${y+8} ${x+cell-8} ${y+cell-8}`,`LINE ${x+cell-8} ${y+8} ${x+8} ${y+cell-8}`)
 }
 for(const [r,c] of explored){const [x,y]=xy(r,c);lines.push(`DOT ${x} ${y} 4`)}
 if(found)for(let i=1;i<found.length;i++){const [x,y]=xy(found[i-1][0],found[i-1][1]),[nx,ny]=xy(found[i][0],found[i][1]);lines.push(`LINE ${x} ${y} ${nx} ${ny}`)}
 const [sx,sy]=xy(sr,sc),[gx,gy]=xy(gr,gc);lines.push(`DOT ${sx} ${sy} 14`,`DOT ${gx} ${gy} 10`)
 return lines.join('\n')
}
const make=(rows:string[],sr:number,sc:number,gr:number,gc:number):UnitInputs=>({rows,sr,sc,gr,gc})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U3L03Lesson:PythonUnitLesson={
 id:'P2-U3-L03',title:'走迷宫回溯',minutes:40,theme:'geometry',
 recap:'树枝和汉诺塔递归都把问题拆小。迷宫可能有环形走廊，搜索时需要记录访问过的位置，避免一直绕圈。',
 objectives:['用DFS递归探索上下左右的可走相邻格，命中出口时返回路径。','在进入可走格时记录 visited，无解返回 None 且不无限循环。','统计真实探索步数，比较找到的路径与尝试过的分支，设计可达与无解的地图。'],
 story:'机器人从起点走迷宫，要尝试一条路，不通就回到上一个位置，直到找到出口或所有可达位置已经探索。',
 concept:'二维0/1地图，0可走，1障碍。DFS先过滤边界/障碍/已访问，再把当前位置放入 visited，然后检查目标。递归尝试四个方向，子调用无解要继续尝试其他方向，成功才把当前位置拼进路径。visited 只在本次搜索中使用；找到的DFS路径不一定最短。环中不检查 visited 会重复探索，错误版由实际有限探索预算停止，不绕共享运行限制。',
 summary:'回溯搜索把一次位置探索拆成四个邻居问题，先记录 visited 防止环，只有成功的子路径形成最终结果。无解返回 None。探索次数和最终路径步数不同，DFS不是最短路径保证。',
 next:{id:'P2-U3-L04',title:'广度优先找最短路'},
 fields:[{key:'rows',label:'迷宫各行（0可走1障碍，最多5列5行）',kind:'texts',initial:'000,010,000'},{key:'sr',label:'起点行',kind:'number',initial:'0'},{key:'sc',label:'起点列',kind:'number',initial:'0'},{key:'gr',label:'出口行',kind:'number',initial:'2'},{key:'gc',label:'出口列',kind:'number',initial:'2'}],
 demo:{source,inputs:make(['000','010','000'],0,0,2,2)},
 gates:[
  {title:'走过的格子不要重复进入',prompt:'错误 DFS 没有检查 visited，在环形走廊里反复访问；有限预算能安全停止错误程序。补访问检查，验证可达、无解和起点等于出口。',starter:noVisited,
   hints:['环形走廊可能重新回到前一个格子。','进入有效位置后加入 visited；如果已经访问就返回 None。','恢复 if point in visited: return None，保留 visited.add(point)。'],
   cases:cases([make(['000','010','000'],0,0,2,2),make(['001','001','110'],0,0,2,2),make(['00','00'],0,0,1,1),make(['0'],0,0,0,0),make(['010'],0,0,0,2),make(['10','00'],0,0,1,1)])},
  {title:'一条路失败不等于整个迷宫无解',prompt:'错误代码在第一个子方向无解时直接返回，导致其他可行方向没机会。修复为只有 child 不是 None 才返回，否则继续四方向。',starter:earlyReturn,
   hints:['从左上角朝上一定越界，但可能向右或向下。','子调用 None 只说明这个方向没找到。','恢复 if child is not None: return [[row,col]]+child，for 循环结束才 return None。'],
   cases:cases([make(['000','010','000'],0,0,2,2),make(['00','00'],1,1,0,0),make(['010','000'],0,0,1,2),make(['010'],0,0,0,2),make(['0'],0,0,0,0),make(['00'],0,0,2,0)])}
 ],
 practice:{prompt:'给机器人迷宫取名，修复探索步数固定为0的问题。用环形、堵死、起点等于出口和自设计迷宫测试；解释为何 visited 能阻止绕圈、探索次数为什么可能多于实际路径步数。',starter:p2U3L03PracticeStarter}
}
