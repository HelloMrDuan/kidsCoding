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
// 凭据边界（SYS-125 整改第 2 项）：GitHub Token 只允许发往 GitHub API
// （api.github.com）。请求外部 host/web 公网地址一律用不带 Authorization
// 的头（publicHeaders），绝不复用含 token 的请求头。token 只取自环境变量
// GITHUB_TOKEN（或 GH_TOKEN），未设时 GitHub 请求也不带 Authorization。
//
// compare 方向（SYS-125 整改第 5 项）：GitHub compare(base...head) 的
// status 'ahead' 表示 head 新于 base，'behind' 表示 head 旧于 base。
// 本脚本调 compare(hostSha...webSha)，即 base=hostSha、head=webSha，所以
//   status 'ahead'  → web 新于 host（host 落后）；
//   status 'behind' → host 新于 web（web 落后）。
// 旧代码把这两个分支的含义写反了（'behind' 分支当成 host 落后处理），
// 已按上述语义修正；出口 verdict 与 exit 码保持不变。
//
// 用法：node scripts/check-host-compat.mjs
//   GITHUB_TOKEN（或 GH_TOKEN）可选：用于 GitHub compare API（无 token 时走
//   未认证调用，限流 60 次/小时）。仓库当前契约版本取 main 分支
//   apps/scratch-host/contract.json。
// 由 scratch-host workflow 的 drift-check job（workflow_dispatch）调用；
// 不做定时任务、不做合并门禁，观测用途。
import { pathToFileURL } from 'node:url'

export const HOST_VERSION_URL = 'https://8602-agqyaa5wasdjfhjlhvvdhxppem.instabox.tech/version.json'
export const WEB_HEALTH_URL = 'https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/api/health'
export const REPO = 'HelloMrDuan/kidsCoding'
export const API = 'https://api.github.com'
export const API_HOST = 'api.github.com'

// token 只取自 GITHUB_TOKEN / GH_TOKEN；未设返回 ''（调用方不发 Authorization）。
export function resolveToken(env = process.env) {
  return env.GITHUB_TOKEN ?? env.GH_TOKEN ?? ''
}

// 发往 GitHub API 的请求头：仅此处可带 Authorization。
export function githubHeaders(token) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'kidscoding-host-compat-check' }
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

// 发往外部 host/web 公网地址的请求头：一律不带 Authorization。
export function publicHeaders() {
  return { Accept: 'application/json', 'User-Agent': 'kidscoding-host-compat-check' }
}

// compare 判定：status 语义见文件头注释（base=hostSha、head=webSha）。
// 返回 { verdict, exitCode, message }；verdict 取值与旧版出口一致。
export function decideCompare(compare, hostContract, repoContract) {
  const status = compare.status
  if (status === 'ahead') {
    // web 新于 host：host 落后 compare.ahead_by 个提交。
    if (hostContract < repoContract) {
      return {
        verdict: 'DRIFT',
        exitCode: 1,
        message: `DRIFT: web 已新于 host（ahead_by=${compare.ahead_by}），且 host 契约版本 ${hostContract} < 仓库 ${repoContract}，须重新部署宿主`,
      }
    }
    return {
      verdict: 'BEHIND-COMPATIBLE',
      exitCode: 0,
      message: `BEHIND-COMPATIBLE: web 已新于 host（ahead_by=${compare.ahead_by}），但契约版本一致（${hostContract}），暂不漂移`,
    }
  }
  if (status === 'behind') {
    // host 新于 web：web 落后 compare.behind_by 个提交。
    if (hostContract < repoContract) {
      return {
        verdict: 'DRIFT',
        exitCode: 1,
        message: `DRIFT: host 已新于 web，但 host 契约版本 ${hostContract} < 仓库 ${repoContract}，须核查`,
      }
    }
    return {
      verdict: 'AHEAD-COMPATIBLE',
      exitCode: 0,
      message: 'AHEAD-COMPATIBLE: host 已新于 web，契约版本不落后',
    }
  }
  return {
    verdict: 'UNKNOWN',
    exitCode: 1,
    message: `UNKNOWN: 无法排序（compare status=${status}），须人工核查两端 SHA`,
  }
}

