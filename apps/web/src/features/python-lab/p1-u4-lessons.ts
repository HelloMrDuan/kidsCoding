import type { PythonUnitLesson, UnitCase } from './p0-u2-unit-model'

export const P1_U4_PROJECT_ID = 'P1-U4-PROJECT'

export type P1U4Lesson = Omit<PythonUnitLesson, 'theme'> & {
  engine: 'pygame'
  theme: 'pygame'
}

const windowSetup = `import asyncio
import pygame

pygame.display.init()
pygame.font.init()
screen = pygame.display.set_mode((640, 360))
font = pygame.font.Font(None, 28)

def label(text, y):
    screen.blit(font.render(text, True, (225, 240, 255)), (18, y))

def closing(event):
    return event.type == pygame.QUIT or (
        event.type == pygame.KEYDOWN and event.key == pygame.K_ESCAPE)
`

// The fixture is optional. The classroom starts the interactive path with no inputs.
function source(body: string, check?: string) {
  const run = check
    ? `scenario = globals().pop("scenario", "live")\n    if scenario == "live":\n        await play()\n    else:\n        ${check}`
    : 'await play()'
  return `${windowSetup}\n${body}\n\ntry:\n    ${run}\nfinally:\n    pygame.quit()`
}

const menuBody = `def handle_key(state, shots, key):
    if state == "menu" and key == pygame.K_RETURN:
        state = "playing"
    elif state == "playing" and key == pygame.K_SPACE:
        shots += 1
    elif state == "playing" and key == pygame.K_e:
        state = "game_over"
    elif state == "game_over" and key == pygame.K_r:
        state, shots = "menu", 0
    return state, shots

async def play():
    state, shots = "menu", 0
    titles = {"menu": "MENU: Enter to start", "playing": "PLAYING: Space / E to end",
              "game_over": "GAME OVER: R to retry"}
    for frame in range(1800):
        for event in pygame.event.get():
            if closing(event):
                return
            if event.type == pygame.KEYDOWN:
                state, shots = handle_key(state, shots, event.key)
        screen.fill((13, 23, 47))
        label(titles[state], 22)
        label(f"Shots: {shots}", 54)
        if state == "playing":
            pygame.draw.circle(screen, (110, 210, 255), (320, 180), 36)
        pygame.display.flip()
        await asyncio.sleep(1 / 30)

def check_keys(scenario):
    keys = {"menu": [pygame.K_SPACE],
            "playing": [pygame.K_RETURN, pygame.K_SPACE],
            "over": [pygame.K_RETURN, pygame.K_SPACE, pygame.K_e, pygame.K_SPACE],
            "retry": [pygame.K_RETURN, pygame.K_SPACE, pygame.K_e, pygame.K_r]}
    state, shots = "menu", 0
    pygame.event.clear()
    for key in keys[scenario]:
        pygame.event.post(pygame.event.Event(pygame.KEYDOWN, key=key))
    for event in pygame.event.get(pygame.KEYDOWN):
        state, shots = handle_key(state, shots, event.key)
    print(state, shots)`
const menu = source(menuBody, 'check_keys(scenario)')

const shipDrawing = `def make_ship():
    ship = pygame.Surface((64, 64), pygame.SRCALPHA)
    pygame.draw.polygon(ship, (92, 211, 255), [(32, 3), (5, 55), (32, 45), (59, 55)])
    pygame.draw.circle(ship, (255, 230, 115), (32, 31), 8)
    pygame.draw.rect(ship, (247, 161, 97), (28, 47, 8, 8))
    return ship`

