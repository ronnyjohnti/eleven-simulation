import { test, expect } from '@playwright/test'
import { createSave } from './helpers'

test('transfers: release a player, find him in the market and sign him again', async ({ page }) => {
  await createSave(page)
  const shots = process.env['SHOTS']

  // The first player of the squad
  await page.goto('/#/game/squad')
  await page.locator('tbody tr').first().waitFor()
  const id = await page.evaluate(async () => {
    const databases = await indexedDB.databases()
    for (const { name } of databases) {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open(name!)
        request.onsuccess = () => resolve(request.result)
      })
      if (!db.objectStoreNames.contains('players')) continue
      const players = await new Promise<{ id: string; clubId: string | null }[]>((resolve) => {
        const request = db.transaction('players').objectStore('players').getAll()
        request.onsuccess = () => resolve(request.result)
      })
      const own = players.find((player) => player.clubId === 'flamengo')
      if (own) return own.id
    }
    return ''
  })
  await page.goto(`/#/game/player/${id}?tab=contract`)
  const release = page.getByRole('button', { name: 'Dispensar Jogador' })
  await release.waitFor() // The title of the previous page is also a heading
  const name = await page.getByRole('heading', { level: 1 }).innerText()
  await release.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Tem certeza que deseja dispensar')
  await dialog.getByRole('button', { name: 'Dispensar', exact: true }).click()
  await expect(page).toHaveURL(/squad/)

  await page.goto('/#/game/transfers')
  await page.getByRole('button', { name: /^Clube:/ }).click()
  await page.getByRole('option', { name: 'Livre no Mercado' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody')).toContainText(name)
  await page.getByRole('button', { name: 'Negociar' }).click()

  const sign = page.getByRole('button', { name: 'Finalizar e Assinar Contrato' })
  const salary = page.locator('input[type=number][required]')
  const asked = await salary.inputValue()
  await expect(page.getByText(/Pedida: .* por mês/)).toBeVisible()
  if (shots) await page.screenshot({ path: `${shots}/free-agent.png` })
  await salary.fill('1000')
  await expect(sign).toBeDisabled()
  await salary.fill(asked)
  await sign.click()

  await expect(sign).toBeHidden()
  await page.goto(`/#/game/player/${id}?tab=contract`)
  await expect(release).toBeVisible()
  await page.getByRole('tab', { name: /Histórico/ }).click()
  const transfers = page.locator('section').filter({ hasText: 'Transferências' })
  await expect(transfers.getByRole('listitem')).toContainText(/Sem clube.*Flamengo.*Livre/s)
})