class CheckFailure extends Error {
  constructor(prefix, message, exitCode) {
    super(message)
    this.prefix = prefix
    this.exitCode = exitCode
  }
}

// prefix：UNREACHABLE（公网端点，exit 2）或 UNKNOWN（GitHub API，exit 1）。
async function fetchJson(fetchImpl, url, headers, label, prefix, failureExit) {
  let res
  try {
    res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(15000) })
  } catch (error) {
    throw new CheckFailure(prefix, `${label} 请求失败（${error.cause?.code ?? error.message}）`, failureExit)
  }
  if (!res.ok) {
    throw new CheckFailure(prefix, `${label} HTTP ${res.status}（${url}）`, failureExit)
  }
  try {
    return await res.json()
  } catch {
    throw new CheckFailure(prefix, `${label} 返回的不是 JSON（${url}）`, failureExit)
  }
}

// 主流程：返回 exit 码（不直接 process.exit，便于测试桩 fetch 注入）。
// fetchImpl 默认 globalThis.fetch；env 默认 process.env；log 默认 console.log。
export async function run({ fetchImpl = globalThis.fetch, env = process.env, log = console.log } = {}) {
  const token = resolveToken(env)
  const pub = publicHeaders()
  const gh = githubHeaders(token)
  try {
    const host = await fetchJson(fetchImpl, HOST_VERSION_URL, pub, 'host /version.json', 'UNREACHABLE', 2)
    const web = await fetchJson(fetchImpl, WEB_HEALTH_URL, pub, 'web /api/health', 'UNREACHABLE', 2)
    const hostSha = typeof host.repoSha === 'string' ? host.repoSha : ''
    const hostContract = typeof host.contractVersion === 'number' ? host.contractVersion : null
    const webSha = typeof web.sha === 'string' ? web.sha : ''
    if (!/^[0-9a-f]{40}$/.test(hostSha)) {
      throw new CheckFailure('UNKNOWN', `host /version.json 无有效 repoSha：${JSON.stringify(host)}`, 1)
    }
    if (!/^[0-9a-f]{40}$/.test(webSha)) {
      throw new CheckFailure('UNKNOWN', `web /api/health 无有效 sha（旧镜像尚无 sha 字段？）：${JSON.stringify(web)}`, 1)
    }
    if (hostContract === null) {
      throw new CheckFailure('UNKNOWN', `host /version.json 无 contractVersion：${JSON.stringify(host)}`, 1)
    }
    log(`hostSha=${hostSha} contractVersion=${hostContract} starterPresent=${host.starterPresent ?? 'unknown'}`)
    log(`webSha=${webSha}`)

    if (hostSha === webSha) {
      log('IN SYNC: hostSha == webSha')
      return 0
    }

    const contract = await fetchJson(
      fetchImpl,
      `${API}/repos/${REPO}/contents/apps/scratch-host/contract.json?ref=main`,
      gh,
      '仓库 contract.json',
      'UNKNOWN',
      1,
    )
    let repoContract = null
    try {
      repoContract = JSON.parse(Buffer.from(contract.content, 'base64').toString('utf-8')).version
    } catch {
      throw new CheckFailure('UNKNOWN', '仓库 contract.json 解析失败', 1)
    }
    log(`repo contract version (main)=${repoContract}`)

    const compare = await fetchJson(fetchImpl, `${API}/repos/${REPO}/compare/${hostSha}...${webSha}`, gh, 'GitHub compare', 'UNKNOWN', 1)
    log(`compare status=${compare.status} ahead_by=${compare.ahead_by} behind_by=${compare.behind_by}`)
    const decision = decideCompare(compare, hostContract, repoContract)
    log(decision.message)
    return decision.exitCode
  } catch (error) {
    if (error instanceof CheckFailure) {
      log(`${error.prefix}: ${error.message}`)
      return error.exitCode
    }
    throw error
  }
}

// 直接执行时才跑主流程；被测试 import 时只提供导出，不跑网络请求。
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  process.exitCode = await run()
}
