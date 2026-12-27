import { expect, test, type Page } from '@playwright/test'
import { createSave } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) {
    await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png`, fullPage: true })
  }
}

/** A striker sold to Palmeiras with bonuses and a sell-on, who already scored the goals. */
async function sellWithClauses(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const open = (name: string) =>
      new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    const databases = await Promise.all(
      (await indexedDB.databases()).map(({ name }) => open(name!)),
    )
    const db = databases.find((item) => item.objectStoreNames.contains('transfer_offers'))!
    const transaction = db.transaction(['players', 'transfer_offers'], 'readwrite')
    type Row = { id: string; name: string; clubId: string }
    const players = await new Promise<Row[]>((resolve) => {
      const request = transaction.objectStore('players').getAll()
      request.onsuccess = () => resolve(request.result as Row[])
    })
    const player = players.find((item) => item.clubId === 'palmeiras')!
    transaction.objectStore('players').put({
      ...player,
      history: [
        {
          seasonId: '2099',
          clubId: 'palmeiras',
          appearances: 30,
          goals: 20,
          assists: 1,
          averageRating: 7.5,
        },
      ],
    })
    transaction.objectStore('transfer_offers').put({
      id: 'clauses',
      playerId: player.id,
      fromClubId: 'palmeiras',
      toClubId: 'flamengo',
      type: 'permanent',
      fee: 20_000_000,
      salary: 10_000,
      contractYears: 4,
      status: 'accepted',
      date: '2025-01-01',
      bonuses: { goals15: true, championsLeague: true },
      sellOnClause: 20,
      goalsBeforeTransfer: { seasonId: '', goals: 0 },
    })
    await new Promise((resolve) => (transaction.oncomplete = resolve))
    return player.name
  })
}

test('a reached bonus leaves the active clauses and becomes money to receive', async ({ page }) => {
  await createSave(page)
  const name = await sellWithClauses(page)
  await page.goto('/#/game/transfers?tab=obligations')
  const active = page.locator('section', { hasText: 'Cláusulas ativas' }).last()
  await expect(active.getByRole('listitem')).toHaveCount(3)
  await expect(active.getByText(/A receber de: .*Palmeiras/).first()).toBeVisible()
  await shot(page, 'clauses-before')

  await page.locator('.glow-action-btn').click()
  await expect(page).toHaveURL(/match/, { timeout: 30_000 })
  await page.locator('.glow-action-btn').click()
  await page.getByRole('button', { name: 'Delegar para o Assistente Técnico' }).click()
  await page.locator('.glow-action-btn').click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)
  await page.getByRole('heading', { name: /Bônus a receber:/ }).first().click()
  await shot(page, 'bonus-message')
  await page.getByRole('button', { name: 'Ver parcelas e cláusulas' }).first().click()

  await expect(page).toHaveURL(/transfers\?tab=obligations/)
  await expect(active.getByRole('listitem')).toHaveCount(2)
  const debt = page.getByRole('article').filter({ hasText: name })
  await expect(debt.getByText('Bônus por 15 ou mais gols na temporada')).toBeVisible()
  await shot(page, 'clauses-after')
})
