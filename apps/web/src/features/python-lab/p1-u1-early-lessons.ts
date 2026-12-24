import type { PythonUnitLesson } from './p0-u2-unit-model'

const houseCorners = `right = left + 160
bottom = top + 100`

const houseWalls = `${houseCorners}

# LINE 后面依次写起点 x、y 和终点 x、y。
print("LINE", left, top, right, top)
print("LINE", right, top, right, bottom)
print("LINE", right, bottom, left, bottom)
print("LINE", left, bottom, left, top)`

const filledHouse = `${houseCorners}
peak_x = left + 80
peak_y = top - 72
roof_base_y = top

# POLYGON 依次连接各点，最后连回第一个点并填色。
print("POLYGON", f"{left},{top}", f"{right},{top}", f"{right},{bottom}", f"{left},{bottom}")
print("POLYGON", f"{left},{roof_base_y}", f"{peak_x},{peak_y}", f"{right},{roof_base_y}")`

const stepPoint = `from math import cos, radians, sin

# 已备好的走笔工具：从 (x, y) 朝 heading 度走 distance，返回新的 x、y。
# 画布的 y 向下增加，向上走时要减去竖直位移。
def step_point(x, y, heading, distance):
    angle = radians(heading)
    return x + distance * cos(angle), y - distance * sin(angle)


def draw_line(x, y, next_x, next_y):
    print("LINE", round(x), round(y), round(next_x), round(next_y))`

const drawHeading = `# 在画布下方另画一条短线，显示最后的画笔朝向。
heading %= 360
arrow_x, arrow_y = step_point(190, 320, heading, 24)
draw_line(190, 320, arrow_x, arrow_y)`

const polygon = `${stepPoint}

x, y = 190, 245
heading = 0
length = 60
turn = 360 / sides
for edge in range(sides):
    next_x, next_y = step_point(x, y, heading, length)
    draw_line(x, y, next_x, next_y)
    x, y = next_x, next_y
    heading += turn`

const polygonWithHeading = `${polygon}

${drawHeading}`

const petals = `${stepPoint}


def draw_petal(x, y, heading, length):
    left_x, left_y = step_point(x, y, heading + 10, length - 18)
    tip_x, tip_y = step_point(x, y, heading, length)
    right_x, right_y = step_point(x, y, heading - 10, length - 18)
    print("POLYGON", f"{x},{y}", f"{round(left_x)},{round(left_y)}",
          f"{round(tip_x)},{round(tip_y)}", f"{round(right_x)},{round(right_y)}")
    # 记录下花尖的位置，外层循环决定下一瓣从哪里开始。
    return round(tip_x), round(tip_y)


x, y = center_x, center_y
heading = 0
length = 42
count = 12
turn = 360 / count
for petal in range(count):
    x, y = draw_petal(x, y, heading, length)
    x, y = center_x, center_y
    heading += turn`

const petalsWithHeading = `${petals}

${drawHeading}`

export const p1U1EarlySolutions = {
  'P1-U1-L01': [houseWalls, filledHouse],
  'P1-U1-L02': [polygon, polygonWithHeading],
  'P1-U1-L03': [petals, petalsWithHeading],
} as const

const housePlacements = [{ left: 160, top: 170 }, { left: 90, top: 210 }]
const wallCases = housePlacements.map(inputs => {
  const { left, top } = inputs
  const right = left + 160
  const bottom = top + 100
  return { inputs, output: [
    `LINE ${left} ${top} ${right} ${top}`,
    `LINE ${right} ${top} ${right} ${bottom}`,
    `LINE ${right} ${bottom} ${left} ${bottom}`,
    `LINE ${left} ${bottom} ${left} ${top}`,
  ].join('\n') }
})
const filledHouseCases = housePlacements.map(inputs => {
  const { left, top } = inputs
  const right = left + 160
  const bottom = top + 100
  return { inputs, output: [
    `POLYGON ${left},${top} ${right},${top} ${right},${bottom} ${left},${bottom}`,
    `POLYGON ${left},${top} ${left + 80},${top - 72} ${right},${top}`,
  ].join('\n') }
})

