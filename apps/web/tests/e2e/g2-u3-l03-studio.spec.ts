/**
 * OPS-072 G2-U3-L03 Studio E2E — real Chrome, production build.
 *
 * 覆盖：
 * 1. Studio 路由 200 且 GUI iframe 挂载（StudioShell 唯一外壳）。
 * 2. 恢复完成前检查按钮禁用（GUI 文档延迟加载时仍禁用），恢复
 *    完成后启用。
 * 3. 每关 starter：检查后保存到本机库的作品恰好 1 个舞台，角色
 *    名与 compileProject 一致（Stage + 礼物），造型是真实 md5
 *    资源——读的是桥接从 GUI 里直读回来的作品，不是生成器自证。
 * 4. 切关先保存：切到下一关后，上一关的作品已存进本机库。
 * 5. 保存失败不切换：IndexedDB 不可用时切关被拦住，停在当前关。
 * 6. 课程详情页出现试玩入口并链到 Studio（fixme：依赖协调员
 *    后续在 lesson-maturity.ts 里加 G2-U3-L03 的试玩注册，
 *    route=/studio/scratch/g2-u3-l03、e2eSpec=本文件；注册前
 *    不跑，注册后去掉 fixme）。
 *
 * 前置条件（fail-closed，不跳过）：NEXT_PUBLIC_SCRATCH_GUI_URL
 * 必须指向已部署的 bridge-host（CI 经仓库变量注入构建）；未配
 * 置时页面渲染 l03-gui-not-configured，本文件的 GUI 用例会明确
 * 失败，而不是静默跳过。每个用例都用全新浏览器上下文，本机库
 * 起始为空。
 */
import JSZip from 'jszip'
import { expect, test, type Page } from '@playwright/test'

const STUDIO_URL = '/studio/scratch/g2-u3-l03'
const CATALOG_URL = '/learn/catalog/G2-U3-L03'
const DB_NAME = 'kidscoding-g2-u3-l03'

const BACKDROP_MD5 = '9211560c23ba387d6b4fec1d96fda899'
const GIFT_MD5 = 'fa62dda4e8a2b00a89c5362957346ee9'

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
  return page.evaluate(
    ({ dbName, key }) =>
      new Promise<number[] | null>((resolve, reject) => {
        const request = indexedDB.open(dbName, 1)
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('projects', 'readonly')
          const get = tx.objectStore('projects').get(key)
          get.onsuccess = () => {
            const record = get.result as
              | { bytes: ArrayBuffer; savedAt: number }
              | undefined
            if (!record) {
              db.close()
              resolve(null)
              return
            }
            resolve(Array.from(new Uint8Array(record.bytes)))
          }
          get.onerror = () => reject(get.error)
          tx.oncomplete = () => db.close()
        }
      }),
    { dbName: DB_NAME, key: levelId },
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
      costumes: { assetId: string }[]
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
  expect(stage.costumes[0].assetId).toBe(BACKDROP_MD5)
  expect(gift.costumes[0].assetId).toBe(GIFT_MD5)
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

test('保存失败不切换：IndexedDB 不可用时切关被拦住，停在当前关', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    window.indexedDB.open = () => {
      throw new Error('E2E fault injection: IndexedDB unavailable')
    }
  })
  await openStudio(page)
  // 恢复读库失败也不静默成功：无存档时载入初始作品，检查仍可启用。
  await waitRestored(page)
  await openPanel(page)
  await page.getByTestId('l03-level-switch-solve').click()
  await expect(page.getByTestId('l03-notice')).toContainText(
    '没能保存到本机，先不切换关卡',
  )
  await expect(
    page.getByTestId('l03-level-current-explore'),
  ).toBeVisible()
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
