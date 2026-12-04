// flatten.test.mjs
// SYS-125：flatten.mjs 构建辅助回归测试（临时 fixture 目录，不碰真实 site/）。
// 断言：dist/* 全部移到 site 根且 dist/ 被删、host.html 引用改写恰好一处、
// bridge-host.html 是改写后的复制品、version.json 内容正确；
// 另断言：无 dist/ 时报错、host.html 无引用时报错。
// 跑法：node --test flatten.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const flattenPath = fileURLToPath(new URL('./flatten.mjs', import.meta.url))
const SHA = 'b'.repeat(40)

function makeFixture() {
  const dir = mkdtempSync(join(tmpdir(), 'kc-host-flatten-'))
  mkdirSync(join(dir, 'dist', 'static'), { recursive: true })
  mkdirSync(join(dir, 'dist', 'chunks'), { recursive: true })
  writeFileSync(join(dir, 'dist', 'scratch-gui-standalone.js'), '// gui')
  writeFileSync(join(dir, 'dist', 'static', 'app.js'), '// static')
  writeFileSync(join(dir, 'dist', 'chunks', 'c1.js'), '// chunk')
  writeFileSync(join(dir, 'LICENSE'), 'license')
  writeFileSync(join(dir, 'TRADEMARK'), 'trademark')
  writeFileSync(
    join(dir, 'host.html'),
    '<script defer src="./dist/scratch-gui-standalone.js"></script>',
  )
  return dir
}

function runFlatten(siteDir, env = {}) {
  return execFileSync(process.execPath, [flattenPath, siteDir], {
    encoding: 'utf-8',
    env: { ...process.env, GITHUB_SHA: SHA, ...env },
  })
}

test('铺平：dist/* 移到根、引用改写、bridge-host.html 复制、version.json 正确', (t) => {
  const site = makeFixture()
  t.after(() => rmSync(site, { recursive: true, force: true }))
  runFlatten(site)
  assert.equal(existsSync(join(site, 'dist')), false)
  assert.equal(readFileSync(join(site, 'scratch-gui-standalone.js'), 'utf-8'), '// gui')
  assert.equal(readFileSync(join(site, 'static', 'app.js'), 'utf-8'), '// static')
  assert.equal(readFileSync(join(site, 'chunks', 'c1.js'), 'utf-8'), '// chunk')
  assert.equal(readFileSync(join(site, 'LICENSE'), 'utf-8'), 'license')
  const hostHtml = readFileSync(join(site, 'host.html'), 'utf-8')
  assert.equal(hostHtml, '<script defer src="./scratch-gui-standalone.js"></script>')
  assert.equal(readFileSync(join(site, 'bridge-host.html'), 'utf-8'), hostHtml)
  const version = JSON.parse(readFileSync(join(site, 'version.json'), 'utf-8'))
  assert.equal(version.repoSha, SHA)
  assert.equal(version.scratchGui, '15.3.0')
  assert.equal(version.contractVersion, 1)
  assert.equal(version.image, `ghcr.io/hellomrduan/kidscoding-scratch-host:${SHA}`)
  assert.ok(!Number.isNaN(Date.parse(version.builtAt)), 'builtAt 应为 ISO 时间')
})

test('无 dist/ 时报错、不写 version.json', (t) => {
  const site = mkdtempSync(join(tmpdir(), 'kc-host-flatten-empty-'))
  t.after(() => rmSync(site, { recursive: true, force: true }))
  assert.throws(() => runFlatten(site), /不存在/)
  assert.equal(existsSync(join(site, 'version.json')), false)
})

test('host.html 里引用不是恰好一处时报错', (t) => {
  const site = makeFixture()
  t.after(() => rmSync(site, { recursive: true, force: true }))
  writeFileSync(join(site, 'host.html'), '<html>no gui ref here</html>')
  assert.throws(() => runFlatten(site), /出现 0 次/)
})
