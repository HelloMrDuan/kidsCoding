import type { PythonUnitLesson, UnitCase, UnitField } from './p0-u2-unit-model'

type PygameLesson = Omit<PythonUnitLesson, 'theme'> & { engine: 'pygame'; theme: 'pygame' }

// The browser evaluates these programs with runPythonAsync. Interactive runs
// yield on every frame. A fixture supplies a bounded sequence to the same loop.
const windowSetup = `import asyncio
import os

os.environ["PYGAME_HIDE_SUPPORT_PROMPT"] = "1"
import pygame

WIDTH, HEIGHT = 640, 360
BACKGROUND = (16, 32, 64)
`

const stopEvent = 'event.type == pygame.QUIT or (event.type == pygame.KEYDOWN and event.key == pygame.K_ESCAPE)'

const windowDemo = `${windowSetup}
async def run():
    pygame.init()
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    limit = globals().get("frames")
    if limit is not None:
        limit = max(0, min(120, limit))
    command = globals().get("command", "")
    frame, reason = 0, "limit"
    try:
        while limit is None or frame < limit:
            if limit and command == "quit" and frame == 1:
                pygame.event.post(pygame.event.Event(pygame.QUIT))
            if any(${stopEvent}
                   for event in pygame.event.get()):
                reason = "quit"
                break
            screen.fill(BACKGROUND)
            pygame.draw.rect(screen, (81, 208, 186), (20 + frame % 580, 166, 40, 28))
            pygame.display.flip()
            frame += 1
            await asyncio.sleep(1 / 60)
        w, h = screen.get_size()
        r, g, b, _ = screen.get_at((0, 0))
        print(f"{w}x{h} | frames {frame} | {reason} | rgb {r},{g},{b}")
    finally:
        pygame.quit()

await run()`

const ballDemo = `${windowSetup}
RADIUS = 10

def move_ball(x, vx, dt):
    x += vx * dt
    if x <= RADIUS:
        return RADIUS, abs(vx)
    if x >= WIDTH - RADIUS:
        return WIDTH - RADIUS, -abs(vx)
    return x, vx

async def run():
    pygame.init()
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    limit = globals().get("frames")
    if limit is not None:
        limit = max(0, min(120, limit))
    x = max(RADIUS, min(WIDTH - RADIUS, globals().get("start_x", 100)))
    vx = globals().get("speed", 200)
    step_ms = max(1, min(100, globals().get("step_ms", 50)))
    frame = 0
    clock = pygame.time.Clock()
    try:
        while limit is None or frame < limit:
            if any(${stopEvent}
                   for event in pygame.event.get()):
                break
            dt = step_ms / 1000 if limit else min(clock.tick() / 1000, 0.05)
            x, vx = move_ball(x, vx, dt)
            screen.fill(BACKGROUND)
            pygame.draw.circle(screen, (253, 202, 102), (round(x), 180), RADIUS)
            pygame.display.flip()
            frame += 1
            await asyncio.sleep(1 / 60)
        print(f"frames {frame} | x {x:.1f} | vx {vx}")
    finally:
        pygame.quit()

await run()`

const shipDemo = `${windowSetup}
KEY_STEPS = {
    "right-down": (pygame.KEYDOWN, pygame.K_RIGHT),
    "right-up": (pygame.KEYUP, pygame.K_RIGHT),
    "left-down": (pygame.KEYDOWN, pygame.K_LEFT),
    "left-up": (pygame.KEYUP, pygame.K_LEFT),
}

def move_ship(x, held):
    dt = 1 / 60
    direction = int(pygame.K_RIGHT in held) - int(pygame.K_LEFT in held)
    x += 300 * direction * dt
    return max(18, min(WIDTH - 18, x))

async def run():
    pygame.init()
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    held = set()
    x = max(18, min(WIDTH - 18, globals().get("start_x", 320)))
    keys = globals().get("keys")
    if keys is not None:
        keys = keys[:12]
    trace = []
    frame = 0
    try:
        while keys is None or frame < len(keys):
            step = KEY_STEPS.get(keys[frame]) if keys is not None else None
            if step:
                kind, key = step
                pygame.event.post(pygame.event.Event(kind, key=key))
            elif keys is not None and keys[frame] == "focus-lost":
                # A fixture can reproduce losing focus while a key is held.
                pygame.event.post(pygame.event.Event(pygame.WINDOWFOCUSLOST))
            events = pygame.event.get()
            if any(${stopEvent} for event in events):
                break
            for event in events:
                if event.type == pygame.KEYDOWN:
                    held.add(event.key)
                elif event.type == pygame.KEYUP:
                    held.discard(event.key)
                elif event.type == pygame.WINDOWFOCUSLOST:
                    held.clear()
            x = move_ship(x, held)
            center = round(x)
            screen.fill(BACKGROUND)
            pygame.draw.polygon(screen, (81, 208, 186), [(center, 154), (center + 18, 190), (center - 18, 190)])
            pygame.display.flip()
            if keys is not None:
                trace.append(str(center))
            frame += 1
            await asyncio.sleep(1 / 60)
        print(f"x {round(x)} | steps {','.join(trace) or '-'}")
    finally:
        pygame.quit()

await run()`

