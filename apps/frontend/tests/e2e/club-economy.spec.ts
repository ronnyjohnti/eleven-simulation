import { expect, test } from '@playwright/test'
import { createSave } from './helpers'

test('finances: television deal, debts, loan and the exchange rate', async ({ page }) => {
  await createSave(page)
  const shots = process.env['SHOTS']
  await page.goto('/#/game/finances')
  await expect(page.getByText('€ 1 = R$ 6,05')).toBeVisible()
  await expect(page.getByText('Nenhum patrocínio ativo.', { exact: false })).toBeVisible()
  if (shots) await page.screenshot({ path: `${shots}/economy-overview.png`, fullPage: true })

  await page.getByRole('tab', { name: 'Transmissão' }).click()
  await expect(page.getByText('cada clube assina o próprio contrato')).toBeVisible()
  await expect(page.getByText('Novas propostas chegam')).toBeVisible()
  if (shots) await page.screenshot({ path: `${shots}/economy-tv.png`, fullPage: true })

  await page.getByRole('tab', { name: 'Dívidas' }).click()
  const payAll = page.getByRole('button', { name: /^Quitar por/ })
  await expect(payAll).toHaveCount(1)
  await page.getByLabel('Valor').fill('6050000')
  await page.getByRole('button', { name: 'Pegar empréstimo' }).click()
  await expect(payAll).toHaveCount(2)
  if (shots) await page.screenshot({ path: `${shots}/economy-debts.png`, fullPage: true })
  await payAll.last().click()
  await expect(payAll).toHaveCount(1)

  // With its sponsors the club pays its bills
  await page.getByRole('tab', { name: 'Patrocínios' }).click()
  const sign = page.getByRole('button', { name: 'Assinar', exact: true })
  for (let left = 3; left > 0; left--) {
    await expect(sign).toHaveCount(left)
    await sign.first().click()
  }
  await expect(sign).toHaveCount(0)
  await page.getByRole('tab', { name: 'Visão geral' }).click()
  await expect(page.getByText('Semana média projetada')).toBeVisible()
  // The sponsors are drawn for each career: with small ones the wages may pass what is advised
  await expect(
    page.getByRole('main').getByRole('alert').filter({ hasNotText: 'A folha está acima' }),
  ).toHaveCount(0)
  if (shots) await page.screenshot({ path: `${shots}/economy-signed.png`, fullPage: true })

  await page.getByRole('tab', { name: 'Movimentações' }).click()
  await expect(page.getByText('Empréstimo: Banco Horizonte')).toBeVisible()
})
