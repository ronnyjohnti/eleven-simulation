import { expect, test } from '@playwright/test'
import { createSave } from './helpers'

test('transfers: instalments of another year leave this year budget alone', async ({ page }) => {
  await createSave(page)
  await page.goto('/#/game/transfers')
  await expect(page.getByText('de R$ 5.7M para 2025')).toBeVisible()

  // A R$ 6.0M player of a club that sells above the market value
  await page
    .getByRole('row', { name: /Felipe Alves.*R\$ 6\.0M/ })
    .getByRole('button', { name: 'Negociar', exact: true })
    .click()
  const send = page.getByRole('button', { name: 'Enviar Proposta ao Clube' })
  const downpayment = page.locator('input[type="number"][step="500000"]')
  const fee = page.locator('input[type="range"]')
  await fee.fill('4000000')
  await expect(page.getByText('O clube deve recusar')).toBeVisible()
  await fee.fill('9000000')
  await expect(page.getByText('O clube deve aceitar')).toBeVisible()
  await fee.fill('6000000')
  await expect(page.getByText('O clube deve pedir mais')).toBeVisible()
  await expect(page.getByText(/acima dos R\$ 5\.7M disponíveis/)).toBeVisible()
  await expect(send).toBeDisabled()

  await downpayment.fill('2000000')
  await downpayment.press('Tab')
  await page.locator('input[type="date"]').fill('2026-02-01')
  await expect(page.getByText('R$ 2.0M de R$ 5.7M disponíveis')).toBeVisible()
  await expect(send).toBeEnabled()
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/b3.png` })
  await send.click()

  // As foreseen the seller asks for more, and the plan keeps its dates
  await page.getByRole('button', { name: /Propostas Enviadas/ }).click()
  await expect(page.getByText('R$ 8.4M')).toBeVisible()
  await page.getByRole('button', { name: 'Aceitar', exact: true }).click()
  await expect(page.getByText('de R$ 5.7M para 2025')).toBeVisible()
  await expect(page.getByText(/^2026: R\$\s.* disponíveis$/)).toBeVisible()
})
