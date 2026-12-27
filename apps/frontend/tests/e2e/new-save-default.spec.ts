import { test, expect } from '@playwright/test'

test('new save: the complete real world base is the default', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/')
  await page.getByRole('button', { name: '+ Novo Save' }).click()

  const next = page.getByRole('button', { name: 'Próximo' })
  await next.click() // Career mode
  await next.click() // Gender
  await expect(page.locator('select')).toHaveValue('real-world-2026')
  await next.click()
  await page.locator('select').selectOption('arg-primera')
  await next.click()
  await expect(page.locator('select option:not([disabled])')).toHaveCount(30)
  await page.locator('select').selectOption('velez')
  await page.locator('.wizard-actions .right button').click()
  await expect(page).toHaveURL(/#\/game$/, { timeout: 60_000 })

  // The whole squad is listed, and lowering the rating filter does not hide anybody
  await page.goto('/#/game/squad')
  await expect(page.getByText('Todos (28)')).toBeVisible()
  await page.getByRole('button', { name: 'Filtros Avançados' }).click()
  const rating = page.locator('input[type="range"][max="95"]')
  await rating.fill('60')
  await expect(page.getByText('Todos (28)')).toBeHidden()
  await rating.fill('0')
  await expect(page.getByText('Todos (28)')).toBeVisible()
})
