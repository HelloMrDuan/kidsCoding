// G2-U4-L01《游戏规则说明书》真实 Scratch VM + 真实渲染器行为矩阵。
// 在真实浏览器里加载 public/scratch-g2-u4-l01-sandbox.html（真实 scratch-vm + 真实 scratch-render），
// 用 compile.ts 把学生的开局脚本编译成 Scratch 工程送进去逐帧运行，再用 judge.ts 判定。
// 点击由 page.mouse 落在真实画布上，沙箱转发给 VM；本文件不模拟任何积木行为。
import {createServer, type Server} from 'node:http'
import {existsSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import {expect, test, type Page} from '@playwright/test'
import {compileProject} from '../../src/features/lessons/g2-u4-l01/compile'
import {judgeRun, type RunJudgment, type RunTrace} from '../../src/features/lessons/g2-u4-l01/judge'
import {L01_LEVELS, L01_RULE_LINES, type LevelParams} from '../../src/features/lessons/g2-u4-l01/params'
import {programFingerprint, type Program} from '../../src/features/lessons/g2-u4-l01/program'
import {buggyProgram, referenceProgram} from '../../src/features/lessons/g2-u4-l01/reference'

const WEB_ROOT = join(__dirname, '..', '..')
const PUBLIC_DIR = join(WEB_ROOT, 'public')
let server: Server
let origin = ''

test.beforeAll(async () => {
  for (const f of ['scratch-vm.js', 'scratch-storage.min.js', 'scratch-render.js']) {
    expect(existsSync(join(PUBLIC_DIR, 'scratch-vm', f)), `public/scratch-vm/${f} 不存在：先运行 npm run build 或 node scripts/copy-scratch-vm.mjs`).toBe(true)
  }
  server = createServer((req, res) => {
    const url = (req.url ?? '/').split('?')[0]
    if (url === '/host.html') {
      res.setHeader('content-type', 'text/html; charset=utf-8')
      res.end(HOST_HTML)
      return
    }
    if (url === '/scratch-g2-u4-l01-sandbox.html') {
      res.setHeader('content-type', 'text/html; charset=utf-8')
      res.end(readFileSync(join(PUBLIC_DIR, 'scratch-g2-u4-l01-sandbox.html')))
      return
    }
    const vm = /^\/scratch-vm\/(scratch-vm\.js|scratch-storage\.min\.js|scratch-render\.js)$/.exec(url)
    if (vm) {
      res.setHeader('content-type', 'text/javascript; charset=utf-8')
      res.end(readFileSync(join(PUBLIC_DIR, 'scratch-vm', vm[1])))
      return
    }
    res.statusCode = 404
    res.end()
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  origin = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`
})
test.afterAll(async () => { await new Promise(resolve => server.close(resolve)) })

const HOST_HTML = `<!doctype html><meta charset="utf-8"><body style="margin:0">
<iframe id="f" sandbox="allow-scripts" src="/scratch-g2-u4-l01-sandbox.html" style="width:480px;height:360px;border:0"></iframe>
<script>
  const frame = document.getElementById('f');
  const inbox = [];
  const waiters = [];
  window.addEventListener('message', e => {
    if (e.source !== frame.contentWindow) return;
    inbox.push(e.data);
    for (const w of waiters.slice()) if (w.test(e.data)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(e.data); }
  });
  window.waitFor = (test, ms = 60000) => new Promise((resolve, reject) => {
    const hit = inbox.find(test);
    if (hit) return resolve(hit);
    const w = {test, resolve};
    waiters.push(w);
    setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); reject(new Error('timeout')); } }, ms);
  });
  window.post = msg => frame.contentWindow.postMessage(msg, '*');
  window.inboxOf = (kind, id) => inbox.filter(m => m.kind === kind && (id === undefined || m.id === id));
  window.lastFrame = id => { const fs = window.inboxOf('FRAME', id); return fs.length ? fs[fs.length - 1] : null; };
  window.ready = () => new Promise(resolve => {
    const ping = () => post({kind: 'PING'});
    const t = setInterval(ping, 300); ping();
    waitFor(m => m.kind === 'FRAME_READY').then(m => { clearInterval(t); resolve(m); });
  });
</script>`

let nextRunId = 1000
export type RunResult = {trace: RunTrace; judgment: RunJudgment}

async function ready(page: Page) {
  await page.goto(`${origin}/host.html`)
  const hello = await page.evaluate(() => (window as unknown as {ready: () => Promise<{available: boolean; assets: Record<string, string>}>}).ready())
  expect(hello.available, 'VM 或渲染器没有加载：public/scratch-vm/ 不完整').toBe(true)
  expect(Object.keys(hello.assets).sort()).toEqual(['backdrop', 'basket', 'fruit'])
  const attr = await page.locator('#f').getAttribute('sandbox')
  expect(attr).toBe('allow-scripts')
  return hello
}

function runMessage(program: Program, level: LevelParams, id: number, frameMs: number) {
  return {
    kind: 'RUN', id, levelId: level.id, fingerprint: programFingerprint(program), frameMs,
    fruitSpeed: level.fruitSpeed, timeLimitSeconds: level.timeLimitSeconds, winTarget: level.winTarget,
    project: compileProject(program, level),
  }
}

/**
 * 经沙箱运行一次并等待结束。
 * click=true 时，等真实 VM 跑到第 5 帧再在画布上按下并松开鼠标（四句规则之后）。
 * chase=true 时用真实指针追逐水果（篮子跟随指针）。
 */
async function run(page: Page, program: Program, level: LevelParams, opts: {frameMs?: number; chase?: boolean; click?: boolean} = {}): Promise<RunResult> {
  const id = nextRunId++
  const message = runMessage(program, level, id, opts.frameMs ?? 0)
  const donePromise = page.evaluate(async ({message, id}) => {
    const w = window as unknown as {post: (m: unknown) => void; waitFor: (t: (m: {kind: string; id: number}) => boolean) => Promise<{trace: RunTrace; error?: string; kind: string}>}
    w.post(message)
    const done = await w.waitFor(m => (m.kind === 'RUN_DONE' || m.kind === 'ERROR' || m.kind === 'REJECTED') && m.id === id)
    if (done.kind !== 'RUN_DONE') throw new Error(`${done.kind}: ${done.error}`)
    return done.trace
  }, {message, id})
  const box = await page.locator('#f').boundingBox()
  if (!box) throw new Error('iframe 没有尺寸')

  if (opts.click) {
    await page.evaluate(async ({id}) => {
      const w = window as unknown as {waitFor: (t: (m: {kind: string; id: number; frame?: number}) => boolean) => Promise<unknown>}
      await w.waitFor(m => m.kind === 'FRAME' && m.id === id && (m.frame ?? 0) >= 5)
    }, {id})
    // 真实点击必须持续至少一帧：Playwright 的 click() 按下/松开在同一毫秒，
    // VM 逐帧运行时会完全看不到按下状态。这里按下 → 等真实 VM 再跑一帧 → 松开。
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.8)
    await page.mouse.down()
    // 按下事件可能发生在某一帧的 step 之后：先读按下后的最新帧号，再等 VM 在该帧之后完整跑一帧，
    // 保证至少有一次 step 是在 isDown=true 时执行的。
    const downAt = await page.evaluate(rid => (window as unknown as {lastFrame: (i: number) => {frame: number} | null}).lastFrame(rid)?.frame ?? 0, id)
    await page.evaluate(async ({id, downAt}) => {
      const w = window as unknown as {waitFor: (t: (m: {kind: string; id: number; frame?: number}) => boolean) => Promise<unknown>}
      await w.waitFor(m => m.kind === 'FRAME' && m.id === id && (m.frame ?? 0) > downAt)
    }, {id, downAt})
    await page.mouse.up()
  }

  if (opts.chase) {
    let finished = false
    void donePromise.then(() => { finished = true }, () => { finished = true })
    while (!finished) {
      const f = await page.evaluate(rid => (window as unknown as {lastFrame: (i: number) => {fruit: {x: number}} | null}).lastFrame(rid), id)
      if (f) await page.mouse.move(box.x + (f.fruit.x + 240) * (box.width / 480), box.y + box.height * 0.8)
      await page.waitForTimeout(20)
    }
  }

  const trace = await donePromise
  return {trace, judgment: judgeRun(trace, level)}
}

test.describe('G2-U4-L01 VM + 渲染器', () => {
  test('握手：VM 与渲染器可用，三份素材齐全', async ({page}) => {
    await ready(page)
  })

  test('舞台真的被渲染器画出来：画布像素非空且有多种颜色', async ({page}) => {
    await ready(page)
    const id = nextRunId++
    const level = L01_LEVELS.solve
    const started = page.evaluate(async ({message, id}) => {
      const w = window as unknown as {post: (m: unknown) => void; waitFor: (t: (m: {kind: string; id: number}) => boolean) => Promise<unknown>}
      w.post(message)
      return w.waitFor(m => m.kind === 'STARTED' && (m as {id: number}).id === id)
    }, {message: runMessage(referenceProgram(level), level, id, 50), id})
    await started
    const box = await page.locator('#f').boundingBox()
    if (!box) throw new Error('iframe 没有尺寸')
    let colors = 0
    for (let attempt = 0; attempt < 10 && colors <= 5; attempt++) {
      const shot = await page.screenshot({clip: box})
      colors = await page.evaluate(async (b64: string) => {
        const img = new Image()
        await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = `data:image/png;base64,${b64}` })
        const c2 = document.createElement('canvas')
        c2.width = img.width; c2.height = img.height
        const ctx = c2.getContext('2d')!
        ctx.drawImage(img, 0, 0)
        const data = ctx.getImageData(0, 0, img.width, img.height).data
        const seen = new Set<string>()
        for (let i = 0; i < data.length; i += 4 * 499) seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`)
        return seen.size
      }, shot.toString('base64'))
      if (colors <= 5) await page.waitForTimeout(300)
    }
    expect(colors).toBeGreaterThan(5)
    await page.evaluate(rid => (window as unknown as {post: (m: unknown) => void}).post({kind: 'STOP', id: rid}), id)
  })

  test('参考做法 + 真实点击：四句规则先说完，点击后开始，三层全过', async ({page}) => {
    test.setTimeout(180_000)
    await ready(page)
    const level = L01_LEVELS.solve
    const {trace, judgment} = await run(page, referenceProgram(level), level, {frameMs: 4, click: true, chase: true})
    expect(trace.says.map(s => s.text)).toEqual([...L01_RULE_LINES])
    expect(trace.clickFrame).not.toBeNull()
    expect(trace.startSets).toEqual([{frame: trace.clickFrame, value: 1}])
    expect(trace.says.every(s => s.frame < (trace.clickFrame as number))).toBe(true)
    expect(trace.spawns.length).toBeGreaterThan(0)
    expect(trace.spawns.every(s => s.frame >= (trace.clickFrame as number))).toBe(true)
    expect(trace.finalStart).toBe(1)
    expect(judgment.status).toBe('judged')
    if (judgment.status === 'judged') {
      expect(judgment.stage.passed).toBe(true)
      expect(judgment.task.passed).toBe(true)
      expect(judgment.knowledge.passed).toBe(true)
      expect(judgment.passed).toBe(true)
    }
  })

  test('没有点击：游戏一直等，倒计时结束后任务与知识都不通过', async ({page}) => {
    test.setTimeout(180_000)
    await ready(page)
    const level = L01_LEVELS.solve
    const {trace, judgment} = await run(page, referenceProgram(level), level, {frameMs: 0, click: false})
    expect(trace.clickFrame).toBeNull()
    expect(trace.startSets).toEqual([])
    expect(trace.spawns).toEqual([])
    expect(trace.endReason).toBe('timeup')
    expect(judgment.status).toBe('judged')
    if (judgment.status === 'judged') {
      expect(judgment.task.passed).toBe(false)
      expect(judgment.knowledge.passed).toBe(false)
    }
  })

  test('毛病程序：“开始”早于点击，规则还没说完就开局，任务层失败', async ({page}) => {
    test.setTimeout(180_000)
    await ready(page)
    const level = L01_LEVELS.transferFix
    const {trace, judgment} = await run(page, buggyProgram(level), level, {frameMs: 0, click: true})
    expect(trace.startSets[0].frame).toBeLessThan(trace.clickFrame as number)
    expect(judgment.status).toBe('judged')
    if (judgment.status === 'judged') {
      expect(judgment.task.passed).toBe(false)
      expect(judgment.task.line).toContain('点击之前')
    }
  })

  test('同一程序两次运行：规则、出生位置与相对时序一致（带种子可复现）', async ({page}) => {
    test.setTimeout(180_000)
    await ready(page)
    const level = L01_LEVELS.solve
    const a = await run(page, referenceProgram(level), level, {frameMs: 0, click: true})
    const b = await run(page, referenceProgram(level), level, {frameMs: 0, click: true})
    expect(b.trace.says).toEqual(a.trace.says)
    // 两次点击落在不同真实帧，绝对帧号会整体平移；程序本身的可复现性看“相对点击帧的时序 + 随机位置”。
    const relative = (t: typeof a.trace) => t.spawns.map(s => ({x: s.x, at: s.frame - (t.clickFrame ?? 0)}))
    expect(relative(b.trace)).toEqual(relative(a.trace))
  })

  test('运行中停止：RUN_DONE 以 stopped 落地，不判定', async ({page}) => {
    test.setTimeout(120_000)
    await ready(page)
    const level = L01_LEVELS.solve
    const id = nextRunId++
    const donePromise = page.evaluate(async ({message, id}) => {
      const w = window as unknown as {post: (m: unknown) => void; waitFor: (t: (m: {kind: string; id: number}) => boolean) => Promise<{trace: RunTrace; kind: string}>}
      w.post(message)
      const done = await w.waitFor(m => m.kind === 'RUN_DONE' && m.id === id)
      return done.trace
    }, {message: runMessage(referenceProgram(level), level, id, 30), id})
    await page.waitForTimeout(600)
    await page.evaluate(rid => (window as unknown as {post: (m: unknown) => void}).post({kind: 'STOP', id: rid}), id)
    const trace = await donePromise
    expect(trace.endedBy).toBe('stopped')
    expect(judgeRun(trace, level).status).toBe('not-judged')
  })

  test('篡改工程一律拒绝：删规则句 / 改开始值 / 删舞台复位', async ({page}) => {
    await ready(page)
    const level = L01_LEVELS.solve
    const good = compileProject(referenceProgram(level), level)
    const tampered: Array<[string, unknown]> = []
    const noSays = JSON.parse(JSON.stringify(good))
    noSays.targets[2].blocks.ui2.opcode = 'looks_think'
    tampered.push(['改说积木', noSays])
    const badStart = JSON.parse(JSON.stringify(good))
    badStart.targets[2].blocks.ui8.inputs.VALUE = [1, [10, '2']]
    tampered.push(['开始设为 2', badStart])
    const noReset = JSON.parse(JSON.stringify(good))
    delete noReset.targets[0].blocks.cd_sl
    tampered.push(['删舞台复位', noReset])
    for (const [label, project] of tampered) {
      const id = nextRunId++
      const result = await page.evaluate(async ({project, id}) => {
        const w = window as unknown as {post: (m: unknown) => void; waitFor: (t: (m: {kind: string; id: number}) => boolean) => Promise<{kind: string; error?: string}>}
        w.post({kind: 'RUN', id, levelId: 'solve', fingerprint: 'x', frameMs: 0, fruitSpeed: 10, timeLimitSeconds: 20, winTarget: 5, project})
        return w.waitFor(m => (m.kind === 'REJECTED' || m.kind === 'ERROR') && m.id === id)
      }, {project, id})
      expect(result.kind, label).toBe('REJECTED')
    }
  })
})
