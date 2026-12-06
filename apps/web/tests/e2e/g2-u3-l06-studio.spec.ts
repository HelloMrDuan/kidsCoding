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
import { L06_LEVEL_ORDER, L06_LEVELS } from '../../src/features/lessons/g2-u3-l06/params'
import {
  buildLevelStarterSb3,
  buildStarterSb3,
  L06_BUGGY_PROGRAM,
  L06_REFERENCE_PROGRAM,
  L06_STUDIO_ASSETS,
} from '../../src/features/lessons/g2-u3-l06/studio/build-starter'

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
    // 注入失败：init script 必须在第一次 goto 之前安装——Playwright 只在
    // 导航时执行它，装晚了当前已加载的页面里补丁根本不生效（此前失败根因）。
    // 开关本身仍在 setup 完成后再打开，setup 期间的写库不受影响。
    await page.addInitScript(() => {
      const origPut = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (...args: unknown[]) {
        if ((window as unknown as { __failIdbSave?: boolean }).__failIdbSave) {
          throw new Error('quota')
        }
        return (origPut as (...a: unknown[]) => IDBRequest).apply(this, args)
      }
    })
    if (!(await guiAvailable(page))) {
      test.skip(true, 'GUI 未配置：切关保存需要 GUI host')
    }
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

const GUI_URL = process.env.NEXT_PUBLIC_SCRATCH_GUI_URL ?? ''
const HAS_GUI = GUI_URL !== ''

