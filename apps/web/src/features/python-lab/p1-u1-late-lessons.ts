import type { PythonUnitLesson, UnitField } from './p0-u2-unit-model'

const starFunction = `def make_stars(rng):
    stars = []
    for i in range(30):
        x = rng.randint(8, 472)
        y = rng.randint(8, 352)
        radius = rng.randint(1, 3)
        stars.append((x, y, radius))
    return stars`

const starDrawing = `import random

${starFunction}

stars = make_stars(random.Random(seed))
for x, y, radius in stars:
    print("DOT", x, y, radius)`

const snowflakeFunction = `import math

def koch_segment(level, x1, y1, x2, y2):
    if level == 0:
        print(f"LINE {x1:.2f} {y1:.2f} {x2:.2f} {y2:.2f}")
        return 1

    # A、B 是线段的两个三等分点。
    dx = (x2 - x1) / 3
    dy = (y2 - y1) / 3
    ax, ay = x1 + dx, y1 + dy
    bx, by = x2 - dx, y2 - dy
    # 从中点沿垂直方向移到等边三角形的尖顶。
    peak_x = (x1 + x2) / 2 + math.sqrt(3) * dy / 2
    peak_y = (y1 + y2) / 2 - math.sqrt(3) * dx / 2

    next_level = level - 1
    segments = koch_segment(next_level, x1, y1, ax, ay)
    segments += koch_segment(next_level, ax, ay, peak_x, peak_y)
    segments += koch_segment(next_level, peak_x, peak_y, bx, by)
    segments += koch_segment(next_level, bx, by, x2, y2)
    return segments`

const snowflakeRangeMessage = '层数请选择 0、1 或 2。'
const snowflakeDrawing = `${snowflakeFunction}

if not 0 <= level <= 2:
    print("${snowflakeRangeMessage}")
else:
    total = koch_segment(level, 90, 220, 390, 220)
    print("线段数量", total)`

const artRangeMessage = '边数请选择 3 到 12，花瓣数请选择 3 到 36。'
const seedMessage = '请输入 -10000 到 10000 之间的整数，或留空使用种子 7。'
const artFunctions = `import math
import random
from xml.etree.ElementTree import Element, SubElement, tostring

${starFunction}

def point_on_ring(radius, angle):
    x = round(240 + radius * math.cos(angle))
    y = round(180 + radius * math.sin(angle))
    return x, y

def add_polygon(svg, sides):
    vertices = []
    for i in range(sides):
        angle = math.tau * i / sides - math.pi / 2
        x, y = point_on_ring(82, angle)
        vertices.append(f"{x},{y}")
    SubElement(svg, "polygon", points=" ".join(vertices), fill="#cde7fb")

def add_petals(svg, petals):
    for i in range(petals):
        angle = math.tau * i / petals
        x1, y1 = point_on_ring(92, angle)
        x2, y2 = point_on_ring(132, angle)
        SubElement(svg, "line", x1=str(x1), y1=str(y1), x2=str(x2), y2=str(y2))

def math_art_svg(sides, petals, seed):
    svg = Element("svg", xmlns="http://www.w3.org/2000/svg", width="480", height="360",
                  viewBox="0 0 480 360", stroke="#2854a3", fill="#d69124")
    for x, y, radius in make_stars(random.Random(seed)):
        SubElement(svg, "circle", cx=str(x), cy=str(y), r=str(radius))
    add_polygon(svg, sides)
    add_petals(svg, petals)
    return tostring(svg, encoding="unicode")`

const artDrawing = `${artFunctions}

if not 3 <= sides <= 12 or not 3 <= petals <= 36:
    print("${artRangeMessage}")
else:
    print(math_art_svg(sides, petals, seed))`

const projectDrawing = `${artFunctions}

def read_seed(text):
    if text.strip() == "":
        return 7
    try:
        value = int(text)
    except ValueError:
        return None
    if not -10000 <= value <= 10000:
        return None
    return value

seed = read_seed(seed_text)
if seed is None:
    print("${seedMessage}")
elif not 3 <= sides <= 12 or not 3 <= petals <= 36:
    print("${artRangeMessage}")
else:
    print(math_art_svg(sides, petals, seed))`