// Rounded vertices with a 60-pixel side, starting from (190, 245) facing right.
const polygonPaths = [
  { sides: 3, vertices: ['190 245', '250 245', '220 193', '190 245'] },
  { sides: 4, vertices: ['190 245', '250 245', '250 185', '190 185', '190 245'] },
  { sides: 5, vertices: ['190 245', '250 245', '269 188', '220 153', '171 188', '190 245'] },
]
const polygonCases = polygonPaths.map(({ sides, vertices }) => ({
  inputs: { sides },
  output: vertices.slice(1).map((vertex, index) => `LINE ${vertices[index]} ${vertex}`).join('\n'),
}))
const rightHeading = '\nLINE 190 320 214 320'

// Relative positions of each petal's shoulder, tip, and other shoulder, in 30° steps.
const petalOffsets = [
  [[24, -4], [42, 0], [24, 4]],
  [[18, -15], [36, -21], [23, -8]],
  [[8, -23], [21, -36], [15, -18]],
  [[-4, -24], [0, -42], [4, -24]],
  [[-15, -18], [-21, -36], [-8, -23]],
  [[-23, -8], [-36, -21], [-18, -15]],
  [[-24, 4], [-42, 0], [-24, -4]],
  [[-18, 15], [-36, 21], [-23, 8]],
  [[-8, 23], [-21, 36], [-15, 18]],
  [[4, 24], [0, 42], [-4, 24]],
  [[15, 18], [21, 36], [8, 23]],
  [[23, 8], [36, 21], [18, 15]],
]
const petalCenters = [{ center_x: 240, center_y: 180 }, { center_x: 220, center_y: 195 }]
const petalCases = petalCenters.map(inputs => {
  const { center_x: x, center_y: y } = inputs
  const output = petalOffsets.map(offsets => {
    const points = offsets.map(([dx, dy]) => `${x + dx},${y + dy}`)
    return `POLYGON ${x},${y} ${points.join(' ')}`
  }).join('\n')
  return { inputs, output }
})

