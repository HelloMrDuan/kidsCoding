// serve-prod.test.mjs
// SYS-125：serve.mjs 生产模式（SCRATCH_HOST_MODE=prod）回归测试。
// 断言：CORS *、/health、/version.json（含实时 starterPresent）、/config.js
// 父 origin、/ 返回 bridge-host.html、顶层 /static 与 /chunks、/dist/* 兼容
// 映射、目录穿越防护、非 GET/HEAD 返回 405、.sb3 服务及 CORS；
// 另断言开发默认行为回归（无 CORS、/ 返回 host.html、/static 映射到 /dist、
// /health 404）。跑法：node --test serve-prod.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const servePath = fileURLToPath(new URL('./serve.mjs', import.meta.url))
const PARENT_ORIGIN = 'https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech'

function makeSite({ withStarter = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'kc-host-prod-'))
  writeFileSync(join(dir, 'host.html'), '<html>dev host</html>')
  writeFileSync(join(dir, 'bridge-host.html'), '<html>prod bridge</html>')
  writeFileSync(join(dir, 'host.js'), '// host.js')
  writeFileSync(join(dir, 'scratch-gui-standalone.js'), '// gui')
  mkdirSync(join(dir, 'static', 'assets'), { recursive: true })
  writeFileSync(join(dir, 'static', 'app.js'), '// static')
  writeFileSync(join(dir, 'static', 'assets', 'makeymakey-test.png'), Buffer.alloc(4096, 1))
  mkdirSync(join(dir, 'chunks'), { recursive: true })
  writeFileSync(join(dir, 'chunks', 'c1.js'), '// chunk')
  mkdirSync(join(dir, 'dist'), { recursive: true })
  writeFileSync(join(dir, 'dist', 'compat.js'), '// dist compat')
  writeFileSync(
    join(dir, 'version.json'),
    JSON.stringify({ repoSha: 'a'.repeat(40), scratchGui: '15.3.0', contractVersion: 1 }),
  )
  if (withStarter) writeFileSync(join(dir, 'dance-show-starter.sb3'), 'fake-sb3-bytes')
  return dir
}

