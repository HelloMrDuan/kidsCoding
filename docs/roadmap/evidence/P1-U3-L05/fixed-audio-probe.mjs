// P1-U3-L05 fixed-course diagnostic. Not a student-code runner or product change.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createReadStream, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = new URL('../../../../', import.meta.url)
const require = createRequire(new URL('apps/web/package.json', root))
const ts = require('typescript')
const { chromium } = require('playwright')
const wheel = process.env.PYGAME_WHEEL
const effects = process.env.PYGAME_SFX_DIR
if (!wheel || !effects) throw new Error('Set PYGAME_WHEEL and PYGAME_SFX_DIR to the locally verified assets')
const hashes = new Map([
  [wheel, '4ce0d35621b6a67bd66db8d3d4f3531774a8cf80edc0faecf76e33762ff71ef1'],
  [resolve(effects, 'hit.wav'), '2103ae4fe87591b00423fe46763cfd1ad7b440551a08cbcc706840aefcc3ccfc'],
  [resolve(effects, 'miss.wav'), 'a15f024a6d4b14604d53c9e0237352ca40734b61b884d3005d8cab77001f3f56'],
])
for (const [path, hash] of hashes) assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), hash)
const { outputText } = ts.transpileModule(readFileSync(new URL('apps/web/src/features/python-lab/p1-u3-lessons.ts', root), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { p1U3Lessons } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const lesson = p1U3Lessons.find(({ id }) => id === 'P1-U3-L05')
assert.ok(lesson)
const files = new Map(['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'pyodide-lock.json', 'python_stdlib.zip'].map(name => [name, fileURLToPath(new URL(`apps/web/public/python-create-runtime/${name}`, root))]))
files.set('pygame_ce-2.4.1-cp312-cp312-pyodide_2024_0_wasm32.whl', wheel)
files.set('index.html', fileURLToPath(new URL('fixed-audio-probe.html', import.meta.url)))
for (const name of ['hit.wav', 'miss.wav']) files.set(name, resolve(effects, name))
const server = createServer((req, res) => {
  const name = req.url === '/' ? 'index.html' : req.url.slice(1)
  if (!files.has(name)) { res.writeHead(404); res.end(); return }
  res.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : name.endsWith('.js') ? 'text/javascript' : name.endsWith('.html') ? 'text/html' : name.endsWith('.json') ? 'application/json' : name.endsWith('.wav') ? 'audio/wav' : 'application/octet-stream')
  createReadStream(files.get(name)).on('error', () => res.destroy()).pipe(res)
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
  await page.evaluate(() => window.ready)
  await page.locator('button').click()
  const probe = await page.evaluate(() => window.probe)
  const receipts = await page.evaluate(() => ({ callbacks: window.scriptCallbacks, records: window.audioReceipt }))
  const nonzero = receipts.records.filter(x => x.peak > 0.001)
  console.log('Chrome', browser.version(), '\n' + probe, 'callbacks', receipts.callbacks, 'nonzero buffers', nonzero.length, 'peak', Math.max(...nonzero.map(x => x.peak)), 'state', [...new Set(nonzero.map(x => x.state))])
  assert.ok(nonzero.some(x => x.state === 'running'))
  const fixed = (source, inputs) => page.evaluate(({ source, inputs }) => window.runFixed(source, inputs), { source, inputs })
  for (const gate of lesson.gates) {
    let fails = 0
    for (const c of gate.cases) {
      const actual = await fixed(lesson.demo.source, c.inputs)
      console.log('FIXTURE', JSON.stringify(c.inputs), actual)
      assert.equal(actual, c.output)
      if (await fixed(gate.starter, c.inputs) !== c.output) fails++
    }
    assert.ok(fails > 0)
    console.log('NEGATIVE starter', gate.title, fails)
  }
  const run = async inputs => {
    await page.evaluate(() => { window.audioReceipt = [] })
    const actual = await fixed(lesson.demo.source, inputs)
    const records = (await page.evaluate(() => window.audioReceipt)).filter(x => x.peak > 0.001)
    return { actual, records, peak: records.length ? Number(Math.max(...records.map(x => x.peak)).toFixed(4)) : 0 }
  }
  const scenarios = ['hit', 'miss'].map(kind => ({ kind, scenes: ['serve', kind, ...Array(10).fill('idle')] }))
  for (const { kind, scenes } of scenarios) {
    const result = await run({ scenes })
    console.log('ISOLATED EVENT', kind, result.actual, 'nonzero WebAudio buffers', result.records.length, 'peak', result.peak)
    assert.ok(result.actual.endsWith(`events ${kind}`))
    assert.ok(result.records.some(x => x.state === 'running'))
  }
  const inputs = { scenes: ['serve', 'hit', 'miss', ...Array(9).fill('idle')] }
  const mixed = await run(inputs)
  assert.ok(mixed.records.length > 0)
  console.log('COURSE mixed fixture', mixed.actual, 'nonzero WebAudio buffers', mixed.records.length, 'peak', mixed.peak)
  await page.evaluate(() => window.assetPresent(false))
  const missing = await run(inputs)
  assert.equal(missing.actual, mixed.actual)
  assert.equal(missing.records.length, 0)
  console.log('MISSING WAV', missing.actual, 'nonzero buffers', missing.records.length)
  await page.evaluate(() => window.assetPresent(true))
  const restored = await run(inputs)
  assert.equal(restored.actual, mixed.actual)
  assert.ok(restored.records.length > 0)
  console.log('RECOVERY', restored.actual, 'nonzero buffers', restored.records.length)
  assert.deepEqual(pageErrors, [])
  console.log('PASS Chrome actual WebAudio PCM, missing-file safe fallback, restore. Fixed source only; no physical speaker playback assertion.')
} finally { if (browser) await browser.close(); server.close() }
