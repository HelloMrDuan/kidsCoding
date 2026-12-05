import { NextResponse } from 'next/server'

// Lightweight liveness probe for load balancers and deployment platforms.
// Deliberately does NOT touch Supabase or any external dependency: a 200 here
// only means the Node process is up and Next.js is routing. Deep checks
// (Supabase reachability, payment provider reachability) should be handled by
// a separate readiness probe or external monitoring, not this endpoint.
// sha 是部署的镜像来源提交（Dockerfile.web 的 GIT_SHA 构建参数写入运行
// 环境；未设时为 'unknown'，表示该镜像不是经当前部署链构建的）。宿主漂移
// 检查（scripts/check-host-compat.mjs）与部署记录靠它核对 web 侧版本。
// GIT_SHA 不是 NEXT_PUBLIC_* 变量，不进 env 检查。
export function GET() {
  return NextResponse.json({ status: 'ok', sha: process.env.GIT_SHA ?? 'unknown' }, { status: 200 })
}
