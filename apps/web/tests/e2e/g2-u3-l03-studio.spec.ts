/**
 * OPS-072 G2-U3-L03 Studio E2E — real Chrome, production build.
 *
 * 覆盖：
 * 1. Studio 路由 200 且 GUI iframe 挂载（StudioShell 唯一外壳）。
 * 2. 恢复完成前检查按钮禁用（GUI 文档延迟加载时仍禁用），恢复
 *    完成后启用。
 * 3. 每关 starter：检查后保存到本机库的作品恰好 1 个舞台，角色
 *    名与 compileProject 一致（Stage + 礼物），造型内容与 starter
 *    原创 SVG 一致（只容 GUI 的自闭合展开序列化，见 BACKDROP_SVG
 *    注释）——读的是桥接从 GUI 里直读回来的作品，不是生成器自证。
 * 4. 切关先保存：切到下一关后，上一关的作品已存进本机库。
 * 5. 初始化读库失败进 fail-closed：IndexedDB 不可用时不载入初始
 *    作品、检查保持禁用（HOLD 收口 2；旧行为“读不到当无存档、载
 *    入初始作品”已被裁定推翻；保存失败不切换仍由页面单测覆盖）。
 * 6. 课程详情页出现试玩入口并链到 Studio（试玩注册已在本 PR
 *    的 lesson-maturity.ts 里落地，route=/studio/scratch/g2-u3-l03、
 *    e2eSpec=本文件；该用例正常跑）。
 * 7. 保存后真关闭页面、同浏览器上下文重新打开：恢复的作品背景
 *    （及礼物）造型身份与保存时逐项一致；重开后再检查保存，
 *    读回的造型身份仍与保存时一致。
 *
 * 前置条件（fail-closed，不跳过）：NEXT_PUBLIC_SCRATCH_GUI_URL
 * 必须指向已部署的 bridge-host（CI 经仓库变量注入构建）；未配
 * 置时页面渲染 l03-gui-not-configured，本文件的 GUI 用例会明确
 * 失败，而不是静默跳过。每个用例都用全新浏览器上下文，本机库
 * 起始为空。
 */
import { createHash } from 'node:crypto'

import JSZip from 'jszip'
import { expect, test, type Page } from '@playwright/test'

const STUDIO_URL = '/studio/scratch/g2-u3-l03'
const CATALOG_URL = '/learn/catalog/G2-U3-L03'
const DB_NAME = 'kidscoding-g2-u3-l03'

// starter 两幅原创 SVG 原文（与 build-starter.ts 的 SVG_BACKDROP /
// SVG_GIFT 逐字一致；其 md5 分别为 9211560c… / fa62dda4…）。
// 保存作品的身份按“内容”断言，不按 starter 的原始 md5：真实
// Scratch GUI 载入时经 scratch-svg-renderer 重新序列化 SVG，把
// 自闭合标签展开（<rect …/> → <rect …></rect>），图形内容一字
// 不变，但字节变了、assetId（内容 md5）随之改变——本地用同一
// 宿主实测：背景 9211560c… → ff0064f8…、礼物 fa62dda4… →
// 3a8f8a2e…，展开后内容与原文逐元素/逐属性一致；L04/L06 的
// starter 经同一宿主往返同样如此（其 spec 从未断言原始 md5）。
// 因此下面断言：造型名正确、zip 内确有该造型文件、assetId 恰为
// 该文件内容的 md5（不是默认/损坏占位图）、且文件内容与 starter
// 原文只差自闭合展开这一种序列化差异。
const BACKDROP_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#fff4e0"/><rect y="250" width="480" height="110" fill="#f2d9a8"/><circle cx="420" cy="50" r="26" fill="#ffd95a"/></svg>'
const GIFT_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><rect x="5" y="14" width="30" height="22" rx="3" fill="#e0564f" stroke="#9c2f2a" stroke-width="2"/><rect x="18" y="14" width="4" height="22" fill="#ffd95a"/><rect x="5" y="22" width="30" height="4" fill="#ffd95a"/><path d="M20 14c-6-8-12-2-8 1M20 14c6-8 12-2 8 1" fill="none" stroke="#9c2f2a" stroke-width="2"/></svg>'

