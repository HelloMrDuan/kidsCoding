import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { checkButton, openLesson, selectPrediction } from './_fixtures/scratch-golden-edit'

/**
 * OPS-091（R4）访客身份隔离真实浏览器验收。
 *
 * 覆盖 duan 特别要求的浏览器层证据：首访 Cookie 生成与当次请求身份一致、
 * 并发首访收敛、刷新/重开恢复、A/B 访客切换隔离（作品/草稿/进度/练习）、
 * 提交进行中 owner 切换的在途保存隔离、
 * Cookie 失效 fail-closed、绑定登录不丢访客数据。
 *
 * 口径说明（不虚报）：
 * - 两个 browser context = 两个独立访客（各自 cookie jar + 存储）；
 *   相同 Cookie 是同一身份，本 spec 不把同 context 多 page 说成隔离。
 * - E2E 服务器无真实 Supabase（NEXT_PUBLIC_SUPABASE_URL 为空），服务端
 *   user:<id> 切换不在本 spec 覆盖内（create-owner / draft-identity 单元
 *   测试覆盖）；绑定用例用既有 GoTrue route mock 证明访客 cookie 保留、
 *   本机作品不被自动迁移/删除。
 * - 进度用例按真实 owner-scoped 键格式写入信封后验证读取隔离；进度写入
 *   路径（完成课程）由课程 E2E 与 local-progress 单元测试覆盖，不在此重复。
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function guestCookie(context: BrowserContext) {
  const cookies = await context.cookies()
  return cookies.find((cookie) => cookie.name === 'kc_guest_id')
}

async function ownerViaApi(page: Page): Promise<string | null> {
  return page.evaluate(async () => {
    const response = await fetch('/api/lesson-draft-owner', { cache: 'no-store' })
    const body = (await response.json()) as { owner?: unknown }
    return typeof body.owner === 'string' ? body.owner : null
  })
}

type StoredWorkRow = { id: string; name: string; owner: string; language: string }

async function idbWorks(page: Page): Promise<StoredWorkRow[]> {
  return page.evaluate(async () => {
    const rows = await new Promise<Array<Record<string, unknown>>>((resolve, reject) => {
      const request = indexedDB.open('kidscoding-create')
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        if (!db.objectStoreNames.contains('works')) {
          db.close()
          resolve([])
          return
        }
        const getAll = db.transaction('works', 'readonly').objectStore('works').getAll()
        getAll.onerror = () => reject(getAll.error)
        getAll.onsuccess = () => {
          db.close()
          resolve(getAll.result as Array<Record<string, unknown>>)
        }
      }
    })
    return rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      owner: String(row.owner),
      language: String(row.language),
    }))
  })
}

async function localKeys(page: Page): Promise<string[]> {
  return page.evaluate(() => Object.keys(window.localStorage))
}

/** 在 /create 新建一个 Python 作品并回到列表，返回作品行数断言前的页面。 */
async function createPythonWork(page: Page) {
  await page.goto('/create')
  await expect(page.getByRole('heading', { name: '创作中心' })).toBeVisible()
  await page.getByRole('button', { name: '新建 Python 作品' }).click()
  await page.waitForURL(/\/create\/python\//, { timeout: 30_000 })
  await page.goto('/create')
  await expect(page.getByTestId('python-work-row').first()).toBeVisible({ timeout: 30_000 })
}

test.describe('OPS-091 访客身份隔离', () => {
  test('首访即生成 kc_guest_id 且当次请求身份一致，作品 owner 绑定该访客', async ({ page, context }) => {
    // 首个文档请求直达 /create：proxy 当次 mint 并注入，服务端身份源
    // 必须在同一请求里解析出 guest:<id>，而不是锁定页或裸 guest。
    await page.goto('/create')
    await expect(page.getByRole('heading', { name: '创作中心' })).toBeVisible()
    await expect(page.getByText('当前是此浏览器的访客作品库。')).toBeVisible()
    await expect(page.getByText('暂时无法核对账号')).toHaveCount(0)

    const cookie = await guestCookie(context)
    expect(cookie, '首访响应必须种下 kc_guest_id').toBeTruthy()
    expect(cookie!.value).toMatch(UUID_PATTERN)
    expect(cookie!.httpOnly).toBe(true)
    expect(cookie!.path).toBe('/')
    const days = (cookie!.expires * 1000 - Date.now()) / 86_400_000
    expect(days).toBeGreaterThan(29)
    expect(days).toBeLessThan(31)

    expect(await ownerViaApi(page)).toBe(`guest:${cookie!.value}`)

    await createPythonWork(page)
    const works = await idbWorks(page)
    expect(works).toHaveLength(1)
    expect(works[0].owner).toBe(`guest:${cookie!.value}`)
  })

  test('刷新与同浏览器重开页面后身份不变、作品可恢复', async ({ page, context }) => {
    await createPythonWork(page)
    const before = await guestCookie(context)
    expect(before).toBeTruthy()

    await page.reload()
    await expect(page.getByTestId('python-work-row')).toHaveCount(1)
    expect((await guestCookie(context))!.value).toBe(before!.value)
    expect(await ownerViaApi(page)).toBe(`guest:${before!.value}`)

    const reopened = await context.newPage()
    await reopened.goto('/create')
    await expect(reopened.getByTestId('python-work-row')).toHaveCount(1)
    expect(await ownerViaApi(reopened)).toBe(`guest:${before!.value}`)
  })

  test('A/B 两个访客的作品互不可见，owner 各绑各的 cookie', async ({ browser }) => {
    const contextA = await browser.newContext()
    const contextB = await browser.newContext()
    try {
      const pageA = await contextA.newPage()
      const pageB = await contextB.newPage()

      await createPythonWork(pageA)
      const cookieA = await guestCookie(contextA)

      await pageB.goto('/create')
      await expect(pageB.getByText('这里还没有作品。')).toBeVisible()
      await expect(pageB.getByTestId('python-work-row')).toHaveCount(0)
      const cookieB = await guestCookie(contextB)
      expect(cookieB!.value).toMatch(UUID_PATTERN)
      expect(cookieB!.value).not.toBe(cookieA!.value)

      await createPythonWork(pageB)
      await pageA.reload()
      await expect(pageA.getByTestId('python-work-row')).toHaveCount(1)
      await expect(pageB.getByTestId('python-work-row')).toHaveCount(1)

      const worksA = await idbWorks(pageA)
      const worksB = await idbWorks(pageB)
      expect(worksA.map((work) => work.owner)).toEqual([`guest:${cookieA!.value}`])
      expect(worksB.map((work) => work.owner)).toEqual([`guest:${cookieB!.value}`])
    } finally {
      await contextA.close()
      await contextB.close()
    }
  })

  test('并发首访（双 page 同时首载）收敛到单一身份且后续恒定', async ({ context }) => {
    // 语义如实说明：两 tab 竞态首载可能各 mint 一 id，浏览器保留最后
    // 落地的 cookie；收敛后所有页面与后续写入必须恒定用这一个身份。
    const page1 = await context.newPage()
    const page2 = await context.newPage()
    await Promise.all([page1.goto('/create'), page2.goto('/create')])
    await expect(page1.getByText('当前是此浏览器的访客作品库。')).toBeVisible()
    await expect(page2.getByText('当前是此浏览器的访客作品库。')).toBeVisible()

    await Promise.all([page1.reload(), page2.reload()])
    const cookie = await guestCookie(context)
    expect(cookie!.value).toMatch(UUID_PATTERN)
    expect(await ownerViaApi(page1)).toBe(`guest:${cookie!.value}`)
    expect(await ownerViaApi(page2)).toBe(`guest:${cookie!.value}`)

    await createPythonWork(page1)
    const works = await idbWorks(page1)
    expect(works).toHaveLength(1)
    expect(works[0].owner).toBe(`guest:${cookie!.value}`)

    await page2.reload()
    await expect(page2.getByTestId('python-work-row')).toHaveCount(1)
    expect((await guestCookie(context))!.value).toBe(cookie!.value)
  })

  test('草稿（onboarding 会话）按 owner 隔离：B 无 A 的会话', async ({ browser }) => {
    const contextA = await browser.newContext()
    const contextB = await browser.newContext()
    try {
      const pageA = await contextA.newPage()
      const pageB = await contextB.newPage()

      await pageA.goto('/onboarding/age')
      await expect(pageA.getByTestId('age-band-form')).toBeVisible()
      // 等客户端 owner 解析完成再点，避免 fail-closed 窗口内写入被拒。
      await expect.poll(() => ownerViaApi(pageA)).toMatch(/^guest:/)
      const cookieA = await guestCookie(contextA)
      await pageA.getByTestId('age-band-age_9_12').click()
      await pageA.waitForURL('**/onboarding/check')
      await expect(pageA.getByTestId('onboarding-privacy-note')).toBeVisible()

      const scopedKeyA = `kids-lesson-owner-v1:${encodeURIComponent(`guest:${cookieA!.value}`)}:kc-onboarding`
      expect(await localKeys(pageA)).toContain(scopedKeyA)

      // B 没有 A 的会话：直达 check 被送回 age，且 B 存储里没有 A 的键。
      await pageB.goto('/onboarding/check')
      await pageB.waitForURL('**/onboarding/age')
      await expect(pageB.getByTestId('age-band-form')).toBeVisible()
      expect(await localKeys(pageB)).not.toContain(scopedKeyA)

      // A 刷新后会话仍在（不被送回 age）。
      await pageA.reload()
      await expect(pageA.getByTestId('onboarding-privacy-note')).toBeVisible()
      expect(pageA.url()).toContain('/onboarding/check')
    } finally {
      await contextA.close()
      await contextB.close()
    }
  })

  test('学习进度按 owner 隔离：A 的星星/卡片 B 看不到', async ({ browser }) => {
    const contextA = await browser.newContext()
    const contextB = await browser.newContext()
    try {
      const pageA = await contextA.newPage()
      const pageB = await contextB.newPage()

      await pageA.goto('/cards')
      const cookieA = await guestCookie(contextA)
      expect(cookieA).toBeTruthy()
      const scopedProgressKey = `kids-progress-owner-v1:${encodeURIComponent(`guest:${cookieA!.value}`)}:kc-progress`
      await pageA.evaluate(
        ({ key }) => {
          window.localStorage.setItem(
            key,
            JSON.stringify({
              completedLessonIds: ['lesson-01-forest-hello'],
              currentLessonId: 'lesson-02-forest-greeting',
              stars: 7,
              badgeIds: ['first-project'],
              cardIds: ['theme-forest-fox'],
              streakDays: 2,
              completedProjectIds: ['lesson-01-forest-hello'],
              projectSnapshots: [],
            }),
          )
        },
        { key: scopedProgressKey },
      )
      await pageA.reload()
      await expect(pageA.getByTestId('cards-star-count')).toContainText('7')
      await expect(pageA.getByTestId('collection-card-theme-forest-fox')).toHaveAttribute('data-earned', 'true')

      await pageB.goto('/cards')
      await expect(pageB.getByTestId('cards-heading')).toBeVisible()
      await expect(pageB.getByTestId('cards-star-count')).toContainText('0')
      await expect(pageB.getByTestId('collection-card-theme-forest-fox')).toHaveAttribute('data-earned', 'false')
      expect(await localKeys(pageB)).not.toContain(scopedProgressKey)
    } finally {
      await contextA.close()
      await contextB.close()
    }
  })

  test('练习记录按 owner 隔离：A 通过后 B 仍是未完成', async ({ browser }) => {
    // Two full practice-page loads plus a reload: the 30s default test
    // timeout is shorter than this case's own inner waits on CI.
    test.setTimeout(180_000)
    const contextA = await browser.newContext()
    const contextB = await browser.newContext()
    try {
      const pageA = await contextA.newPage()
      const pageB = await contextB.newPage()

      await pageA.goto('/learn/practice/G0-U1-L01')
      await expect(pageA.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
      await expect(pageA.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
      const cookieA = await guestCookie(contextA)
      expect(cookieA).toBeTruthy()

      // OPS-088 V3 工作台：点按添加工具收在折叠区里，先展开再拼（同 ops-063）。
      const tools = pageA.getByTestId('golden-block-tools')
      if (!(await tools.evaluate((el) => (el.parentElement as HTMLDetailsElement).open))) await tools.click()
      await pageA.getByTestId('lesson-clear-program').click()
      for (const type of ['when_start', 'move_right_cell', 'move_right_cell']) {
        await pageA.getByTestId(`lesson-add-${type}`).click()
      }
      await pageA.getByTestId('ws-run-toggle').click()
      await expect(pageA.getByTestId('practice-status')).toHaveAttribute('data-run', 'passed', { timeout: 15_000 })
      await expect(pageA.getByTestId('practice-status')).toContainText('已完成')
      await expect(pageA.getByTestId('studio-save-chip')).toHaveAttribute('data-state', 'saved')

      const keysA = await localKeys(pageA)
      expect(keysA.some((key) => key.startsWith(`kids-post-practice-v1:guest:${cookieA!.value}:`))).toBe(true)

      await pageA.reload()
      await expect(pageA.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
      await expect(pageA.getByTestId('practice-status')).toContainText('已完成')

      await pageB.goto('/learn/practice/G0-U1-L01')
      await expect(pageB.getByTestId('practice-runner-basic')).toBeVisible({ timeout: 30_000 })
      await expect(pageB.getByTestId('lesson-blockly-workspace').locator('svg.blocklySvg')).toBeVisible({ timeout: 60_000 })
      await expect(pageB.getByTestId('practice-status')).not.toContainText('已完成')
      const keysB = await localKeys(pageB)
      expect(keysB.some((key) => key.includes(cookieA!.value))).toBe(false)
    } finally {
      await contextA.close()
      await contextB.close()
    }
  })

  test('绑定登录（mock）保留访客 cookie，本机作品不被自动迁移或删除', async ({ page, context }) => {
    await createPythonWork(page)
    const before = await guestCookie(context)
    expect(before).toBeTruthy()

    // 既有 GoTrue route mock 模式（见 bind-cleanup.spec.ts）；token 为
    // 本地生成的假 JWT，仅供客户端会话解析，不是真实凭证。
    const b64 = (value: unknown) =>
      Buffer.from(JSON.stringify(value)).toString('base64url')
    const fakeJwt = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
      sub: 'e2e-fake-user',
      email: 'family@example.com',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })}.e2e-fake-signature`
    await page.route(/\/auth\/v1\/settings/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ external: { email: true, phone: true } }),
      })
    })
    await page.route(/\/auth\/v1\/otp/, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
    })
    await page.route(/\/auth\/v1\/verify/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: fakeJwt,
          refresh_token: 'e2e-fake-refresh-token',
          token_type: 'bearer',
          expires_in: 3600,
          user: { id: 'e2e-fake-user', email: 'family@example.com' },
        }),
      })
    })
    await page.route(/\/api\/bind-account$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      })
    })

    await page.goto('/auth/bind')
    await page.getByLabel('邮箱或手机号').fill('family@example.com')
    await page.getByRole('button', { name: '发送验证码' }).click()
    await expect(page.getByTestId('bind-account-submit')).toBeVisible()
    await page.getByLabel('验证码').fill('123456')
    await page.getByTestId('bind-account-submit').click()
    await page.waitForURL('**/parent/overview', { timeout: 15_000 })

    // 登录/绑定不清除 kc_guest_id；访客本机作品不自动归入账号、不删除。
    expect((await guestCookie(context))!.value).toBe(before!.value)
    await page.goto('/create')
    await expect(page.getByTestId('python-work-row')).toHaveCount(1)
    const works = await idbWorks(page)
    expect(works).toHaveLength(1)
    expect(works[0].owner).toBe(`guest:${before!.value}`)
  })

  test('Cookie 缺失/畸形/失效一律 fail-closed，绝不回退裸 guest', async ({ page, context, request }) => {
    // OPS-108: 无 cookie 直查身份接口主动铸游客身份并落 cookie，
    // owner 是 guest:<uuid>，绝不是共享裸 guest，也不再永远 null 卡死。
    const anonymous = await request.get('/api/lesson-draft-owner')
    expect(anonymous.ok()).toBe(true)
    const anonymousBody = (await anonymous.json()) as { owner?: unknown }
    expect(anonymousBody.owner).toMatch(
      /^guest:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    )
    expect(anonymous.headers()['set-cookie'] ?? '').toContain(
      `kc_guest_id=${String(anonymousBody.owner).slice('guest:'.length)}`,
    )

    // 畸形 cookie 首访：proxy 重新 mint 合法 UUID，页面不锁定。
    await context.addCookies([
      { name: 'kc_guest_id', value: 'not-a-uuid', domain: '127.0.0.1', path: '/' },
    ])
    await page.goto('/create')
    await expect(page.getByText('当前是此浏览器的访客作品库。')).toBeVisible()
    const reminted = await guestCookie(context)
    expect(reminted!.value).toMatch(UUID_PATTERN)
    expect(await ownerViaApi(page)).toBe(`guest:${reminted!.value}`)

    // cookie 失效（被清）后是新访客：旧作品不列出、不被新身份认领，
    // 旧行保留在库中（不删除、不改 owner）。
    await createPythonWork(page)
    await context.clearCookies()
    await page.reload()
    await expect(page.getByText('这里还没有作品。')).toBeVisible()
    await expect(page.getByTestId('python-work-row')).toHaveCount(0)
    const fresh = await guestCookie(context)
    expect(fresh!.value).toMatch(UUID_PATTERN)
    expect(fresh!.value).not.toBe(reminted!.value)
    const works = await idbWorks(page)
    expect(works).toHaveLength(1)
    expect(works[0].owner).toBe(`guest:${reminted!.value}`)
  })

  test('提交进行中切换 owner：A 的在途保存只落 A 键，B 不继承草稿/进度/判定', async ({ page, context }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const B_ID = '00000000-0000-4000-8000-000000000091'
    const draftKey = (owner: string) =>
      `kids-lesson-owner-v1:${encodeURIComponent(owner)}:kidscoding-draft:G0-U1-L01`
    const readKey = (key: string) => page.evaluate((k) => localStorage.getItem(k), key)
    const programLength = async (owner: string) => {
      const raw = await readKey(draftKey(owner))
      if (!raw) return -1
      const parsed = JSON.parse(raw) as { script?: { programs?: Record<string, unknown[]> } }
      return parsed.script?.programs?.['leave-treehouse']?.length ?? -1
    }

    // Guest A opens the grid studio and really observes the error lab, then
    // edits (adds 开始时): an autosave is now pending (1000ms debounce).
    await page.goto('/studio/blockly/grid/G0-U1-L01')
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    const a = await guestCookie(context)
    expect(a).toBeTruthy()
    const ownerA = `guest:${a!.value}`
    const ownerB = `guest:${B_ID}`
    expect(await ownerViaApi(page)).toBe(ownerA)
    await page.getByTestId('ws-run-toggle').click()
    await expect(page.getByTestId('grid-feedback')).toHaveAttribute('data-tone', 'error', { timeout: 15_000 })
    const tools = page.getByTestId('golden-block-tools')
    if ((await tools.count()) > 0 && !(await tools.evaluate((el) => el.parentElement?.hasAttribute('open')))) {
      await tools.click()
    }
    await page.getByTestId('lesson-add-when_start').click()
    await expect(page.getByTestId('grid-block-1')).toContainText('向右走一格')

    // Owner switches to B while A's autosave is still in flight. Hold the
    // identity re-check (focus verify) open so the debounce fires inside the
    // unconfirmed window: the pending write must land under A, never B.
    let releaseVerify!: () => void
    const verifyHeld = new Promise<void>((resolve) => { releaseVerify = resolve })
    await page.route('**/api/lesson-draft-owner', async (route) => {
      await verifyHeld
      await route.continue()
    })
    await context.addCookies([
      { name: 'kc_guest_id', value: B_ID, url: new URL(page.url()).origin },
    ])
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await page.waitForTimeout(1_600)
    expect(await readKey(draftKey(ownerB))).toBeNull()
    expect(await programLength(ownerA)).toBe(2)
    const savedA = await readKey(draftKey(ownerA))
    expect((await localKeys(page)).filter((k) => k.includes(encodeURIComponent(ownerB)))).toEqual([])

    // Identity re-check completes: the mounted A classroom locks instead of
    // continuing under B.
    releaseVerify()
    await expect(page.getByText(/当前账号无法确认，课堂草稿已锁定/)).toBeVisible({ timeout: 15_000 })

    // Reload as B: fresh starter, no inherited draft/progress/judgment,
    // nothing written under B, A's saved draft byte-identical.
    await page.reload()
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('grid-step-progress')).toContainText('第 1 /')
    await expect(page.getByTestId('grid-block-1')).toHaveCount(0)
    expect(await readKey(draftKey(ownerB))).toBeNull()
    // A's draft content is unchanged (the lock unmount may re-save the same
    // script under A with a fresh savedAt; the script itself must not move).
    const afterA = JSON.parse((await readKey(draftKey(ownerA)))!) as { script: unknown }
    expect(afterA.script).toEqual((JSON.parse(savedA!) as { script: unknown }).script)
    expect((await localKeys(page)).filter((k) => k.includes(encodeURIComponent(ownerB)))).toEqual([])

    // Back to A (restore A's cookie): A's own in-flight-saved draft returns.
    await context.addCookies([
      { name: 'kc_guest_id', value: a!.value, url: new URL(page.url()).origin },
    ])
    await page.reload()
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('grid-block-0')).toContainText('开始时')
    await expect(page.getByTestId('grid-block-1')).toContainText('向右走一格')
    expect(await programLength(ownerA)).toBe(2)
  })

  test('历史作品独占认领：B 与旧书签不能取得，删除后刷新/重开/书签均不复活', async ({ page, context }) => {
    test.setTimeout(180_000)
    const B_ID = '00000000-0000-4000-8000-000000000092'
    await page.goto('/create')
    await expect(page.getByText('这里还没有作品。')).toBeVisible()
    const a = await guestCookie(context)
    expect(a).toBeTruthy()

    // Seed a pre-OPS-091 legacy free-create work exactly as base stored it.
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('kidscoding-free-create', 1)
        request.onupgradeneeded = () => {
          request.result.createObjectStore('projects', { keyPath: 'id' })
          request.result.createObjectStore('meta')
        }
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('projects', 'readwrite')
          tx.objectStore('projects').put({
            id: 'legacy-hold-1',
            name: '旧作品甲',
            sb3: new Uint8Array([80, 75, 3, 4]).buffer,
            savedAt: 1234,
            byteLength: 4,
          })
          tx.oncomplete = () => { db.close(); resolve() }
          tx.onerror = () => reject(tx.error)
        }
      })
    })

    // A claims it through the normal list migration.
    await page.reload()
    await expect(page.getByTestId('scratch-work-row')).toHaveCount(1)
    await expect(page.getByTestId('scratch-work-row')).toContainText('旧作品甲')

    // B (different guest cookie, same browser storage) sees nothing and
    // the old bookmark cannot hand the work to B.
    await context.addCookies([
      { name: 'kc_guest_id', value: B_ID, url: new URL(page.url()).origin },
    ])
    await page.goto('/create')
    await expect(page.getByText('这里还没有作品。')).toBeVisible()
    await expect(page.getByTestId('scratch-work-row')).toHaveCount(0)
    await page.goto('/studio/scratch/free/legacy-hold-1')
    await expect(page.getByTestId('legacy-free-create-missing')).toBeVisible({ timeout: 30_000 })

    // Back to A: delete through the UI; refresh, reopen and the old
    // bookmark must all stay empty while the legacy original is preserved.
    await context.addCookies([
      { name: 'kc_guest_id', value: a!.value, url: new URL(page.url()).origin },
    ])
    await page.goto('/create')
    await expect(page.getByTestId('scratch-work-row')).toHaveCount(1)
    page.once('dialog', (dialog) => void dialog.accept())
    await page.getByTestId('scratch-work-row').getByRole('button', { name: '删除' }).click()
    await expect(page.getByTestId('scratch-work-row')).toHaveCount(0)
    await page.reload()
    await expect(page.getByText('这里还没有作品。')).toBeVisible()
    const reopened = await context.newPage()
    await reopened.goto('/create')
    await expect(reopened.getByText('这里还没有作品。')).toBeVisible()
    await reopened.goto('/studio/scratch/free/legacy-hold-1')
    await expect(reopened.getByTestId('legacy-free-create-missing')).toBeVisible({ timeout: 30_000 })
    const legacyStillThere = await reopened.evaluate(async () => {
      return new Promise<boolean>((resolve, reject) => {
        const request = indexedDB.open('kidscoding-free-create')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const get = db.transaction('projects', 'readonly').objectStore('projects').get('legacy-hold-1')
          get.onerror = () => reject(get.error)
          get.onsuccess = () => { db.close(); resolve(get.result !== undefined) }
        }
      })
    })
    expect(legacyStillThere).toBe(true)
  })

  test('升级前裸 guest 存档升级后合法恢复，其他访客不继承', async ({ page, context }) => {
    const B_ID = '00000000-0000-4000-8000-000000000093'
    await page.goto('/cards')
    await expect(page.getByTestId('cards-heading')).toBeVisible()
    // Historical bare-`guest` scoped progress envelope (pre-cookie format).
    await page.evaluate(() => {
      window.localStorage.setItem(
        'kids-progress-owner-v1:guest:kc-progress',
        JSON.stringify({
          completedLessonIds: ['lesson-01-forest-hello'],
          currentLessonId: 'lesson-02-forest-greeting',
          stars: 5,
          badgeIds: [],
          cardIds: ['theme-forest-fox'],
          streakDays: 1,
          completedProjectIds: [],
          projectSnapshots: [],
        }),
      )
      window.localStorage.setItem('kc-progress-owner-v1', 'guest')
    })
    await page.reload()
    await expect(page.getByTestId('cards-star-count')).toContainText('5')
    await expect(page.getByTestId('collection-card-theme-forest-fox')).toHaveAttribute('data-earned', 'true')

    // Another guest in the same browser does not inherit the claimed archive.
    await context.addCookies([
      { name: 'kc_guest_id', value: B_ID, url: new URL(page.url()).origin },
    ])
    await page.reload()
    await expect(page.getByTestId('cards-star-count')).toContainText('0')
    await expect(page.getByTestId('collection-card-theme-forest-fox')).toHaveAttribute('data-earned', 'false')
  })

  test('可控服务端身份源 user:A→user:B 切换隔离', async ({ page }) => {
    let currentOwner = 'user:hold-a'
    await page.route('**/api/lesson-draft-owner', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ owner: currentOwner }),
      })
    })
    await page.goto('/cards')
    await expect(page.getByTestId('cards-heading')).toBeVisible()
    const progressKey = (owner: string) =>
      `kids-progress-owner-v1:${encodeURIComponent(owner)}:kc-progress`
    await page.evaluate((key) => {
      window.localStorage.setItem(key, JSON.stringify({
        completedLessonIds: ['lesson-01-forest-hello'],
        currentLessonId: 'lesson-02-forest-greeting',
        stars: 7,
        badgeIds: [],
        cardIds: ['theme-forest-fox'],
        streakDays: 2,
        completedProjectIds: [],
        projectSnapshots: [],
      }))
    }, progressKey('user:hold-a'))
    await page.reload()
    await expect(page.getByTestId('cards-star-count')).toContainText('7')

    // Identity source switches to user B: A's progress must disappear
    // from view and stay byte-identical in storage; nothing lands under B.
    currentOwner = 'user:hold-b'
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.getByTestId('cards-star-count')).toContainText('0')
    await expect(page.getByTestId('collection-card-theme-forest-fox')).toHaveAttribute('data-earned', 'false')
    const keys = await localKeys(page)
    expect(keys.filter((k) => k.includes(encodeURIComponent('user:hold-b')))).toEqual([])
    expect(keys).toContain(progressKey('user:hold-a'))
  })

  test('guest→user 在途提交隔离：访客在途保存不落入登录账号命名空间', async ({ page, context }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/studio/blockly/grid/G0-U1-L01')
    await expect(page.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    const a = await guestCookie(context)
    expect(a).toBeTruthy()
    const guestOwner = `guest:${a!.value}`
    const draftKey = (owner: string) =>
      `kids-lesson-owner-v1:${encodeURIComponent(owner)}:kidscoding-draft:G0-U1-L01`
    const readKey = (key: string) => page.evaluate((k) => localStorage.getItem(k), key)

    const tools = page.getByTestId('golden-block-tools')
    await expect(tools).toBeVisible({ timeout: 30_000 })
    if (!(await tools.evaluate((el) => el.parentElement?.hasAttribute('open')))) {
      await tools.click()
    }
    await expect(page.getByTestId('lesson-add-when_start')).toBeVisible({ timeout: 30_000 })
    await page.getByTestId('lesson-add-when_start').click()
    await expect(page.getByTestId('grid-block-1')).toContainText('向右走一格')

    // Sign-in completes mid-flight: hold the identity re-check open so
    // the pending autosave fires inside the unconfirmed window; it must
    // land under the guest, never under the signed-in account.
    let releaseVerify!: () => void
    const verifyHeld = new Promise<void>((resolve) => { releaseVerify = resolve })
    await page.route('**/api/lesson-draft-owner', async (route) => {
      await verifyHeld
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ owner: 'user:hold-alice' }),
      })
    })
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await page.waitForTimeout(1_600)
    expect(await readKey(draftKey('user:hold-alice'))).toBeNull()
    expect(await readKey(draftKey(guestOwner))).not.toBeNull()
    expect((await localKeys(page)).filter((k) => k.includes(encodeURIComponent('user:hold-alice')))).toEqual([])

    releaseVerify()
    await expect(page.getByText(/当前账号无法确认，课堂草稿已锁定/)).toBeVisible({ timeout: 15_000 })
  })

  test('并发首访未收敛时旧页面不能向其他身份命名空间写入', async ({ context }) => {
    test.setTimeout(180_000)
    const B_ID = '00000000-0000-4000-8000-000000000094'
    const page1 = await context.newPage()
    const page2 = await context.newPage()
    await page1.setViewportSize({ width: 1440, height: 900 })
    await Promise.all([
      page1.goto('/studio/blockly/grid/G0-U1-L01'),
      page2.goto('/create'),
    ])
    await expect(page1.getByTestId('studio-shell')).toBeVisible({ timeout: 30_000 })
    const converged = await guestCookie(context)
    expect(converged!.value).toMatch(UUID_PATTERN)
    const resolvedOwner = await ownerViaApi(page1)
    expect(resolvedOwner).toBe(`guest:${converged!.value}`)

    // The cookie is replaced by another identity while page1 (mounted
    // under the converged identity) still holds an in-flight edit; its
    // pending write must stay in its own namespace or lock, never B's.
    const tools = page1.getByTestId('golden-block-tools')
    await expect(tools).toBeVisible({ timeout: 30_000 })
    if (!(await tools.evaluate((el) => el.parentElement?.hasAttribute('open')))) {
      await tools.click()
    }
    await expect(page1.getByTestId('lesson-add-when_start')).toBeVisible({ timeout: 30_000 })
    await page1.getByTestId('lesson-add-when_start').click()
    await expect(page1.getByTestId('grid-block-1')).toContainText('向右走一格')
    await context.addCookies([
      { name: 'kc_guest_id', value: B_ID, url: new URL(page1.url()).origin },
    ])
    await page1.evaluate(() => window.dispatchEvent(new Event('focus')))
    await page1.waitForTimeout(1_600)
    const keys = await localKeys(page1)
    expect(keys.filter((k) => k.includes(B_ID))).toEqual([])
    // Exactly one draft namespace was written: page1's mounted identity
    // (which may be either concurrently minted guest), never B's.
    const draftKeys = keys.filter((k) => k.endsWith(':kidscoding-draft:G0-U1-L01'))
    expect(draftKeys).toHaveLength(1)
    expect(draftKeys[0]).toMatch(/^kids-lesson-owner-v1:guest%3A[0-9a-f-]{36}:kidscoding-draft:G0-U1-L01$/)
    expect(resolvedOwner).toMatch(/^guest:/)
  })

  // ---- OPS-091 HOLD round 2: Scratch in-flight owner switch (real GUI
  // host in this trial job) + cross-tab exclusive claim. Guest identity
  // is fully real (cookie swap); user:A→user:B / guest→user in-flight
  // submission isolation is covered by component tests because the E2E
  // server has no Supabase to mount a user: owner.
  const B_GUEST_ID = '00000000-0000-4000-8000-000000000091'

  async function courseRecords(page: Page) {
    return page.evaluate(async () => {
      const rows = await new Promise<Array<{ key: unknown; stepIndex?: number; revision?: number }>>((resolve, reject) => {
        const request = indexedDB.open('kidscoding-scratch-course-projects')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('projects')) { db.close(); resolve([]); return }
          const store = db.transaction('projects', 'readonly').objectStore('projects')
          const keysReq = store.getAllKeys()
          const valsReq = store.getAll()
          keysReq.onerror = () => reject(keysReq.error)
          valsReq.onerror = () => reject(valsReq.error)
          valsReq.onsuccess = () => {
            const keys = keysReq.result
            const vals = valsReq.result as Array<Record<string, unknown>>
            db.close()
            resolve(keys.map((key, i) => ({
              key,
              stepIndex: typeof vals[i]?.stepIndex === 'number' ? vals[i].stepIndex as number : undefined,
              revision: typeof vals[i]?.revision === 'number' ? vals[i].revision as number : undefined,
            })))
          }
        }
      })
      return rows.map((row) => ({ key: JSON.stringify(row.key), stepIndex: row.stepIndex, revision: row.revision }))
    })
  }

  async function swapGuest(context: BrowserContext, page: Page, id: string) {
    await context.addCookies([{ name: 'kc_guest_id', value: id, url: new URL(page.url()).origin }])
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  }

  test('Scratch 判定期间 guest A→B 切换：核验失效拒绝发布，A/B 均不推进', async ({ page, context }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, '/learn/scratch-lab/G2-U2-L02/golden')
    const a = await guestCookie(context)
    expect(a).toBeTruthy()
    const ownerA = `guest:${a!.value}`
    await selectPrediction(page, /舞台的“重复执行”没有填次数/, '一直换，直到按停止')
    // Stretch the local-VM judgement window deterministically (CPU
    // throttling; judgement has no network to intercept).
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 })
    try {
      await checkButton(page).click()
      await expect(page.getByRole('button', { name: '正在处理…' })).toBeVisible({ timeout: 30_000 })
      await swapGuest(context, page, B_GUEST_ID)
      await expect(page.getByText(/课堂作品已锁定/)).toBeVisible({ timeout: 30_000 })
      // Identity verification at the publish gate sees B, so the old
      // judgement is rejected: neither A nor B advances.
      await expect(page.getByRole('button', { name: '检查任务' })).toBeVisible({ timeout: 60_000 })
      const rowsAfter = await courseRecords(page)
      expect(rowsAfter.find((row) => row.key.includes(ownerA))?.stepIndex ?? 0).toBe(0)
      const rows = await courseRecords(page)
      expect(rows.filter((row) => row.key.includes(B_GUEST_ID))).toEqual([])
    } finally {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    }
    // Reload as B: fresh start, no inherited step/pass.
    await page.reload()
    await expect(page.getByText(/^第 1 \/ 5 关/)).toBeVisible({ timeout: 45_000 })
    // Back as A: the rejected judgement never landed, still step 1.
    await swapGuest(context, page, a!.value)
    await page.reload()
    await expect(page.getByText(/^第 1 \/ 5 关/)).toBeVisible({ timeout: 45_000 })
  })

  test('Scratch 持久化期间 guest A→B 切换：发布拒绝，记录只落 A，B 零继承', async ({ page, context }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, '/learn/scratch-lab/G2-U2-L02/golden')
    const a = await guestCookie(context)
    expect(a).toBeTruthy()
    await selectPrediction(page, /舞台的“重复执行”没有填次数/, '一直换，直到按停止')
    // Hold the persistence transaction deterministically: an overlapping
    // readwrite transaction queues saveCourseProject behind it. This is
    // a controlled storage-layer delay, labelled as such.
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('kidscoding-scratch-course-projects', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('projects')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const w = window as unknown as { __releaseIdbHold?: () => void }
      await new Promise<void>((resolve) => {
        const tx = db.transaction('projects', 'readwrite')
        const store = tx.objectStore('projects')
        let released = false
        w.__releaseIdbHold = () => { released = true }
        const keepAlive = () => {
          if (released) return
          const req = store.get(['__hold__', '__hold__'])
          req.onsuccess = () => keepAlive()
          req.onerror = () => keepAlive()
        }
        keepAlive()
        resolve()
      })
    })
    await checkButton(page).click()
    await expect(page.getByRole('button', { name: '正在处理…' })).toBeVisible({ timeout: 30_000 })
    await page.waitForTimeout(2_000)
    await swapGuest(context, page, B_GUEST_ID)
    await expect(page.getByText(/课堂作品已锁定/)).toBeVisible({ timeout: 30_000 })
    // The publish gate rejects before the commit point; release the
    // storage hold, then confirm nothing landed for anyone. (Records
    // cannot be read while the readwrite hold is engaged.)
    await page.evaluate(() => {
      const w = window as unknown as { __releaseIdbHold?: () => void }
      w.__releaseIdbHold?.()
    })
    await expect(page.getByRole('button', { name: '检查任务' })).toBeVisible({ timeout: 60_000 })
    // Persistence was already past the first gate when B arrived, so
    // the record may land under A only; publication is rejected and
    // B inherits nothing (asserted below + reload as B step 1).
    await expect.poll(async () => {
      const rows = await courseRecords(page)
      return rows.filter((row) => row.key.includes(B_GUEST_ID)).length
    }, { timeout: 60_000 }).toBe(0)
    const rows = await courseRecords(page)
    expect(rows.filter((row) => row.key.includes(B_GUEST_ID))).toEqual([])
    await page.reload()
    await expect(page.getByText(/^第 1 \/ 5 关/)).toBeVisible({ timeout: 45_000 })
  })

  test('Scratch 练习回调发布隔离：判定在途 A→B 核验失效，练习信封不发布', async ({ page, context }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/learn/practice/G2-U1-L03')
    await expect(checkButton(page)).toBeEnabled({ timeout: 45_000 })
    const a = await guestCookie(context)
    expect(a).toBeTruthy()
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 })
    try {
      await checkButton(page).click()
      await expect(page.getByRole('button', { name: '正在处理…' })).toBeVisible({ timeout: 30_000 })
      await swapGuest(context, page, B_GUEST_ID)
      // Publish gate rejects: no practice envelope for A or B, no
      // archive record for B (onSaved/onPassed never fire).
      await expect(page.getByRole('button', { name: '检查任务' })).toBeVisible({ timeout: 90_000 })
      const keys = await localKeys(page)
      expect(keys.filter((k) => k.startsWith('kids-post-practice-v1:'))).toEqual([])
      expect(keys.filter((k) => k.includes(B_GUEST_ID))).toEqual([])
      const rows = await courseRecords(page)
      expect(rows.filter((row) => row.key.includes(B_GUEST_ID))).toEqual([])
    } finally {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    }
    await page.reload()
    await expect(page.getByText('未完成').first()).toBeVisible({ timeout: 45_000 })
  })


  test('身份核验未返回时旧判定不发布，确认同 owner 后正常发布', async ({ page, context }) => {
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLesson(page, '/learn/scratch-lab/G2-U2-L02/golden')
    const a = await guestCookie(context)
    expect(a).toBeTruthy()
    const ownerA = `guest:${a!.value}`
    await selectPrediction(page, /舞台的“重复执行”没有填次数/, '一直换，直到按停止')
    // Hold the identity verification response at the network layer:
    // the publish gate must wait, publishing nothing meanwhile.
    let releaseVerify!: () => void
    const verifyGate = new Promise<void>((resolve) => { releaseVerify = resolve })
    let armed = true
    await page.route('**/create/session', async (route) => {
      if (armed) await verifyGate
      await route.continue()
    })
    await checkButton(page).click()
    await expect(page.getByRole('button', { name: '正在处理…' })).toBeVisible({ timeout: 30_000 })
    await page.waitForTimeout(5_000)
    const rowsDuring = await courseRecords(page)
    expect(rowsDuring.find((row) => row.key.includes(ownerA))?.stepIndex ?? 0).toBe(0)
    await expect(page.getByText(/^第 1 \/ 5 关/)).toBeVisible()
    armed = false
    releaseVerify()
    await expect.poll(async () => {
      const rows = await courseRecords(page)
      return rows.find((row) => row.key.includes(ownerA))?.stepIndex
    }, { timeout: 60_000 }).toBe(1)
    await expect(page.getByText(/^第 2 \/ 5 关/)).toBeVisible({ timeout: 45_000 })
  })

  test('双标签页共享存储不同 owner 竞争历史档案：只有一个认领者取得', async ({ context }) => {
    test.setTimeout(180_000)
    const page1 = await context.newPage()
    const page2 = await context.newPage()
    let owner1 = 'user:seed'
    let owner2 = 'user:seed'
    await page1.route('**/api/lesson-draft-owner', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ owner: owner1 }) })
    })
    await page2.route('**/api/lesson-draft-owner', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ owner: owner2 }) })
    })
    await page1.goto('/cards')
    await expect(page1.getByTestId('cards-heading')).toBeVisible()
    // Seed a pre-isolation legacy progress envelope with no claim stamp.
    await page1.evaluate(() => {
      window.localStorage.removeItem('kc-progress-owner-v1')
      window.localStorage.removeItem('kc-lesson-draft-owner-v1')
      window.localStorage.removeItem('kc-practice-draft-owner-v1')
      window.localStorage.setItem('kc-progress', JSON.stringify({
        completedLessonIds: ['lesson-01-forest-hello'],
        currentLessonId: 'lesson-02-forest-greeting',
        stars: 7,
        badgeIds: [],
        cardIds: ['theme-forest-fox'],
        streakDays: 2,
        completedProjectIds: [],
        projectSnapshots: [],
      }))
    })
    owner1 = 'guest:tab-a'
    owner2 = 'guest:tab-b'
    await Promise.all([page1.reload(), page2.goto('/cards')])
    await expect(page1.getByTestId('cards-heading')).toBeVisible()
    await expect(page2.getByTestId('cards-heading')).toBeVisible()
    // Exactly one tab wins the exclusive claim and sees the archive.
    await expect.poll(async () => {
      const s1 = await page1.getByTestId('cards-star-count').textContent()
      const s2 = await page2.getByTestId('cards-star-count').textContent()
      return [s1?.includes('7'), s2?.includes('7')].filter(Boolean).length
    }, { timeout: 30_000 }).toBe(1)
    const stamp = await page1.evaluate(() => window.localStorage.getItem('kc-progress-owner-v1'))
    expect(['guest:tab-a', 'guest:tab-b']).toContain(stamp)
  })
})
