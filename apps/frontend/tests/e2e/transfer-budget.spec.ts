import { expect, test } from '@playwright/test'
import { createSave } from './helpers'

test('transfers: instalments of another year leave this year budget alone', async ({ page }) => {
  await createSave(page)
  await page.goto('/#/game/transfers')
  await expect(page.getByText('de R$ 20.0M para 2025')).toBeVisible()

  // A R$ 17.9M player of a club that sells above the market value
  await page
    .getByRole('row', { name: /Marcelo Almeida.*R\$ 17\.9M/ })
    .getByRole('button', { name: 'Negociar', exact: true })
    .click()
  const send = page.getByRole('button', { name: 'Enviar Proposta ao Clube' })
  const downpayment = page.locator('input[type="number"][step="500000"]')
  const fee = page.locator('input[type="range"]')
  await fee.fill('15000000')
  await expect(page.getByText('O clube deve recusar')).toBeVisible()
  await fee.fill('26000000')
  await expect(page.getByText('O clube deve aceitar')).toBeVisible()
  await fee.fill('21000000')
  await expect(page.getByText('O clube deve pedir mais')).toBeVisible()
  await expect(page.getByText(/acima dos R\$ 20\.0M disponíveis/)).toBeVisible()
  await expect(send).toBeDisabled()

  await downpayment.fill('5000000')
  await downpayment.press('Tab')
  await page.locator('input[type="date"]').fill('2026-02-01')
  await expect(page.getByText('R$ 5.0M de R$ 20.0M disponíveis')).toBeVisible()
  await expect(send).toBeEnabled()
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/b3.png` })
  await send.click()

  // As foreseen the seller asks for more, and the plan keeps its dates
  await page.getByRole('button', { name: /Propostas Enviadas/ }).click()
  await expect(page.getByText('R$ 25.1M')).toBeVisible()
  await page.getByRole('button', { name: 'Aceitar', exact: true }).click()
  await expect(page.getByText('de R$ 20.0M para 2025')).toBeVisible()
  await expect(page.getByText(/^2026: R\$\s.* disponíveis$/)).toBeVisible()
})
