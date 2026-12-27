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
  await page.goto(`/#/game/player/${id}`)
  const name = await page.getByRole('heading', { level: 1 }).innerText()
  await page.getByRole('button', { name: 'Dispensar Jogador' }).click()
  await page.getByText('Tem certeza que deseja dispensar').locator('..').getByRole('button').first().click()
  await expect(page).toHaveURL(/squad/)

  await page.goto('/#/game/transfers')
  await page
    .locator('select')
    .filter({ has: page.locator('option', { hasText: 'Livre no Mercado' }) })
    .selectOption({ label: 'Livre no Mercado' })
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
  await expect(page.locator('main, body').first()).toContainText('Livre no Mercado')
  await page.goto(`/#/game/player/${id}`)
  await expect(page.getByRole('button', { name: 'Dispensar Jogador' })).toBeVisible()
})