function breakout(title: string, layout: string, { sound = false, retryButton = false } = {}) {
  return `${windowSetup}
LAYOUT = ${layout}
BRICK_COLOR = (253, 166, 97)
PADDLE_WIDTH = 96

async def play():
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    font = pygame.font.Font(None, 25)
${retryButton ? '    retry = pygame.Rect(252, 238, 136, 34)\n' : ''}    scenes = globals().get("scenes")
    frame = 0
    held = set()
    paddle = pygame.Rect(0, 324, PADDLE_WIDTH, 14)
    ball = pygame.Rect(0, 0, 12, 12)
    signals = []
${sound ? `    effects = {}
    for name in ("hit", "miss"):
        try:
            effects[name] = pygame.mixer.Sound(name + ".wav")
        except (OSError, pygame.error):
            pass
` : ''}
    def feedback(name):
        if scenes is not None:
            signals.append(name)
${sound ? '        if name in effects:\n            effects[name].play()\n' : ''}
    def new_ball():
        ball.midbottom = (paddle.centerx, paddle.top - 2)
        return 3, -4

    def reset():
        paddle.centerx = WIDTH // 2
        bricks = [pygame.Rect(80 + 80 * col, 56 + 25 * row, 64, 16)
                  for row, line in enumerate(LAYOUT) for col, cell in enumerate(line) if cell == "#"]
        vx, vy = new_ball()
        return bricks, vx, vy, 0, 3, "ready"

    bricks, vx, vy, score, lives, state = reset()
    while scenes is None or frame < min(len(scenes), 12):
        scene = scenes[frame] if scenes is not None else ""
        if scene in ("serve", "retry"):
            key = pygame.K_SPACE if scene == "serve" else pygame.K_r
            pygame.event.post(pygame.event.Event(pygame.KEYDOWN, key=key))
        events = pygame.event.get()
        if any(${stopEvent} for event in events):
            break
        for event in events:
            if event.type == pygame.KEYDOWN:
                held.add(event.key)
                if event.key == pygame.K_r:
                    bricks, vx, vy, score, lives, state = reset()
                elif event.key == pygame.K_SPACE and state == "ready":
                    state = "play"
            elif event.type == pygame.KEYUP:
                held.discard(event.key)
            elif event.type == pygame.WINDOWFOCUSLOST:
                held.clear()
${retryButton ? `            elif event.type == pygame.MOUSEBUTTONDOWN and state in ("win", "lose"):
                if event.button == 1 and retry.collidepoint(event.pos):
                    bricks, vx, vy, score, lives, state = reset()
` : ''}
        if state in ("ready", "play"):
            paddle.x += 6 * ((pygame.K_RIGHT in held) - (pygame.K_LEFT in held))
            paddle.clamp_ip(screen.get_rect())
        if state == "ready":
            vx, vy = new_ball()
        if state == "play":
            if scene == "paddle":
                ball.midbottom = paddle.centerx, paddle.top - 1
                vx, vy = 0, 4
            elif scene == "hit" and bricks:
                ball.midtop = bricks[0].centerx, bricks[0].bottom + 1
                vx, vy = 0, -4
            elif scene == "wall":
                ball.topleft = 1, 180
                vx, vy = -4, 0
            elif scene == "miss":
                ball.topleft = 0, HEIGHT - 1
                vx, vy = 0, 4

            ball.move_ip(vx, vy)
            if ball.left < 0 or ball.right > WIDTH:
                ball.x = max(0, min(WIDTH - ball.width, ball.x))
                vx = -vx
            if ball.top < 0:
                ball.top = 0
                vy = abs(vy)
            if vy > 0 and ball.colliderect(paddle):
                ball.bottom = paddle.top
                vy = -vy
            hit = ball.collidelist(bricks)
            if hit != -1:
                bricks.pop(hit)
                vy = -vy
                score += 10
                feedback("hit")
                if not bricks:
                    state = "win"
            elif ball.top >= HEIGHT:
                lives -= 1
                feedback("miss")
                if lives == 0:
                    state = "lose"
                else:
                    vx, vy = new_ball()
                    state = "ready"

        screen.fill(BACKGROUND)
        label = "Space to serve" if state == "ready" else state.upper()
        hud = f"${title} | Score {score} | Lives {lives} | {label}"
        screen.blit(font.render(hud, True, "white"), (16, 10))
        for brick in bricks:
            pygame.draw.rect(screen, BRICK_COLOR, brick)
        pygame.draw.rect(screen, (81, 208, 186), paddle)
        pygame.draw.circle(screen, "white", ball.center, 6)
${retryButton ? `        if state in ("win", "lose"):
            pygame.draw.rect(screen, (81, 208, 186), retry)
            screen.blit(font.render("Retry (R)", True, BACKGROUND), (275, 245))
` : ''}        pygame.display.flip()
        frame += 1
        await asyncio.sleep(1 / 60)
    print(f"{state} | score {score} | lives {lives} | bricks {len(bricks)} | vx {vx} | vy {vy} | events {','.join(signals) or '-'}")

pygame.init()
try:
    await play()
finally:
    pygame.quit()`
}

