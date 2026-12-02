/**
 * 生成 G3 单元 1 的课程初始 .sb3（RELEASE-105）。
 * 用法（在 apps/web 下）：node scripts/g3/build.mjs
 * L01 的初稿复用 PR #260 已提交的同项目原创工程（失败变体），其余由本脚本生成。
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { buildSb3 } from './project.mjs'
import { buildUnit1Project } from './courses.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const publicDir = join(here, '..', '..', 'public', 'scratch-samples')

const lessons = ['G3-U1-L03', 'G3-U1-L04', 'G3-U1-L05', 'G3-U1-L06']

await mkdir(publicDir, { recursive: true })
for (const lesson of lessons) {
  const spec = buildUnit1Project(lesson, { solution: false })
  const bytes = await buildSb3(spec)
  const name = `${lesson.toLowerCase()}-golden-starter.sb3`
  await writeFile(join(publicDir, name), Buffer.from(bytes))
  console.log(name, bytes.byteLength, 'bytes')
}
