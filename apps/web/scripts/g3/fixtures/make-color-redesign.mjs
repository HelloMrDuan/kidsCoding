/**
 * 把 PR #260 的颜色参数示例改造成“第 1 关已重新设计尺寸”的累计答案，
 * 只用于判定测试；不改动原示例文件，也不进入 public。
 */
import { readFile, writeFile } from 'node:fs/promises'
import JSZip from 'jszip'

const source = new URL('./l01-color.sb3', import.meta.url)
const target = new URL('./l01-color-redesign.sb3', import.meta.url)
const zip = await JSZip.loadAsync(await readFile(source))
const project = JSON.parse(await zip.file('project.json').async('string'))
const painter = project.targets.find((item) => item.name === '画笔')
const setSize = painter.blocks.set_size
const changeSize = painter.blocks.change_size
setSize.inputs.VALUE = [1, [4, '30']]
changeSize.inputs.VALUE = [1, [4, '10']]
zip.file('project.json', JSON.stringify(project))
const bytes = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
await writeFile(target, bytes)
console.log('wrote l01-color-redesign.sb3', bytes.length, 'bytes')
