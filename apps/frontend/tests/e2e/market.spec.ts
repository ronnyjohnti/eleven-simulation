import { test, expect } from '@playwright/test'
import { createSave } from './helpers'

test.beforeEach(async ({ page }) => {
  await createSave(page)
})

test('scout: request a report and keep it after a reload', async ({ page }) => {
  await page.goto('/#/game/scout')
  await page.getByRole('button', { name: 'Procurar jogadores' }).click()
  const name = await page.getByRole('row').nth(1).getByRole('link').first().innerText()
  await page.getByRole('button', { name: 'Observar' }).first().click()
  await expect(page.getByRole('cell', { name: 'Observado' })).toHaveCount(1)

  await page.getByRole('tab', { name: 'Relatórios' }).click()
  const report = page.getByRole('article')
  await expect(report).toHaveCount(1)
  await expect(report).toContainText(name)
  await page.reload()
  await expect(report).toHaveCount(1)

  await report.getByRole('button', { name: 'Negociar' }).click()
  await expect(page).toHaveURL(/transfers/)
  await expect(page.getByRole('button', { name: /Enviar proposta/i })).toBeVisible()
})

test('transfers: send an offer paid in instalments', async ({ page }) => {
  await page.goto('/#/game/transfers')
  // The best ones cost more than the budget of the year
  await page.getByRole('group', { name: /^Valor/ }).getByLabel(/Máx/).fill('20')
  await page.getByRole('group', { name: /^Valor/ }).getByLabel(/Máx/).press('Tab')
  await page.getByRole('button', { name: 'Negociar' }).first().click()

  const addInstallment = page.getByRole('button', { name: 'Adicionar parcela' })
  const send = page.getByRole('button', { name: /Enviar proposta/i })
  await addInstallment.click()
  await addInstallment.click()

  // An unbalanced plan cannot be sent
  const amounts = page.getByPlaceholder('Valor', { exact: true })
  await expect(amounts).toHaveCount(2)
  const amount = await amounts.first().inputValue()
  await amounts.first().fill('1')
  await expect(page.getByText('As parcelas precisam somar')).toBeVisible()
  await expect(send).toBeDisabled()
  await amounts.first().fill(amount)

  // The wages of this club take all that it earns, so nothing is left for the signings of 2026
  await expect(send).toBeDisabled()
  await page.locator('input[type="date"]').last().fill('2025-10-01')
  await expect(send).toBeEnabled()
  await send.click()
  await expect(send).toBeHidden()
  await expect(page.getByRole('button', { name: /Propostas Enviadas/ })).toContainText('1')
})