export const p1U1EarlyLessons: PythonUnitLesson[] = [
  {
    id: 'P1-U1-L01',
    title: '画一座彩色房子',
    minutes: 38,
    theme: 'geometry',
    recap: '以前用 print 把计算结果送到屏幕。这次用它把点和线的指令送到画布。每个点都有两个数，x 越大越靠右，y 越大越靠下。',
    objectives: [
      '用四条首尾相接的线围成矩形墙体。',
      '让三角屋顶的两端贴合墙体上沿，两条斜边在同一个顶点相接。',
      '用多边形指令填出彩色房子，再用坐标添一个烟囱。',
    ],
    story: '美术馆要给村庄展区挂上第一幅彩色小房子。策展人还想试试不同摆放位置，移动墙体时，屋顶也要跟着移动。',
    concept: '先找墙的左上角，向右 160 得到右边，向下 100 得到底边。屋顶的尖顶在墙的正中上方。示范由 Python 输出坐标指令，网页画布连线并填色。先预测左上角从 (160, 170) 改成 (90, 210) 后，屋顶会往哪边移动。',
    summary: '闭合的四条线围成墙，屋顶的两个底角和墙的两个上角共用坐标。桌面 Python 也可以用 turtle 的 goto 按相同的点序作图。下一课让程序用同一个循环画出不同边数的图形。',
    next: { id: 'P1-U1-L02', title: '多边形规律' },
    fields: [
      { key: 'left', label: '墙体左上角 x（40 到 280）', kind: 'number', initial: '160' },
      { key: 'top', label: '墙体左上角 y（120 到 240）', kind: 'number', initial: '170' },
    ],
    demo: { source: filledHouse, inputs: housePlacements[0] },
    gates: [
      {
        title: '把四条墙边接牢',
        prompt: '运行后观察最后一条墙边。它从左下角出发，却跑到了右上角。让它回到第一条边的起点，保留四条 LINE 指令。移动左上角再试，墙应该仍然闭合。',
        starter: houseWalls.replace('print("LINE", left, bottom, left, top)', 'print("LINE", left, bottom, right, top)'),
        hints: [
          '给四个墙角标上坐标。最后一条线应该沿着哪一边往上走？',
          '左下角和左上角共用 x 坐标 left，左墙的终点 y 是 top。',
          '把最后一行改为 print("LINE", left, bottom, left, top)。',
        ],
        cases: wallCases,
      },
      {
        title: '把彩色屋顶放回墙上',
        prompt: '两条 POLYGON 指令已经给墙和屋顶填色。屋顶底边却漂在墙上方。修正 roof_base_y，保留尖顶的位置和两条填色指令。试试移动整座房子，确认屋顶仍贴着墙。',
        starter: filledHouse.replace('roof_base_y = top', 'roof_base_y = top - 18'),
        hints: [
          '在纸上标出墙体两个上角，再看屋顶两个底角分别落在哪里。',
          '屋顶底边的高度应等于墙体上沿的高度，也就是 top。',
          '把 roof_base_y = top - 18 改为 roof_base_y = top，保留第二条 POLYGON 的三个点。',
        ],
        cases: filledHouseCases,
      },
    ],
    practice: {
      prompt: '给美术馆做一座自己的房子。在屋顶一侧添一个四角烟囱，用第三条 POLYGON 填色。烟囱的点也用 left、top 或 peak_y 计算。保存前换一组墙角坐标，检查烟囱能跟着房子走。',
      starter: filledHouse,
    },
  },
  {
    id: 'P1-U1-L02',
    title: '多边形规律',
    minutes: 40,
    theme: 'geometry',
    recap: '上节课用四条边围出矩形。现在从一个点朝右出发，让循环负责走边、左转和继续走下一边。',
    objectives: [
      '用循环以同样长度画出正三角形、正方形和正五边形。',
      '解释每次左转为什么是 360 ÷ 边数，并用它修复五边形。',
      '检查最后一个点和画笔朝向是否各自恢复到初始状态。',
    ],
    story: '画家想让图章工坊用一份程序制作三角、方形和五边形的图章。换下一个图章前，画笔要回到起点，也要恢复朝向。',
    concept: '每走一条等长的边就左转一次。整圈转过 360 度，把它平均分给 sides 条边，每次转 360 / sides。step_point 已经把角度和距离换成新坐标。先猜正方形和正五边形各转多少度，再把边数换成 4 和 5 运行对照。',
    summary: '回到起点和恢复朝向是两项检查。最后一条边走完也要转一次，总转角才是 360 度。下一课会把一整圈分给绕同一中心的 12 片花瓣。',
    next: { id: 'P1-U1-L03', title: '旋转花瓣图案' },
    fields: [{ key: 'sides', label: '图章边数（试试 3、4、5、8）', kind: 'number', initial: '3' }],
    demo: { source: polygonWithHeading, inputs: { sides: 3 } },
    gates: [
      {
        title: '让三种图章都闭合',
        prompt: '先把边数设成 5，再运行只会左转 90 度的程序。修正每一步的转角，保留每次走 60 的循环。用 3、4、5 条边检查终点是否和起点重合。',
        starter: polygon.replace('turn = 360 / sides', 'turn = 90'),
        hints: [
          '数一数五条线。最后一条的终点到起点了吗？',
          '围成一圈会转过 360 度，循环走了 sides 条边。每次要平分多少度？',
          '把 turn = 90 改为 turn = 360 / sides，保留循环里的 heading += turn。',
        ],
        cases: polygonCases,
      },
      {
        title: '恢复画笔出发时的朝向',
        prompt: '线条已经闭合。看画布下方从 (190, 320) 开始的短线，它记录最后的画笔朝向，却没有向右。修复循环，保留边线和这条短线，用不同边数复测。',
        starter: polygonWithHeading.replace('    heading += turn', '    if edge < sides - 1:\n        heading += turn'),
        hints: [
          '先数走了几次，再数做了几次左转。两次计数一样吗？',
          '条件 edge < sides - 1 会让最后一次跳过左转。',
          '去掉 if，让 heading += turn 在 for 循环内每一次都执行。',
        ],
        cases: polygonCases.map(({ inputs, output }) => ({ inputs, output: output + rightHeading })),
      },
    ],
    practice: {
      prompt: '制作自己的八边形图章。将输入边数设成 8，再把代码中的 length 改成 45。先预测每次左转几度，再检查图章是否闭合、下方短线是否朝右。你也可以用 DOT 在图章里面加一个印记。',
      starter: polygonWithHeading,
    },
  },
  {
    id: 'P1-U1-L03',
    title: '旋转花瓣图案',
    minutes: 42,
    theme: 'geometry',
    recap: '上节课把 360 度分给不同数量的边。还记得用函数复用一段代码吗？这次用同一个函数画 12 片花瓣，把每次的朝向传给它。',
    objectives: [
      '调用画单瓣的函数，用循环让 12 片花瓣分布在同一个中心四周。',
      '定位起点漂移的问题，让每片花瓣从输入的中心坐标出发。',
      '验证每次旋转 30 度，12 次之后恢复起始朝向。',
    ],
    story: '园丁要印一块十二瓣的花园地砖。设计图可以换中心位置。每片花瓣都必须从同一个中心向外长，排满一圈后留出下一块地砖的起始方向。',
    concept: 'draw_petal 按朝向画出一片花瓣，并返回花尖的坐标。记下花尖后，把下一片的起点放回中心，再把朝向转 30 度。先预测第一片和第四片分别指向哪里，运行后用下方短线检查整圈结束的朝向。',
    summary: '起点和朝向要分别处理。每次回到同一中心，花瓣才不会漂移；12 次各转 30 度，朝向也回到正右。下一课会用随机种子生成可重复的星空。',
    next: { id: 'P1-U1-L04', title: '随机星空' },
    fields: [
      { key: 'center_x', label: '花心 x（170 到 300）', kind: 'number', initial: '240' },
      { key: 'center_y', label: '花心 y（170 到 240）', kind: 'number', initial: '180' },
    ],
    demo: { source: petalsWithHeading, inputs: petalCenters[0] },
    gates: [
      {
        title: '每片花瓣回到同一个中心',
        prompt: '程序确实画了十二片，第二片却从第一片的花尖长出来。让每次画完之后都把 x、y 放回花心。换一个花心位置再试，所有指令的第一个坐标都应该是新花心。',
        starter: petals.replace('    x, y = center_x, center_y\n', ''),
        hints: [
          '观察第一片和第二片的起点。第二片的起点和上一片的哪个点重合？',
          'draw_petal 返回的是花尖，下一次循环开始前要把这个位置换回中心。',
          '在 x, y = draw_petal(x, y, heading, length) 下一行、循环里面，写上 x, y = center_x, center_y。',
        ],
        cases: petalCases,
      },
      {
        title: '转够一圈且每片占同样角度',
        prompt: '花瓣已经共用一个中心，但有些重叠，下方的方向短线也没有朝右。让转角使用已计算的 turn，每片只转一次。验证十二个方向和最后的朝向。',
        starter: petalsWithHeading.replace('    heading += turn', '    heading += 45'),
        hints: [
          '十二片均匀铺满 360 度时，两片之间相差几度？',
          'turn 已经是 360 / count。循环里仍然写死了 45 度。',
          '将 heading += 45 改成 heading += turn，保留下方用于核对方向的短线。',
        ],
        cases: petalCases.map(({ inputs, output }) => ({ inputs, output: output + rightHeading })),
      },
    ],
    practice: {
      prompt: '做一块自己的花园地砖。试着改变 length 来拉长花瓣，再用 print("DOT", center_x, center_y, 5) 给花心加圆点。换一个花心位置，检查圆点和十二片花瓣能一起移动，方向短线仍然向右。',
      starter: petalsWithHeading,
    },
  },
]
