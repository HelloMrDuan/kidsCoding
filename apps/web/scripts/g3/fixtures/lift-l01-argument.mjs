/**
 * 把 L01 初始工程里悬空的“size”参数积木改成舞台上可拖动的独立积木。
 *
 * 原工程 (l01-starter.sb3) 里 argument_reporter_string_number 的 parent 指向
 * move_star，但并没有接进任何输入口，Scratch 会把它丢掉，孩子就无法把参数
 * 拖进“移动 20 步”。这里把它设为顶层积木并放在定义积木旁边，行为不变。
 *
 * 用法（在 apps/web 下）：node scripts/g3/fixtures/lift-l01-argument.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import JSZip from 'jszip'

const here = dirname(fileURLToPath(import.meta.url))
const source = join(here, 'l01-starter.sb3')
const target = join(here, '..', '..', '..', 'public', 'scratch-samples', 'g3-u1-l01-golden-starter.sb3')

const zip = await JSZip.loadAsync(await readFile(source))
const project = JSON.parse(await zip.file('project.json').async('string'))
const sprite = project.targets.find((item) => item.name === '画笔')
const argument = sprite.blocks.arg_size
if (!argument || argument.opcode !== 'argument_reporter_string_number') {
  throw new Error('工程里找不到 size 参数积木')
}
argument.parent = null
argument.topLevel = true
argument.x = 260
argument.y = 280
zip.file('project.json', JSON.stringify(project))
await writeFile(target, Buffer.from(await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })))
console.log('patched', target)
