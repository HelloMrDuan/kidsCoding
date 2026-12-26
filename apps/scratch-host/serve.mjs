import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

// Scratch GUI 宿主静态服务（开发默认 + 生产 opt-in，SYS-125）。
//
// 开发默认（SCRATCH_HOST_MODE 未设或非 prod）：
//   监听 127.0.0.1:8610（SCRATCH_PORT/SCRATCH_BIND 可覆盖），/static|/chunks
//   映射到 site/dist/，/ 返回 host.html。curriculum-content.yml 的
//   browser-trial job 与本地开发都走这一路，默认行为一个字节都不许变。
//
// 生产模式（SCRATCH_HOST_MODE=prod）：
//   - 所有响应加 Access-Control-Allow-Origin: *（公网父页面跨域取 GUI 资源）；
//   - 扁平布局：顶层 /static、/chunks、/scratch-gui-standalone.js 直接命中
//     site 根（flatten.mjs 铺平后的产物），同时保留 /dist/* 映射做兼容；
//   - / 返回 bridge-host.html（生产入口名，NEXT_PUBLIC_SCRATCH_GUI_URL 指向它）；
//   - 新增 /health（容器 HEALTHCHECK 用；OPS-105 起除 status 外另带
//     host 标识与 version.json 的 repoSha/contractVersion，一次探活即可
//     区分新宿主与无此端点的旧 Python 静态宿主，version.json 缺失时
//     字段为 null 但 status 仍 ok，不让健康检查因版本文件误报）与
//     /version.json（读构建时生成的 version.json，另附请求时实时算出
//     的 starterPresent）；
//   - 绑定 SCRATCH_BIND（生产默认 0.0.0.0），端口 SCRATCH_PORT（生产默认 8602）。
// host.js 桥接协议本身不动；SCRATCH_PARENT_ORIGIN 仍须是精确的 web origin。
const siteDir = process.env.SCRATCH_SITE_DIR
  ? resolve(process.env.SCRATCH_SITE_DIR)
  : fileURLToPath(new URL('./site/', import.meta.url))
const root = siteDir
const isProd = process.env.SCRATCH_HOST_MODE === 'prod'
// OPS-110：父页面可有多个入口 origin（kc 域名 + 裸 IP 回滚入口）。
// SCRATCH_PARENT_ORIGINS 逗号分隔优先，旧单值 SCRATCH_PARENT_ORIGIN 兼容。
// 此前 CSP frame-ancestors 只认单 origin，裸 IP 入口 iframe 被浏览器整页
// 拦截（空白 + 桥接 load-project 超时）。每个仍须是精确 web origin。
const parentOriginList = (process.env.SCRATCH_PARENT_ORIGINS ?? process.env.SCRATCH_PARENT_ORIGIN ?? 'http://127.0.0.1:3110')
  .split(',').map((v) => v.trim()).filter(Boolean)
if (parentOriginList.length === 0) throw new Error('SCRATCH_PARENT_ORIGINS must not be empty')
const allowedList = parentOriginList.map((value) => {
  const url = new URL(value)
  if (url.href !== url.origin + '/' || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('SCRATCH_PARENT_ORIGIN(S) must be exact web origins')
  }
  return url
})
const allowed = allowedList[0]
const port = Number(process.env.SCRATCH_PORT ?? (isProd ? '8602' : '8610'))
const bind = process.env.SCRATCH_BIND ?? (isProd ? '0.0.0.0' : '127.0.0.1')
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.woff2': 'font/woff2',
  '.txt': 'text/plain',
}
// OPS-103 首载优化（低风险）：standalone 约 17MB，此前无压缩、无缓存头
// （生产扁平布局下 /static、/chunks、standalone.js 都没有 Cache-Control），
// 每次打开课程都要整包重下。文本类资源走 gzip（17MB -> 约 5.7MB）；
// 内容哈希命名的资源 immutable 长缓存；其余静态文件 1 小时缓存 + ETag
// 再验证（304 不重传正文）；入口 html 与 host.js/css 保持 no-cache，
// 宿主更新后立刻生效。config.js/health/version.json 仍 no-store 不变。
const compressible = new Set(['.html', '.js', '.css', '.svg', '.json', '.txt'])
const hashedName = /[.-][0-9a-f]{8,}\./i
const entryFiles = new Set(['/host.html', '/bridge-host.html', '/host.js', '/host.css', '/'])

function cacheControlFor(bundledPath) {
  if (entryFiles.has(bundledPath)) return 'no-cache'
  if (hashedName.test(bundledPath)) return 'public, max-age=31536000, immutable'
  return 'public, max-age=3600'
}

