// P1-U4-L04 trusted fixed course diagnostic; not a student execution service.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { createReadStream, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = new URL('../../../../', import.meta.url)
const require = createRequire(new URL('apps/web/package.json', root))
const ts = require('typescript')
const { chromium } = require('playwright')
const sharp = require('sharp')
const wheel = process.env.PYGAME_WHEEL
if (!wheel) throw new Error('Set PYGAME_WHEEL to the pinned locally downloaded wheel')
assert.equal(createHash('sha256').update(readFileSync(wheel)).digest('hex'), '4ce0d35621b6a67bd66db8d3d4f3531774a8cf80edc0faecf76e33762ff71ef1')
const receipts = process.env.PROBE_RECEIPT_DIR
if (receipts) mkdirSync(receipts, { recursive: true })
const { outputText } = ts.transpileModule(readFileSync(new URL('apps/web/src/features/python-lab/p1-u4-lessons.ts', root), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { p1U4Lessons } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const lesson = p1U4Lessons.find(({ id }) => id === 'P1-U4-L04')
assert.ok(lesson)
const html = `<!doctype html><meta charset="utf-8"><canvas id="canvas" width="640" height="360" tabindex="0"></canvas>
<script src="./pyodide.js"></script><script type="module">
window.ready=(async()=>{const python=await loadPyodide({indexURL:'./'});python.canvas.setCanvas2D(document.querySelector('canvas'));python._api._skip_unwind_fatal_error=true;await python.loadPackage('pygame-ce');window.runCase=async(source,inputs)=>{let out=[];python.setStdout({batched:line=>out.push(line)});const g=python.toPy(inputs);try{await python.runPythonAsync(source,{globals:g});return out.join('\\n')}finally{g.destroy()}};return await python.runPythonAsync('import pygame; pygame.version.ver')})();</script>`
const assets = new Map(['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'pyodide-lock.json', 'python_stdlib.zip'].map(name => [name, fileURLToPath(new URL(`apps/web/public/python-create-runtime/${name}`, root))]))
assets.set('pygame_ce-2.4.1-cp312-cp312-pyodide_2024_0_wasm32.whl', wheel)
const server = createServer((req, res) => {
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); return }
  const name = req.url.slice(1)
  if (!assets.has(name)) { res.writeHead(404); res.end(); return }
  res.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : name.endsWith('.js') ? 'text/javascript' : name.endsWith('.json') ? 'application/json' : 'application/octet-stream')
  createReadStream(assets.get(name)).on('error', () => res.destroy()).pipe(res)
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
let browser
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) })
  const context = await browser.newContext({ viewport: { width: 800, height: 480 } })
  let page = await context.newPage()
  const errors = []
  const url = `http://127.0.0.1:${server.address().port}/`
  const prepare = async () => { page.on('pageerror', e => errors.push(e.message)); await page.goto(url); await page.locator('canvas').focus(); return page.evaluate(() => window.ready) }
  console.log('Chrome', browser.version(), 'pygame', await prepare())
  const fixed = (source, inputs) => page.evaluate(({ source, inputs }) => window.runCase(source, inputs), { source, inputs })
  let count = 0
  for (const gate of lesson.gates) {
    let fails = 0
    for (const c of gate.cases) {
      const actual = await fixed(lesson.demo.source, c.inputs)
      console.log('FIXTURE', JSON.stringify(c.inputs), actual)
      assert.equal(actual, c.output)
      count++
      if (await fixed(gate.starter, c.inputs) !== c.output) fails++
    }
    assert.ok(fails > 0)
    console.log('NEGATIVE starter', gate.title, fails)
  }
  // Additional fixed boundary checks, no change to approved lesson wording.
  for (const [scenario, expected] of [
    ['{"level":1,"score":0,"life":0}', '1 0 0'],
    ['{"level":5,"score":9999,"life":3}', '5 9999 3'],
    ['{"level":3,"score":10000,"life":2}', 'Invalid score'],
    ['{"level":3,"score":-1,"life":2}', 'Invalid score'],
    ['{"level":3,"score":0,"life":-1}', 'Invalid life'],
    ['{"level":3,"score":1.5,"life":2}', 'Invalid score'],
    ['{"level":3,"score":120,"life":2,"name":"extra"}', 'Expected level, score, life'],
    ['[3,120,2]', 'Expected level, score, life'],
  ]) {
    const actual = await fixed(lesson.demo.source, { scenario })
    assert.equal(actual, expected)
    console.log('BOUNDARY', scenario, actual)
  }
  const start = async source => { await page.locator('canvas').focus(); await page.evaluate(source => { window.live = window.runCase(source, {}) }, source); await page.waitForTimeout(140) }
  const stop = async () => { await page.keyboard.press('Escape'); await Promise.race([page.evaluate(() => window.live), new Promise((_, reject) => setTimeout(() => reject(Error('Escape timeout')), 2000))]) }
  const view = async name => {
    await page.waitForTimeout(120)
    const png = await page.locator('canvas').screenshot()
    if (receipts) writeFileSync(resolve(receipts, `${name}.png`), png)
    const meta = await sharp(png).metadata()
    assert.equal(meta.width, 640); assert.equal(meta.height, 360)
    const hash = async top => createHash('sha256').update(await sharp(png).extract({ left: 0, top, width: 640, height: 38 }).removeAlpha().raw().toBuffer()).digest('hex')
    const rec = { state: await hash(10), status: await hash(50) }
    console.log('VIEW', name, JSON.stringify(rec))
    return rec
  }
  const press = async (key, name) => { await page.keyboard.press(key); return view(name) }
  await start(lesson.demo.source)
  const initial = await view('initial')
  const saved = await press('s', 'saved'); assert.equal(saved.state, initial.state); assert.notEqual(saved.status, initial.status)
  const newGame = await press('n', 'new-game'); assert.notEqual(newGame.state, initial.state)
  const invalid = await press('b', 'invalid-preserves-new-game'); assert.equal(invalid.state, newGame.state); assert.notEqual(invalid.status, newGame.status)
  const restored = await press('l', 'restored'); assert.equal(restored.state, initial.state); assert.notEqual(restored.status, invalid.status)
  await stop()
  await start(lesson.demo.source)
  const restart = await view('restart-initial'); assert.equal(restart.state, initial.state)
  const empty = await press('l', 'restart-empty'); assert.equal(empty.state, restart.state); assert.equal(empty.status, invalid.status)
  await stop()
  // A real new page with no saved state, in the same browser context.
  await page.close(); page = await context.newPage(); await prepare(); await start(lesson.demo.source)
  const reopened = await view('reopened-initial'); assert.equal(reopened.state, initial.state)
  const reopenEmpty = await press('l', 'reopened-empty'); assert.equal(reopenEmpty.state, initial.state); assert.equal(reopenEmpty.status, invalid.status)
  await stop()
  const broken = lesson.demo.source.replace('except ValueError as error:\n                    status = str(error)', 'except ValueError as error:\n                    level, score, life = 1, 0, 0\n                    status = str(error)')
  assert.notEqual(broken, lesson.demo.source)
  await start(broken)
  const before = await press('n', 'before-mutation')
  const mutated = await press('b', 'mutation-changed-state'); assert.notEqual(mutated.state, before.state)
  await stop()
  await start(lesson.demo.source)
  const beforeRecovery = await press('n', 'before-recovery')
  const recovery = await press('b', 'recovery-preserves-state'); assert.equal(recovery.state, beforeRecovery.state)
  await stop()
  assert.deepEqual(errors, [])
  console.log('PASS', count, 'course cases; 8 additional bounds; both starter negatives; real S/N/B/L, same-program restart, new-page reopen, mutation and recovery. Session state only.')
} finally { if (browser) await browser.close(); server.close() }
