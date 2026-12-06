/**
 * G2-U3-L06《水果接力挑战》Studio E2E — 真实 Chrome，production build（OPS-075）。
 *
 * 覆盖（与任务书一一对应）：
 * 1. Studio 路由 200 且 GUI iframe 挂载（GUI 未配置时页面如实显示
 *    未配置面板，本用例只断言路由 200 与两种诚实状态之一）。
 * 2. 课程详情页出现试玩入口并链到 Studio——试玩注册已在本 PR
 *    的 lesson-maturity.ts 里落地（G2-U3-L06 →
 *    /studio/scratch/g2-u3-l06），catalog 用例正常跑。
 * 3. 每关 starter 载入后恰好 1 个舞台且角色名与 compileProject 一致：
 *    内容部分在 Node 侧直接生成并解析 starter .sb3 验证（与
 *    build-starter.test.ts 同口径，不冒充读到了 GUI 内部工程）；
 *    浏览器侧逐关切换，断言每关的初始作品都真实载入（检查按钮
 *    在载入完成前禁用、完成后启用，面板显示当前关）。
 * 4. 恢复完成前检查按钮禁用（setup 未完成不放行）。
 * 5. 切关先保存、保存失败不切换：正向用 IndexedDB 核对上一关已
 *    保存；反向用 IDB put 注入失败，断言关卡不切换。
 * 6. 初始化读库失败进 fail-closed：IndexedDB 不可用时不载入初始
 *    作品、检查保持禁用（#629 HOLD 收口 2 同款；旧行为“读不到当
 *    无存档、载入初始作品”已被裁定推翻）。
 *
 * GUI 依赖：浏览器侧用例需要 E2E 服务器配置 NEXT_PUBLIC_SCRATCH_GUI_URL
 * 且 GUI host 可达（与生产/开发环境同一前提）。未配置时这些用例
 * 运行时探测到未配置面板后 skip，不造假通过、不谎报失败。
 */
import { expect, test, type Page } from '@playwright/test'
import JSZip from 'jszip'

import { BASKET_NAME, FRUIT_NAME } from '../../src/features/lessons/g2-u3-l06/compile'
import { L06_LEVEL_ORDER } from '../../src/features/lessons/g2-u3-l06/params'
import { buildLevelStarterSb3 } from '../../src/features/lessons/g2-u3-l06/studio/build-starter'

const STUDIO_URL = '/studio/scratch/g2-u3-l06'
const DETAIL_URL = '/learn/catalog/G2-U3-L06'
const DB_NAME = 'kidscoding-g2-u3-l06'

/** 页面是否配好了 GUI（iframe 挂载）；未配置则显示未配置面板。 */
async function guiAvailable(page: Page): Promise<boolean> {
  await page.goto(STUDIO_URL)
  const iframe = page.getByTestId('l06-gui-iframe')
  const notConfigured = page.getByTestId('l06-gui-not-configured')
  await expect(iframe.or(notConfigured)).toBeVisible({ timeout: 30000 })
  return (await iframe.count()) > 0
}

/** 等 setup 完成：检查按钮从禁用变为可用。 */
async function waitReady(page: Page) {
  await expect(page.getByTestId('l06-check-button')).toBeEnabled({
    timeout: 60000,
  })
}

async function openLevels(page: Page) {
  await page.getByTestId('l06-levels-toggle').click()
  await expect(page.getByTestId('l06-guide')).toBeVisible()
}

/** 读 IndexedDB 里一关的保存记录（null 表示没存过）。 */
async function readStoredLevel(page: Page, levelId: string) {
  // 存档键是 [owner, 关卡 id]（#629 HOLD 收口 1 同款：按 owner 隔离）；E2E 不写死
  // owner，扫全部键、按关卡 id 匹配本浏览器唯一的那条记录。
  return page.evaluate(
    ({ dbName, levelId: id }) =>
      new Promise<{ savedAt: number; byteLength: number } | null>(
        (resolve, reject) => {
          const req = indexedDB.open(dbName, 1)
          req.onerror = () => reject(req.error)
          req.onsuccess = () => {
            const db = req.result
            if (!db.objectStoreNames.contains('projects')) {
              db.close()
              resolve(null)
              return
            }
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
                (key) => key === id || (Array.isArray(key) && key[1] === id),
              )
              if (index < 0) {
                resolve(null)
                return
              }
              const rec = values[index] as
                | { bytes: ArrayBuffer; savedAt: number }
                | undefined
              resolve(
                rec
                  ? { savedAt: rec.savedAt, byteLength: rec.bytes.byteLength }
                  : null,
              )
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
        },
      ),
    { dbName: DB_NAME, levelId },
  )
}

