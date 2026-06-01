import { test, expect } from '@playwright/test'

test('core loop: create save, advance weeks, and persist data', async ({ page }) => {
  // Go to home page
  await page.goto('/')

  // New Save
  await page.click('text=Novo Save')

  // Fill the wizard steps
  // Step 1: Career Mode
  await page.click('button:has-text("Próximo")')

  // Step 2: Gender
  await page.click('button:has-text("Próximo")')

  // Step 3: Database
  await page.selectOption('select', 'eleven-vanilla')
  await page.click('button:has-text("Próximo")')

  // Step 4: League
  await page.selectOption('select', 'br-serie-a')
  await page.click('button:has-text("Próximo")')

  // Step 5: Club
  await page.selectOption('select', { index: 1 })
  await page.click('button:has-text("Iniciar")')
  
  // Wait to be redirected to inbox
  await expect(page).toHaveURL(/\/game\/inbox/)

  // Advance 5 weeks
  for (let i = 0; i < 5; i++) {
    await page.click('button:has-text("Avançar Semana")')
    // Wait until it finishes (becomes "Avançar Semana" again, not "Carregando...")
    await expect(page.locator('button:has-text("Avançar Semana")')).toBeEnabled({ timeout: 15000 })
  }

  // Go to Standings
  await page.waitForTimeout(2000)
  await page.goto('/game/standings')

  await expect(page.locator('.standings-table')).toBeVisible({ timeout: 15000 })

  // Reload page to test persistence
  await page.reload()
  await expect(page.locator('.standings-table')).toBeVisible({ timeout: 15000 })
})