async function startServer(siteDir, port, extraEnv = {}) {
  const child = spawn(process.execPath, [servePath], {
    env: {
      ...process.env,
      SCRATCH_SITE_DIR: siteDir,
      SCRATCH_PORT: String(port),
      SCRATCH_PARENT_ORIGIN: PARENT_ORIGIN,
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let stderr = ''
  child.stderr.on('data', (d) => { stderr += d })
  const base = `http://127.0.0.1:${port}`
  const deadline = Date.now() + 10000
  for (;;) {
    try {
      const res = await fetch(base + '/health')
      if (res.status === 200 || res.status === 404) break // 404 = 开发模式已起（无 /health）
    } catch { /* 未起 */ }
    if (child.exitCode !== null) throw new Error(`serve.mjs 退出（code ${child.exitCode}）：${stderr}`)
    if (Date.now() > deadline) throw new Error(`serve.mjs 在 ${port} 上 10 秒未起：${stderr}`)
    await new Promise((r) => setTimeout(r, 100))
  }
  return { child, base }
}

async function stopServer(child) {
  child.kill('SIGTERM')
  await new Promise((r) => setTimeout(r, 300))
  if (child.exitCode === null) child.kill('SIGKILL')
}

async function get(base, path, init) {
  const res = await fetch(base + path, init)
  return { status: res.status, headers: res.headers, text: await res.text() }
}

test('生产模式：CORS、/health、/version.json、入口与扁平布局', async (t) => {
  const site = makeSite()
  t.after(() => rmSync(site, { recursive: true, force: true }))
  const { child, base } = await startServer(site, 18711, { SCRATCH_HOST_MODE: 'prod' })
  t.after(() => stopServer(child))

  const health = await get(base, '/health')
  assert.equal(health.status, 200)
  // OPS-105：/health 带宿主标识与版本，一次探活区分新旧宿主。
  assert.deepEqual(JSON.parse(health.text), {
    status: 'ok',
    host: 'kidscoding-scratch-host',
    repoSha: 'a'.repeat(40),
    contractVersion: 1,
    starterPresent: true,
  })
  assert.equal(health.headers.get('access-control-allow-origin'), '*')

  const version = await get(base, '/version.json')
  assert.equal(version.status, 200)
  const v = JSON.parse(version.text)
  assert.equal(v.repoSha, 'a'.repeat(40))
  assert.equal(v.contractVersion, 1)
  assert.equal(v.starterPresent, true)
  assert.equal(version.headers.get('access-control-allow-origin'), '*')

  const index = await get(base, '/')
  assert.equal(index.status, 200)
  assert.match(index.text, /prod bridge/)

  const config = await get(base, '/config.js')
  assert.equal(config.status, 200)
  assert.match(config.text, new RegExp(PARENT_ORIGIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))

  for (const path of ['/static/app.js', '/static/assets/makeymakey-test.png', '/chunks/c1.js', '/scratch-gui-standalone.js', '/dist/compat.js']) {
    const r = await get(base, path)
    assert.equal(r.status, 200, `${path} 应 200`)
    assert.equal(r.headers.get('access-control-allow-origin'), '*', `${path} 应带 CORS *`)
  }

  const sb3 = await get(base, '/dance-show-starter.sb3')
  assert.equal(sb3.status, 200)
  assert.equal(sb3.text, 'fake-sb3-bytes')
  assert.equal(sb3.headers.get('access-control-allow-origin'), '*')

  // 目录穿越防护、404 也带 CORS、非 GET/HEAD 405。
  assert.equal((await get(base, '/..%2f..%2fetc%2fpasswd')).status, 404)
  const missing = await get(base, '/no-such-file.js')
  assert.equal(missing.status, 404)
  assert.equal(missing.headers.get('access-control-allow-origin'), '*')
  const post = await get(base, '/health', { method: 'POST' })
  assert.equal(post.status, 405)
})

test('生产模式：镜像内无 starter 时 /dance-show-starter.sb3 404 且 starterPresent 为 false', async (t) => {
  const site = makeSite({ withStarter: false })
  t.after(() => rmSync(site, { recursive: true, force: true }))
  const { child, base } = await startServer(site, 18712, { SCRATCH_HOST_MODE: 'prod' })
  t.after(() => stopServer(child))

  assert.equal((await get(base, '/dance-show-starter.sb3')).status, 404)
  const version = await get(base, '/version.json')
  assert.equal(JSON.parse(version.text).starterPresent, false)
})

test('开发默认行为回归：无 CORS、/ 返回 host.html、/static 映射 /dist、/health 404', async (t) => {
  const site = makeSite()
  t.after(() => rmSync(site, { recursive: true, force: true }))
  const { child, base } = await startServer(site, 18713)
  t.after(() => stopServer(child))

  const index = await get(base, '/')
  assert.equal(index.status, 200)
  assert.match(index.text, /dev host/)
  assert.equal(index.headers.get('access-control-allow-origin'), null)

  // 开发模式 /static 映射到 /dist/static（fixture 里不存在）→ 404；
  // /dist/compat.js 按原样服务 → 200。
  assert.equal((await get(base, '/static/app.js')).status, 404)
  assert.equal((await get(base, '/dist/compat.js')).status, 200)
  assert.equal((await get(base, '/health')).status, 404)
  assert.equal((await get(base, '/')).headers.get('access-control-allow-origin'), null)
})

test('OPS-103 首载优化：gzip、缓存头与 ETag 再验证', async (t) => {
  const site = makeSite()
  t.after(() => rmSync(site, { recursive: true, force: true }))
  writeFileSync(join(site, 'scratch-gui-standalone.js'), '// gui\n' + 'x'.repeat(8192))
  writeFileSync(join(site, 'chunks', 'fetch-worker.fe2e24cb1cb9c7fefabe.js'), '// chunk\n' + 'y'.repeat(4096))
  const { child, base } = await startServer(site, 18714, { SCRATCH_HOST_MODE: 'prod' })
  t.after(() => stopServer(child))

  // 大文本资源 + Accept-Encoding: gzip -> 压缩传输，正文仍可读。
  const gz = await fetch(base + '/scratch-gui-standalone.js', { headers: { 'accept-encoding': 'gzip' } })
  assert.equal(gz.status, 200)
  assert.equal(gz.headers.get('content-encoding'), 'gzip')
  assert.equal(gz.headers.get('cache-control'), 'public, max-age=3600')
  assert.match(await gz.text(), /^\/\/ gui\nx+$/)

  // 不接受 gzip 时不压缩、带 Content-Length。
  const plain = await fetch(base + '/scratch-gui-standalone.js', { headers: { 'accept-encoding': 'identity' } })
  assert.equal(plain.headers.get('content-encoding'), null)
  assert.equal(Number(plain.headers.get('content-length')), 8199)
  await plain.text()

  // 内容哈希命名的 chunk -> immutable 长缓存。
  const chunk = await get(base, '/chunks/fetch-worker.fe2e24cb1cb9c7fefabe.js')
  assert.equal(chunk.headers.get('cache-control'), 'public, max-age=31536000, immutable')

  // 入口文件 no-cache；ETag 再验证命中返回 304 且无正文。
  const index = await fetch(base + '/')
  assert.equal(index.headers.get('cache-control'), 'no-cache')
  const etag = index.headers.get('etag')
  assert.ok(etag)
  await index.text()
  const revalidated = await fetch(base + '/', { headers: { 'if-none-match': etag } })
  assert.equal(revalidated.status, 304)
  assert.equal(await revalidated.text(), '')
})

test('OPS-105：version.json 缺失时 /health 仍 ok 且版本字段为 null', async (t) => {
  const site = makeSite({ withStarter: false })
  unlinkSync(join(site, 'version.json'))
  t.after(() => rmSync(site, { recursive: true, force: true }))
  const { child, base } = await startServer(site, 18715, { SCRATCH_HOST_MODE: 'prod' })
  t.after(() => stopServer(child))

  const health = await get(base, '/health')
  assert.equal(health.status, 200)
  assert.deepEqual(JSON.parse(health.text), {
    status: 'ok',
    host: 'kidscoding-scratch-host',
    repoSha: null,
    contractVersion: null,
    starterPresent: false,
  })
  // /version.json 本身缺失仍如实 404，不伪造版本。
  assert.equal((await get(base, '/version.json')).status, 404)
})

test('OPS-110 多父 origin：CSP frame-ancestors 与 config.js 含全部入口', async (t) => {
  const site = makeSite()
  t.after(() => rmSync(site, { recursive: true, force: true }))
  const { child, base } = await startServer(site, 18716, {
    SCRATCH_HOST_MODE: 'prod',
    SCRATCH_PARENT_ORIGINS: 'https://kc.example.org,http://203.0.113.10:3000',
  })
  t.after(() => stopServer(child))
  const index = await get(base, '/')
  assert.equal(index.headers.get('content-security-policy'),
    'frame-ancestors https://kc.example.org http://203.0.113.10:3000')
  const config = await get(base, '/config.js')
  assert.match(config.text, /KC_SCRATCH_PARENTS = \["https:\/\/kc\.example\.org","http:\/\/203\.0\.113\.10:3000"\]/)
})
