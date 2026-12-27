import { expect, test, type Page } from '@playwright/test'
import { createSave } from './helpers'

test('finances: sponsor, stadium and the first week change the club books', async ({ page }) => {
  await createSave(page)
  await page.goto('/#/game/finances?tab=statement')
  await expect(page.getByText('Nenhuma movimentação ainda')).toBeVisible()

  await page.getByRole('tab', { name: 'Patrocínios' }).click()
  const sign = page.getByRole('button', { name: 'Assinar', exact: true })
  await expect(sign).toHaveCount(3)
  await sign.first().click()
  await expect(sign).toHaveCount(2)
  await expect(page.getByText('Master', { exact: true })).toHaveCount(1)

  await page.getByRole('tab', { name: 'Infraestrutura' }).click()
  const capacity = page.locator('dl').first()
  const before = await capacity.innerText()
  await page.getByRole('button', { name: 'Ampliar por R$ 45.4M' }).click()
  await expect(capacity).not.toHaveText(before, { useInnerText: true })

  const advance = page.locator('.glow-action-btn')
  await advance.click()
  await expect(page).toHaveURL(/#\/game\/match\//, { timeout: 30_000 })
  await advance.click()
  await page.getByRole('button', { name: 'Delegar para o Assistente Técnico' }).click()
  await advance.click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)

  await page.goto('/#/game/finances')
  const chart = page.getByRole('img', { name: /Evolução do saldo/ })
  await expect(chart).toBeVisible()
  const latest = await chart.getAttribute('aria-label')
  await chart.press('ArrowLeft')
  await expect(chart).not.toHaveAttribute('aria-label', latest!)

  await page.getByRole('tab', { name: 'Movimentações' }).click()
  await expect(page.getByText('Bônus de assinatura', { exact: false })).toBeVisible()
  await page.getByLabel('Escolher categoria').selectOption('infrastructure')
  await expect(page.getByText('Ampliação do estádio (+5000 lugares)')).toBeVisible()
  await expect(page.getByText('Bônus de assinatura', { exact: false })).toHaveCount(0)
})

/** Adds to the open save a purchase with one instalment late and another ahead. */
async function addLateDebt(page: Page) {
  await page.evaluate(async () => {
    const open = (name: string) =>
      new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    const databases = await Promise.all(
      (await indexedDB.databases()).map(({ name }) => open(name!)),
    )
    const db = databases.find((item) => item.objectStoreNames.contains('transfer_obligations'))!
    const transaction = db.transaction('transfer_obligations', 'readwrite')
    const installment = (id: string, dueDate: string) => ({
      id,
      amount: 1_000_000,
      dueDate,
      accruedInterest: 0,
      status: 'scheduled',
    })
    transaction.objectStore('transfer_obligations').put({
      id: 'obl_late',
      transferId: 'late',
      playerId: 'unknown',
      debtorClubId: 'flamengo',
      creditorClubId: 'palmeiras',
      originalFee: 2_000_000,
      createdAt: '2024-12-01',
      lastInterestAccrualDate: '2025-01-01',
      installments: [installment('a', '2024-12-20'), installment('b', '2025-03-01')],
      interestRateMonthly: 0.01,
      renegotiationCount: 0,
      renegotiations: [],
      notices: [],
      status: 'overdue',
    })
    await new Promise<void>((resolve) => (transaction.oncomplete = () => resolve()))
    databases.forEach((item) => item.close())
  })
}

test('finances: a late instalment warns, is renegotiated and then paid', async ({ page }) => {
  await createSave(page)
  await addLateDebt(page)
  await page.goto('/#/game/finances')
  await expect(page.getByText('Há parcelas de transferência em atraso.')).toBeVisible()

  await page.getByRole('button', { name: 'Ver tudo' }).click()
  const pay = page.getByRole('button', { name: 'Pagar parcela' })
  await expect(pay).toHaveCount(2)
  await page.getByRole('button', { name: 'Renegociar dívida' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Valor').fill('5')
  await dialog.getByRole('button', { name: 'Confirmar' }).click()
  await expect(dialog.getByRole('alert')).toContainText('soma das parcelas')
  await dialog.getByLabel('Valor').fill('12100000')
  await dialog.getByRole('button', { name: 'Confirmar' }).click()
  await expect(dialog).toBeHidden()

  await expect(pay).toHaveCount(1)
  await pay.click()
  await expect(pay).toHaveCount(0)
  await page.getByRole('tab', { name: 'Movimentações' }).click()
  await expect(page.getByText('-R$ 12.1M').first()).toBeVisible()
})