test.describe('G2-U3-L06 Studio（OPS-075）', () => {
  test.setTimeout(180_000)

  test('Studio 路由 200：GUI 已配置时 iframe 挂载，未配置时如实显示未配置面板', async ({
    page,
  }) => {
    const response = await page.goto(STUDIO_URL)
    expect(response?.status()).toBe(200)
    await expect(page.getByTestId('studio-shell')).toBeVisible()
    await expect(page.getByTestId('studio-title')).toContainText(
      '水果接力挑战',
    )
    const iframe = page.getByTestId('l06-gui-iframe')
    const notConfigured = page.getByTestId('l06-gui-not-configured')
    await expect(iframe.or(notConfigured)).toBeVisible({ timeout: 30000 })
  })

  test('课程详情页出现试玩入口并链到 Studio', async ({ page }) => {
    await page.goto(DETAIL_URL)
    await expect(page.getByTestId('scratch-trial-entry')).toHaveAttribute(
      'href',
      STUDIO_URL,
    )
  })

  test('每关 starter：恰好 1 个舞台，角色名与 compileProject 一致，造型是真实 md5 资源', async () => {
    for (const levelId of L06_LEVEL_ORDER) {
      const sb3 = await buildLevelStarterSb3(levelId)
      const zip = await JSZip.loadAsync(sb3)
      const projectFile = zip.file('project.json')
      expect(projectFile).not.toBeNull()
      const project = JSON.parse(await projectFile!.async('string'))
      expect(project.targets.filter((t: { isStage: boolean }) => t.isStage).length).toBe(1)
      expect(project.targets.map((t: { name: string }) => t.name).sort()).toEqual([
        'Stage',
        FRUIT_NAME,
        BASKET_NAME,
      ])
      for (const target of project.targets) {
        for (const costume of target.costumes) {
          expect(costume.assetId).toMatch(/^[0-9a-f]{32}$/)
          expect(zip.file(`${costume.assetId}.svg`)).not.toBeNull()
        }
      }
    }
  })

  test('恢复完成前检查按钮禁用，恢复完成后启用', async ({ page }) => {
    await page.goto(STUDIO_URL)
    const check = page.getByTestId('l06-check-button')
    // setup 未完成时检查保持禁用（页面刚打开即断言，不等它变可用）。
    await expect(check).toBeDisabled()
    if (!(await guiAvailable(page))) {
      test.skip(true, 'GUI 未配置：恢复完成需要 GUI host，跳过启用断言')
    }
    await waitReady(page)
  })

  test('逐关切换：每关初始作品都真实载入，面板显示当前关', async ({
    page,
  }) => {
    if (!(await guiAvailable(page))) {
      test.skip(true, 'GUI 未配置：切关载入需要 GUI host')
    }
    await waitReady(page)
    await openLevels(page)
    // 第一关已是当前关；逐一切到其余三关，每关都等面板切过去。
    for (const levelId of L06_LEVEL_ORDER.slice(1)) {
      await page.getByTestId(`l06-level-switch-${levelId}`).click()
      await expect(
        page.getByTestId(`l06-level-current-${levelId}`),
      ).toBeVisible({ timeout: 30000 })
      await expect(page.getByTestId('l06-check-button')).toBeEnabled()
    }
    await expect(page.getByTestId('l06-passed-count')).toContainText(
      `已通过 0 / ${L06_LEVEL_ORDER.length} 关`,
    )
  })

  test('切关先保存：切到下一关后，上一关的作品已在 IndexedDB 里', async ({
    page,
  }) => {
    if (!(await guiAvailable(page))) {
      test.skip(true, 'GUI 未配置：切关保存需要 GUI host')
    }
    await waitReady(page)
    await expect(await readStoredLevel(page, 'explore')).toBeNull()
    await openLevels(page)
    await page.getByTestId('l06-level-switch-solve').click()
    await expect(
      page.getByTestId('l06-level-current-solve'),
    ).toBeVisible({ timeout: 30000 })
    await expect
      .poll(() => readStoredLevel(page, 'explore'), { timeout: 30000 })
      .not.toBeNull()
    const stored = await readStoredLevel(page, 'explore')
    expect(stored!.byteLength).toBeGreaterThan(1000)
  })

  test('切关保存失败不切换：IDB 写入失败时留在当前关', async ({ page }) => {
    if (!(await guiAvailable(page))) {
      test.skip(true, 'GUI 未配置：切关保存需要 GUI host')
    }
    // 注入失败：setup 完成后再打开开关，此后 IDB put 一律抛错。
    await page.addInitScript(() => {
      const origPut = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (...args: unknown[]) {
        if ((window as unknown as { __failIdbSave?: boolean }).__failIdbSave) {
          throw new Error('quota')
        }
        return (origPut as (...a: unknown[]) => IDBRequest).apply(this, args)
      }
    })
    await waitReady(page)
    await page.evaluate(() => {
      ;(window as unknown as { __failIdbSave?: boolean }).__failIdbSave = true
    })
    await openLevels(page)
    await page.getByTestId('l06-level-switch-solve').click()
    await expect(page.getByTestId('l06-notice')).toContainText(
      '先不切换关卡',
      { timeout: 30000 },
    )
    await expect(
      page.getByTestId('l06-level-current-explore'),
    ).toBeVisible()
    await expect(
      page.getByTestId('l06-level-current-solve'),
    ).toHaveCount(0)
  })

  test('初始化读库失败进 fail-closed：IndexedDB 不可用时不载入初始作品、检查保持禁用', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.indexedDB.open = () => {
        throw new Error('E2E fault injection: IndexedDB unavailable')
      }
    })
    await page.goto(STUDIO_URL)
    // HOLD 收口 2（#629 同款）：读库异常不再当成“无存档”——不载入初始作品、
    // 检查保持禁用，等刷新重试；切关保存失败不切换仍由页面单测覆盖。
    await expect(page.getByTestId('l06-check-button')).toBeDisabled()
    await openLevels(page)
    await expect(page.getByTestId('l06-notice')).toContainText(
      '读不到已保存的作品',
      { timeout: 60000 },
    )
    await expect(page.getByTestId('l06-notice')).toContainText(
      '没有载入初始作品',
    )
  })
})
