import styles from './python-unit-lab.module.css'

type Point = readonly [number, number]
type Shape = { kind: 'line'; from: Point; to: Point } | { kind: 'polygon'; points: Point[] } | { kind: 'dot'; center: Point; radius: number }
const width = 480
const height = 360
const shapeLimit = 150
const number = (value: string | null) => value && /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : NaN
const point = (x: number, y: number): Point | null => x >= 0 && x <= width && y >= 0 && y <= height ? [x,y] : null

function points(value: string) {
  const coordinates = value.trim().split(/\s+/).map(pair => pair.split(','))
  if (coordinates.length < 3 || coordinates.length > 48 || coordinates.some(pair => pair.length !== 2)) return null
  const checked = coordinates.map(([x,y])=>point(number(x),number(y)))
  return checked.every((p): p is Point => p !== null) ? checked : null
}

export function readDrawing(stdout: string): Shape[] {
  const shapes: Shape[] = []
  const addLine = (p1: Point|null, p2: Point|null) => { if (p1 && p2) shapes.push({kind:'line',from:p1,to:p2}) }
  const addDot = (center: Point|null, radius: number) => { if (center && radius > 0 && radius <= 18) shapes.push({kind:'dot',center,radius}) }
  const addPolygon = (value: string) => { const coords=points(value); if(coords)shapes.push({kind:'polygon',points:coords}) }
  const svg = stdout.trim()
  if (svg.startsWith('<svg') && typeof DOMParser !== 'undefined') {
    // Never mount the Python's markup. Translate only bounded geometry into React SVG elements.
    const doc = new DOMParser().parseFromString(svg,'image/svg+xml')
    if (doc.documentElement.localName !== 'svg' || doc.querySelector('parsererror')) return []
    for (const element of Array.from(doc.documentElement.children).slice(0,shapeLimit)) {
      const get = (name: string) => number(element.getAttribute(name))
      if (element.localName==='line') addLine(point(get('x1'),get('y1')),point(get('x2'),get('y2')))
      if (element.localName==='circle') addDot(point(get('cx'),get('cy')),get('r'))
      if (element.localName==='polygon') addPolygon(element.getAttribute('points')??'')
    }
    return shapes
  }
  for (const line of stdout.split('\n').slice(0,shapeLimit)) {
    const [command,...parts] = line.trim().split(/\s+/)
    if (command==='POLYGON') addPolygon(parts.join(' '))
    if (command==='DOT' && parts.length===3) addDot(point(number(parts[0]),number(parts[1])),number(parts[2]))
    if (command==='LINE' && parts.length===4) addLine(point(number(parts[0]),number(parts[1])),point(number(parts[2]),number(parts[3])))
  }
  return shapes
}

export function PythonDrawingStage({ stdout }: {stdout: string}) {
  const shapes=readDrawing(stdout)
  if (!shapes.length) return <p>本次运行没有输出可绘制的图形。请检查坐标与输出格式。</p>
  return <svg xmlns="http://www.w3.org/2000/svg" className={styles.drawing} data-testid="python-drawing-canvas" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Python 输出的 ${shapes.length} 个图形`}>
    <rect width={width} height={height} fill="#fff"/>
    {shapes.map((shape,i)=>shape.kind==='line' ? <line key={i} x1={shape.from[0]} y1={shape.from[1]} x2={shape.to[0]} y2={shape.to[1]} stroke="#2854a3" strokeWidth="2"/> :
      shape.kind==='dot' ? <circle key={i} cx={shape.center[0]} cy={shape.center[1]} r={shape.radius} fill="#d69124"/> :
        <polygon key={i} points={shape.points.map(p=>p.join(',')).join(' ')} fill={i%2?'#ffc99a':'#cde7fb'} fillOpacity=".85" stroke="#2854a3" strokeWidth="2"/>)}
  </svg>
}
