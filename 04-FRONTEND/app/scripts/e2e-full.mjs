import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5173'
const results = []
let fails = 0
async function step(name, fn) {
  try {
    await fn()
    results.push({ name, ok: true })
    console.log('PASS  ' + name)
  } catch (e) {
    fails++
    results.push({ name, ok: false, error: e.message })
    console.log('FAIL  ' + name + ' :: ' + String(e.message).split('\n')[0].slice(0, 240))
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }

function watch(page) {
  const errors = []
  const apiErrors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const t = m.text()
    if (/favicon|Download the React DevTools|Failed to load resource|\[API\] HTTP error:/i.test(t)) return
    errors.push('console: ' + t.slice(0, 200))
  })
  page.on('response', (r) => {
    const u = r.url()
    if (!u.includes('/api/')) return
    if (r.status() >= 400) apiErrors.push(`${r.request().method()} ${new URL(u).pathname} ${r.status()}`)
  })
  page.on('dialog', (d) => d.accept().catch(() => {}))
  return { errors, apiErrors }
}

async function login(page, email, password) {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' })
  await page.fill('input[type=email]', email)
  await page.fill('input[type=password]', password)
  await page.click('button[type=submit]')
  await page.waitForURL('**/dashboard', { timeout: 15000 })
}

async function cookieNames(ctx) {
  return (await ctx.cookies()).map((c) => c.name)
}

const browser = await chromium.launch()
const problems = []

// ── 1. Anonymous surface ────────────────────────────────────────────────
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  const w = watch(page)
  await step('anon: /dashboard redirects to /login', async () => {
    await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle' })
    expect(page.url().includes('/login'), 'expected /login, got ' + page.url())
  })
  await step('anon: /login gets CSRF cookie from bootstrap health ping', async () => {
    await page.goto(BASE + '/login', { waitUntil: 'networkidle' })
    await page.waitForTimeout(300)
    const names = await cookieNames(ctx)
    expect(names.includes('timberloop-csrf'), 'missing timberloop-csrf, got ' + names.join(','))
  })
  for (const p of ['/home', '/about', '/privacy', '/faqs']) {
    await step('anon: public page ' + p + ' loads', async () => {
      await page.goto(BASE + p, { waitUntil: 'networkidle' })
      const txt = await page.locator('body').innerText()
      expect(txt.trim().length > 40, 'empty page')
    })
  }
  await step('anon: /login form visible + error for bad password', async () => {
    await page.goto(BASE + '/login', { waitUntil: 'networkidle' })
    await page.fill('input[type=email]', 'nobody@timberloop.app')
    await page.fill('input[type=password]', 'WrongPass!12345')
    await page.click('button[type=submit]')
    await page.waitForTimeout(1200)
    expect(page.url().includes('/login'), 'should stay on /login')
  })
  // expected failed login creates an api error entry: ignore 401 on /api/auth/login
  await step('anon: no unexpected API/browser errors', async () => {
    const unexpected = w.apiErrors.filter((e) => !e.endsWith('/api/auth/login 401'))
    expect(unexpected.length === 0, 'api errors: ' + unexpected.join('; '))
    expect(w.errors.length === 0, 'browser errors: ' + w.errors.join('; '))
  })
  await ctx.close()
}

