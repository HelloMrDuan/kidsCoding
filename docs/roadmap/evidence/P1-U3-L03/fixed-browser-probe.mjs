// P1-U3-L03 diagnostic evidence ONLY. Not a classroom or student-code runner.
// Run from a trusted checkout; browser and Pygame wheel must be locally available.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { createReadStream, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'

const root = new URL('../../../../', import.meta.url)
const require = createRequire(new URL('apps/web/package.json', root))
const ts = require('typescript')
const { chromium } = require('playwright')
const sharp = require('sharp')
const wheel = process.env.PYGAME_WHEEL
const wheelName = 'pygame_ce-2.4.1-cp312-cp312-pyodide_2024_0_wasm32.whl'
if (!wheel) throw new Error('Set PYGAME_WHEEL to the locally downloaded pinned wheel')
assert.equal(createHash('sha256').update(readFileSync(wheel)).digest('hex'), '4ce0d35621b6a67bd66db8d3d4f3531774a8cf80edc0faecf76e33762ff71ef1')
const { outputText } = ts.transpileModule(readFileSync(new URL('apps/web/src/features/python-lab/p1-u3-lessons.ts', root), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { p1U3Lessons } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const lesson = p1U3Lessons.find(({ id }) => id === 'P1-U3-L03')
assert.ok(lesson)

// The trusted standalone diagnostic uses the existing fixed-program SDL path.
// A direct Python event call is *not* a proposed security architecture: the
// future isolated runner needs its own trusted focus/input message transport.
const html = `<!doctype html><meta charset="utf-8"><canvas id="canvas" width="640" height="360" tabindex="0"></canvas><button id="outside">Outside focus</button>
<script src="./pyodide.js"></script><script type="module">
window.ready=(async()=>{
 const python=await loadPyodide({indexURL:'./'});const canvas=document.querySelector('canvas');
 python.canvas.setCanvas2D(canvas);python._api._skip_unwind_fatal_error=true;await python.loadPackage('pygame-ce');
 let clearCount=0;let enabled=false;let running=false;
 const reset=()=>{if(enabled&&running){python.runPython('import pygame; pygame.event.post(pygame.event.Event(pygame.WINDOWFOCUSLOST))');clearCount++;}};
 canvas.addEventListener('blur',reset);window.addEventListener('blur',reset);document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
 window.enableBridge=value=>{enabled=value;clearCount=0;};window.clearCount=()=>clearCount;
 window.runCase=async(source,inputs)=>{let out=[];python.setStdout({batched:line=>out.push(line)});const globals=python.toPy(inputs);running=true;try{await python.runPythonAsync(source,{globals});return out.join('\\n')}finally{running=false;globals.destroy()}};
 return await python.runPythonAsync('import pygame; pygame.version.ver');
})();</script>`
const allowed = new Map(['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'pyodide-lock.json', 'python_stdlib.zip'].map(name => [name, fileURLToPath(new URL(`apps/web/public/python-create-runtime/${name}`, root))]))
allowed.set(wheelName, wheel)
const server = createServer((req, res) => {
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); return }
  const name = req.url.slice(1)
  if (!allowed.has(name)) { res.writeHead(404); res.end(); return }
  res.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : name.endsWith('.js') ? 'text/javascript' : name.endsWith('.json') ? 'application/json' : 'application/octet-stream')
  createReadStream(allowed.get(name)).on('error', () => res.destroy()).pipe(res)
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
let browser
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) })
  const page = await browser.newPage()
  const pageErrors = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.locator('canvas').focus()
  const version = await page.evaluate(() => window.ready)
  console.log('Chrome', browser.version(), 'Pygame', version)
  assert.equal(version, '2.4.1')
  const run = (source, inputs) => page.evaluate(({ source, inputs }) => window.runCase(source, inputs), { source, inputs })
  let count = 0
  for (const gate of lesson.gates) {
    let failures = 0
    for (const c of gate.cases) {
      assert.equal(await run(lesson.demo.source, c.inputs), c.output)
      count++
      if (await run(gate.starter, c.inputs) !== c.output) failures++
    }
    assert.ok(failures > 0)
    console.log('NEGATIVE starter', gate.title, failures)
  }
  const focusCases = lesson.gates[0].cases.filter(c => c.inputs.keys.includes('focus-lost'))
  assert.equal(focusCases.length, 2)
  const broken = lesson.demo.source.replace('held.clear()', 'pass # missing focus reset')
  assert.notEqual(broken, lesson.demo.source)
  for (const c of focusCases) {
    const actual = await run(broken, c.inputs)
    assert.notEqual(actual, c.output)
    console.log('NEGATIVE missing reset', actual)
    assert.equal(await run(lesson.demo.source, c.inputs), c.output)
    console.log('RECOVERY', c.output)
  }
  console.log('PASS browser fixed fixtures', count)
  const pos = async () => {
    const png = await page.locator('canvas').screenshot()
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    let sum = 0, n = 0
    for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels
      if (data[i] === 81 && data[i + 1] === 208 && data[i + 2] === 186) { sum += x; n++ }
    }
    assert.ok(n > 0, 'No ship pixels rendered')
    return Math.round(sum / n)
  }
  for (const enabled of [false, true, true]) {
    await page.locator('canvas').focus()
    await page.evaluate(({ source, enabled }) => { window.enableBridge(enabled); window.live = window.runCase(source, {}) }, { source: lesson.demo.source, enabled })
    await page.waitForTimeout(150)
    const start = await pos()
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(100)
    const moving = await pos()
    await page.locator('#outside').focus()
    await page.waitForTimeout(100)
    const blurred = await pos()
    await page.waitForTimeout(100)
    const blurred2 = await pos()
    const focus = await page.evaluate(() => document.activeElement.id)
    const clear = await page.evaluate(() => window.clearCount())
    await page.keyboard.up('ArrowRight')
    await page.locator('canvas').focus()
    await page.waitForTimeout(100)
    const returned = await pos()
    await page.waitForTimeout(90)
    const returned2 = await pos()
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(90)
    await page.keyboard.up('ArrowLeft')
    await page.waitForTimeout(60)
    const fresh = await pos()
    await page.keyboard.press('Escape')
    const stopped = await Promise.race([page.evaluate(() => window.live), new Promise((_, reject) => setTimeout(() => reject(Error('Escape did not finish')), 2000))])
    console.log(JSON.stringify({ enabled, start, moving, focus, blurred, blurred2, clear, returned, returned2, fresh, stopped }))
    assert.ok(moving > start)
    assert.equal(focus, 'outside')
    if (enabled) { assert.equal(blurred, blurred2); assert.ok(clear > 0); assert.equal(returned, returned2); assert.ok(fresh < returned2) }
    else { assert.ok(blurred2 > blurred, 'The negative case should reveal stale held-key motion') }
  }
  assert.deepEqual(pageErrors, [])
  console.log('PASS: element-focus negative; explicit focus reset and fresh-key recovery twice. Fixed probe only; not isolated execution.')
} finally {
  if (browser) await browser.close()
  server.close()
}