const ship = source(`${shipDrawing}

async def play():
    ship = make_ship()
    x = 288
    for frame in range(900):
        for event in pygame.event.get():
            if closing(event):
                return
            if event.type == pygame.KEYDOWN and event.key == pygame.K_LEFT:
                x = max(0, x - 16)
            if event.type == pygame.KEYDOWN and event.key == pygame.K_RIGHT:
                x = min(576, x + 16)
        screen.fill((13, 23, 47))
        pygame.draw.line(screen, (58, 92, 135), (0, 180), (640, 180), 4)
        screen.blit(ship, (x, 148))
        label("Original ship | Left / Right", 20)
        label(f"Corner alpha: {ship.get_at((0, 0)).a}", 48)
        pygame.display.flip()
        await asyncio.sleep(1 / 30)

def check_pixels(scenario):
    ship = make_ship()
    screen.fill((13, 23, 47))
    screen.blit(ship, (0, 0))
    if scenario == "surface":
        print(ship.get_at((0, 0)).a, ship.get_at((32, 31)).a)
    else:
        print(tuple(screen.get_at((0, 0)))[:3], tuple(screen.get_at((32, 31)))[:3])`, 'check_pixels(scenario)')

const difficulty = `ENEMY_LIMIT = 5

def difficulty(level):
    level = max(1, min(5, level))
    return (11 - level) / 10, 80 + 20 * level

def spawn(enemies, lane):
    if len(enemies) < ENEMY_LIMIT:
        enemies.append([60 + 105 * (lane % 6), -16])

def move_enemies(enemies, speed, dt):
    for enemy in enemies:
        enemy[1] += speed * dt
    enemies[:] = [enemy for enemy in enemies if enemy[1] < 360]`

const enemy = source(`${difficulty}

async def play():
    enemies = []
    level, lane, elapsed = 1, 0, 0
    previous = asyncio.get_running_loop().time()
    for frame in range(1800):
        for event in pygame.event.get():
            if closing(event):
                return
            if event.type == pygame.KEYDOWN and event.key in (pygame.K_1, pygame.K_3, pygame.K_5):
                level = event.key - pygame.K_0
        now = asyncio.get_running_loop().time()
        dt = min(0.1, now - previous)
        previous = now
        interval, speed = difficulty(level)
        elapsed += dt
        if elapsed >= interval:
            spawn(enemies, lane)
            lane += 1
            elapsed = 0
        move_enemies(enemies, speed, dt)
        screen.fill((13, 23, 47))
        label(f"Level {level} | {interval:.1f}s | {speed}px/s", 20)
        label(f"Enemies {len(enemies)}/{ENEMY_LIMIT} | Keys 1, 3, 5", 48)
        for x, y in enemies:
            pygame.draw.rect(screen, (245, 135, 155), (int(x), int(y), 24, 16))
        pygame.display.flip()
        await asyncio.sleep(1 / 30)

def check_difficulty(scenario):
    if scenario in ("1", "3", "5", "99"):
        interval, speed = difficulty(int(scenario))
        print(f"{interval:.1f} {speed}")
    else:
        enemies = []
        for lane in range(20):
            spawn(enemies, lane)
        before = len(enemies)
        move_enemies(enemies, 180, 3)
        print(before, len(enemies))`, 'check_difficulty(scenario)')

const saveLogic = `def save_game(level, score, life):
    return json.dumps({"level": level, "score": score, "life": life})

def restore_game(text):
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        raise ValueError("Invalid JSON") from None
    limits = {"level": (1, 5), "score": (0, 9999), "life": (0, 3)}
    if not isinstance(data, dict) or data.keys() != limits.keys():
        raise ValueError("Expected level, score, life")
    for key, (low, high) in limits.items():
        if type(data[key]) is not int or not low <= data[key] <= high:
            raise ValueError(f"Invalid {key}")
    return data["level"], data["score"], data["life"]`

