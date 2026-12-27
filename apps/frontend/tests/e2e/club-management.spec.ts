import { expect, test } from '@playwright/test'
import { createSave } from './helpers'

test.beforeEach(async ({ page }) => {
  await createSave(page)
})

test('staff: hire a coach, see the effect and the wages, then dismiss him', async ({ page }) => {
  await page.goto('/#/game/staff')
  await page.getByRole('button', { name: 'Ver candidatos' }).first().click()
  const candidate = page.getByRole('dialog').getByRole('article').first()
  const name = await candidate.locator('strong').first().innerText()
  await candidate.getByRole('button', { name: 'Contratar' }).click()
  await expect(page.getByText(`${name} agora faz parte da comissão.`)).toBeVisible()
  await expect(page.getByText('1/5')).toBeVisible()

  await page.goto('/#/game/training')
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  await expect(page.getByText(/na evolução dos jogadores de linha/)).toBeVisible()
  await page.goto('/#/game/finances')
  await expect(page.getByText('Comissão técnica', { exact: true })).toBeVisible()

  await page.goto('/#/game/staff')
  await page.getByRole('button', { name: 'Demitir' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Demitir' }).click()
  await expect(page.getByText(`${name} deixou o clube.`)).toBeVisible()
  await expect(page.getByText('0/5')).toBeVisible()
})

test('training: a ready-made plan is kept after a reload', async ({ page }) => {
  await page.goto('/#/game/training')
  const recovery = page.getByRole('button', { name: 'Recuperação' })
  await recovery.click()
  await expect(recovery).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Pontos de condição física recuperados por semana')).toBeVisible()
  await page.reload()
  await expect(recovery).toHaveAttribute('aria-pressed', 'true')
})

test('youth: promote one player and release another, both after confirming', async ({ page }) => {
  await page.goto('/#/game/youth')
  await expect(page.getByRole('heading', { name: 'Base & Jovens' })).toBeVisible()
  const rows = page.locator('tbody tr')
  const count = await rows.count()

  await rows.first().getByRole('button', { name: 'Promover' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  await expect(rows).toHaveCount(count)
  await rows.first().getByRole('button', { name: 'Promover' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Promover' }).click()
  await expect(page.getByText(/faz parte do elenco profissional/)).toBeVisible()

  await rows.first().getByRole('button', { name: 'Dispensar' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Dispensar' }).click()
  await expect(rows).toHaveCount(count - 2)
})

test('history: change clubs and see the career follow', async ({ page }) => {
  await page.goto('/#/game/history?tab=jobs')
  const offer = page.getByRole('article').first()
  const club = await offer.getByRole('link').innerText()
  await offer.getByRole('button', { name: 'Assumir clube' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Assumir clube' }).click()
  await expect(page.getByText(`Você assumiu o comando de ${club}!`)).toBeVisible()
  await page.goto('/#/game/staff')
  await expect(page.locator('header').filter({ hasText: 'Comissão Técnica' })).toContainText(club)
})