test.describe('G2-U3-L06 Studio 真实碰撞判定（OPS-075 HOLD）', () => {
  test.skip(
    !HAS_GUI,
    '需要真实 Scratch GUI：设置 NEXT_PUBLIC_SCRATCH_GUI_URL（Studio 碰撞判定用例）',
  )

  async function importSb3(
    page: Page,
    sb3: ArrayBuffer,
    name = 'l06-reference.sb3',
  ) {
    // 文件输入只在关卡面板打开时才在 DOM 里（panelOpen && <aside>），
    // 调用前须先点开面板；hidden 的 file input 可直接 setInputFiles。
    await page.getByTestId('l06-file-input').setInputFiles({
      name,
      mimeType: 'application/x-scratch-project',
      buffer: Buffer.from(sb3),
    })
    // 导入完成才点检查：等“已导入”提示出现（导入与检查互斥，
    // 检查没等导入完成会静默跳过）。
    await expect(page.getByTestId('l06-notice')).toContainText('已导入', {
      timeout: 60000,
    })
  }

  async function withOversizedBasket(sb3: ArrayBuffer): Promise<ArrayBuffer> {
    // 篮子造型换成 100×50（本课要求 80×40）：渲染器永远等不到
    // “造型就绪”，2000ms 后超时抛错——走造型加载异常路径。
    // 只换 SVG 内容，文件名（真实 md5）与 project.json 都不动，
    // GUI 照常导入，异常只在 run-trace 的等造型守卫里触发。
    const zip = await JSZip.loadAsync(sb3)
    zip.file(
      `${L06_STUDIO_ASSETS.basket.md5}.svg`,
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50" viewBox="0 0 100 50"><rect width="100" height="50" fill="#b87a3d"/></svg>',
    )
    return zip.generateAsync({ type: 'arraybuffer' })
  }

  async function canvasCount(page: Page): Promise<number> {
    return page.evaluate(() => document.querySelectorAll('canvas').length)
  }

  test('HOLD 正例：标准作品走 Studio 检查链路，碰篮子得分、三层判定全过（真实 runProjectTrace）', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    // 标准作品：参考做法（一直重复“一颗水果的一生”），第二关。
    // 篮子跟随指针，检查时指针不动、篮子停在 x=0；带种子随机出生点
    // 里恰好有 5 颗落在篮子跨度内（-47、-35、-15、33、46），第 5 颗
    // 在倒计时结束前接住，获胜结束。必须实际走 Studio 页的检查链路
    // （页内动态 import ../run-trace 调 runProjectTrace，再 judgeRun），
    // 不借用沙箱的运行结果当证据。
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(STUDIO_URL)
    await expect(page.getByTestId('l06-check-button')).toBeEnabled({
      timeout: 60000,
    })
    await page.getByTestId('l06-levels-toggle').click()
    await page.getByTestId('l06-level-switch-solve').click()
    await expect(page.getByTestId('l06-level-current-solve')).toBeVisible()
    // 检查按钮启用 = 切关恢复已完成（switching 结束、projectReady），
    // 此时再导入才不会被关卡 starter 覆盖。
    await expect(page.getByTestId('l06-check-button')).toBeEnabled()
    const sb3 = await buildStarterSb3(
      L06_REFERENCE_PROGRAM,
      L06_LEVELS.solve,
    )
    await importSb3(page, sb3)
    await page.getByTestId('l06-check-button').click()
    await expect(page.getByTestId('l06-conclusion')).toContainText(
      '任务达标',
      { timeout: 60000 },
    )
    await expect(page.getByTestId('l06-layer-stage')).toContainText(
      '舞台结果：接满 5 颗，游戏获胜结束，舞台上的得分是 5 分',
    )
    await expect(page.getByTestId('l06-layer-task')).toContainText(
      '任务结果：规则都对——5 次得分都发生在碰到篮子的那一刻，每颗水果只算一次，时间到之后没有再加分',
    )
    // 知识层：出生次数与不同位置数由帧时序决定，只断言 verdict 句式
    // 逐字成立，不把两个计数写死（计数见 fix-632-hold-report.md）。
    await expect(page.getByTestId('l06-layer-knowledge')).toContainText(
      /知识证据：本次程序用上了随机——\d+ 次出生都用了随机积木，一共出现了 \d+ 个不同的位置，每次都不一样/,
    )
    // 检查跑完后，run-trace 建的隐藏画布已经从页面上移除（不泄漏）。
    await expect.poll(() => canvasCount(page)).toBe(0)
  })

  test('HOLD 反例：毛病程序（记分在“如果”外面），三层判定拒绝未连碰篮子的得分', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    // 毛病程序：每下落一步就记分，不检查碰篮子。5 步内得分到 5 触发
    // 获胜，但三层全不过：任务层拒绝未连碰撞的得分、知识层只出生
    // 1 颗，舞台层也不过——最终得分 9 与实际 10 次得分事件对不上
    // （judge 舞台通过条件要求 finalScore===scoreSum）。证明判定
    // 不是“有分就过”。
    // 实测计数（trial job run 47650663428，error-context 快照）：
    // 10 次得分、9 次重复记分、最终得分 9、只出生 1 颗、1 个不同位置。
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(STUDIO_URL)
    await expect(page.getByTestId('l06-check-button')).toBeEnabled({
      timeout: 60000,
    })
    await page.getByTestId('l06-levels-toggle').click()
    await page.getByTestId('l06-level-switch-transferFix').click()
    await expect(
      page.getByTestId('l06-level-current-transferFix'),
    ).toBeVisible()
    await expect(page.getByTestId('l06-check-button')).toBeEnabled()
    const sb3 = await buildStarterSb3(
      L06_BUGGY_PROGRAM,
      L06_LEVELS.transferFix,
    )
    await importSb3(page, sb3, 'l06-buggy.sb3')
    await page.getByTestId('l06-check-button').click()
    await expect(page.getByTestId('l06-conclusion')).toContainText(
      '本次运行：还没达到要求——舞台结果、任务结果、知识证据未通过。',
      { timeout: 60000 },
    )
    await expect(page.getByTestId('l06-layer-stage')).toContainText(
      '舞台结果：舞台上的得分（9）和实际接住的次数对不上',
    )
    await expect(page.getByTestId('l06-layer-task')).toContainText(
      '任务结果：本次任务未达标——10 次得分之前没有确认“碰到篮子？”是真的（没碰到篮子不能得分）；同一颗水果被重复记了 9 次分（一颗只能算一次）',
    )
    await expect(page.getByTestId('l06-layer-knowledge')).toContainText(
      '知识证据：只出生了 1 颗水果、出现了 1 个不同的位置——接力次数太少，还看不出“随机”是每次都不一样',
    )
    await expect.poll(() => canvasCount(page)).toBe(0)
  })

  test('HOLD 资源释放：造型加载异常时检查失败、已占资源已释放，下一次检查照常通过', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(STUDIO_URL)
    await expect(page.getByTestId('l06-check-button')).toBeEnabled({
      timeout: 60000,
    })
    await page.getByTestId('l06-levels-toggle').click()
    await page.getByTestId('l06-level-switch-solve').click()
    await expect(page.getByTestId('l06-level-current-solve')).toBeVisible()
    await expect(page.getByTestId('l06-check-button')).toBeEnabled()
    const bad = await withOversizedBasket(
      await buildStarterSb3(L06_REFERENCE_PROGRAM, L06_LEVELS.solve),
    )
    await importSb3(page, bad, 'l06-oversized-basket.sb3')
    await page.getByTestId('l06-check-button').click()
    await expect(page.getByTestId('l06-notice')).toContainText(
      '造型在 2000ms 内没有就绪',
      { timeout: 60000 },
    )
    // 失败的检查没有在页面上留下隐藏画布（渲染器与 VM 已释放）。
    await expect.poll(() => canvasCount(page)).toBe(0)
    // 失败不污染下一次：导入标准作品再检查，三层全过。
    const good = await buildStarterSb3(
      L06_REFERENCE_PROGRAM,
      L06_LEVELS.solve,
    )
    await importSb3(page, good)
    await page.getByTestId('l06-check-button').click()
    await expect(page.getByTestId('l06-conclusion')).toContainText(
      '任务达标',
      { timeout: 60000 },
    )
    await expect.poll(() => canvasCount(page)).toBe(0)
  })
})