/** 只消除空元素写法差异（<tag …/> ↔ <tag …></tag>），其余逐字比较。 */
function canonicalSvg(svg: string): string {
  return svg
    .trim()
    .replace(
      /<([a-zA-Z][\w:-]*)((?:\s+[^<>]*?)?)\/>/g,
      '<$1$2></$1>',
    )
}

const LEVELS = [
  { id: 'explore', title: '先猜一猜' },
  { id: 'solve', title: '自己搭程序' },
  { id: 'transferRight', title: '只出现在右半边' },
  { id: 'transferMiddle', title: '只出现在正中间' },
] as const

async function expectGuiConfigured(page: Page) {
  // 未配置 GUI 地址时页面明确提示，本用例不静默跳过。
  await expect(
    page.getByTestId('l03-gui-not-configured'),
    'NEXT_PUBLIC_SCRATCH_GUI_URL 未配置：Studio 页没有挂载 GUI',
  ).toHaveCount(0)
}

async function openStudio(page: Page) {
  const response = await page.goto(STUDIO_URL)
  expect(response?.status()).toBe(200)
  await expectGuiConfigured(page)
  await expect(page.getByTestId('l03-gui-iframe')).toBeAttached()
  await expect(page.getByTestId('studio-shell')).toBeVisible()
  await expect(page.getByTestId('studio-title')).toContainText('随机出现的礼物')
  await expect(page.locator('.kc-app')).toHaveCount(0)
}

/** 恢复完成：检查按钮启用。 */
async function waitRestored(page: Page) {
  await expect(page.getByTestId('l03-check-button')).toBeEnabled({
    timeout: 60000,
  })
}

async function openPanel(page: Page) {
  await page.getByTestId('l03-levels-toggle').click()
  await expect(page.getByTestId('l03-guide')).toBeVisible()
}

/** 从本机库读一关已保存的 .sb3 字节（Node 侧用 JSZip 解析）。 */
async function readSavedBytes(
  page: Page,
  levelId: string,
): Promise<number[] | null> {
  // 存档键是 [owner, 关卡 id]（HOLD 收口 1：按 owner 隔离）；E2E 不写死
  // owner，扫全部键、按关卡 id 匹配本浏览器唯一的那条记录。
  return page.evaluate(
    ({ dbName, level }) =>
      new Promise<number[] | null>((resolve, reject) => {
        const request = indexedDB.open(dbName, 1)
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('projects', 'readonly')
          const store = tx.objectStore('projects')
          const keysRequest = store.getAllKeys()
          const valuesRequest = store.getAll()
          keysRequest.onerror = () => reject(keysRequest.error)
          valuesRequest.onerror = () => reject(valuesRequest.error)
          let keys: unknown[] | null = null
          let values: unknown[] | null = null
          const done = () => {
            if (keys === null || values === null) return
            db.close()
            const index = keys.findIndex(
              (key) => key === level || (Array.isArray(key) && key[1] === level),
            )
            if (index < 0) {
              resolve(null)
              return
            }
            const record = values[index] as
              | { bytes: ArrayBuffer; savedAt: number }
              | undefined
            if (!record) {
              resolve(null)
              return
            }
            resolve(Array.from(new Uint8Array(record.bytes)))
          }
          keysRequest.onsuccess = () => {
            keys = keysRequest.result as unknown[]
            done()
          }
          valuesRequest.onsuccess = () => {
            values = valuesRequest.result as unknown[]
            done()
          }
          tx.oncomplete = () => db.close()
        }
      }),
    { dbName: DB_NAME, level: levelId },
  )
}