const collisionDemo = breakout('Collision lab', '["..##..."]')
const scoreDemo = breakout('Score and lives', '["..###.."]', { sound: true })
const gameDemo = breakout('Brick Breaker', '[".#####.", "..###.."]', { retryButton: true })
const projectDemo = breakout('Beacon Breaker', '["##...##", "..###..", "...#..."]', { retryButton: true })

const frameField: UnitField = { key: 'frames', label: '要绘制的帧数（1–120）', kind: 'number', initial: '3' }
const commandField: UnitField = { key: 'command', label: '关闭测试（quit 或留空）', kind: 'text', initial: 'quit' }
const ballFields: readonly UnitField[] = [
  { key: 'start_x', label: '球心起点 x（10–630）', kind: 'number', initial: '100' },
  { key: 'speed', label: '横向速度（像素/秒）', kind: 'number', initial: '200' },
  { key: 'step_ms', label: '每帧时长（毫秒）', kind: 'number', initial: '50' },
  { ...frameField, initial: '10' },
]
const shipFields: readonly UnitField[] = [
  { key: 'start_x', label: '飞船起点 x（18–622）', kind: 'number', initial: '320' },
  { key: 'keys', label: '每帧按键（right-down、right-up、left-down、left-up、none）', kind: 'texts', initial: 'right-down, none, right-up' },
]
const sceneFields: readonly UnitField[] = [
  { key: 'scenes', label: '每帧场景（serve、wall、paddle、hit、miss、idle、retry）', kind: 'texts', initial: 'serve, hit, idle' },
]

function sceneCase(
  scenes: string[],
  { state = 'play', score = 0, lives = 3, bricks, vx = 3, vy = -4, events = '-' }:
  { state?: string; score?: number; lives?: number; bricks: number; vx?: number; vy?: number; events?: string },
): UnitCase {
  return { inputs: { scenes }, output: `${state} | score ${score} | lives ${lives} | bricks ${bricks} | vx ${vx} | vy ${vy} | events ${events}` }
}

const loseSequence = ['serve', 'miss', 'serve', 'miss', 'serve', 'miss']
const winSequence = ['serve', 'hit', 'hit', 'hit', 'hit', 'hit', 'hit', 'hit', 'hit']

