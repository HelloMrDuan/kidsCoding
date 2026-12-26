import type { PythonUnitLesson, UnitCase, UnitInputs } from './p0-u2-unit-model'

// Early private prototype: explicit rectangular grid validation and row/column
// bounds, no wrapping and no untrusted SVG. Coordinate output is zero-based.
const source=String.raw`def parse_grid(rows):
    if not 1 <= len(rows) <= 6 or not 1 <= len(rows[0]) <= 6:
        return None
    width = len(rows[0])
    if any(len(row) != width or any(ch not in "01" for ch in row) for row in rows):
        return None
    return [[int(ch) for ch in row] for row in rows]

def neighbors(grid, row, col, directions):
    offsets = [(-1,0), (0,-1), (0,1), (1,0)]
    if directions == 8:
        offsets += [(-1,-1), (-1,1), (1,-1), (1,1)]
    result = []
    for dr,dc in offsets:
        nr,nc = row+dr,col+dc
        if 0 <= nr < len(grid) and 0 <= nc < len(grid[0]) and grid[nr][nc] == 0:
            result.append([nr,nc])
    return sorted(result)

def draw_map(grid,row,col,found):
    height,width = len(grid),len(grid[0])
    cell = min(54,420//width,300//height)
    x0 = (480-cell*width)//2
    y0 = (360-cell*height)//2
    for r in range(height):
        for c in range(width):
            x,y=x0+c*cell,y0+r*cell
            print(f"POLYGON {x},{y} {x+cell},{y} {x+cell},{y+cell} {x},{y+cell}")
            if grid[r][c] == 1:
                print(f"LINE {x+8} {y+8} {x+cell-8} {y+cell-8}")
                print(f"LINE {x+cell-8} {y+8} {x+8} {y+cell-8}")
    print(f"DOT {x0+col*cell+cell//2} {y0+row*cell+cell//2} 14")
    for r,c in found:
        print(f"DOT {x0+c*cell+cell//2} {y0+r*cell+cell//2} 6")

def experiment(rows,row,col,directions):
    grid = parse_grid(rows)
    if grid is None:
        print("地图须为1至6行、1至6列等宽的0/1字符串。")
        return
    if not 0 <= row < len(grid) or not 0 <= col < len(grid[0]):
        print("起点坐标越界。")
        return
    if grid[row][col] != 0:
        print("起点是障碍，不能移动。")
        return
    if directions not in (4,8):
        print("方向数请输入4或8。")
        return
    found = neighbors(grid,row,col,directions)
    print(f"地图：{len(grid)}行 × {len(grid[0])}列")
    print(f"起点：[ {row}, {col} ] | {directions}方向")
    print(f"合法邻居：{found}")
    print(f"合法邻居数：{len(found)}")
    print("叉号为障碍，大圆为起点，小圆为可走的相邻格。")
    draw_map(grid,row,col,found)

experiment(rows,row,col,directions)`
export const p2U2L05Reference=source
const wrap=source.replace('0 <= nr < len(grid) and 0 <= nc < len(grid[0])','nr < len(grid) and nc < len(grid[0])')
const obstacle=source.replace(' and grid[nr][nc] == 0','')
export const p2U2L05PracticeStarter=source.replace('if directions == 8:','if False:  # TODO: 八方向时加入对角线')
const py=(v:unknown)=>JSON.stringify(v).replaceAll(',',', ')
function oracle(input:UnitInputs){
 const rows=input.rows as string[],row=input.row as number,col=input.col as number,directions=input.directions as number
 if(!rows.length||rows.length>6||!rows[0].length||rows[0].length>6||rows.some(r=>r.length!==rows[0].length||!/^[01]+$/.test(r)))return '地图须为1至6行、1至6列等宽的0/1字符串。'
 const height=rows.length,width=rows[0].length
 if(row<0||row>=height||col<0||col>=width)return '起点坐标越界。'
 if(rows[row][col]!=='0')return '起点是障碍，不能移动。'
 if(directions!==4&&directions!==8)return '方向数请输入4或8。'
 const found:number[][]=[]
 for(let r=0;r<height;r++)for(let c=0;c<width;c++){
  const dr=Math.abs(r-row),dc=Math.abs(c-col)
  if(rows[r][c]==='0'&&(directions===4?dr+dc===1:Math.max(dr,dc)===1))found.push([r,c])
 }
 const lines=[`地图：${height}行 × ${width}列`,`起点：[ ${row}, ${col} ] | ${directions}方向`,`合法邻居：${py(found)}`,`合法邻居数：${found.length}`,'叉号为障碍，大圆为起点，小圆为可走的相邻格。']
 const cell=Math.min(54,Math.floor(420/width),Math.floor(300/height)),x0=Math.floor((480-cell*width)/2),y0=Math.floor((360-cell*height)/2)
 for(let r=0;r<height;r++)for(let c=0;c<width;c++){
  const x=x0+c*cell,y=y0+r*cell
  lines.push(`POLYGON ${x},${y} ${x+cell},${y} ${x+cell},${y+cell} ${x},${y+cell}`)
  if(rows[r][c]==='1')lines.push(`LINE ${x+8} ${y+8} ${x+cell-8} ${y+cell-8}`,`LINE ${x+cell-8} ${y+8} ${x+8} ${y+cell-8}`)
 }
 lines.push(`DOT ${x0+col*cell+Math.floor(cell/2)} ${y0+row*cell+Math.floor(cell/2)} 14`)
 for(const [r,c] of found)lines.push(`DOT ${x0+c*cell+Math.floor(cell/2)} ${y0+r*cell+Math.floor(cell/2)} 6`)
 return lines.join('\n')
}
const make=(rows:string[],row:number,col:number,directions=4):UnitInputs=>({rows,row,col,directions})
const cases=(inputs:UnitInputs[]):UnitCase[]=>inputs.map(i=>({inputs:i,output:oracle(i)}))
export const p2U2L05Lesson:PythonUnitLesson={
 id:'P2-U2-L05',title:'二维地图数组',minutes:35,theme:'geometry',
 recap:'前几节用列表、队列、集合和字典组织信息。机器人地图需要同时用行和列定位格子，每格保存0可走或1障碍。',
 objectives:['把等宽0/1字符串转换为真实二维列表，用行列坐标访问格子。','先做行列上下界检查，再过滤障碍，左上角不会负索引绕到地图末端。','比较四方向与八方向相邻格，手动设计地图和起点并记录边界结果。'],
 story:'机器人站在网格地图上，0是可走格，1是障碍。输入行列坐标和方向数，程序列出实际可走的相邻格；画面叉号是障碍，大圆是机器人，小圆是可达邻居。',
 concept:'grid[row][col] 先行再列，坐标从0开始。Python 负索引会取末尾元素，不代表合法地图坐标；必须先检查 0 <= row < 高度 且 0 <= col < 宽度，再判断格子是0。四方向是上下左右；八方向再加入四个斜角，本课只枚举相邻空格，不定义路径绕障碍或斜穿角规则。输出按行列排序，地图必须矩形。',
 summary:'二维数组的行列有各自的范围。先校验矩形、起点和方向，再筛选合法坐标和可走格。四方向、八方向的区别来自枚举偏移量，不靠负索引或地图绕回。',
 next:{id:'P2-U2-L06',title:'设计简易消息中心'},
 fields:[{key:'rows',label:'地图各行（逗号分隔，0可走1障碍）',kind:'texts',initial:'000,010,000'},{key:'row',label:'起点行（从0开始）',kind:'number',initial:'0'},{key:'col',label:'起点列（从0开始）',kind:'number',initial:'0'},{key:'directions',label:'方向数4或8',kind:'number',initial:'4'}],
 demo:{source,inputs:make(['000','010','000'],0,0)},
 gates:[
  {title:'负索引不是合法地图位置',prompt:'错误程序只检查上界，左上角往上或左会变成负索引并绕到末端。修复行列两组下界，测试角落、边缘、单格和矩形。',starter:wrap,
   hints:['Python 的 -1 是最后一个元素，不是地图外。','行和列都需要下界0和各自上界。','恢复 0 <= nr < len(grid) and 0 <= nc < len(grid[0])，再读取 grid[nr][nc]。'],
   cases:cases([make(['000','010','000'],0,0),make(['000','000'],0,1),make(['0'],0,0),make(['00','00'],1,0),make(['000','000','000'],1,1),make(['0','0'],0,0)])},
  {title:'范围内也可能是障碍',prompt:'错误程序只检查坐标合法，仍把1的障碍当可走。修复过滤条件，同时检查起点障碍、畸形地图和错误方向数。',starter:obstacle,
   hints:['落在范围内只说明数组可以访问。','障碍用1表示，不能走。','在合法行列后接 and grid[nr][nc] == 0；先入界再访问。'],
   cases:cases([make(['01','00'],0,0),make(['000','101','000'],1,1),make(['010','000'],0,0,8),make(['1'],0,0),make(['00','0'],0,0),make(['00'],0,0,6)])}
 ],
 practice:{prompt:'给机器人地图取名，修复八方向条件。先在左上角用4方向、8方向比较，再自设计一张矩形地图，含障碍并测试中心、边缘、单格、越界和错误地图。说明为什么不能把负索引当成地图绕回。',starter:p2U2L05PracticeStarter}
}
