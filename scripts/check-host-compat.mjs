// check-host-compat.mjs — 宿主/ web 漂移检查（SYS-125）。
// 取公网 host /version.json 与公网 web /api/health 的 sha，用 GitHub API
// 比较两 SHA 的先后，漂移时非零退出并打印结论；机器不可达时明确报
// unreachable（不伪装成通过）。
//
// 判定：
//   hostSha == webSha                       → IN SYNC（exit 0）
//   hostSha 是 webSha 的祖先，且 host 契约版本 < 仓库当前契约版本
//                                           → DRIFT（exit 1）
//   hostSha 是 webSha 的祖先，但契约版本一致  → BEHIND-COMPATIBLE（exit 0，
//                                           只提示 host 代码落后、契约未变）
//   hostSha 比 webSha 新，且契约版本不落后   → AHEAD-COMPATIBLE（exit 0）
//   无法排序（diverged、API 失败、sha 缺失） → UNKNOWN（exit 1）
//   任一公网端点取不到（非 200/超时/网络错） → UNREACHABLE（exit 2）
//
// 用法：node scripts/check-host-compat.mjs
//   GITHUB_TOKEN（或 GH_TOKEN）可选：用于 GitHub compare API（无 token 时走
//   未认证调用，限流 60 次/小时）。仓库当前契约版本取 main 分支
//   apps/scratch-host/contract.json。
// 由 scratch-host workflow 的 drift-check job（workflow_dispatch）调用；
// 不做定时任务、不做合并门禁，观测用途。
const HOST_VERSION_URL = 'https://8602-agqyaa5wasdjfhjlhvvdhxppem.instabox.tech/version.json'
const WEB_HEALTH_URL = 'https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/api/health'
const REPO = 'HelloMrDuan/kidsCoding'
const API = 'https://api.github.com'

const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN ?? ''
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'kidscoding-host-compat-check' }
if (token) headers.Authorization = `Bearer ${token}`

async function getJson(url, label) {
  let res
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) })
  } catch (error) {
    console.log(`UNREACHABLE: ${label} 请求失败（${error.cause?.code ?? error.message}）`)
    process.exit(2)
  }
  if (!res.ok) {
    console.log(`UNREACHABLE: ${label} HTTP ${res.status}（${url}）`)
    process.exit(2)
  }
  try {
    return await res.json()
  } catch {
    console.log(`UNREACHABLE: ${label} 返回的不是 JSON（${url}）`)
    process.exit(2)
  }
}

// GitHub API 失败不是“机器不可达”，是无法判定：报 UNKNOWN（exit 1）。
async function getGitHubJson(url, label) {
  let res
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) })
  } catch (error) {
    console.log(`UNKNOWN: ${label} 请求失败（${error.cause?.code ?? error.message}）`)
    process.exit(1)
  }
  if (!res.ok) {
    console.log(`UNKNOWN: ${label} HTTP ${res.status}（${url}）`)
    process.exit(1)
  }
  try {
    return await res.json()
  } catch {
    console.log(`UNKNOWN: ${label} 返回的不是 JSON（${url}）`)
    process.exit(1)
  }
}

const host = await getJson(HOST_VERSION_URL, 'host /version.json')
const web = await getJson(WEB_HEALTH_URL, 'web /api/health')
const hostSha = typeof host.repoSha === 'string' ? host.repoSha : ''
const hostContract = typeof host.contractVersion === 'number' ? host.contractVersion : null
const webSha = typeof web.sha === 'string' ? web.sha : ''
if (!/^[0-9a-f]{40}$/.test(hostSha)) {
  console.log(`UNKNOWN: host /version.json 无有效 repoSha：${JSON.stringify(host)}`)
  process.exit(1)
}
if (!/^[0-9a-f]{40}$/.test(webSha)) {
  console.log(`UNKNOWN: web /api/health 无有效 sha（旧镜像尚无 sha 字段？）：${JSON.stringify(web)}`)
  process.exit(1)
}
if (hostContract === null) {
  console.log(`UNKNOWN: host /version.json 无 contractVersion：${JSON.stringify(host)}`)
  process.exit(1)
}
console.log(`hostSha=${hostSha} contractVersion=${hostContract} starterPresent=${host.starterPresent ?? 'unknown'}`)
console.log(`webSha=${webSha}`)

if (hostSha === webSha) {
  console.log('IN SYNC: hostSha == webSha')
  process.exit(0)
}

const contract = await getGitHubJson(`${API}/repos/${REPO}/contents/apps/scratch-host/contract.json?ref=main`, '仓库 contract.json')
let repoContract = null
try {
  repoContract = JSON.parse(Buffer.from(contract.content, 'base64').toString('utf-8')).version
} catch {
  console.log('UNKNOWN: 仓库 contract.json 解析失败')
  process.exit(1)
}
console.log(`repo contract version (main)=${repoContract}`)

const compare = await getGitHubJson(`${API}/repos/${REPO}/compare/${hostSha}...${webSha}`, 'GitHub compare')
console.log(`compare status=${compare.status} ahead_by=${compare.ahead_by} behind_by=${compare.behind_by}`)
if (compare.status === 'behind') {
  // hostSha 是 webSha 的祖先：web 更新，host 落后。
  if (hostContract < repoContract) {
    console.log(`DRIFT: web 已新于 host（behind_by=${compare.behind_by}），且 host 契约版本 ${hostContract} < 仓库 ${repoContract}，须重新部署宿主`)
    process.exit(1)
  }
  console.log(`BEHIND-COMPATIBLE: web 已新于 host（behind_by=${compare.behind_by}），但契约版本一致（${hostContract}），暂不漂移`)
  process.exit(0)
}
if (compare.status === 'ahead') {
  if (hostContract < repoContract) {
    console.log(`DRIFT: host 已新于 web，但 host 契约版本 ${hostContract} < 仓库 ${repoContract}，须核查`)
    process.exit(1)
  }
  console.log('AHEAD-COMPATIBLE: host 已新于 web，契约版本不落后')
  process.exit(0)
}
console.log(`UNKNOWN: 无法排序（compare status=${compare.status}），须人工核查两端 SHA`)
process.exit(1)
