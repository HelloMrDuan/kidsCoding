/**
 * 生成 G3 单元 4 的六个课程初始 .sb3（RELEASE-105）。
 * 用法（在 apps/web 下）：node scripts/g3u4/build.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { buildSb3 } from './project.mjs'
import { UNIT4_LESSONS, buildUnit4Project } from './courses-u4.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const publicDir = join(here, '..', '..', 'public', 'scratch-samples')

await mkdir(publicDir, { recursive: true })
for (const lesson of UNIT4_LESSONS) {
  const spec = buildUnit4Project(lesson, { solution: false })
  const bytes = await buildSb3(spec)
  const name = `${lesson.toLowerCase()}-golden-starter.sb3`
  await writeFile(join(publicDir, name), Buffer.from(bytes))
  console.log(name, bytes.byteLength, 'bytes')
}