async function assertSavedProject(page: Page, levelId: string) {
  const bytes = await readSavedBytes(page, levelId)
  expect(bytes, `本机库里应有 ${levelId} 关保存的作品`).not.toBeNull()
  const zip = await JSZip.loadAsync(Uint8Array.from(bytes!))
  const projectFile = zip.file('project.json')
  expect(projectFile).not.toBeNull()
  const project = JSON.parse(await projectFile!.async('string')) as {
    targets: {
      isStage: boolean
      name: string
      costumes: { assetId: string; name: string; md5ext: string }[]
    }[]
  }
  expect(project.targets).toHaveLength(2)
  expect(
    project.targets.filter((t) => t.isStage).length,
    '恰好 1 个舞台',
  ).toBe(1)
  expect(project.targets.map((t) => t.name).sort()).toEqual([
    'Stage',
    '礼物',
  ])
  const stage = project.targets.find((t) => t.isStage)!
  const gift = project.targets.find((t) => t.name === '礼物')!
  return {
    backdrop: await expectCostumeArtwork(
      zip,
      stage.costumes[0],
      '果园',
      BACKDROP_SVG,
    ),
    gift: await expectCostumeArtwork(zip, gift.costumes[0], '礼物', GIFT_SVG),
  }
}

/**
 * 造型身份断言：名字对、zip 内有文件、assetId 恰为文件内容 md5、
 * 内容与 starter 原文只差 GUI 的自闭合展开序列化（见文件头注释）。
 * 背景被换成默认图、文件丢失或图形被改动时，这里都会失败。
 */
async function expectCostumeArtwork(
  zip: JSZip,
  costume: { assetId: string; name: string; md5ext: string },
  expectedName: string,
  expectedSvg: string,
) {
  expect(costume.name).toBe(expectedName)
  const file = zip.file(costume.md5ext)
  expect(file, `保存的作品里应有造型文件 ${costume.md5ext}`).not.toBeNull()
  const svg = await file!.async('string')
  expect(
    createHash('md5').update(svg).digest('hex'),
    'assetId 应为造型文件内容的 md5',
  ).toBe(costume.assetId)
  expect(canonicalSvg(svg)).toBe(canonicalSvg(expectedSvg))
  // 返回造型身份快照，供保存/关闭/重开前后逐项全等比较：名字、
  // assetId、zip 内文件名与归一后的图形内容任一变化都会被发现。
  return {
    name: costume.name,
    assetId: costume.assetId,
    md5ext: costume.md5ext,
    canonicalSvg: canonicalSvg(svg),
  }
}

test('Studio 路由 200 且 GUI iframe 挂载，StudioShell 为唯一外壳', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openStudio(page)
  const frameBox = await page.getByTestId('l03-gui-iframe').boundingBox()
  expect(frameBox, 'GUI iframe 有尺寸').not.toBeNull()
  expect(frameBox!.height).toBeGreaterThan(400)
  await waitRestored(page)
})

test('恢复完成前检查按钮禁用：GUI 文档延迟 5 秒时仍禁用，恢复后启用', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(STUDIO_URL)
  await expectGuiConfigured(page)
  const guiSrc = await page
    .getByTestId('l03-gui-iframe')
    .getAttribute('src')
  expect(guiSrc, 'GUI iframe 有 src').not.toBeNull()
  // 第二次加载时把 GUI 文档拖住 5 秒：恢复完成前检查必须保持禁用。
  await page.route(guiSrc!, async (route) => {
    await new Promise((r) => setTimeout(r, 5000))
    await route.continue()
  })
  await page.reload()
  await expect(page.getByTestId('l03-check-button')).toBeDisabled()
  await expect(page.getByTestId('l03-check-button')).toBeEnabled({
    timeout: 60000,
  })
})

test('每关 starter：检查后保存的作品恰好 1 个舞台、角色名与 compileProject 一致', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openStudio(page)
  await waitRestored(page)
  await openPanel(page)
  // iframe 节点探针：切关不得重建 GUI iframe。
  await page.evaluate(() => {
    const node = document.querySelector(
      '[data-testid="l03-gui-iframe"]',
    ) as HTMLElement & { __studioProbe?: string }
    ;(window as unknown as { __probeNode?: Element }).__probeNode = node
    node.__studioProbe = 'alive'
  })
  for (const level of LEVELS) {
    if (level.id !== 'explore') {
      await page.getByTestId(`l03-level-switch-${level.id}`).click()
      await expect(page.getByTestId('l03-notice')).toContainText(
        `已切到「${level.title}」`,
      )
    }
    await expect(
      page.getByTestId(`l03-level-current-${level.id}`),
    ).toBeVisible()
    await page.getByTestId('l03-check-button').click()
    await expect(page.getByTestId('l03-result')).toBeVisible({
      timeout: 60000,
    })
    await assertSavedProject(page, level.id)
    // 切关后 GUI iframe 仍是同一个节点。
    const probe = await page.evaluate(() => {
      const held = (window as unknown as { __probeNode?: Element }).__probeNode
      const live = document.querySelector('[data-testid="l03-gui-iframe"]')
      return {
        sameNode: held === live,
        markIntact:
          (held as unknown as HTMLElement & { __studioProbe?: string })
            .__studioProbe === 'alive',
      }
    })
    expect(probe.sameNode).toBe(true)
    expect(probe.markIntact).toBe(true)
  }
})