// 压缩结果按 文件+大小+mtime 缓存在内存：standalone 每次流式 gzip 要
// 白耗约半秒 CPU，缓存后重复请求直接发送（约 5.7MB，可接受）。
const gzipCache = new Map()
function gzipped(file, stats) {
  const key = file + '|' + stats.size + '|' + Math.round(stats.mtimeMs)
  let body = gzipCache.get(key)
  if (!body) {
    body = gzipSync(readFileSync(file), { level: 6 })
    if (gzipCache.size > 64) gzipCache.clear()
    gzipCache.set(key, body)
  }
  return body
}

createServer((request, response) => {
  response.setHeader('Content-Security-Policy', 'frame-ancestors ' + allowedList.map((u) => u.origin).join(' '))
  response.setHeader('X-Content-Type-Options', 'nosniff')
  if (isProd) response.setHeader('Access-Control-Allow-Origin', '*')
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405).end()
    return
  }
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    if (pathname === '/config.js') {
      response.setHeader('Cache-Control', 'no-store')
      response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' })
        .end(request.method === 'HEAD' ? undefined : 'window.KC_SCRATCH_PARENT = ' + JSON.stringify(allowed.origin) + ';window.KC_SCRATCH_PARENTS = ' + JSON.stringify(allowedList.map((u) => u.origin)))
      return
    }
    if (isProd && pathname === '/health') {
      // OPS-105 宿主版本标识：status 语义不变（HEALTHCHECK/deploy.sh
      // 只看 200），附加字段让部署验收一次请求就能核对跑的是哪版新
      // 宿主；旧 Python 宿主无 /health（404），不会混淆。
      let repoSha = null
      let contractVersion = null
      try {
        const version = JSON.parse(readFileSync(resolve(root, 'version.json'), 'utf-8'))
        repoSha = typeof version.repoSha === 'string' ? version.repoSha : null
        contractVersion = Number.isInteger(version.contractVersion) ? version.contractVersion : null
      } catch { /* version.json 缺失/损坏不拖垮健康检查，字段保持 null */ }
      response.setHeader('Cache-Control', 'no-store')
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        .end(request.method === 'HEAD' ? undefined : JSON.stringify({
          status: 'ok',
          host: 'kidscoding-scratch-host',
          repoSha,
          contractVersion,
          starterPresent: existsSync(resolve(root, 'dance-show-starter.sb3')),
        }))
      return
    }
    if (isProd && pathname === '/version.json') {
      const version = JSON.parse(readFileSync(resolve(root, 'version.json'), 'utf-8'))
      // starterPresent 是请求时实时算的：机器侧以只读 bind-mount 提供
      // dance-show-starter.sb3，镜像内绝不内置该文件。
      version.starterPresent = existsSync(resolve(root, 'dance-show-starter.sb3'))
      response.setHeader('Cache-Control', 'no-store')
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        .end(request.method === 'HEAD' ? undefined : JSON.stringify(version))
      return
    }
    // 生产扁平布局：/static|/chunks 直接命中 site 根；开发默认仍映射到 /dist。
    // /dist/* 在两种模式下都按原样服务（兼容旧引用）。
    const bundledPath = !isProd && /^\/(static|chunks)\//.test(pathname) ? '/dist' + pathname : pathname
    const file = resolve(root, '.' + (bundledPath === '/' ? (isProd ? '/bridge-host.html' : '/host.html') : bundledPath))
    if (!file.startsWith(resolve(root) + sep)) throw new Error('not found')
    const stats = statSync(file)
    if (!stats.isFile()) throw new Error('not found')
    const etag = '"' + stats.size + '-' + Math.round(stats.mtimeMs) + '"'
    // OPS-110 CI smoke 实证：静态资产（/static/assets/*.png）须带 CORS *，
    // 顶部统一设置外在此显式再设一次，防后续分支改动漏头（304 同样带）。
    if (isProd) response.setHeader('Access-Control-Allow-Origin', '*')
    response.setHeader('Cache-Control', cacheControlFor(bundledPath))
    response.setHeader('ETag', etag)
    if (request.headers['if-none-match'] === etag) {
      response.writeHead(304).end()
      return
    }
    const type = types[extname(file)] ?? 'application/octet-stream'
    const gzip = compressible.has(extname(file)) && stats.size > 1024 &&
      /\bgzip\b/.test(request.headers['accept-encoding'] ?? '')
    if (gzip) {
      const body = gzipped(file, stats)
      response.setHeader('Content-Encoding', 'gzip')
      response.setHeader('Vary', 'Accept-Encoding')
      response.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length })
      response.end(request.method === 'HEAD' ? undefined : body)
    } else {
      response.writeHead(200, { 'Content-Type': type, 'Content-Length': stats.size })
      if (request.method === 'HEAD') response.end()
      else createReadStream(file).pipe(response)
    }
  } catch {
    if (!response.headersSent) response.writeHead(404).end()
  }
}).listen(port, bind, () => console.log('Scratch host listening on ' + bind + ':' + port + (isProd ? ' (prod)' : '')))
