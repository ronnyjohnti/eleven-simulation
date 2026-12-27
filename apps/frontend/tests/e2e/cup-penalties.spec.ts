import { expect, test, type Page } from '@playwright/test'
import { createSave } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) {
    await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png`, fullPage: true })
  }
}

/** Turns the match being played into the second leg of a cup tie, level on aggregate at 89'. */
async function moveToLevelSecondLeg(page: Page): Promise<void> {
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
    const db = databases.find((item) => item.objectStoreNames.contains('transfer_offers'))!
    const transaction = db.transaction('matches', 'readwrite')
    const store = transaction.objectStore('matches')
    type Row = {
      id: string
      status: string
      homeClubId: string
      awayClubId: string
      liveState: object
    }
    const matches = await new Promise<Row[]>((resolve) => {
      const request = store.getAll()
      request.onsuccess = () => resolve(request.result as Row[])
    })
    const live = matches.find((match) => match.status === 'live')!
    const cup = { competitionId: 'br-copa', round: 6 }
    store.put({
      ...live,
      ...cup,
      id: 'first-leg',
      leg: 1,
      homeClubId: live.awayClubId,
      awayClubId: live.homeClubId,
      status: 'simulated',
      liveState: undefined,
      result: { homeGoals: 2, awayGoals: 1 },
    })
    store.put({
      ...live,
      ...cup,
      leg: 2,
      firstLegId: 'first-leg',
      liveState: { ...live.liveState, minute: 89, rngState: 1, homeGoals: 1, awayGoals: 0 },
    })
    await new Promise((resolve) => (transaction.oncomplete = resolve))
    databases.forEach((item) => item.close())
  })
}

test('a cup tie level on aggregate shows the penalty shootout and who goes through', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await createSave(page)
  await page.locator('.glow-action-btn').click()
  await expect(page).toHaveURL(/#\/game\/match\//, { timeout: 30_000 })
  await page.getByTitle('Pausar Partida').click()
  await moveToLevelSecondLeg(page)
  await page.reload()

  const shootout = page.getByTestId('penalty-shootout')
  await expect(shootout).toBeVisible({ timeout: 30_000 })
  const lines = page.getByTestId('cup-decision')
  await expect(lines).toHaveText(['Agregado: 2 – 2'])
  await expect(shootout.getByRole('listitem').first()).toBeVisible()
  // The press waits for the outcome
  await expect(page.getByText('Coletiva Pós-Jogo')).toBeHidden()
  await shot(page, 'shootout-running')
  await shootout.getByRole('button', { name: 'Ver resultado' }).click()

  await expect(lines).toHaveText([/^Agregado: 2 – 2$/, /^Pênaltis: \d+ – \d+$/, /^Classificado: /])
  const kicks = await shootout.getByRole('listitem').count()
  expect(kicks).toBeGreaterThanOrEqual(6)
  await shot(page, 'shootout-over')

  // The result is also in the inbox
  await page.getByRole('button', { name: 'Delegar para o Assistente Técnico' }).click()
  await page.locator('.glow-action-btn').click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)
  await expect(page.getByText(/Oitavas de final • \d+–\d+ nos pênaltis/).first()).toBeVisible()
})

test('the Copa do Brasil has 128 clubs and follows the 2027 regulations', async ({ page }) => {
  test.setTimeout(90_000)
  await createSave(page)
  await page.goto('/#/game/competitions?id=br-copa&tab=bracket')
  await expect(page.getByRole('heading', { name: 'Fase 1' })).toBeVisible()
  await expect(page.getByText('88 clubes entram nas próximas fases')).toBeVisible()
  await shot(page, 'cup-bracket')
  await page.getByRole('tab', { name: 'Regulamento e campeões' }).click()
  await expect(page.getByText('Participantes (128)')).toBeVisible()
  await expect(page.getByText('Semifinal: ida e volta, sem gol fora')).toBeVisible()
  await expect(page.getByText('Fase 5: 20 clubes')).toBeVisible()
  await expect(page.getByText('Oitavas de final: R$ 3.0M')).toBeVisible()
  await expect(page.getByText('Campeão: R$ 78.0M')).toBeVisible()
  await shot(page, 'cup-rules')
})

test('a patch defines its own cup: format, clubs that enter and guests', async ({ page }) => {
  await page.goto('/#/patch-editor')
  await page.getByRole('button', { name: 'Carregar Patch Mundo Real no Editor' }).click()
  await page.getByRole('button', { name: 'Ligas & Copas (14)' }).click()
  // The Copa do Brasil comes first, then the continental cups
  const status = page.getByRole('status').first()
  await expect(status).toHaveText('Formato válido: 128 clubes em 9 fases.')
  await shot(page, 'cup-editor')

  await page.getByRole('button', { name: 'Remover fase 9' }).click()
  await expect(status).toHaveText('A última fase fica com 4 clubes. A final precisa ter 2.')
  await page.getByRole('button', { name: 'Adicionar fase' }).first().click()
  await expect(status).toHaveText('Formato válido: 128 clubes em 9 fases.')
})
