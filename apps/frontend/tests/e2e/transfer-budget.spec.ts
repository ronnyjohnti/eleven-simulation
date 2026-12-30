import { expect, test, type Page } from '@playwright/test'
import { createSave } from './helpers'

/** A budget close to the price of a good player, in euros. */
async function setBudget(page: Page, transferBudget: number) {
  await page.evaluate(async (budget) => {
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open(name!)
        request.onsuccess = () => resolve(request.result)
      })
      if (db.objectStoreNames.contains('clubs')) {
        const transaction = db.transaction('clubs', 'readwrite')
        const clubs = transaction.objectStore('clubs')
        const request = clubs.get('flamengo')
        request.onsuccess = () => {
          const club = request.result
          // With a profit, which adds to the budget of the next year
          const finances = { ...club.finances, transferBudget: budget, operatingRevenue: 9_000_000 }
          clubs.put({ ...club, finances })
        }
        await new Promise<void>((resolve) => (transaction.oncomplete = () => resolve()))
      }
      db.close()
    }
  }, transferBudget)
}

test('transfers: instalments of another year leave this year budget alone', async ({ page }) => {
  await createSave(page)
  await setBudget(page, 39_000_000)
  await page.goto('/#/game/transfers')
  await page.reload()
  await expect(page.getByText('de R$ 235.9M para 2025')).toBeVisible()

  await page.getByPlaceholder('Buscar').first().fill('Vinícius Alves')
  // A R$ 211.1M player of a club that sells above the market value
  await page
    .getByRole('row', { name: /Vinícius Alves.*R\$ 211\.1M/ })
    .getByRole('button', { name: 'Negociar', exact: true })
    .click()
  const send = page.getByRole('button', { name: 'Enviar Proposta ao Clube' })
  const downpayment = page.getByLabel('Entrada à Vista', { exact: true })
  const fee = page.locator('input[type="range"]')
  await fee.fill('29000000')
  await expect(page.getByText('O clube deve recusar')).toBeVisible()
  await fee.fill('50700000')
  await expect(page.getByText('O clube deve aceitar')).toBeVisible()
  await fee.fill('41000000')
  await expect(page.getByText('O clube deve pedir mais')).toBeVisible()
  await expect(page.getByText(/acima dos R\$ 235\.9M disponíveis/)).toBeVisible()
  await expect(send).toBeDisabled()

  await downpayment.fill('59000000')
  await downpayment.press('Tab')
  // The total moves only what is left to pay later
  await fee.fill('45000000')
  await expect(downpayment).toHaveValue('59000000')
  await fee.fill('41000000')
  await expect(downpayment).toHaveValue('59000000')
  await page.locator('input[type="date"]').fill('2026-02-01')
  await expect(page.getByText('R$ 59.0M de R$ 235.9M disponíveis')).toBeVisible()
  await expect(send).toBeEnabled()
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/b3.png` })
  await send.click()

  // As foreseen the seller asks for more, and the plan keeps its dates
  await page.getByRole('button', { name: /Propostas Enviadas/ }).click()
  await expect(page.getByText('R$ 295.6M')).toBeVisible()
  await page.getByRole('button', { name: 'Aceitar', exact: true }).click()

  // The club is done: now the player, with the month in which the contract ends and a clause
  const dialog = page.getByRole('dialog', { name: 'Vinícius Alves' })
  await expect(dialog.getByText('O clube aceitou a proposta.')).toBeVisible()
  await dialog.getByLabel('Mês', { exact: true }).selectOption({ label: 'junho' })
  await dialog.getByLabel('Ano', { exact: true }).selectOption('2029')
  await dialog.getByRole('checkbox', { name: 'Multa Rescisória' }).check()
  await expect(dialog.getByText('Este valor não muda o salário que ele pede.')).toBeVisible()
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/player-terms.png` })
  await dialog.getByRole('button', { name: 'Finalizar e Assinar Contrato' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('até jun. de 2029')).toBeVisible()
  await expect(page.getByText('de R$ 235.9M para 2025')).toBeVisible()
  await expect(page.getByText(/^2026: R\$\s.* disponíveis$/)).toBeVisible()
})