const save = source(`import json

${saveLogic}

async def play():
    level, score, life = 3, 120, 2
    saved = ""
    status = "S save / N new game / L load / B try invalid JSON"
    for frame in range(1800):
        for event in pygame.event.get():
            if closing(event):
                return
            if event.type != pygame.KEYDOWN:
                continue
            if event.key == pygame.K_s:
                saved = save_game(level, score, life)
                status = saved
            elif event.key == pygame.K_n:
                level, score, life = 1, 0, 3
                status = "New game"
            elif event.key in (pygame.K_l, pygame.K_b):
                try:
                    text = saved if event.key == pygame.K_l else "{broken"
                    level, score, life = restore_game(text)
                    status = "Restored"
                except ValueError as error:
                    status = str(error)
        screen.fill((13, 23, 47))
        label(f"Level {level} | Score {score} | Life {life}", 20)
        label(status, 60)
        pygame.display.flip()
        await asyncio.sleep(1 / 30)

def check_save(scenario):
    if scenario == "save":
        print(save_game(3, 120, 2))
        return
    text = save_game(3, 120, 2) if scenario == "roundtrip" else scenario
    try:
        print(*restore_game(text))
    except ValueError as error:
        print(error)`, 'check_save(scenario)')

const eventLogic = `KINDS = ("start", "hit", "retry", "win")

def record(events, kind):
    if kind in KINDS:
        events.append(kind)

def count_events(events):
    return " | ".join(f"{kind} {events.count(kind)}" for kind in KINDS)`

const events = source(`${eventLogic}

async def play():
    events = []
    keys = {pygame.K_1: "start", pygame.K_2: "hit", pygame.K_3: "retry", pygame.K_4: "win"}
    for frame in range(1800):
        for event in pygame.event.get():
            if closing(event):
                return
            if event.type == pygame.KEYDOWN:
                if event.key == pygame.K_c:
                    events.clear()
                elif event.key in keys:
                    record(events, keys[event.key])
        screen.fill((13, 23, 47))
        label("1 start / 2 hit / 3 retry / 4 win / C clear", 20)
        label(count_events(events), 64)
        pygame.display.flip()
        await asyncio.sleep(1 / 30)

def check_events(scenario):
    events = []
    for kind in scenario.split(","):
        if kind == "clear":
            events.clear()
        else:
            record(events, kind)
    print(count_events(events))`, 'check_events(scenario)')

const gameBody = `import json

${saveLogic}

class Game:
    def __init__(self):
        self.counts = dict.fromkeys(("start", "hit", "retry", "win"), 0)
        self.saved = ""
        self.reset()

    def reset(self):
        self.state, self.outcome, self.note = "menu", "-", ""
        self.level, self.score, self.life = 1, 0, 3
        self.x, self.timer = 320, 0.0
        self.enemies = []

    def key(self, key):
        if key == pygame.K_r:
            self.reset()
            self.counts["retry"] += 1
        elif key == pygame.K_RETURN and self.state == "menu":
            self.state = "playing"
            self.counts["start"] += 1
        elif key == pygame.K_p and self.state in ("playing", "paused"):
            self.state = "playing" if self.state == "paused" else "paused"
        elif key == pygame.K_s:
            self.saved = save_game(self.level, self.score, self.life)
            self.note = "Saved in this session"
        elif key == pygame.K_l and self.saved:
            saved = restore_game(self.saved)
            self.reset()
            self.level, self.score, self.life = saved
            self.note = "Restored"
        elif key == pygame.K_c:
            self.counts = dict.fromkeys(self.counts, 0)

    def update(self, dt, direction):
        if self.state != "playing":
            return
        self.x = max(22, min(618, self.x + direction * 240 * dt))
        self.timer += dt
        if self.timer >= (11 - self.level) / 10 and len(self.enemies) < 5:
            self.timer = 0
            self.enemies.append([70 + 85 * (self.score % 6), 0])
            self.score += 1
            self.level = min(5, max(self.level, 1 + self.score // 4))
        for enemy in self.enemies[:]:
            enemy[1] += (80 + 20 * self.level) * dt
            x, y = enemy
            if abs(x - self.x) < 24 and 290 <= y < 334:
                self.enemies.remove(enemy)
                self.life = max(0, self.life - 1)
                self.counts["hit"] += 1
            elif y >= 360:
                self.enemies.remove(enemy)
        if self.life == 0:
            self.state, self.outcome = "game_over", "LOSE"
        elif self.score >= 20:
            self.state, self.outcome = "game_over", "WIN"
            self.counts["win"] += 1

async def play():
    game = Game()
    time = asyncio.get_running_loop().time
    end = time() + 60
    while time() < end:
        for event in pygame.event.get():
            if closing(event):
                return
            if event.type == pygame.KEYDOWN:
                game.key(event.key)
        keys = pygame.key.get_pressed()
        game.update(1 / 30, keys[pygame.K_RIGHT] - keys[pygame.K_LEFT])
        screen.fill((13, 23, 47))
        label(f"{game.state} {game.outcome} | Level {game.level} Score {game.score} Life {game.life}", 14)
        label("Enter start | Arrows dodge | P pause | R retry", 40)
        label("S save | L load | C clear counts | Esc end", 66)
        label(str(game.counts), 92)
        label(game.note, 118)
        x = int(game.x)
        pygame.draw.polygon(screen, (92, 211, 255), [(x, 290), (x-22, 334), (x+22, 334)])
        for x, y in game.enemies:
            pygame.draw.circle(screen, (245, 135, 155), (x, int(y)), 10)
        pygame.display.flip()
        await asyncio.sleep(1 / 30)
    print("60-second session complete")`

