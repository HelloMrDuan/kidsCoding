// host-css.test.mjs
// OPS-103：390px 积木分类栏挤压回归。prerelease 观察项的根因是线上宿主
// 仍为旧 bridge-host（无移动端 CSS、横向并排挤压编辑区）；树内 host.css
// 的移动布局是修复本体，部署新宿主后生效。本测试锁住关键规则防回退：
// <=1023 上下布局（舞台在上、编辑区整宽）、<=450 编辑区缩放给脚本区留
// 宽度、fit-phone 课程整宽。跑法：node --test host-css.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const css = readFileSync(fileURLToPath(new URL('./host.css', import.meta.url)), 'utf-8')
const html = readFileSync(fileURLToPath(new URL('./host.html', import.meta.url)), 'utf-8')

test('host.html 引用 host.css 且带 viewport', () => {
  assert.match(html, /href="\.\/host\.css"/)
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1"/)
})

test('<=1023px：上下布局，舞台在上、编辑区整宽不被挤压', () => {
  assert.match(css, /@media \(max-width: 1023px\)/)
  assert.match(css, /gui_flex-wrapper"\] \{ flex-direction: column/)
  assert.match(css, /gui_editor-wrapper"\] \{ min-width: 0; width: 100%/)
  assert.match(css, /gui_stage-and-target-wrapper"\] \{ order: -1/)
})

test('<=450px：积木分类栏默认可见可操作，不被挤成边缘一条（OPS-105）', () => {
  // 分类菜单原生 60px 宽被钉死，flex 布局不得把它压没；
  // 收缩的是积木区 wrapper（min-width: 0），不是分类栏。
  assert.match(css, /gui_blocks-wrapper"\] \{ min-width: 0; \}/)
  assert.match(css, /\.blocklyToolbox, #scratch-root \.blocklyToolboxDiv \{ min-width: 60px; flex: 0 0 60px; \}/)
  assert.match(css, /\.blocklyToolboxCategory \{ min-width: 60px; \}/)
  assert.match(css, /\.blocklyToolboxCategoryLabel \{ white-space: nowrap; \}/)
  // 分类栏规则必须在 <=450 媒体查询内（390 默认生效），不是桌面才生效。
  const phoneBlock = css.slice(css.indexOf('@media (max-width: 450px)'))
  assert.match(phoneBlock, /\.blocklyToolboxCategory \{ min-width: 60px/)
})

test('<=450px：编辑区缩放给脚本区留宽度，fit-phone 整宽', () => {
  assert.match(css, /@media \(max-width: 450px\)/)
  assert.match(css, /gui_editor-wrapper"\] \{ width: 125%;[^}]*zoom: \.8/)
  assert.match(css, /data-layout="fit-phone"\] \[class\*="gui_editor-wrapper"\] \{ width: 100%/)
  // OPS-103：角色区全宽，后面的角色不被添加按钮遮住点不到。
  assert.match(css, /gui_stage-and-target-wrapper"\] \{ width: 100%/)
  assert.match(css, /gui_target-wrapper"\] \{ width: 100%/)
})
