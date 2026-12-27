import { expect, test } from '@playwright/test'
import { createSave } from './helpers'

test('development: improve the training center and see what moves a player', async ({ page }) => {
  await createSave(page)
  await page.goto('/#/game/finances?tab=infrastructure')
  const center = page.locator('section').filter({ hasText: 'Centro de Treinamento' })
  await expect(center.getByText('Nível 10 de 20')).toBeVisible()
  await center.getByRole('button', { name: /Subir para o nível 11/ }).click()
  await expect(center.getByText('Nível 11 de 20')).toBeVisible()
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/d1.png` })

  await center.getByRole('link', { name: 'Ver treinos' }).click()
  await expect(page.getByText(/% de evolução nesses atributos/).first()).toBeVisible()
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/d2.png` })

  await page.goto('/#/game/squad')
  await page.locator('a[href*="/game/player/"]').first().click()
  const card = page.locator('section').filter({ hasText: 'Espaço até o potencial' })
  await expect(card.getByText('Nível do clube e estrutura')).toBeVisible()
  if (process.env['SHOTS']) await card.screenshot({ path: `${process.env['SHOTS']}/d3.png` })
})