// Reference coordinates captured from Python. These values are fixtures for exact stdout comparison.
const starsWithSeed7 = `173 85 2
341 32 1
428 282 1
195 306 1
267 117 1
52 230 2
43 131 1
290 225 1
431 297 1
122 330 3
306 39 3
307 211 1
121 31 3
447 76 2
222 81 3
68 300 2
294 100 1
305 300 3
104 198 1
288 40 3
38 324 1
262 280 2
405 168 2
307 240 2
161 135 1
365 132 1
302 161 3
261 183 3
237 155 3
45 68 3`

const starsWithSeed19 = `354 30 3
69 269 1
209 185 3
156 307 1
312 141 1
141 218 2
145 63 2
467 167 1
299 324 1
458 44 1
66 285 2
206 45 1
220 16 1
304 224 2
233 345 2
300 265 1
413 334 2
127 287 3
382 63 1
207 106 1
76 328 2
61 288 3
242 11 2
471 253 3
69 274 2
430 264 2
196 227 3
451 101 1
133 54 1
246 200 2`

function starOutput(positions: string) {
  return positions.split('\n').map(position => `DOT ${position}`).join('\n')
}

const starCases = [
  { inputs: { seed: 7 }, output: starOutput(starsWithSeed7) },
  { inputs: { seed: 19 }, output: starOutput(starsWithSeed19) },
]

const snowflakeCases = [
  { inputs: { level: 0 }, output: 'LINE 90.00 220.00 390.00 220.00\n线段数量 1' },
  {
    inputs: { level: 1 },
    output: `LINE 90.00 220.00 190.00 220.00
LINE 190.00 220.00 240.00 133.40
LINE 240.00 133.40 290.00 220.00
LINE 290.00 220.00 390.00 220.00
线段数量 4`,
  },
  {
    inputs: { level: 2 },
    output: `LINE 90.00 220.00 123.33 220.00
LINE 123.33 220.00 140.00 191.13
LINE 140.00 191.13 156.67 220.00
LINE 156.67 220.00 190.00 220.00
LINE 190.00 220.00 206.67 191.13
LINE 206.67 191.13 190.00 162.26
LINE 190.00 162.26 223.33 162.26
LINE 223.33 162.26 240.00 133.40
LINE 240.00 133.40 256.67 162.26
LINE 256.67 162.26 290.00 162.26
LINE 290.00 162.26 273.33 191.13
LINE 273.33 191.13 290.00 220.00
LINE 290.00 220.00 323.33 220.00
LINE 323.33 220.00 340.00 191.13
LINE 340.00 191.13 356.67 220.00
LINE 356.67 220.00 390.00 220.00
线段数量 16`,
  },
]

