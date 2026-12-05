// check-host-compat.test.mjs
// SYS-125 整改第 2、5 项回归测试：凭据头拆分、compare 方向判定。
// 全部用桩 global.fetch（不联网）：测试只 import run()/decideCompare 等
// 导出并注入 stub fetch，从不跑真实网络请求。
// 跑法：node --test scripts/check-host-compat.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decideCompare, githubHeaders, publicHeaders, resolveToken, run } from './check-host-compat.mjs'

const HOST_SHA = 'a'.repeat(40)
const WEB_SHA = 'b'.repeat(40)
const FAKE_TOKEN = 'ghp_faketokenfortestonly'

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

// 按 URL 前缀匹配返回桩响应；记录每次调用的 url 与 headers。
function stubFetch(routes) {
  const calls = []
  const fetch = async (url, init = {}) => {
    calls.push({ url, headers: init.headers ?? {} })
    for (const [match, response] of routes) {
      if (url.includes(match)) {
        if (response instanceof Error) throw response
        return response
      }
    }
    throw new Error(`stub fetch: 未预期的 URL ${url}`)
  }
  return { fetch, calls }
}

function contractResponse(version) {
  return jsonResponse({ content: Buffer.from(JSON.stringify({ version })).toString('base64') })
}

// 宿主落后（web 新）：host/version.json 与 web/api/health + 仓库 contract +
// compare status 'ahead'（base=hostSha、head=webSha 时 'ahead' = web 新）。
function behindRoutes({ hostContract = 1, repoContract = 1, compareStatus = 'ahead', aheadBy = 3, behindBy = 0 } = {}) {
  return [
    ['8602-agqyaa5wasdjfhjlhvvdhxppem.instabox.tech', jsonResponse({ repoSha: HOST_SHA, contractVersion: hostContract, starterPresent: false })],
    ['3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech', jsonResponse({ sha: WEB_SHA })],
    ['contents/apps/scratch-host/contract.json', contractResponse(repoContract)],
    ['/compare/', jsonResponse({ status: compareStatus, ahead_by: aheadBy, behind_by: behindBy })],
  ]
}

// 宿主领先（host 新）：compare status 'behind'（head=webSha 旧于 base=hostSha）。
function aheadRoutes({ hostContract = 1, repoContract = 1 } = {}) {
  return behindRoutes({ hostContract, repoContract, compareStatus: 'behind', aheadBy: 0, behindBy: 2 })
}

test('凭据：有 token 时只发往 api.github.com，外部 host/web 请求绝无 Authorization', async () => {
  const { fetch, calls } = stubFetch(behindRoutes())
  const logs = []
  const code = await run({ fetchImpl: fetch, env: { GITHUB_TOKEN: FAKE_TOKEN }, log: (m) => logs.push(m) })
  assert.equal(code, 0)
  assert.equal(calls.length, 4)
  for (const call of calls) {
    if (call.url.includes('api.github.com')) {
      assert.equal(call.headers.Authorization, `Bearer ${FAKE_TOKEN}`, `GitHub 请求应带 token：${call.url}`)
    } else {
      assert.equal(call.headers.Authorization, undefined, `外部请求绝不能带 Authorization：${call.url}`)
      assert.ok(!('Authorization' in call.headers), `外部请求头里不能有 Authorization 键：${call.url}`)
    }
  }
  assert.ok(logs.some((m) => m.startsWith('BEHIND-COMPATIBLE')), '应判 BEHIND-COMPATIBLE')
})

test('凭据：无 token 时 GitHub 请求也不带 Authorization', async () => {
  const { fetch, calls } = stubFetch(behindRoutes())
  const code = await run({ fetchImpl: fetch, env: {}, log: () => {} })
  assert.equal(code, 0)
  for (const call of calls) {
    assert.ok(!('Authorization' in call.headers), `无 token 时任何请求都不能带 Authorization：${call.url}`)
  }
})

test('凭据：GH_TOKEN 回退同样只发往 GitHub API', async () => {
  const { fetch, calls } = stubFetch(behindRoutes())
  const code = await run({ fetchImpl: fetch, env: { GH_TOKEN: FAKE_TOKEN }, log: () => {} })
  assert.equal(code, 0)
  const ghCalls = calls.filter((c) => c.url.includes('api.github.com'))
  assert.equal(ghCalls.length, 2)
  for (const call of ghCalls) assert.equal(call.headers.Authorization, `Bearer ${FAKE_TOKEN}`)
  for (const call of calls.filter((c) => !c.url.includes('api.github.com'))) {
    assert.ok(!('Authorization' in call.headers))
  }
})

test('resolveToken：只取 GITHUB_TOKEN / GH_TOKEN，GITHUB_TOKEN 优先', () => {
  assert.equal(resolveToken({ GITHUB_TOKEN: 'a', GH_TOKEN: 'b' }), 'a')
  assert.equal(resolveToken({ GH_TOKEN: 'b' }), 'b')
  assert.equal(resolveToken({}), '')
  assert.equal(resolveToken({ OTHER_TOKEN: 'x' }), '')
})

test('githubHeaders / publicHeaders：token 只出现在 GitHub 头里', () => {
  assert.equal(githubHeaders(FAKE_TOKEN).Authorization, `Bearer ${FAKE_TOKEN}`)
  assert.ok(!('Authorization' in githubHeaders('')))
  assert.ok(!('Authorization' in publicHeaders()))
})

