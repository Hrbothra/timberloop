/**
 * Interaction audit: keyboard, forms, modals, consent, theme, and mobile nav.
 * These assert real user flows rather than static rendering.
 */
import { test, expect } from '@playwright/test'

const dismissConsent = async (page: import('@playwright/test').Page) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('timberloop.consent', 'accepted')
    } catch {
      /* storage unavailable */
    }
  })
}

test.beforeEach(async ({ page }) => {
  await dismissConsent(page)
})

test('command palette opens with Ctrl+K and closes with Escape', async ({ page }) => {
  await page.goto('/dashboard')
  await page.waitForLoadState('networkidle')
  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog', { name: 'Command palette' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('combobox')).toBeFocused()

  await page.keyboard.type('forest')
  await expect(dialog.getByRole('option', { name: /Forest/ }).first()).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('command palette navigates with Enter', async ({ page }) => {
  await page.goto('/dashboard')
  await page.waitForLoadState('networkidle')
  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog', { name: 'Command palette' })
  await page.keyboard.type('goals')
  await expect(dialog.getByRole('option', { name: /Goals/ }).first()).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/goals$/)
})

test('goal form validates an empty submit and Escape closes it', async ({ page }) => {
  await page.goto('/goals')
  await page.getByRole('button', { name: /New Goal/i }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()

  await dialog.locator('button[type="submit"]').click()
  await expect(dialog.getByText('Title is required')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('cookie consent accepts and persists', async ({ page }) => {
  // The shared storage state pre-accepts consent for route audits; clear it and
  // reload so the banner is exercised from a genuinely un-consented load.
  await page.goto('/dashboard')
  await page.evaluate(() => localStorage.removeItem('timberloop.consent'))
  await page.reload()
  const banner = page.getByRole('dialog', { name: 'Cookie and privacy notice' })
  await expect(banner).toBeVisible()
  await page.getByRole('button', { name: 'Accept' }).click()
  await expect(banner).toBeHidden()
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'Cookie and privacy notice' })).toBeHidden()
})

test('theme toggle changes and persists across reload', async ({ page }) => {
  await page.goto('/dashboard')
  const toggle = page.locator('[aria-label*="theme" i]').first()
  await expect(toggle).toBeVisible()
  const before = await page.locator('html').getAttribute('class')
  await toggle.click()
  const after = await page.locator('html').getAttribute('class')
  expect(after).not.toBe(before)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(after || '')
})

test('mobile navigation opens and closes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/dashboard')
  await page.locator('[aria-controls="mobile-nav"]').click()
  const nav = page.getByRole('navigation', { name: 'Primary' })
  await expect(nav).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Forest', exact: true })).toBeVisible()
  // The drawer covers the header toggle, so close from inside the drawer.
  await nav.getByRole('button', { name: 'Close navigation' }).click()
  await expect(nav).toBeHidden()
})

test('navbar link navigates to the forest', async ({ page }) => {
  test.skip(test.info().project.name === 'mobile', 'desktop primary nav is hidden below lg')
  await page.goto('/dashboard')
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Forest', exact: true }).click()
  await expect(page).toHaveURL(/\/forest$/)
})
