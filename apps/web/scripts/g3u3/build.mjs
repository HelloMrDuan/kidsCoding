/**
 * 生成 G3 单元 3 的六个课程初始 .sb3（RELEASE-105）。
 * 用法（在 apps/web 下）：node scripts/g3u3/build.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { buildSb3 } from './project.mjs'
import { UNIT3_LESSONS, buildUnit3Project } from './courses-u3.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const publicDir = join(here, '..', '..', 'public', 'scratch-samples')

await mkdir(publicDir, { recursive: true })
for (const lesson of UNIT3_LESSONS) {
  const spec = buildUnit3Project(lesson, { solution: false })
  const bytes = await buildSb3(spec)
  const name = `${lesson.toLowerCase()}-golden-starter.sb3`
  await writeFile(join(publicDir, name), Buffer.from(bytes))
  console.log(name, bytes.byteLength, 'bytes')
}