test('相同版本：IN SYNC（exit 0），不调 contract/compare', async () => {
  const { fetch, calls } = stubFetch([
    ['8602-agqyaa5wasdjfhjlhvvdhxppem.instabox.tech', jsonResponse({ repoSha: HOST_SHA, contractVersion: 1 })],
    ['3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech', jsonResponse({ sha: HOST_SHA })],
  ])
  const logs = []
  const code = await run({ fetchImpl: fetch, env: {}, log: (m) => logs.push(m) })
  assert.equal(code, 0)
  assert.equal(calls.length, 2, 'IN SYNC 时不应再请求 GitHub')
  assert.ok(logs.some((m) => m.startsWith('IN SYNC')))
})

test('宿主落后 + 契约一致：compare ahead → BEHIND-COMPATIBLE（exit 0）', async () => {
  const { fetch } = stubFetch(behindRoutes({ hostContract: 1, repoContract: 1 }))
  const logs = []
  const code = await run({ fetchImpl: fetch, env: {}, log: (m) => logs.push(m) })
  assert.equal(code, 0)
  assert.ok(logs.some((m) => m.startsWith('BEHIND-COMPATIBLE')))
  assert.ok(logs.some((m) => m.includes('ahead_by=3')))
})

test('宿主落后 + 契约落后：compare ahead → DRIFT（exit 1）', async () => {
  const { fetch } = stubFetch(behindRoutes({ hostContract: 1, repoContract: 2 }))
  const logs = []
  const code = await run({ fetchImpl: fetch, env: {}, log: (m) => logs.push(m) })
  assert.equal(code, 1)
  assert.ok(logs.some((m) => m.startsWith('DRIFT')))
})

test('宿主领先 + 契约一致：compare behind → AHEAD-COMPATIBLE（exit 0）', async () => {
  const { fetch } = stubFetch(aheadRoutes({ hostContract: 1, repoContract: 1 }))
  const logs = []
  const code = await run({ fetchImpl: fetch, env: {}, log: (m) => logs.push(m) })
  assert.equal(code, 0)
  assert.ok(logs.some((m) => m.startsWith('AHEAD-COMPATIBLE')))
})

test('宿主领先 + 契约落后：compare behind → DRIFT（exit 1，须核查）', async () => {
  const { fetch } = stubFetch(aheadRoutes({ hostContract: 1, repoContract: 2 }))
  const logs = []
  const code = await run({ fetchImpl: fetch, env: {}, log: (m) => logs.push(m) })
  assert.equal(code, 1)
  assert.ok(logs.some((m) => m.startsWith('DRIFT')))
})

test('分叉：compare diverged → UNKNOWN（exit 1）', async () => {
  const { fetch } = stubFetch(behindRoutes({ compareStatus: 'diverged', aheadBy: 2, behindBy: 2 }))
  const logs = []
  const code = await run({ fetchImpl: fetch, env: {}, log: (m) => logs.push(m) })
  assert.equal(code, 1)
  assert.ok(logs.some((m) => m.startsWith('UNKNOWN: 无法排序')))
})

test('接口异常：compare 非 200 → UNKNOWN（exit 1）；网络错 → UNKNOWN（exit 1）', async () => {
  const base = behindRoutes()
  const http500 = stubFetch([
    ...base.slice(0, 3),
    ['/compare/', jsonResponse({ message: 'boom' }, 500)],
  ])
  const logs500 = []
  assert.equal(await run({ fetchImpl: http500.fetch, env: {}, log: (m) => logs500.push(m) }), 1)
  assert.ok(logs500.some((m) => m.startsWith('UNKNOWN: GitHub compare HTTP 500')))

  const netErr = stubFetch([
    ...base.slice(0, 3),
    ['/compare/', new Error('fetch failed')],
  ])
  const logsErr = []
  assert.equal(await run({ fetchImpl: netErr.fetch, env: {}, log: (m) => logsErr.push(m) }), 1)
  assert.ok(logsErr.some((m) => m.startsWith('UNKNOWN: GitHub compare 请求失败')))
})

test('公网端点异常：host 非 200 → UNREACHABLE（exit 2）', async () => {
  const { fetch } = stubFetch([
    ['8602-agqyaa5wasdjfhjlhvvdhxppem.instabox.tech', jsonResponse({ message: 'nope' }, 502)],
  ])
  const logs = []
  const code = await run({ fetchImpl: fetch, env: {}, log: (m) => logs.push(m) })
  assert.equal(code, 2)
  assert.ok(logs.some((m) => m.startsWith('UNREACHABLE: host /version.json HTTP 502')))
})

test('decideCompare 纯函数：方向语义（base=hostSha、head=webSha）', () => {
  // 'ahead' = head(web) 新于 base(host)：host 落后。
  assert.equal(decideCompare({ status: 'ahead', ahead_by: 3, behind_by: 0 }, 1, 1).verdict, 'BEHIND-COMPATIBLE')
  assert.equal(decideCompare({ status: 'ahead', ahead_by: 3, behind_by: 0 }, 1, 2).verdict, 'DRIFT')
  // 'behind' = head(web) 旧于 base(host)：host 领先。
  assert.equal(decideCompare({ status: 'behind', ahead_by: 0, behind_by: 2 }, 1, 1).verdict, 'AHEAD-COMPATIBLE')
  assert.equal(decideCompare({ status: 'behind', ahead_by: 0, behind_by: 2 }, 1, 2).verdict, 'DRIFT')
  // 分叉与未知状态一律 UNKNOWN。
  assert.equal(decideCompare({ status: 'diverged', ahead_by: 1, behind_by: 1 }, 1, 1).verdict, 'UNKNOWN')
  assert.equal(decideCompare({ status: 'identical', ahead_by: 0, behind_by: 0 }, 1, 1).verdict, 'UNKNOWN')
})