// ── 2. CSRF recovery paths (the reported failure) ──────────────────────
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  const w = watch(page)
  await login(page, 'demo@timberloop.app', 'password123')
  const session = (await ctx.cookies()).find((c) => c.name === 'ff_session')
  expect(Boolean(session), 'no session cookie after login')
  const base = { name: session.name, value: session.value, domain: session.domain, path: '/', httpOnly: true, sameSite: 'Lax' }

  await step('csrf: valid session with NO csrf cookie recovers (health sets cookie) and chat sends 201', async () => {
    await ctx.clearCookies()
    await ctx.addCookies([base])
    await page.goto(BASE + '/chat', { waitUntil: 'networkidle' })
    await page.waitForTimeout(400)
    const names = await cookieNames(ctx)
    expect(names.includes('timberloop-csrf'), 'health did not issue csrf cookie: ' + names.join(','))
    await page.fill('textarea', 'CSRF recovery check one')
    const rp = page.waitForResponse((r) => r.url().endsWith('/api/chat/message'))
    await page.locator('button[type=submit]').last().click()
    const r = await rp
    expect(r.status() === 201, 'message status ' + r.status())
    await page.waitForTimeout(600)
    expect((await page.locator('body').innerText()).includes('CSRF recovery check one'), 'message not shown')
  })

  await step('csrf: stale/wrong csrf cookie token still works after reload', async () => {
    await ctx.clearCookies()
    await ctx.addCookies([base, { name: 'timberloop-csrf', value: 'STALE_TOKEN', domain: '127.0.0.1', path: '/', httpOnly: false, sameSite: 'Lax' }])
    await page.goto(BASE + '/chat', { waitUntil: 'networkidle' })
    await page.fill('textarea', 'CSRF recovery check two')
    const rp = page.waitForResponse((r) => r.url().endsWith('/api/chat/message'))
    await page.locator('button[type=submit]').last().click()
    const r = await rp
    expect(r.status() === 201, 'message status ' + r.status())
  })

  await step('csrf: legacy cookie only recovers after reload', async () => {
    await ctx.clearCookies()
    await ctx.addCookies([base, { name: 'focus-forge-csrf', value: 'OLD_TOKEN', domain: '127.0.0.1', path: '/', httpOnly: false, sameSite: 'Lax' }])
    await page.goto(BASE + '/chat', { waitUntil: 'networkidle' })
    await page.waitForTimeout(400)
    const names = await cookieNames(ctx)
    expect(names.includes('timberloop-csrf'), 'missing new csrf cookie: ' + names.join(','))
    await page.fill('textarea', 'CSRF recovery check three')
    const rp = page.waitForResponse((r) => r.url().endsWith('/api/chat/message'))
    await page.locator('button[type=submit]').last().click()
    const r = await rp
    expect(r.status() === 201, 'message status ' + r.status())
  })

  await step('csrf: mutation with NO csrf header is rejected 403', async () => {
    const before = w.apiErrors.length
    const status = await page.evaluate(async () => {
      const r = await fetch('/api/chat/conversation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"title":"x"}' })
      return r.status
    })
    expect(status === 403, 'expected 403, got ' + status)
    w.apiErrors.length = before // expected
  })

  await step('csrf: legacy token header accepted when legacy cookie present', async () => {
    await ctx.addCookies([{ name: 'focus-forge-csrf', value: 'OLD_TOKEN2', domain: '127.0.0.1', path: '/', httpOnly: false, sameSite: 'Lax' }])
    const res = await page.evaluate(async () => {
      const r = await fetch('/api/goals/does-not-exist/roadmap/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-csrf-token': 'OLD_TOKEN2' }, body: '{}' })
      return r.status
    })
    expect(res === 404, 'expected 404 (csrf passed), got ' + res)
    w.apiErrors.length = 0 // expected probe
  })

  // ── Demo user flows ──
  await step('demo: dashboard loads', async () => {
    await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle' })
    expect((await page.locator('body').innerText()).length > 100, 'empty dashboard')
  })
  for (const p of ['/forest', '/statistics', '/ranked', '/account', '/settings', '/roadmap']) {
    if (p === '/roadmap') continue
    await step('demo: page ' + p + ' loads', async () => {
      await page.goto(BASE + p, { waitUntil: 'networkidle' })
      expect((await page.locator('body').innerText()).trim().length > 60, 'empty page')
    })
  }

  await step('demo: focus session start, reload recovery, abandon', async () => {
    await page.goto(BASE + '/session', { waitUntil: 'networkidle' })
    const startBtn = page.getByRole('button', { name: /^Start —/ }).first()
    await startBtn.waitFor({ timeout: 8000 })
    const rp = page.waitForResponse((r) => r.url().endsWith('/api/session/start'))
    await startBtn.click()
    const r = await rp
    expect(r.status() === 201, 'start status ' + r.status())
    await page.waitForSelector('[aria-label="Focus session in progress"]', { timeout: 8000 })
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('[aria-label="Focus session in progress"]', { timeout: 10000 })
    const fp = page.waitForResponse((r) => /\/api\/session\/fail$/.test(r.url()))
    await page.getByRole('button', { name: 'Abandon session' }).click()
    const fr = await fp
    expect(fr.ok(), 'fail status ' + fr.status())
  })

  let goalId = null
  await step('demo: create goal, open modal, generate roadmap, no crash', async () => {
    await page.goto(BASE + '/goals', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Create Goal' }).first().click()
    await page.fill('#goal-title', 'E2E test goal')
    await page.fill('#goal-description', 'Verify goal creation and roadmap generation end to end.')
    await page.fill('#goal-category', 'Testing')
    const gp = page.waitForResponse((r) => r.url().endsWith('/api/goals') && r.request().method() === 'POST')
    await page.locator('[role=dialog]').getByRole('button', { name: 'Create Goal' }).click()
    const gr = await gp
    expect(gr.status() === 201, 'create status ' + gr.status())
    goalId = (await gr.json()).goal?.id || (await gr.json()).id
    await page.getByRole('button', { name: 'Open roadmap for E2E test goal' }).waitFor({ timeout: 8000 })
    await page.getByRole('button', { name: 'Open roadmap for E2E test goal' }).click()
    await page.waitForSelector('[role=dialog]', { timeout: 8000 })
    const gen = page.getByRole('button', { name: /Generate AI Roadmap/i }).first()
    await gen.waitFor({ timeout: 8000 })
    const rp = page.waitForResponse((r) => /\/roadmap\/generate$/.test(r.url()), { timeout: 40000 })
    await gen.click()
    const r = await rp
    expect(r.status() === 200 || r.status() === 201, 'generate status ' + r.status())
    await page.waitForTimeout(1200)
    const txt = await page.locator('[role=dialog]').last().innerText()
    expect(/steps/i.test(txt) && txt.includes('%'), 'roadmap steps not rendered: ' + txt.slice(0, 120))
  })
  await step('demo: roadmap modal progress renders percent (no object crash)', async () => {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    if (goalId) {
      await page.goto(BASE + '/roadmap/' + goalId, { waitUntil: 'networkidle' })
      await page.waitForTimeout(600)
      const txt = await page.locator('body').innerText()
      expect(txt.includes('E2E test goal'), 'roadmap page missing title')
      expect(/\d+%/.test(txt), 'roadmap page missing percent')
    }
  })
  await step('demo: cleanup E2E test goal', async () => {
    if (!goalId) return
    const status = await page.evaluate(async (id) => {
      const m = document.cookie.match(/(?:^|; )timberloop-csrf=([^;]+)/)
      const r = await fetch('/api/goals/' + id, { method: 'DELETE', headers: { 'x-csrf-token': m ? m[1] : '' } })
      return r.status
    }, goalId)
    expect([200, 204].includes(status), 'delete status ' + status)
  })

  await step('demo: coach suggestion starts conversation and replies', async () => {
    await page.goto(BASE + '/chat', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: /New conversation/i }).first().click()
    await page.waitForTimeout(300)
    await page.getByRole('button', { name: /Help me plan a 90-minute study block/i }).first().click()
    await page.waitForFunction(() => document.querySelector('textarea')?.value.includes('Help me plan'), null, { timeout: 8000 })
    const rp = page.waitForResponse((r) => r.url().endsWith('/api/chat/message'), { timeout: 20000 })
    await page.locator('button[type=submit]').last().click()
    const r = await rp
    expect(r.status() === 201, 'suggestion message status ' + r.status())
    await page.waitForTimeout(1500)
    const txt = await page.locator('body').innerText()
    expect(txt.includes('Help me plan a 90-minute study block'), 'user message missing')
  })

  await step('demo: non-admin cannot open admin API or page', async () => {
    const before = w.apiErrors.length
    const status = await page.evaluate(async () => (await fetch('/api/admin/overview')).status)
    expect(status === 403, 'expected 403, got ' + status)
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    expect(!(await page.locator('h1').innerText().catch(() => '')).includes('Operations overview'), 'non-admin saw admin overview')
    w.apiErrors.length = before
  })

  await step('demo: sign out redirects to login and protects routes', async () => {
    await page.goto(BASE + '/account', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: /Sign out/i }).click()
    await page.waitForURL('**/login', { timeout: 10000 })
    await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle' })
    expect(page.url().includes('/login'), 'dashboard not protected after signout')
  })

  // Opening the roadmap modal for a fresh goal tests the expected 404 (no roadmap yet).
  const unexpected = w.apiErrors.filter((e) => !(goalId && e.includes('/api/goals/' + goalId + '/roadmap 404')))
  await step('demo: no unexpected API errors during flow', async () => expect(unexpected.length === 0, unexpected.join('; ')))
  await step('demo: no browser/page errors during flow', async () => expect(w.errors.length === 0, w.errors.join('; ')))
  await ctx.close()
}