export const p1U3Lessons: PygameLesson[] = [
  {
    id: 'P1-U3-L01',
    engine: 'pygame',
    theme: 'pygame',
    title: '创建游戏窗口',
    minutes: 35,
    recap: '上一单元在循环中接收玩家指令。今天每一帧都读取事件，并把新画面送到屏幕上。',
    objectives: ['初始化 Pygame 并创建 640×360 窗口。', '按清屏、绘制、flip 的顺序更新画面。', '处理关闭事件并释放窗口。'],
    story: '先给你的小游戏搭一个舞台。从屏幕左边跑过的小方块，会告诉你程序是不是还在画下一帧。',
    concept: '一帧是一张画面。每轮先收集事件，然后清屏、画图、刷新并把控制权交还浏览器。',
    summary: '运行 3 帧，核对尺寸、帧数和背景像素。再按 Esc 停止并重新运行，观察新一轮从左边画起。',
    next: { id: 'P1-U3-L02', title: '让小球移动' },
    demo: { source: windowDemo, inputs: {} },
    fields: [frameField, commandField],
    gates: [
      {
        title: '设置窗口并刷新画面',
        prompt: '起始窗口宽度写成了 600。修到 640×360 后，比较连续绘制 1 帧和 3 帧时的输出。',
        starter: windowDemo.replace('640, 360', '600, 360'),
        hints: ['观察输出开头的宽和高。', '窗口尺寸来自 set_mode 的参数。', '将 WIDTH, HEIGHT 设为 640, 360，保留每帧的 pygame.display.flip()。'],
        cases: [
          { inputs: { frames: 1, command: '' }, output: '640x360 | frames 1 | limit | rgb 16,32,64' },
          { inputs: { frames: 3, command: '' }, output: '640x360 | frames 3 | limit | rgb 16,32,64' },
        ],
      },
      {
        title: '接住窗口关闭事件',
        prompt: '在第二帧开始前放入 QUIT，错误程序还会画满 3 帧。修好以后，这个用例应只画 1 帧，无关闭事件的用例应画满 3 帧。',
        starter: windowDemo.replace('event.type == pygame.QUIT', 'False'),
        hints: ['比较退出时的 reason。', 'pygame.event.get() 会取到 QUIT，处理后应在绘制前 break。', '把 False 改回 event.type == pygame.QUIT，保留 Esc 条件。'],
        cases: [
          { inputs: { frames: 3, command: 'quit' }, output: '640x360 | frames 1 | quit | rgb 16,32,64' },
          { inputs: { frames: 3, command: '' }, output: '640x360 | frames 3 | limit | rgb 16,32,64' },
        ],
      },
    ],
    practice: { prompt: '先选一组新的 RGB 背景色并核对左上角像素。再把方块改成圆形，让跑过的图形保持同一种颜色，停止重开后检查它仍从左边出发。', starter: windowDemo },
  },
  {
    id: 'P1-U3-L02',
    engine: 'pygame',
    theme: 'pygame',
    title: '让小球移动',
    minutes: 35,
    recap: '上一课用循环画出每一帧。现在让相邻两帧的小球有不同的横坐标。',
    objectives: ['用速度乘以经过的秒数更新位置。', '按小球半径计算左右边界。', '比较两个帧长下同样的运动时间。'],
    story: '测试员发现同一个小球在不同屏幕上速度不同。修好计时，再让它到达墙边时折返。',
    concept: '把 dt 换算成秒后，每次横向位移是 vx × dt。触墙时把球心放回可见范围并使 vx 指向里面。',
    summary: '从任意一侧墙边附近试跑 10 帧，核对反弹前后的速度符号和球心范围 10–630。',
    next: { id: 'P1-U3-L03', title: '键盘操控飞船' },
    demo: { source: ballDemo, inputs: {} },
    fields: ballFields,
    gates: [
      {
        title: '让位移随时间变化',
        prompt: '起始程序每帧直接加 vx。修复后，从 100 出发的球用 4 个 50 毫秒或 8 个 25 毫秒的帧，都应该到 140。',
        starter: ballDemo.replace('x += vx * dt', 'x += vx'),
        hints: ['每帧时间变短时，单帧走的距离也应变短。', 'vx 的单位是像素/秒，dt 的单位是秒。', '用 x += vx * dt 更新横坐标。'],
        cases: [
          { inputs: { start_x: 100, speed: 200, step_ms: 50, frames: 4 }, output: 'frames 4 | x 140.0 | vx 200' },
          { inputs: { start_x: 100, speed: 200, step_ms: 25, frames: 8 }, output: 'frames 8 | x 140.0 | vx 200' },
        ],
      },
      {
        title: '让球的两侧都留在场内',
        prompt: '右墙反弹时把球心摆到了 640，小球露出屏幕。修复后分别从两侧墙边跑 10 帧。',
        starter: ballDemo.replace('return WIDTH - RADIUS, -abs(vx)', 'return WIDTH, -abs(vx)'),
        hints: ['贴墙的是球的外缘。', '左边最小球心是 RADIUS，右边最大球心是 WIDTH - RADIUS。', '右侧分支返回 WIDTH - RADIUS, -abs(vx)。'],
        cases: [
          { inputs: { start_x: 628, speed: 200, step_ms: 50, frames: 10 }, output: 'frames 10 | x 540.0 | vx -200' },
          { inputs: { start_x: 12, speed: -200, step_ms: 50, frames: 10 }, output: 'frames 10 | x 100.0 | vx 200' },
        ],
      },
    ],
    practice: { prompt: '先把横向速度改小，预测 10 帧走多远。再加一个 y 和竖直速度，让小球还能在上下两边反弹，分别检查四面墙。', starter: ballDemo },
  },
  {
    id: 'P1-U3-L03',
    engine: 'pygame',
    theme: 'pygame',
    title: '键盘操控飞船',
    minutes: 35,
    recap: '上一课用速度和边界控制小球。现在让玩家的方向键决定飞船速度。',
    objectives: ['用 KEYDOWN 和 KEYUP 维护按键集合。', '为相反方向定义同时按下时的行为。', '用飞船的半宽限制中心坐标。'],
    story: '飞船试飞时飞出了屏幕，有时松手也停不下来。请把按键和飞行区域都检查一遍。',
    concept: '按下时记录键，松开时移除键。每帧根据还按住的键算方向；左右同时按住时抵消。',
    summary: '展示按右、松开、再按左各会怎样，并说明为什么中心的边界要留出 18 像素。',
    next: { id: 'P1-U3-L04', title: '障碍物碰撞' },
    demo: { source: shipDemo, inputs: {} },
    fields: shipFields,
    gates: [
      {
        title: '松开方向键后停下',
        prompt: '按右、等一帧、松开右键。错误程序松开后仍在移动。修好后也测试左右同时按住再松开其中一个。',
        starter: shipDemo.replace('held.discard(event.key)', 'pass  # TODO: 处理松键'),
        hints: ['检查松手的那一帧，held 里还有哪个键？', 'KEYUP 需要移除相应的键。', '在 KEYUP 分支调用 held.discard(event.key)。'],
        cases: [
          { inputs: { start_x: 320, keys: ['right-down', 'none', 'right-up', 'none'] }, output: 'x 330 | steps 325,330,330,330' },
          { inputs: { start_x: 320, keys: ['right-down', 'left-down', 'right-up', 'left-up'] }, output: 'x 320 | steps 325,325,320,320' },
          { inputs: { start_x: 320, keys: ['right-down', 'none', 'focus-lost', 'none', 'left-down', 'left-up'] }, output: 'x 325 | steps 325,330,330,330,325,325' },
          { inputs: { start_x: 320, keys: ['right-down', 'left-down', 'focus-lost', 'right-up', 'none', 'right-down', 'right-up'] }, output: 'x 330 | steps 325,325,325,325,325,330,330' },
        ],
      },
      {
        title: '把整架飞船留在屏幕里',
        prompt: '接近左边或右边时继续按键。修复中心范围，确保飞船两翼都看得见。',
        starter: shipDemo.replace('max(18, min(WIDTH - 18, x))', 'max(0, min(WIDTH, x))'),
        hints: ['看中心点时，也数一数机翼到中心的距离。', '飞船的左右翼各伸出 18 像素。', '返回 max(18, min(WIDTH - 18, x))。'],
        cases: [
          { inputs: { start_x: 620, keys: ['right-down', 'none'] }, output: 'x 622 | steps 622,622' },
          { inputs: { start_x: 20, keys: ['left-down', 'none', 'left-up'] }, output: 'x 18 | steps 18,18,18' },
          { inputs: { start_x: 320, keys: [] }, output: 'x 320 | steps -' },
        ],
      },
    ],
    practice: { prompt: '先把飞船速度改成自己的数值，试着预测按键两帧的位移。再加空格键发射，在 KEYDOWN 分支记下发射位置，每帧向上画出移动的一颗光点。', starter: shipDemo },
  },
  {
    id: 'P1-U3-L04',
    engine: 'pygame',
    theme: 'pygame',
    title: '障碍物碰撞',
    minutes: 40,
    recap: '上一课让飞船停在边界内。现在让可以移动的挡板接住球，并用碰撞改变球的方向。',
    objectives: ['区分撞墙时的横向反弹和击中挡板时的纵向反弹。', '用 Pygame 的矩形检测识别相撞的物体。', '移除击中的砖块并且只加一次分。'],
    story: '用左右键移动挡板，再按空格发球。测试员发现有时球穿过挡板，有时一块砖会反复加分。',
    concept: '先移动球再检测重叠。挡板只接下落的球；撞中砖块后从列表里删掉它。',
    summary: '分别重放一次撞墙、接球和击砖，用速度符号、砖块数和得分解释三种结果。',
    next: { id: 'P1-U3-L05', title: '积分生命值与音效' },
    demo: { source: collisionDemo, inputs: {} },
    fields: sceneFields,
    gates: [
      {
        title: '让墙和挡板分别反弹',
        prompt: '让球撞左墙、再单独让球下落到挡板。错误程序只会从墙弹开。修复挡板条件。',
        starter: collisionDemo.replace('if vy > 0 and ball.colliderect(paddle):', 'if vy < 0 and ball.colliderect(paddle):'),
        hints: ['Pygame 的 y 向下增加。', '挡板应当只拦住 vy 为正的下落球。', '检查 vy > 0 and ball.colliderect(paddle)，再让球贴住挡板上沿并翻转 vy。'],
        cases: [
          sceneCase(['serve', 'wall'], { bricks: 2, vx: 4, vy: 0 }),
          sceneCase(['serve', 'paddle'], { bricks: 2, vx: 0 }),
        ],
      },
      {
        title: '让每块砖只算一次',
        prompt: '让球击中一块砖，接着再画一帧，核对它被删除且只加 10 分。再分别命中两块砖。',
        starter: collisionDemo.replace('bricks.pop(hit)', 'pass  # TODO: 移除击中的砖'),
        hints: ['积分增加之后，看看砖块列表少了几项。', 'collidelist 返回被撞中砖块的下标，没撞到时是 -1。', '在 hit != -1 的分支调用 bricks.pop(hit)，再给分。'],
        cases: [
          sceneCase(['serve', 'hit', 'idle'], { bricks: 1, score: 10, vx: 0, vy: 4, events: 'hit' }),
          sceneCase(['serve', 'hit', 'hit'], { state: 'win', bricks: 0, score: 20, vx: 0, vy: 4, events: 'hit,hit' }),
          sceneCase(['serve', 'idle'], { bricks: 2 }),
        ],
      },
    ],
    practice: { prompt: '先修改砖块排列，试着只打掉边上的一块。再按碰撞点和挡板中心的距离调整 vx，比较击在左侧和右侧时的出球方向。', starter: collisionDemo },
  },
  {
    id: 'P1-U3-L05',
    engine: 'pygame',
    theme: 'pygame',
    title: '积分生命值与音效',
    minutes: 40,
    recap: '上一课移除砖块时加分。今天把命中和漏球分成两种事件，让它们分别改变积分与生命。',
    objectives: ['击砖加 10 分，球落底扣一条生命。', '在球落底后等待发球，生命耗尽时停止更新。', '把命中和漏球连接到各自的音效，缺少素材时仍可运行。'],
    story: '记分牌终于装好了。现在要让玩家看得出自己刚刚打中了砖，还是漏掉了一颗球。',
    concept: '命中和漏球是一次性事件。漏球只有在下一次发球后才可能再次发生。如果运行器提供已授权的 hit.wav 和 miss.wav，feedback 会按事件名播放对应的音效。',
    summary: '对比命中、一次漏球和最后一次漏球。请同伴检查积分、剩余生命、等待发球和失败状态。',
    next: { id: 'P1-U3-L06', title: '打砖块小游戏' },
    demo: { source: scoreDemo, inputs: {} },
    fields: sceneFields,
    gates: [
      {
        title: '分开记分与漏球的反馈',
        prompt: '命中应该加 10 分并产生 hit；漏球只扣一条生命并产生 miss。修好两种反馈，再用混合序列核对。',
        starter: scoreDemo.replace('score += 10', 'score += 1').replace('feedback("hit")', 'feedback("miss")'),
        hints: ['每种事件应该走哪条分支？', '击砖改变 score 并发出 hit，漏球改变 lives 并发出 miss。', '在命中分支用 score += 10 和 feedback("hit")。'],
        cases: [
          sceneCase(['serve', 'hit'], { bricks: 2, score: 10, vx: 0, vy: 4, events: 'hit' }),
          sceneCase(['serve', 'hit', 'miss'], { state: 'ready', bricks: 2, score: 10, lives: 2, events: 'hit,miss' }),
        ],
      },
      {
        title: '每次漏球只减一条命',
        prompt: '漏球后多画两帧，观察错误程序继续扣命。修好后等待空格发球，并让第三次落底进入失败状态。',
        starter: scoreDemo.replace('vx, vy = new_ball()\n                    state = "ready"', 'pass  # TODO: 回到发球台并等待'),
        hints: ['同一个球为什么再次进入落底分支？', '重置球的位置，再把状态切到 ready。', '在 lives 大于 0 的分支重设 vx, vy = new_ball()，随后设 state = "ready"。'],
        cases: [
          sceneCase(['serve', 'miss', 'idle', 'idle'], { state: 'ready', bricks: 3, lives: 2, events: 'miss' }),
          sceneCase([...loseSequence, 'idle', 'idle'], { state: 'lose', bricks: 3, lives: 0, vx: 0, vy: 4, events: 'miss,miss,miss' }),
        ],
      },
    ],
    practice: { prompt: '先让积分牌在命中时换一种颜色。再给连续击砖加一个自己的连击提示，漏球时把连击清零，并分别重放两种场景。', starter: scoreDemo },
  },
  {
    id: 'P1-U3-L06',
    engine: 'pygame',
    theme: 'pygame',
    title: '打砖块小游戏',
    minutes: 45,
    recap: '已经有画面、操作、碰撞、得分和生命。今天把它们组织成可发球、可结束、可再玩的整局游戏。',
    objectives: ['完成等待发球、游戏中、胜利和失败四种状态。', '用最后一块砖和第三次漏球分别触发胜负。', '通过 R 键或舞台上的 Retry 按钮重建一局。'],
    story: '试玩者清完了最后一块砖，也有人一次都没接到球。给两个人都一个清楚的结局和重玩的办法。',
    concept: '只有 play 状态移动球与处理碰撞。重开时一起重建球和砖块，重置得分、生命和状态。',
    summary: '分别演示胜利、失败和重玩。请同伴核对重开后原本的 8 块砖、0 分和 3 条生命都回来了。',
    next: { id: 'P1-U3-PROJECT', title: '打砖块小游戏' },
    demo: { source: gameDemo, inputs: {} },
    fields: sceneFields,
    gates: [
      {
        title: '用胜负状态停止更新',
        prompt: '错误程序打完砖后还在继续。修好后用八次命中进入 win，尝试再漏球。用三次漏球进入 lose 后再按空格。',
        starter: gameDemo.replace('state = "win"', 'state = "play"  # TODO: 已清空砖块'),
        hints: ['胜利的条件能从砖块数量读出。', '当砖块列表为空，后续帧应跳过 play 的更新。', 'if not bricks 的分支用 state = "win"。'],
        cases: [
          sceneCase([...winSequence, 'miss'], { state: 'win', bricks: 0, score: 80, vx: 0, vy: 4, events: Array(8).fill('hit').join(',') }),
          sceneCase([...loseSequence, 'serve', 'hit'], { state: 'lose', bricks: 8, lives: 0, vx: 0, vy: 4, events: 'miss,miss,miss' }),
        ],
      },
      {
        title: '按 R 还原整局',
        prompt: '错误程序重开后仍保留上一局砖块和得分。修好键盘重试，再亲手试舞台上的 Retry。',
        starter: gameDemo.replace('if event.key == pygame.K_r:\n                    bricks, vx, vy, score, lives, state = reset()', 'if event.key == pygame.K_r:\n                    state = "ready"'),
        hints: ['重开后需要恢复哪些变量？', '鼠标重试分支已经调用 reset()，它给出了整局的新状态。', '将 R 键分支也改成 bricks, vx, vy, score, lives, state = reset()。'],
        cases: [
          sceneCase([...winSequence, 'retry'], { state: 'ready', bricks: 8, events: Array(8).fill('hit').join(',') }),
          sceneCase([...loseSequence, 'retry', 'serve'], { bricks: 8, events: 'miss,miss,miss' }),
        ],
      },
    ],
    practice: { prompt: '先画出一套自己的砖阵，用实测记录清空砖块前后的差别。再设计第二套砖阵，试着在获胜后用一个键切换，复查新阵的胜负和重玩。', starter: gameDemo },
  },
  {
    id: 'P1-U3-PROJECT',
    engine: 'pygame',
    theme: 'pygame',
    title: '打砖块小游戏',
    minutes: 60,
    recap: '你已经能从窗口、按键和碰撞构造一局打砖块。现在选择自己的规则，并请同伴试玩。',
    objectives: ['用自己的砖阵、颜色或挡板难度设计一局。', '记录一次正常、一次无操作以及一次边界测试。', '演示作品，解释两个设计决定和一项后续改进。'],
    story: '为信标修理站设计一台小游戏。先画出信标砖阵，再决定玩家如何启动、获胜、失败和重试。',
    concept: '按输入、更新和绘制来拆解作品。先用小砖阵保证可以玩一局，再调整设计并重跑关键场景。',
    summary: '保存作品后重开，让同伴走一遍发球、过关和重试。用一条修改前后的记录说明你修过的问题。',
    next: { id: 'P1-U4-L01', title: '设计游戏菜单' },
    demo: { source: projectDemo, inputs: {} },
    fields: sceneFields,
    gates: [
      {
        title: '先保护发球前的等待状态',
        prompt: '同伴打开作品但没有按键。错误程序直接发球。修好初始状态，再用空操作、空格发球和碰墙三种场景复查。',
        starter: projectDemo.replace('return bricks, vx, vy, 0, 3, "ready"', 'return bricks, vx, vy, 0, 3, "play"'),
        hints: ['等待发球的状态是 ready。', '只有 KEYDOWN 收到空格时才应从 ready 进入 play。', '让 reset() 返回的最后一项恢复为 "ready"。'],
        cases: [
          sceneCase([], { state: 'ready', bricks: 8 }),
          sceneCase(['idle', 'idle'], { state: 'ready', bricks: 8 }),
          sceneCase(['idle', 'serve', 'wall'], { bricks: 8, vx: 4, vy: 0 }),
        ],
      },
      {
        title: '核对原创砖阵和重开',
        prompt: '样例信标有 8 块砖。先修好单块砖得分过高的问题，再打完并重开。改成自己的砖阵后，写下对应的砖数与满分。',
        starter: projectDemo.replace('score += 10', 'score += 20'),
        hints: ['先只击中第一块砖，看分数增加了多少。', '参考验收中每块砖值 10 分，8 块砖总共 80 分。', '把碰撞分支的 score += 20 改为 score += 10。'],
        cases: [
          sceneCase(['serve', 'hit', 'miss'], { state: 'ready', bricks: 7, score: 10, lives: 2, events: 'hit,miss' }),
          sceneCase(winSequence, { state: 'win', bricks: 0, score: 80, vx: 0, vy: 4, events: Array(8).fill('hit').join(',') }),
          sceneCase([...winSequence, 'retry'], { state: 'ready', bricks: 8, events: Array(8).fill('hit').join(',') }),
        ],
      },
    ],
    practice: { prompt: '先画自己的砖阵并把它写进 LAYOUT。再改挡板宽度或配色，请同伴试玩并记录一次失败与一次重开。展示时说明两处选择，并为第二种难度写一个新验收例子。', starter: projectDemo },
  },
]
