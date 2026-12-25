// P1-U4-L06 fixed-source browser diagnostics, not student-code execution.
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
if (!wheel) throw new Error('Set PYGAME_WHEEL to the local pinned wheel')
assert.equal(createHash('sha256').update(readFileSync(wheel)).digest('hex'), '4ce0d35621b6a67bd66db8d3d4f3531774a8cf80edc0faecf76e33762ff71ef1')
const out = process.env.PROBE_RECEIPT_DIR
if (out) mkdirSync(out, { recursive: true })
const { outputText } = ts.transpileModule(readFileSync(new URL('apps/web/src/features/python-lab/p1-u4-lessons.ts', root), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { p1U4Lessons } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const lesson = p1U4Lessons.find(({ id }) => id === 'P1-U4-L06')
assert.ok(lesson)
const html = `<!doctype html><meta charset="utf-8"><canvas id="canvas" width="640" height="360" tabindex="0"></canvas><button id="outside">Outside focus</button><script src="./pyodide.js"></script><script type="module">
window.ready=(async()=>{const python=await loadPyodide({indexURL:'./'});const canvas=document.querySelector('canvas');python.canvas.setCanvas2D(canvas);python._api._skip_unwind_fatal_error=true;await python.loadPackage('pygame-ce');let enabled=false,running=false,clearCount=0;const reset=()=>{if(enabled&&running){python.runPython('import pygame; pygame.event.post(pygame.event.Event(pygame.WINDOWFOCUSLOST))');clearCount++;}};canvas.addEventListener('blur',reset);window.enableBridge=value=>{enabled=value;clearCount=0};window.clearCount=()=>clearCount;window.runCase=async(source,inputs)=>{let out=[];python.setStdout({batched:line=>out.push(line)});const g=python.toPy(inputs);running=true;try{await python.runPythonAsync(source,{globals:g});return out.join('\\n')}finally{running=false;g.destroy()}};return await python.runPythonAsync('import pygame; pygame.version.ver')})();</script>`
const assets = new Map(['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'pyodide-lock.json', 'python_stdlib.zip'].map(name => [name, fileURLToPath(new URL(`apps/web/public/python-create-runtime/${name}`, root))]))
assets.set('pygame_ce-2.4.1-cp312-cp312-pyodide_2024_0_wasm32.whl', wheel)
const server = createServer((req, res) => {
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html'); res.end(html); return }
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
  const page = await browser.newPage({ viewport: { width: 800, height: 480 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.locator('canvas').focus()
  console.log('Chrome', browser.version(), 'pygame', await page.evaluate(() => window.ready))
  const fixed = (source, inputs) => page.evaluate(({ source, inputs }) => window.runCase(source, inputs), { source, inputs })
  let cases = 0
  for (const gate of lesson.gates) {
    let fails = 0
    for (const c of gate.cases) {
      const actual = await fixed(lesson.demo.source, c.inputs)
      assert.equal(actual, c.output)
      console.log('FIXTURE', JSON.stringify(c.inputs), actual)
      cases++
      if (await fixed(gate.starter, c.inputs) !== c.output) fails++
    }
    assert.ok(fails > 0)
    console.log('NEGATIVE fixture starter', gate.title, fails)
  }
  const start = async source => { await page.locator('canvas').focus(); await page.evaluate(source => { window.live = window.runCase(source, {}) }, source); await page.waitForTimeout(150) }
  const stop = async () => { await page.keyboard.press('Escape'); return Promise.race([page.evaluate(() => window.live), new Promise((_, reject) => setTimeout(() => reject(Error('Escape timeout')), 2000))]) }
  const sha = value => createHash('sha256').update(value).digest('hex')
  const view = async name => {
    const png = await page.locator('canvas').screenshot()
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    assert.equal(info.width, 640); assert.equal(info.height, 360); assert.equal(info.channels, 3)
    let shipSum = 0, shipCount = 0, enemyCount = 0, enemyY = 0
    for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels
      if (data[i] === 92 && data[i + 1] === 211 && data[i + 2] === 255) { shipSum += x; shipCount++ }
      if (data[i] === 245 && data[i + 1] === 135 && data[i + 2] === 155) { enemyY += y; enemyCount++ }
    }
    assert.ok(shipCount > 0)
    const hash = async (top, height) => sha(await sharp(png).extract({ left: 0, top, width: 640, height }).removeAlpha().raw().toBuffer())
    const rec = { x: Math.round(shipSum / shipCount), enemyPixels: enemyCount, enemyY: enemyCount ? Math.round(enemyY / enemyCount) : null, header: await hash(0, 38), counters: await hash(90, 33), screen: sha(data) }
    if (out && name) writeFileSync(resolve(out, `${name}.png`), png)
    if (name) console.log('VIEW', name, JSON.stringify(rec))
    return rec
  }
  const waitEnemy = async () => {
    for (let i = 0; i < 40; i++) { const rec = await view(); if (rec.enemyPixels > 50) return; await page.waitForTimeout(60) }
    throw Error('No enemy rendered in fixed live loop')
  }
  await start(lesson.demo.source)
  const menu = await view('menu')
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(250); await page.keyboard.up('ArrowRight'); await page.waitForTimeout(100)
  const idle = await view('menu-inert'); assert.equal(idle.screen, menu.screen); assert.equal(idle.x, 320)
  await page.keyboard.press('Enter'); await page.waitForTimeout(150)
  const playing = await view('playing'); assert.notEqual(playing.header, menu.header)
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(150); const held1 = await view('held-right-1'); await page.waitForTimeout(170); const held2 = await view('held-right-2')
  assert.ok(held1.x > playing.x); assert.ok(held2.x > held1.x)
  await page.keyboard.up('ArrowRight'); await page.waitForTimeout(100); const released1 = await view('release-1'); await page.waitForTimeout(150); const released2 = await view('release-2'); assert.equal(released1.x, released2.x)
  await waitEnemy(); await page.keyboard.press('p'); await page.waitForTimeout(100)
  const paused1 = await view('paused-1'); assert.ok(paused1.enemyPixels > 0); assert.notEqual(paused1.header, playing.header)
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(300); const paused2 = await view('paused-2'); await page.keyboard.up('ArrowLeft'); assert.equal(paused2.screen, paused1.screen)
  await page.keyboard.press('p'); await page.waitForTimeout(250); const resumed = await view('resumed'); assert.notEqual(resumed.screen, paused1.screen); assert.ok(resumed.enemyY !== paused1.enemyY || resumed.enemyPixels !== paused1.enemyPixels)
  await page.keyboard.press('s'); await page.waitForTimeout(80); const saved = await view('saved-in-session');
  await page.keyboard.press('r'); await page.waitForTimeout(150); const retry = await view('retry-menu'); assert.equal(retry.x, 320); assert.equal(retry.enemyPixels, 0); assert.equal(retry.header, menu.header); assert.notEqual(retry.counters, menu.counters)
  await page.keyboard.press('l'); await page.waitForTimeout(150); const restored = await view('restored-session-snapshot'); assert.equal(restored.x, 320); assert.equal(restored.enemyPixels, 0); assert.notEqual(restored.header, retry.header); assert.notEqual(restored.screen, retry.screen) // saved score survives retry; note and exact state are checked in the screenshot
  await stop()
  // A fresh live run tests element-level focus, independently of the normal keys.
  await start(lesson.demo.source)
  await page.keyboard.press('Enter'); await page.waitForTimeout(80)
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(120)
  await page.locator('#outside').focus(); await page.waitForTimeout(120)
  const focus1 = await view('outside-focus-held-1'); await page.waitForTimeout(120)
  const focus2 = await view('outside-focus-held-2'); assert.equal(await page.evaluate(() => document.activeElement.id), 'outside')
  console.log('ELEMENT FOCUS measured', focus1.x, focus2.x, focus2.x > focus1.x ? 'STALE HELD MOVEMENT' : 'STATIONARY')
  await page.keyboard.up('ArrowRight'); await page.locator('canvas').focus(); await page.waitForTimeout(100)
  const focusReturn1 = await view('outside-focus-released-1'); await page.waitForTimeout(100)
  const focusReturn2 = await view('outside-focus-released-2'); assert.equal(focusReturn1.x, focusReturn2.x)
  await stop()
  // This is a separate fixed diagnostic variation: simply posting a window focus-lost
  // event is sufficient for L03's held set, but not for L06's actual SDL key polling.
  // Keep get_pressed in the candidate, and allow direction only after a fresh keydown.
  const guarded = lesson.demo.source
    .replace('    game = Game()\n    time =', '    game = Game()\n    allowed_directions = set()\n    time =')
    .replace('            if event.type == pygame.KEYDOWN:\n                game.key(event.key)\n        keys = pygame.key.get_pressed()\n        game.update(1 / 30, keys[pygame.K_RIGHT] - keys[pygame.K_LEFT])', '            if event.type == pygame.KEYDOWN:\n                game.key(event.key)\n                if event.key in (pygame.K_RIGHT, pygame.K_LEFT) and not getattr(event, "repeat", False):\n                    allowed_directions.add(event.key)\n            elif event.type == pygame.KEYUP:\n                allowed_directions.discard(event.key)\n            elif event.type == pygame.WINDOWFOCUSLOST:\n                allowed_directions.clear()\n        keys = pygame.key.get_pressed()\n        direction = int(keys[pygame.K_RIGHT] and pygame.K_RIGHT in allowed_directions) - int(keys[pygame.K_LEFT] and pygame.K_LEFT in allowed_directions)\n        game.update(1 / 30, direction)')
  assert.ok(guarded.includes('allowed_directions.clear()'))
  for (const [prefix, source, candidate] of [['event-only', lesson.demo.source, false], ['guard-1', guarded, true], ['guard-2', guarded, true]]) {
    await page.evaluate(() => window.enableBridge(true))
    await start(source); await page.keyboard.press('Enter'); await page.waitForTimeout(80)
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(120)
    await page.locator('#outside').focus(); await page.waitForTimeout(120)
    const a = await view(`${prefix}-outside-1`); await page.waitForTimeout(120); const b = await view(`${prefix}-outside-2`)
    const clear = await page.evaluate(() => window.clearCount()); assert.ok(clear > 0)
    await page.locator('canvas').focus(); await page.waitForTimeout(100); const back1 = await view(`${prefix}-refocus-1`); await page.waitForTimeout(90); const back2 = await view(`${prefix}-refocus-2`)
    if (candidate) { assert.equal(a.x, b.x); assert.equal(back1.x, back2.x); assert.equal(b.x, back2.x) }
    else { console.log('EVENT ONLY BRIDGE', a.x, b.x, back1.x, back2.x, 'clear events', clear); assert.ok(b.x > a.x) }
    // Playwright's second down on a still-held key carries browser repeat=true.
    if (candidate) { await page.keyboard.down('ArrowRight'); await page.waitForTimeout(100); const repeat=await view(`${prefix}-repeat-without-release`); console.log('REPEAT MEASURED', prefix, back2.x, repeat.x, repeat.x===back2.x?'STATIONARY':'REACTIVATED'); }
    await page.keyboard.up('ArrowRight'); await page.waitForTimeout(80)
    await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(100); await page.keyboard.up('ArrowLeft'); await page.waitForTimeout(80); const fresh = await view(`${prefix}-fresh-left`); assert.ok(fresh.x < back2.x || !candidate)
    console.log('FOCUS BRIDGE', prefix, 'outside', a.x, b.x, 'refocus with held key', back1.x, back2.x, 'fresh left', fresh.x, 'event count', clear)
    await stop()
  }
  await page.evaluate(() => window.enableBridge(false))
  assert.deepEqual(errors, [])
  console.log('PASS', cases, 'course cases; real held, release stable, pause freeze, resume, retry. Fixed diagnostic key-poll allowlist recovered twice; event-only bridge negative. Session state only.')
} finally { if (browser) await browser.close(); server.close() }
