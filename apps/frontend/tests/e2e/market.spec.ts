import { test, expect } from '@playwright/test'
import { createSave } from './helpers'

test.beforeEach(async ({ page }) => {
  await createSave(page)
})

test('scout: request a report and keep it after a reload', async ({ page }) => {
  await page.goto('/#/game/scout')
  await page.getByRole('button', { name: 'Solicitar Novo Relatório' }).first().click()
  await page
    .locator('.overlay')
    .getByRole('button', { name: 'Solicitar Novo Relatório' })
    .first()
    .click()
  await expect(page.locator('.report-card')).toHaveCount(1)

  await page.reload()
  await expect(page.locator('.report-card')).toHaveCount(1)
})

test('transfers: send an offer paid in instalments', async ({ page }) => {
  await page.goto('/#/game/transfers')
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

  // Nor can one above the budget of the year
  await expect(page.getByText('Reduza a entrada')).toBeVisible()
  await expect(send).toBeDisabled()
  await page.locator('input[type="range"]').press('Home')

  await send.click()
  await expect(send).toBeHidden()
  await expect(page.getByRole('button', { name: /Propostas Enviadas/ })).toContainText('1')
})
