import { expect, test, type Page } from '@playwright/test'
import { createSave } from './helpers'

const shot = async (page: Page, name: string) => {
  const folder = process.env['SHOTS']
  if (!folder) return
  await page.screenshot({ path: `${folder}/${name}.png` })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(400) // Transitions
  await page.screenshot({ path: `${folder}/${name}-mobile.png` })
  await page.setViewportSize({ width: 1280, height: 720 })
}

/** The contract of a player of another club ends in the first days of the career. */
async function endContractSoon(page: Page): Promise<{ id: string; name: string }> {
  return page.evaluate(async () => {
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open(name!)
        request.onsuccess = () => resolve(request.result)
      })
      if (!db.objectStoreNames.contains('players')) continue
      const transaction = db.transaction('players', 'readwrite')
      const store = transaction.objectStore('players')
      type Row = { id: string; name: string; clubId: string; age: number; nationality: string }
      const players = await new Promise<Row[]>((resolve) => {
        const request = store.getAll()
        request.onsuccess = () => resolve(request.result as Row[])
      })
      const player = players.find(({ clubId, age }) => clubId === 'palmeiras' && age < 30)!
      store.put({ ...player, nationality: 'URU', contractUntil: '2025-01-05' })
      await new Promise((resolve) => (transaction.oncomplete = resolve))
      db.close()
      return { id: player.id, name: player.name }
    }
    throw new Error('No career')
  })
}

test('a player at the end of his contract signs for later and arrives for free', async ({ page }) => {
  await createSave(page)
  const { id, name } = await endContractSoon(page)
  await page.goto('/#/game/transfers')
  await page.reload()
  await page.getByRole('button', { name: /^País:/ }).click()
  await page.getByRole('combobox', { name: /País/ }).fill('Urugu')
  await page.getByRole('option', { name: /Uruguai/ }).click()
  await page.getByRole('checkbox', { name: 'Contrato acabando' }).check()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await shot(page, 'market-country')
  await page.getByRole('row', { name: new RegExp(name) }).getByRole('button', { name: 'Negociar' }).click()

  const dialog = page.getByRole('dialog', { name })
  await shot(page, 'club-offer')
  const bonus = dialog.getByRole('checkbox', { name: /15 ou mais gols/ })
  await bonus.check()
  await dialog.getByRole('spinbutton', { name: /15 ou mais gols/ }).fill('1200000')
  await bonus.scrollIntoViewIfNeeded()
  await shot(page, 'bonus-value')

  await dialog.getByRole('button', { name: 'Pré-contrato', exact: true }).click()
  await dialog.getByLabel('Ano', { exact: true }).selectOption('2028')
  await shot(page, 'pre-contract')
  await dialog.getByRole('button', { name: 'Assinar Pré-contrato' }).click()
  await expect(dialog).toHaveCount(0)

  await page.goto(`/#/game/player/${id}?tab=contract`)
  await expect(page.getByText(/Pré-contrato com .*Flamengo/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fazer proposta' })).toHaveCount(0)
  await shot(page, 'pre-contract-player')

  await page.locator('.glow-action-btn').click()
  await expect(page).toHaveURL(/match/, { timeout: 30_000 })
  await page.locator('.glow-action-btn').click()
  await page.getByRole('button', { name: 'Delegar para o Assistente Técnico' }).click()
  await page.locator('.glow-action-btn').click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)
  await page.getByRole('heading', { name: /Pré-contrato: chegada ao clube/ }).first().click()
  await shot(page, 'pre-contract-message')
  await page.goto(`/#/game/player/${id}?tab=history`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(name)
  const transfers = page.locator('section').filter({ hasText: 'Transferências' })
  await expect(transfers.getByRole('listitem').first()).toContainText(/Palmeiras.*Flamengo.*Livre/s)
})
