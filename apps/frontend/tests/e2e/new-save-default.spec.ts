import { test, expect } from '@playwright/test'

test('new save: the complete real world base is the default', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/')
  await page.getByRole('link', { name: 'Começar a primeira carreira' }).click()

  const next = page.getByRole('button', { name: 'Próximo' })
  await next.click() // Role
  await expect(page.locator('[data-database="real-world-2026"]')).toBeChecked()
  await next.click()
  await page.locator('[data-league="arg-primera"]').click()
  await expect(page.locator('[data-club]')).toHaveCount(30)

  // The search looks in every league, without accents
  await page.getByLabel('Buscar clube').fill('gremio')
  await expect(page.locator('[data-club="gremio"]')).toBeVisible()
  await page.getByLabel('Buscar clube').fill('velez')
  await page.locator('[data-club="velez"]').click()
  await page.getByLabel('Nome da carreira').fill('Meu Vélez')
  await page.getByRole('button', { name: 'Começar carreira' }).click()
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

  // Back at the start, the career is the one to continue
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 2, name: 'Meu Vélez' })).toBeVisible()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page).toHaveURL(/#\/game$/, { timeout: 30_000 })
})