test('切关先保存：切到下一关后，上一关的作品已存进本机库', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openStudio(page)
  await waitRestored(page)
  await openPanel(page)
  await page.getByTestId('l03-level-switch-solve').click()
  await expect(page.getByTestId('l03-notice')).toContainText(
    '已切到「自己搭程序」',
  )
  await expect(
    page.getByTestId('l03-level-current-solve'),
  ).toBeVisible()
  await assertSavedProject(page, 'explore')
})

test('保存后关闭再重新打开：恢复作品的背景与保存时一致', async ({
  page,
  context,
}) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openStudio(page)
  await waitRestored(page)
  await openPanel(page)
  await expect(page.getByTestId('l03-level-current-explore')).toBeVisible()
  // 完成本关检查触发保存，并读回已保存作品的造型身份快照
  // （背景/礼物的名字、assetId、zip 内文件与归一图形内容）。
  await page.getByTestId('l03-check-button').click()
  await expect(page.getByTestId('l03-result')).toBeVisible({
    timeout: 60000,
  })
  const savedBeforeClose = await assertSavedProject(page, 'explore')

  // 真关闭页面（不是 reload）：同浏览器上下文保留本机库与身份，
  // 随后新开页面重新进入同一课 Studio，走真实恢复路径。
  await page.close()
  const reopened = await context.newPage()
  await reopened.setViewportSize({ width: 1440, height: 900 })
  await openStudio(reopened)
  await waitRestored(reopened)
  await openPanel(reopened)
  await expect(
    reopened.getByTestId('l03-level-current-explore'),
  ).toBeVisible()

  // 重开后本机库里读到的已保存作品，背景（及礼物）造型身份与
  // 保存时逐项全等。
  const savedAfterReopen = await assertSavedProject(reopened, 'explore')
  expect(savedAfterReopen).toEqual(savedBeforeClose)

  // 再点检查保存“已恢复进 GUI 的作品”：若恢复时背景被换成默认
  // 图或丢失，这次保存读回的造型身份就会与保存时不一致。
  await reopened.getByTestId('l03-check-button').click()
  await expect(reopened.getByTestId('l03-result')).toBeVisible({
    timeout: 60000,
  })
  const resavedAfterReopen = await assertSavedProject(reopened, 'explore')
  expect(resavedAfterReopen).toEqual(savedBeforeClose)
})

test('初始化读库失败进 fail-closed：IndexedDB 不可用时不载入初始作品、检查保持禁用', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    window.indexedDB.open = () => {
      throw new Error('E2E fault injection: IndexedDB unavailable')
    }
  })
  await openStudio(page)
  // HOLD 收口 2：读库异常不再当成“无存档”——不载入初始作品、
  // 检查保持禁用，等刷新重试；切关保存失败不切换仍由页面单测覆盖。
  await expect(page.getByTestId('l03-check-button')).toBeDisabled()
  await openPanel(page)
  await expect(page.getByTestId('l03-notice')).toContainText(
    '读不到已保存的作品',
    { timeout: 60000 },
  )
  await expect(page.getByTestId('l03-notice')).toContainText(
    '没有载入初始作品',
  )
})

test('课程详情页出现试玩入口并链到 Studio', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(CATALOG_URL)
    await expect(
      page.getByTestId('catalog-lesson-maturity'),
    ).toContainText('实验可试玩')
    await expect(page.getByTestId('scratch-trial-entry')).toHaveAttribute(
      'href',
      STUDIO_URL,
    )
  },
)
