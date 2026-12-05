import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, readdirSync, rmdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// flatten.mjs — 构建辅助（SYS-125）：把 prepare.mjs 产出的 site/ 铺平成
// 生产扁平布局（浏览器实际请求顶层 /static/...、/chunks/...、
// /scratch-gui-standalone.js，与线上 back-instabox 的 gui-dist 布局一致）。
//
// 步骤：
//   1. site/dist/* 全部移到 site 根（scratch-gui-standalone.js、static/、
//      chunks/ 及 dist 内任何其他文件；LICENSE/TRADEMARK 本就由 prepare.mjs
//      拷到 site 根）；空的 site/dist/ 随即删除。
//   2. site/host.html 里 './dist/scratch-gui-standalone.js' 改为
//      './scratch-gui-standalone.js'（须恰好改一处，否则报错停下）；
//      改完的 host.html 另拷一份为 site/bridge-host.html（生产入口名）。
//   3. 写 site/version.json：{repoSha, scratchGui:'15.3.0', contractVersion,
//      builtAt, image:'ghcr.io/hellomrduan/kidscoding-scratch-host:<sha>'}。
//      repoSha 取环境变量 GITHUB_SHA（CI/Docker 构建时由 build-args 传入），
//      未设时回退到 git rev-parse HEAD（本地构建）；两者都拿不到就报错。
//      contractVersion 取自唯一契约版本来源：与本脚本同目录的
//      contract.json 的 version 字段（不硬编码，改 contract.json 即透传）。
//      starterPresent 不写进文件：serve.mjs 在 /version.json 请求时实时算。
//
// 用法：node flatten.mjs [site-dir]   （默认 ./site/）
// 绝不把 dance-show-starter.sb3 写进 site/：它只在机器上有，部署时以只读
// bind-mount 挂进容器；本脚本也不创建、不伪造它。
const site = resolve(process.argv[2] ?? fileURLToPath(new URL('./site/', import.meta.url)))
const dist = resolve(site, 'dist')
if (!existsSync(dist)) throw new Error(`flatten: ${dist} 不存在，先跑 node prepare.mjs 生成 site/`)
const SCRATCH_GUI_VERSION = '15.3.0'

// 契约版本唯一来源：与本脚本同目录的 contract.json 的 version 字段。
// 构建开始前就读（失败即停，不动 site/）；version.json 写出的
// contractVersion 必须等于该值。
const contractPath = fileURLToPath(new URL('./contract.json', import.meta.url))
let contractVersion
try {
  contractVersion = JSON.parse(readFileSync(contractPath, 'utf-8')).version
} catch (error) {
  throw new Error(`flatten: 读 contract.json 失败（${contractPath}）：${error.message}`)
}
if (!Number.isInteger(contractVersion)) {
  throw new Error(`flatten: contract.json 的 version 不是整数：${JSON.stringify(contractVersion)}`)
}

// 1. dist/* 全部移到 site 根。
for (const name of readdirSync(dist)) {
  const from = resolve(dist, name)
  const to = resolve(site, name)
  if (existsSync(to)) throw new Error(`flatten: site 根已有 ${name}，拒绝覆盖（先查清 dist 与 site 根的冲突）`)
  renameSync(from, to)
}
rmdirSync(dist)

// 2. host.html 改引用（恰好一处），另拷 bridge-host.html。
const hostHtmlPath = resolve(site, 'host.html')
const hostHtml = readFileSync(hostHtmlPath, 'utf-8')
const needle = './dist/scratch-gui-standalone.js'
const hits = hostHtml.split(needle).length - 1
if (hits !== 1) throw new Error(`flatten: host.html 里 ${needle} 出现 ${hits} 次，预期恰好 1 次`)
const flattened = hostHtml.replace(needle, './scratch-gui-standalone.js')
writeFileSync(hostHtmlPath, flattened)
writeFileSync(resolve(site, 'bridge-host.html'), flattened)

// 3. version.json。
let repoSha = (process.env.GITHUB_SHA ?? '').trim()
if (!repoSha) {
  try {
    repoSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf-8' }).trim()
  } catch {
    throw new Error('flatten: 拿不到 repo SHA（未设 GITHUB_SHA，且 git rev-parse HEAD 失败）')
  }
}
if (!/^[0-9a-f]{40}$/.test(repoSha)) throw new Error(`flatten: repo SHA 格式不对：${repoSha}`)
const version = {
  repoSha,
  scratchGui: SCRATCH_GUI_VERSION,
  contractVersion,
  builtAt: new Date().toISOString(),
  image: `ghcr.io/hellomrduan/kidscoding-scratch-host:${repoSha}`,
}
mkdirSync(site, { recursive: true })
writeFileSync(resolve(site, 'version.json'), JSON.stringify(version, null, 2) + '\n')
console.log(`flatten: site/ 已铺平，version.json repoSha=${repoSha}`)
