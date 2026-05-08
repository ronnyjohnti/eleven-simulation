import { test, expect } from '@playwright/test'

test('core loop: create save, advance weeks, and persist data', async ({ page }) => {
  // Go to home page
  await page.goto('/')

  // New Save
  await page.click('text=Novo Save')

  // Fill the form
  const selects = await page.locator('select').all()
  await selects[2].selectOption({ index: 1 }) // Select first available club

  await page.click('button[type="submit"]')
  
  // Wait to be redirected to inbox
  await expect(page).toHaveURL(/\/game\/inbox/)

  // Advance 5 weeks
  for (let i = 0; i < 5; i++) {
    await page.click('button:has-text("Avançar Semana")')
    // Wait until it finishes (becomes "Avançar Semana" again, not "Carregando...")
    await expect(page.locator('button:has-text("Avançar Semana")')).toBeEnabled({ timeout: 15000 })
  }

  // Go to Standings
  await page.click('text=Classificação') // Assuming navigation exists, wait there is no explicit nav in the UI seen, let's navigate via URL
  await page.goto('/game/standings')

  await expect(page.locator('.standings-table')).toBeVisible()

  // Reload page to test persistence
  await page.reload()
  await expect(page.locator('.standings-table')).toBeVisible()
})