const game = source(`${gameBody}

def check_game(scenario):
    g = Game()
    if scenario != "empty":
        g.key(pygame.K_RETURN)
    if scenario == "paused":
        g.key(pygame.K_p)
    if scenario in ("retry", "lose"):
        g.enemies.append([320, 300])
        g.life = 1
    if scenario == "retry":
        g.key(pygame.K_r)
    if scenario == "win":
        g.score = 20
    g.update(0.1, 0)
    print(g.state, g.outcome, g.life, len(g.enemies), int(g.timer * 10))`, 'check_game(scenario)')
const gamePractice = source(gameBody)

const cases = (...examples: [string, string][]): UnitCase[] =>
  examples.map(([scenario, output]) => ({ inputs: { scenario }, output }))

function lesson(data: Omit<P1U4Lesson, 'engine' | 'theme' | 'fields'>): P1U4Lesson {
  return { ...data, engine: 'pygame', theme: 'pygame', fields: [] }
}

export const p1U4Lessons: readonly P1U4Lesson[] = [
  lesson({
    id: 'P1-U4-L01', title: '设计游戏菜单', minutes: 25,
    recap: '打砖块已经能处理键盘输入，现在给游戏加上开始和结束界面。',
    objectives: ['画出 menu、playing、game_over 的转移图', '让同一个按键只在合适的状态生效'],
    story: '星港的训练飞船需要先发出起飞信号，进入演练后才能开火。',
    concept: '把按键处理和画面绘制分开，按当前游戏状态决定能执行的动作。',
    summary: '动作既取决于按键，也取决于当前状态。',
    next: { id: 'P1-U4-L02', title: '载入原创角色资源' },
    demo: { source: menu, inputs: {} },
    gates: [
      { title: '主菜单误开火', prompt: '先在菜单按空格，观察 Shots 增长。修复后再验证 Enter 后可以开火。', starter: menu.replace('state == "playing" and key == pygame.K_SPACE', 'key == pygame.K_SPACE'), hints: ['关注开火条件。', '状态与按键都要匹配。', '让空格分支只在 playing 时运行。'], cases: cases(['menu', 'menu 0'], ['playing', 'playing 1']) },
      { title: '限制重试时机', prompt: '先进入演练、开火并按 E 结束。恢复 R 回菜单时的初始计数。', starter: menu.replace('state, shots = "menu", 0\n    return', 'state = "menu"\n    return'), hints: ['重试后的画面正确，计数呢？', '转移状态时也要清理这一局的数据。', '重试分支同时设置 state 和 shots。'], cases: cases(['over', 'game_over 1'], ['retry', 'menu 0']) },
    ],
    practice: { prompt: '独立设计操作说明。让菜单、演练、结束分别显示各自可用的键，再换一种主菜单装饰。', starter: menu },
  }),
  lesson({
    id: 'P1-U4-L02', title: '载入原创角色资源', minutes: 25,
    recap: '上一课按状态绘制画面，这次把飞船绘制成可重复摆放的独立素材。',
    objectives: ['在带透明通道的画布上绘制三色飞船', '用 blit 摆放飞船并验证透明边界'],
    story: '星际探险家要为训练飞船制作自己的标志和推进器。',
    concept: '用原创几何形状生成 Surface，再用 blit 绘制到屏幕。',
    summary: '透明边角会露出星空，飞船上的不透明像素会盖住背景。',
    next: { id: 'P1-U4-L03', title: '敌人生成与难度' },
    demo: { source: ship, inputs: {} },
    gates: [
      { title: '修复不透明边角', prompt: '运行错误版本，留意背景线穿过飞船画布时的变化。恢复透明通道。', starter: ship.replace('((64, 64), pygame.SRCALPHA)', '((64, 64))'), hints: ['检查角落像素。', 'alpha 为 0 的像素会露出背景。', '构造 Surface 时传入 pygame.SRCALPHA。'], cases: cases(['surface', '0 255']) },
      { title: '把原创占位绘到窗口', prompt: '假设原素材暂时不可用。用程序生成的飞船作为可见占位，并将它画到背景上。', starter: ship.replace('screen.blit(ship, (x, 148))', '# 在这里把飞船绘到舞台').replace('screen.blit(ship, (0, 0))', '# 测试画布也要绘制飞船'), hints: ['已有一张飞船 Surface。', '绘制目标是 screen。', '演示和像素检查都调用 screen.blit。'], cases: cases(['blit', '(13, 23, 47) (255, 230, 115)']) },
    ],
    practice: { prompt: '独立改造三色飞船，再加一种推进器形状，用空格切换。核对角落依然透明。', starter: ship },
  }),
  lesson({
    id: 'P1-U4-L03', title: '敌人生成与难度', minutes: 30,
    recap: '飞船已能在屏幕上移动。用同一套更新规则管理一列来袭目标。',
    objectives: ['用 level 调整生成间隔和移动速度', '限制活动敌人数并回收出界对象'],
    story: '训练区逐级加难，但同一个画面只能容纳有限的来袭目标。',
    concept: '生成频率、速度与数量上限是三项独立的规则。',
    summary: '提高难度时同时检查速度、间隔和活动数量。',
    next: { id: 'P1-U4-L04', title: '关卡保存与恢复' },
    demo: { source: enemy, inputs: {} },
    gates: [
      { title: '调整两项难度参数', prompt: '比较 1、3、5 级。修复固定速度，保证超范围关卡最多按 5 级计算。', starter: enemy.replace('80 + 20 * level', '100'), hints: ['屏幕显示速度。', '级别先限制在 1 到 5。', '速度用 80 + 20 * level。'], cases: cases(['1', '1.0 100'], ['3', '0.8 140'], ['99', '0.6 180']) },
      { title: '给对象数量上限', prompt: '连续请求生成 20 次，观察无上限的列表。修复后验证对象越过屏幕底部会被回收。', starter: enemy.replace('if len(enemies) < ENEMY_LIMIT:', 'if True:'), hints: ['从 spawn 找生成入口。', '满 5 个时跳过这次生成。', '用 len(enemies) < ENEMY_LIMIT 守住入口。'], cases: cases(['limit', '5 0']) },
    ],
    practice: { prompt: '独立设计大小两种敌人，并增加 2 级快捷键。运行三个级别比较速度，确认敌人数仍受同一个上限控制。', starter: enemy },
  }),
  lesson({
    id: 'P1-U4-L04', title: '关卡保存与恢复', minutes: 30,
    recap: '等级已有可调范围，这次将等级、分数、生命转成可以检验的存档。',
    objectives: ['用 JSON 保存并恢复三项游戏状态', '对非法 JSON 和越界数值显示错误'],
    story: '飞船换班时，把当前关卡和战况交给下一位试飞员。',
    concept: '存档字段使用白名单。先完整验证，再替换当前状态。',
    summary: '本课的存档只在当前舞台会话中保留，保存范围是关卡、分数和生命。',
    next: { id: 'P1-U4-L05', title: '用户试玩数据' },
    demo: { source: save, inputs: {} },
    gates: [
      { title: '补回生命字段', prompt: '按 S 保存、N 开新局、L 恢复。修复漏存的生命字段，让恢复结果与保存时一致。', starter: save.replace(', "life": life}', '}'), hints: ['比较保存字段和恢复白名单。', '三项都必须出现。', '把 life 写入 save_game 的字典。'], cases: cases(['save', '{"level": 3, "score": 120, "life": 2}'], ['roundtrip', '3 120 2']) },
      { title: '拒绝坏存档', prompt: '先按 B 验证格式报错，再修复范围校验。确认坏数据不会替换当前状态。', starter: save.replace('or not low <= data[key] <= high', ''), hints: ['合法 JSON 也可能含非法分值。', '先检查类型，再检查范围。', '给条件补上 not low <= data[key] <= high。'], cases: cases(['{broken', 'Invalid JSON'], ['{"level": 3, "score": 120}', 'Expected level, score, life'], ['{"level": 6, "score": 120, "life": 2}', 'Invalid level'], ['{"level": 3, "score": 120, "life": true}', 'Invalid life']) },
    ],
    practice: { prompt: '独立增加 D 删除存档。删除后按 L，显示空存档提示，并确认舞台上的三项数值不变。', starter: save },
  }),
  lesson({
    id: 'P1-U4-L05', title: '用户试玩数据', minutes: 25,
    recap: '存档只保留必要的游戏字段。试玩记录也可以只留必要的事件类别。',
    objectives: ['记录 start、hit、retry、win 四类匿名事件', '复现同一组计数并清空记录'],
    story: '试飞员想知道哪段训练容易失误，只需查看撞击和重试的次数。',
    concept: '明确事件白名单，让相同的匿名事件序列得到相同的计数。',
    summary: '试玩统计在舞台会话中计数，记录内容只包含规定的事件类型。',
    next: { id: 'P1-U4-L06', title: '发布迷你太空游戏' },
    demo: { source: events, inputs: {} },
    gates: [
      { title: '只收匿名类型', prompt: '错误版本把每次输入都数作 hit。修复映射，白名单以外的合成测试标签应被跳过。', starter: events.replace('if kind in KINDS:\n        events.append(kind)', 'events.append("hit")'), hints: ['同一种输入应该保留同一种事件名。', '未知标签不应追加。', '用 if kind in KINDS，再追加 kind。'], cases: cases(['start,hit,hit,hit,retry,win', 'start 1 | hit 3 | retry 1 | win 1'], ['unknown,device-id-sample', 'start 0 | hit 0 | retry 0 | win 0']) },
      { title: '清空后重新计数', prompt: '按 1、2、2 后按 C，接着按 3。修复清空入口并重复同一序列。', starter: events.replaceAll('events.clear()', 'pass  # TODO: clear events'), hints: ['看 C 分支。', '计数读取的是 events 列表。', '调用 events.clear()，同时修好测试中的 clear 分支。'], cases: cases(['start,hit,hit,clear,retry', 'start 0 | hit 0 | retry 1 | win 0'], ['clear', 'start 0 | hit 0 | retry 0 | win 0']) },
    ],
    practice: { prompt: '独立写两份匿名试飞序列并分别核对计数。增加一句关于撞击次数的总结，保留 C 清空。', starter: events },
  }),
  lesson({
    id: 'P1-U4-L06', title: '发布迷你太空游戏', minutes: 35,
    recap: '本单元已完成菜单、资源、难度、存档和试玩计数，现在一起测试完整游戏。',
    objectives: ['验证启动、暂停、继续、结束和重试', '在持续 60 秒的异步舞台会话中验证两个结局'],
    story: '训练场即将开放，请在发布演示前做一轮实际试飞。',
    concept: '集中重置一局的数据，每帧让出控制权，暂停时保留画面与事件处理。',
    summary: '修复重试错误以后，用成功、失败和暂停三条路径验证游戏。',
    next: { id: P1_U4_PROJECT_ID, title: '发布迷你太空游戏' },
    demo: { source: game, inputs: {} },
    gates: [
      { title: '暂停时冻结游戏', prompt: '在演练中按 P，观察敌人和分数是否还在变化。修复后重按 P 恢复，直到出现一种结局。', starter: game.replace('if self.state != "playing":', 'if self.state == "menu":'), hints: ['检查 update 的入口。', 'paused 和 game_over 都应停止更新。', '只在 self.state == "playing" 时执行更新。'], cases: cases(['empty', 'menu - 3 0 0'], ['paused', 'paused - 3 0 0']) },
      { title: '重试时清空旧对象', prompt: '等到画面出现敌人后按 R。修复重新开始时仍残留旧对象的错误。', starter: game.replace('if key == pygame.K_r:\n            self.reset()', 'if key == pygame.K_r:\n            self.state = "menu"'), hints: ['只切换标题还会保留旧列表。', '初始化和重试可以共用同一个函数。', '在 R 分支调用 self.reset()。'], cases: cases(['retry', 'menu - 3 0 0'], ['win', 'game_over WIN 3 0 1'], ['lose', 'game_over LOSE 0 0 1']) },
    ],
    practice: { prompt: '独立加入原创标题变化。保持舞台会话满 60 秒，期间分别测试暂停恢复和重试，记录一次 WIN 与一次 LOSE。', starter: gamePractice },
  }),
  lesson({
    id: P1_U4_PROJECT_ID, title: '发布迷你太空游戏', minutes: 45,
    recap: '先画状态流程，再选出你要调整的一条规则，写下一组输入与预期结果。',
    objectives: ['完成一次原创改造与同伴试玩', '展示一次正常、一次空输入与一次边界测试', '解释两项设计决定和一个修复'],
    story: '向同伴开放你的迷你训练场，让他们试飞后用匿名计数帮你改进。',
    concept: '用模块拆分、原创资源和真实试玩证据交付自己的可玩作品。',
    summary: '展示作品、修改前后的验证结果，以及你希望下一版改进的内容。',
    next: { id: 'P2-U1-L01', title: '比较两种找书方法' },
    demo: { source: game, inputs: {} },
    gates: [
      { title: '验证菜单与两种结局', prompt: '运行后先不按键，再按 Enter。修复键盘状态保护，走一条胜利路径和一条失败路径。', starter: game.replace('if self.state != "playing":', 'if self.state == "paused":'), hints: ['空输入时菜单应一直等待。', '时间只能在 playing 累积。', '恢复 update 对 playing 状态的限制。'], cases: cases(['empty', 'menu - 3 0 0'], ['win', 'game_over WIN 3 0 1'], ['lose', 'game_over LOSE 0 0 1']) },
      { title: '复盘并试玩第二局', prompt: '邀请同伴验证 S、L、P、R 和 C。先修复重试残留，再记录至少一项边界行为的前后变化。', starter: game.replace('if key == pygame.K_r:\n            self.reset()', 'if key == pygame.K_r:\n            self.state = "menu"'), hints: ['新一局要重新建立生命、计时和活动对象。', '会话存档和匿名计数有各自的操作键。', 'R 调用 reset 后验证无活动敌人。'], cases: cases(['retry', 'menu - 3 0 0'], ['paused', 'paused - 3 0 0']) },
    ],
    practice: { prompt: '独立改出一种新玩法或结局，保留原创飞船、受控难度、存档与匿名计数。请同伴试用，改一处问题，再展示两个设计决定和一项后续改进。', starter: gamePractice },
  }),
]
