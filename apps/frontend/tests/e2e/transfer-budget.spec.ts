import { expect, test } from '@playwright/test'
import { createSave } from './helpers'

test('transfers: instalments of another year leave this year budget alone', async ({ page }) => {
  await createSave(page)
  await page.goto('/#/game/transfers')
  await expect(page.getByText('de R$ 5.7M para 2025')).toBeVisible()

  await page.getByRole('button', { name: 'Negociar', exact: true }).first().click()
  const send = page.getByRole('button', { name: 'Enviar Proposta ao Clube' })
  const downpayment = page.locator('input[type="number"][step="500000"]')
  await page.locator('input[type="range"]').fill('6000000')
  await expect(page.getByText(/acima dos R\$ 5\.7M disponíveis/)).toBeVisible()
  await expect(send).toBeDisabled()

  await downpayment.fill('2000000')
  await downpayment.press('Tab')
  await page.locator('input[type="date"]').fill('2026-02-01')
  await expect(page.getByText('R$ 2.0M de R$ 5.7M disponíveis')).toBeVisible()
  await expect(send).toBeEnabled()
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/b3.png` })
  await send.click()

  // The seller takes it or asks for more; either way the plan keeps its dates
  await page.getByRole('button', { name: /Propostas Enviadas/ }).click()
  const accept = page.getByRole('button', { name: 'Aceitar', exact: true })
  if (await accept.isVisible()) await accept.click()
  await expect(page.getByText('de R$ 5.7M para 2025')).toBeVisible()
  await expect(page.getByText(/^2026: R\$ .* disponíveis$/)).toBeVisible()
})