function artOutput(stars: string, vertices: string, petals: string) {
  const circles = stars.split('\n').map(position => {
    const [x, y, radius] = position.split(' ')
    return `<circle cx="${x}" cy="${y}" r="${radius}" />`
  })
  const lines = petals.split('\n').map(position => {
    const [x1, y1, x2, y2] = position.split(' ')
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`
  })
  return '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360" stroke="#2854a3" fill="#d69124">'
    + circles.join('')
    + `<polygon points="${vertices}" fill="#cde7fb" />`
    + lines.join('') + '</svg>'
}

const defaultArt = artOutput(starsWithSeed7, '240,98 318,155 288,246 192,246 162,155', `332 180 372 180
320 226 354 246
286 260 306 294
240 272 240 312
194 260 174 294
160 226 126 246
148 180 108 180
160 134 126 114
194 100 174 66
240 88 240 48
286 100 306 66
320 134 354 114`)

const minimumArt = artOutput(starsWithSeed19, '240,98 311,221 169,221', `332 180 372 180
194 260 174 294
194 100 174 66`)

const maximumArt = artOutput(starsWithSeed7,
  '240,98 281,109 311,139 322,180 311,221 281,251 240,262 199,251 169,221 158,180 169,139 199,109',
  `332 180 372 180
331 196 370 203
326 211 364 225
320 226 354 246
310 239 341 265
299 250 325 281
286 260 306 294
271 266 285 304
256 271 263 310
240 272 240 312
224 271 217 310
209 266 195 304
194 260 174 294
181 250 155 281
170 239 139 265
160 226 126 246
154 211 116 225
149 196 110 203
148 180 108 180
149 164 110 157
154 149 116 135
160 134 126 114
170 121 139 95
181 110 155 79
194 100 174 66
209 94 195 56
224 89 217 50
240 88 240 48
256 89 263 50
271 94 285 56
286 100 306 66
299 110 325 79
310 121 341 95
320 134 354 114
326 149 364 135
331 164 370 157`,
)

const artInputs = { sides: 5, petals: 12, seed: 7 }
const projectInputs = { sides: 5, petals: 12, seed_text: '' }
const artCases = [
  { inputs: artInputs, output: defaultArt },
  { inputs: { sides: 3, petals: 3, seed: 19 }, output: minimumArt },
]
const shapeFields: readonly UnitField[] = [
  { key: 'sides', label: '多边形边数（3–12）', kind: 'number', initial: '5' },
  { key: 'petals', label: '花瓣数（3–36）', kind: 'number', initial: '12' },
]

export const p1U1LateLessons: PythonUnitLesson[] = [
  {
    id: 'P1-U1-L04',
    title: '随机星空',
    minutes: 35,
    theme: 'geometry',
    recap: '上一课用循环把花瓣转一整圈，每次都用同样的角度前进。今天还是用循环，每次画一颗星，但让随机数决定星星出现在哪儿。',
    objectives: [
      '用循环生成 30 颗星，每颗都有横坐标、纵坐标和半径。',
      '把坐标限制在画布内，让三种大小的星星都留出边距。',
      '连跑两次验证同一个种子能重现星图，再换种子比较。',
    ],
    story: '天文社要给两间教室张贴同一张虚构星图。你只把一个整数交给对方，能让对方画出一样的位置和大小吗？',
    concept: '把种子交给 Random，得到一个取数工具，再把工具传进 make_stars。每次循环取三个数，作为这一颗星的位置和半径。猜一猜，种子 7 连跑两次时，第一颗星会不会变？换成 19 又会怎样？',
    summary: '试着用「种子 → 取数的顺序 → 星图」解释重现的过程。画布四边都需要留边距，半径最大的星也才不会被裁切。下一课会把一条直线变成带尖角的雪花边缘。',
    next: { id: 'P1-U1-L05', title: '递归雪花入门' },
    demo: { source: starDrawing, inputs: { seed: 7 } },
    fields: [{ key: 'seed', label: '随机种子', kind: 'number', initial: '7' }],
    gates: [
      {
        title: '把 30 颗星留在画布内',
        prompt: '先运行并看看输出有几行 DOT。找出少画一颗的原因并修好。保留横坐标 8 到 472、纵坐标 8 到 352、半径 1 到 3，再试两组种子。',
        starter: starDrawing.replace('range(30)', 'range(29)'),
        hints: [
          '一行 DOT 表示一颗星。哪段代码每次给列表加一颗？',
          'range 从 0 开始，终点不算在内。要循环 30 次，下标是 0 到 29。',
          '把 make_stars 中的 range(29) 改成 range(30)，保留三个 randint 的范围。',
        ],
        cases: starCases,
      },
      {
        title: '让同一颗种子重现同一幅图',
        prompt: '保持种子 7，连续运行两次，比较星图和第一行 DOT。修复取数工具的创建方式，让种子 7 重现示范，换成 19 也能得到它自己的星图。',
        starter: starDrawing.replace('random.Random(seed)', 'random.Random()'),
        hints: [
          '输入框给了 seed。创建取数工具时，代码把这个数用上了吗？',
          '先用 seed 初始化 Random，再把这个工具交给 make_stars。每颗星共用同一个工具。',
          '在循环外写 stars = make_stars(random.Random(seed))。种子 7 的第一行应是 DOT 173 85 2。',
        ],
        cases: starCases,
      },
    ],
    practice: {
      prompt: '挑一个自己的种子，为星图取个名字。用 LINE 把两颗星连起来，再添一条边组成你的星座。输出一行 LINE 后面跟起点和终点的四个坐标。用同一颗种子运行两次，确认星和连线一起重现，再保存作品。',
      starter: starDrawing,
    },
  },
  {
    id: 'P1-U1-L05',
    title: '递归雪花入门',
    minutes: 40,
    theme: 'geometry',
    recap: '随机星空把一次取坐标的做法重复了 30 次。今天把一条线换成四段小线，再对每一段使用同样的规则。',
    objectives: [
      '找到递归的出口，说明为什么第 0 层只画一条直线。',
      '用四次更浅一层的调用画雪花边缘，验证第 1 层有 4 段、第 2 层有 16 段。',
      '把一次递归错误修好，用自选边缘或三角形拼出作品。',
    ],
    story: '冬日橱窗想做纸雪花。先画一条边，把它三等分，中间一段换成一个尖顶的两条斜边，一条边就变成了四条小边。',
    concept: '函数调用自己叫作递归。每次调用把 level 减 1，到了第 0 层就画线并返回。代码已给出三等分点和尖顶坐标，先用纸画一层并标出四段的顺序。再猜第 2 层有多少段，用舞台和输出核对。',
    summary: '沿着一条小边追踪 2 → 1 → 0，解释哪里停止。第 2 层有 16 段，因为四段又各自变成四段。下一课会把多边形、花瓣和星星组合成一张可以保存的图。',
    next: { id: 'P1-U1-L06', title: '制作数学艺术画' },
    demo: { source: snowflakeDrawing, inputs: { level: 2 } },
    fields: [{ key: 'level', label: '雪花细分层数（0–2）', kind: 'number', initial: '2' }],
    gates: [
      {
        title: '给递归加上出口',
        prompt: '把层数填成 0 再运行。看看为什么连最简单的一层也触发了 RecursionError。补回第 0 层画直线的步骤，并返回 1，让函数在这里停下。',
        starter: snowflakeDrawing.replace(
          '    if level == 0:\n        print(f"LINE {x1:.2f} {y1:.2f} {x2:.2f} {y2:.2f}")\n        return 1',
          '    # 在这里补上递归出口。',
        ),
        hints: [
          '追踪 level 的值。走到 0 时，现有代码还在调用哪一个函数？',
          '函数一开始检查 level == 0。此时只输出起点到终点的 LINE，再返回线段数 1。',
          '用 if level == 0: 包住 print(f"LINE {x1:.2f} {y1:.2f} {x2:.2f} {y2:.2f}") 和 return 1。',
        ],
        cases: snowflakeCases.slice(0, 2),
      },
      {
        title: '找回末端缺少的一段',
        prompt: '先试第 0 层，再试第 1 层。哪段没画出来？补上从第二个三等分点到终点的一段，再用第 2 层核对总数 16。试试超出允许范围时会发生什么。',
        starter: snowflakeDrawing.replace(
          '    segments += koch_segment(next_level, bx, by, x2, y2)',
          '    # 在这里补上最后一小段。',
        ),
        hints: [
          '从起点沿折线走，最后一次出现的位置是第二个三等分点 B。',
          '最后一段从 (bx, by) 到 (x2, y2)，也要交给下一层，并把画出的段数加进总数。',
          '在 return segments 上方添加 segments += koch_segment(next_level, bx, by, x2, y2)。',
        ],
        cases: [
          ...snowflakeCases,
          { inputs: { level: -1 }, output: snowflakeRangeMessage },
          { inputs: { level: 3 }, output: snowflakeRangeMessage },
        ],
      },
    ],
    practice: {
      prompt: '选三个点画一朵三边雪花。例如从 (120, 240) 到 (240, 80)，再到 (360, 240)，最后回到起点。对三条边各调用一次 koch_segment，并把返回的段数相加。先试第 0 层检查闭合，再预测第 2 层的总数并保存。',
      starter: snowflakeDrawing,
    },
  },
  {
    id: 'P1-U1-L06',
    title: '制作数学艺术画',
    minutes: 40,
    theme: 'geometry',
    recap: '正多边形和花瓣都把一圈均分，星空用种子重现，上一课则用坐标检查线段是否接上。现在要把这些图形组织成一张画。',
    objectives: [
      '用指定的边数、花瓣数和种子生成一张参数可调整的艺术画。',
      '读懂 SVG 中的 polygon、line 和 circle，检查三种图形都出现。',
      '修复一个边缘被裁切的问题，用运行结果验证形状和位置。',
    ],
    story: '数学美术馆收到了多边形徽章、放射花瓣和星空三份草图。请做一张能重新生成并放大查看的数字展品。',
    concept: 'SVG 用文字记录形状和坐标。Python 把 30 颗星写成 circle，把顶点写成 polygon，把每瓣写成一条向外的 line，最后输出整张图。math.tau 是一整圈，点的计算沿用前面的做法。先猜边数从 5 改成 3，哪一层会变，哪些层保留原样？',
    summary: '指出画面上三种 SVG 元素分别来自哪个函数或循环。解释换边数和换种子为什么会改变不同图层。单元项目会让同伴选择参数，并要求你用空值和边界值测试。',
    next: { id: 'P1-U1-PROJECT', title: '制作数学艺术画' },
    demo: { source: artDrawing, inputs: artInputs },
    fields: [...shapeFields, { key: 'seed', label: '随机种子', kind: 'number', initial: '7' }],
    gates: [
      {
        title: '让边数决定多边形的顶点',
        prompt: '先保留输入 5 运行，数一数中间的多边形有几个顶点。修复创建顶点的循环，再试边数 3。保留花瓣和星图，让输出仍是一整份 SVG。',
        starter: artDrawing.replace('for i in range(sides):', 'for i in range(3):'),
        hints: [
          '检查 add_polygon。每重复一次，就把一个顶点加入列表。',
          '圆周已经用 sides 均分。循环次数也要用 sides，才能把这些顶点都放进图里。',
          '把 add_polygon 的 for i in range(3): 改为 for i in range(sides):。',
        ],
        cases: artCases,
      },
      {
        title: '让星星的圆面完整留在画里',
        prompt: '运行后观察左边缘的星星，找出将它们挤到边上的取数范围。恢复横坐标的安全边距，保留星星大小、纵坐标和种子。再切换种子，看看边距是否依然有效。',
        starter: artDrawing.replace('rng.randint(8, 472)', 'rng.randint(0, 2)'),
        hints: [
          '星星的坐标是圆心。圆心离边缘很近时，半径为 3 的圆会怎样？',
          '画布宽 480，两边各留 8，就能从 8 取到 472。',
          '在 make_stars 里将 x 改为 rng.randint(8, 472)。运行默认输入时，第一颗星的圆心是 (173, 85)。',
        ],
        cases: [...artCases, { inputs: { sides: 5, petals: 2, seed: 7 }, output: artRangeMessage }],
      },
    ],
    practice: {
      prompt: '给美术馆设计自己的徽章。选边数和花瓣数，再调整 add_polygon 的起始角度或 add_petals 的圆环半径。比较改动前后的图，确认圆点、放射线和多边形仍然都在画布内，保存你的作品。',
      starter: artDrawing,
    },
  },
  {
    id: 'P1-U1-PROJECT',
    title: '制作数学艺术画',
    minutes: 45,
    theme: 'geometry',
    recap: '你已经让 Python 生成了包含多边形、花瓣和星空的 SVG。现在让同伴选择画面，再用边界测试检查作品能否交给别人使用。',
    objectives: [
      '用草图确定展品构图，把参数、三个绘图步骤和 SVG 输出连成一条流程。',
      '用正常种子、空种子和边界参数验证作品，修好一处输入处理问题。',
      '保存个人版本，向同伴解释坐标和循环中的两个设计选择。',
    ],
    story: '为学校展览做一张可重现的展品。如果同伴暂时没选种子，就先展示默认星空。如果边数或花瓣数超出范围，就说明有效数字，让他重新选择。',
    concept: '先把种子文字换成整数，再检查边数和花瓣数，然后调用上一课的 math_art_svg。空种子和种子 7 应该得到怎样的两张图？填入 36 片花瓣时，预览应该画图还是提示重试？先记下预测。',
    summary: '展示一组自己挑选的参数和一次边界测试，说出图形如何由坐标和循环得到。请同伴试一组新参数，记录你改了什么和复测结果，再保存最终作品。下一单元用输入选择冒险故事的路线。',
    next: { id: 'P1-U2-L01', title: '冒险故事选项' },
    demo: { source: projectDrawing, inputs: projectInputs },
    fields: [...shapeFields, { key: 'seed_text', label: '随机种子（可留空，默认 7）', kind: 'raw-text', initial: '' }],
    gates: [
      {
        title: '空输入也能得到默认星图',
        prompt: '先留空运行，再明确输入种子 7 运行，比较星星的位置。修复空输入的规则，让留空和填 7 重现同一张图。再验证填 19 能出图、填文字会收到提示。',
        starter: projectDrawing.replace('        return 7', '        return 0'),
        hints: [
          'read_seed 会先检查去掉首尾空格后的内容。哪一行处理空值？',
          '空值应使用展品的默认种子 7。输入了整数时，仍用同伴自己的选择。',
          '把 if text.strip() == "": 下面的 return 0 改成 return 7。',
        ],
        cases: [
          { inputs: projectInputs, output: defaultArt },
          { inputs: { ...projectInputs, seed_text: '7' }, output: defaultArt },
          { inputs: { sides: 3, petals: 3, seed_text: '19' }, output: minimumArt },
          { inputs: { ...projectInputs, seed_text: '星空' }, output: seedMessage },
        ],
      },
      {
        title: '验证展品允许的最大参数',
        prompt: '试试 12 边、36 瓣的组合，再试 37 瓣。修好花瓣数的上限，让 36 能出图，37 收到提示。最后用最少的边和花瓣确认小图也能正常生成。',
        starter: projectDrawing.replace('3 <= petals <= 36', '3 <= petals <= 35'),
        hints: [
          '先找出在调用 math_art_svg 前检查边数和花瓣数的那一行。',
          '最少 3 瓣，最多 36 瓣，两个端点都应允许。用 37 瓣复测提示。',
          '把 elif 条件中的 not 3 <= petals <= 35 改成 not 3 <= petals <= 36。',
        ],
        cases: [
          { inputs: { sides: 12, petals: 36, seed_text: ' 7 ' }, output: maximumArt },
          { inputs: { sides: 3, petals: 3, seed_text: '19' }, output: minimumArt },
          { inputs: { sides: 12, petals: 37, seed_text: '' }, output: artRangeMessage },
          { inputs: { sides: 2, petals: 12, seed_text: '' }, output: artRangeMessage },
          { inputs: { ...projectInputs, seed_text: '10001' }, output: seedMessage },
        ],
      },
    ],
    practice: {
      prompt: '先画一张展品草图，再修改花瓣的内圈和外圈半径来突出你的构图。保留星空、多边形和放射花瓣三个图层。请同伴给你一组正常参数和一组边界参数，记录改动前后的结果。最后保存作品，让别人能用相同参数重现它。',
      starter: projectDrawing,
    },
  },
]

// Browser acceptance can paste gateSource into either repaired gate and practiceSource into independent practice.
export const p1U1LateBrowserReferences = {
  'P1-U1-L04': {
    gateSource: starDrawing,
    practiceSource: `${starDrawing}

x1, y1, radius = stars[0]
x2, y2, radius = stars[1]
x3, y3, radius = stars[2]
print("LINE", x1, y1, x2, y2)
print("LINE", x2, y2, x3, y3)`,
  },
  'P1-U1-L05': {
    gateSource: snowflakeDrawing,
    practiceSource: snowflakeDrawing.replace(
      '    total = koch_segment(level, 90, 220, 390, 220)',
      `    total = koch_segment(level, 120, 240, 240, 80)
    total += koch_segment(level, 240, 80, 360, 240)
    total += koch_segment(level, 360, 240, 120, 240)`,
    ),
  },
  'P1-U1-L06': {
    gateSource: artDrawing,
    practiceSource: artDrawing.replace('math.tau * i / sides - math.pi / 2', 'math.tau * i / sides'),
  },
  'P1-U1-PROJECT': {
    gateSource: projectDrawing,
    practiceSource: projectDrawing.replace('point_on_ring(92, angle)', 'point_on_ring(100, angle)')
      .replace('point_on_ring(132, angle)', 'point_on_ring(150, angle)'),
  },
} as const