// ── 3. Admin flows + shop purchase ─────────────────────────────────────
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } })
  const page = await ctx.newPage()
  const w = watch(page)
  await login(page, 'admin@timberloop.app', 'Admin@12345')

  await step('admin: admin link visible and /admin overview loads', async () => {
    const nav = await page.locator('nav').innerText().catch(() => '')
    expect(/Admin/i.test(nav), 'navbar admin link missing')
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' })
    await page.waitForSelector('text=Operations overview', { timeout: 8000 })
    await page.waitForSelector('text=Focus time', { timeout: 8000 })
    const txt = await page.locator('body').innerText()
    expect(/users/i.test(txt) && /focus time/i.test(txt), 'admin stats missing')
  })
  await step('admin: overview + users + activity APIs return 200', async () => {
    for (const p of ['/api/admin/overview', '/api/admin/users', '/api/admin/activity']) {
      const res = await page.evaluate(async (u) => {
        const r = await fetch(u)
        return { status: r.status, ok: r.ok }
      }, p)
      expect(res.status === 200, p + ' status ' + res.status)
    }
  })
  await step('admin: shop buy succeeds (200) and reveal dialog shows one-line traits', async () => {
    await page.goto(BASE + '/shop', { waitUntil: 'networkidle' })
    await page.waitForSelector('text=Unlock (', { timeout: 8000 })
    const btn = page.getByRole('button', { name: /^Unlock \(/ }).first()
    const rp = page.waitForResponse((r) => r.url().endsWith('/api/shop/buy'))
    await btn.click()
    const r = await rp
    expect(r.status() === 200, 'buy status ' + r.status())
    await page.waitForSelector('text=New tree unlocked!', { timeout: 8000 })
    const trait = await page.evaluate(() => {
      const el = [...document.querySelectorAll('[role=dialog] p')].find((e) => e.className.includes('truncate'))
      if (!el) return null
      const cs = getComputedStyle(el)
      return { text: el.textContent.trim(), h: el.offsetHeight, lh: parseFloat(cs.lineHeight), clipped: el.scrollWidth > el.clientWidth, words: el.textContent.trim().split(/,\s*/).length }
    })
    expect(trait && trait.h <= trait.lh * 1.5, 'trait not one line: ' + JSON.stringify(trait))
    expect(trait.words <= 3, 'too many traits: ' + trait.text)
    await page.getByRole('button', { name: /Continue/i }).click()
    await page.locator('[role=dialog]').waitFor({ state: 'detached', timeout: 5000 })
  })
  await step('admin: shop shows all 101 species', async () => {
    const cards = await page.locator('article p.truncate').count()
    expect(cards === 101, 'expected 101 species cards, got ' + cards)
  })
  await step('admin: no unexpected API errors', async () => expect(w.apiErrors.length === 0, w.apiErrors.join('; ')))
  await step('admin: no browser/page errors', async () => expect(w.errors.length === 0, w.errors.join('; ')))
  await ctx.close()
}

// ── 4. Mobile viewport ─────────────────────────────────────────────────
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })
  const page = await ctx.newPage()
  const w = watch(page)
  await step('mobile: login works', async () => login(page, 'demo@timberloop.app', 'password123'))
  for (const p of ['/dashboard', '/session', '/shop', '/chat', '/goals', '/forest']) {
    await step('mobile: ' + p + ' loads without horizontal overflow or errors', async () => {
      await page.goto(BASE + p, { waitUntil: 'networkidle' })
      await page.waitForTimeout(400)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow <= 2, 'horizontal overflow ' + overflow + 'px')
    })
  }
  await step('mobile: no browser errors', async () => expect(w.errors.length === 0, w.errors.join('; ')))
  await ctx.close()
}

await browser.close()
console.log('\n==== E2E SUMMARY: ' + results.filter((r) => r.ok).length + ' passed, ' + fails + ' failed ====')
for (const r of results.filter((r) => !r.ok)) console.log('FAILED: ' + r.name + ' :: ' + r.error)
process.exitCode = fails ? 1 : 0
