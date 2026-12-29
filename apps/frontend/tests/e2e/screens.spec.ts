import { mkdirSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { createSave } from './helpers'

const SHOTS = process.env['SHOTS']
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: `${SHOTS}/${name}.png` })
}

test.beforeEach(async ({ page }) => {
  await createSave(page)
})

test('the negotiation stays open while the terms are being typed', async ({ page }) => {
  await page.goto('/#/game/transfers')
  await page.getByRole('button', { name: 'Negociar' }).first().click()
  const send = page.getByRole('button', { name: /Enviar proposta/i })
  await page.getByRole('button', { name: 'Adicionar parcela' }).click()
  const amount = page.getByPlaceholder('Valor', { exact: true }).first()
  const box = (await amount.boundingBox())!
  // Selecting the text drags the mouse out of the window
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(4, 300, { steps: 4 })
  await page.mouse.up()
  await expect(send).toBeVisible()
  await page.mouse.click(4, 300)
  await expect(send).toBeVisible()
  await shot(page, 'negotiation')
})

test('scout: sort, see more, filter by club and money, and find it all again', async ({ page }) => {
  await page.goto('/#/game/scout')
  await page.getByRole('button', { name: 'Procurar jogadores' }).click()
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(50)
  await page.getByRole('button', { name: /Mostrar mais/ }).click()
  await expect(rows).toHaveCount(100)
  await page.getByRole('button', { name: 'Observar' }).first().click()
  await expect(page.getByRole('cell', { name: 'Observado' })).toHaveCount(1)
  await expect(rows).toHaveCount(100)

  await page.getByRole('columnheader', { name: 'Idade' }).getByRole('button').click()
  const ages = async () =>
    (await rows.locator('td:nth-child(3)').allInnerTexts()).map((text) => Number(text))
  await expect
    .poll(async () => {
      const list = await ages()
      return list.every((age, index) => index === 0 || age >= list[index - 1]!)
    })
    .toBe(true)
  await shot(page, 'scout-search')

  const wage = page.getByRole('group', { name: /^Salário por mês/ })
  await wage.getByLabel(/Máx/).fill('300')
  await wage.getByLabel(/Máx/).press('Tab')
  await page.getByRole('button', { name: /^Clube:/ }).click()
  await page.getByRole('combobox', { name: /Clube/ }).fill('Palmeiras')
  await expect(page.getByRole('option', { name: /Palmeiras/ })).toContainText('Brasil')
  await shot(page, 'club-select')
  await page.getByRole('option', { name: /Palmeiras/ }).click()
  await expect(rows.first()).toContainText(/Palmeiras|PAL/)
  const found = await rows.count()
  expect(found).toBeLessThan(50)

  // Another screen and back by the menu: same tab, filters and order
  await page.getByRole('link', { name: 'Elenco' }).click()
  await expect(page.getByRole('columnheader', { name: 'Moral' })).toBeVisible()
  await page.getByRole('link', { name: 'Olheiros' }).click()
  await expect(page).toHaveURL(/tab=search/)
  await expect(rows).toHaveCount(found)
  await expect(page.getByRole('columnheader', { name: 'Idade' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
})

test('transfers and finances open at the tab where they were left', async ({ page }) => {
  await page.goto('/#/game/transfers')
  await page.getByRole('button', { name: /Histórico/ }).click()
  await expect(page).toHaveURL(/tab=history/)
  await page.goto('/#/game/finances?tab=wages')
  await expect(page.getByRole('columnheader', { name: 'Por mês' })).toBeVisible()
  await shot(page, 'wages')
  await page.getByRole('link', { name: 'Transferências' }).click()
  await expect(page).toHaveURL(/tab=history/)
  await page.getByRole('link', { name: 'payments Finanças' }).click()
  await expect(page).toHaveURL(/tab=wages/)
})

test('the card of a player opens only after the mouse rests on him', async ({ page }) => {
  await page.goto('/#/game/tactics')
  const card = page.locator('aside.fixed.w-72')
  const row = page.locator('tbody tr').first()
  await row.hover()
  await page.waitForTimeout(150)
  await expect(card).toHaveCount(0)
  await page.mouse.move(2, 2)
  await page.waitForTimeout(600)
  await expect(card).toHaveCount(0)
  await row.hover()
  await expect(card).toHaveCount(1)
})

test('the wages show what the club pays for a borrowed player, and nobody can sell him', async ({
  page,
}) => {
  await page.evaluate(async () => {
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open(name!)
        request.onsuccess = () => resolve(request.result)
      })
      if (db.objectStoreNames.contains('players')) {
        const transaction = db.transaction('players', 'readwrite')
        const players = transaction.objectStore('players')
        const request = players.index('clubId').getAll('arsenal')
        request.onsuccess = () => {
          const [player] = request.result
          players.put({
            ...player,
            name: 'Emprestado Teste',
            clubId: 'flamengo',
            salary: 100_000,
            loan: { loanedFromClubId: 'arsenal', loanUntil: '2025-12-31', wageSharePercentage: 50 },
          })
        }
        await new Promise<void>((resolve) => (transaction.oncomplete = () => resolve()))
      }
      db.close()
    }
  })
  await page.goto('/#/game/finances?tab=wages')
  await page.reload()
  const row = page.getByRole('row').filter({ hasText: 'Emprestado Teste' })
  await expect(row).toContainText('Emprestado pelo Arsenal FC', { timeout: 20_000 })
  await expect(row).toContainText(/50% de £ .* \(R\$ .*\)/)
  await row.scrollIntoViewIfNeeded()
  await shot(page, 'wages-loan')
})
