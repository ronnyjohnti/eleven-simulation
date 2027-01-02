import { expect, test, type Page } from '@playwright/test'
import { advanceToMatch, chooseClub, createSave, rejectWaitingOffers } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) {
    await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png`, fullPage: true })
  }
}

/** Changes the rows of a table of the save that is open. */
async function editRows(page: Page, table: string, change: string): Promise<void> {
  await page.evaluate(
    async ({ table, change }) => {
      const open = (name: string) =>
        new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open(name)
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
        })
      const databases = await Promise.all(
        (await indexedDB.databases()).map(({ name }) => open(name!)),
      )
      const db = databases.find((item) => item.objectStoreNames.contains(table))!
      const transaction = db.transaction(table, 'readwrite')
      const store = transaction.objectStore(table)
      const edit = new Function('row', `${change}; return row`) as (row: unknown) => unknown
      const rows = await new Promise<unknown[]>((resolve) => {
        const request = store.getAll()
        request.onsuccess = () => resolve(request.result)
      })
      for (const row of rows) store.put(edit(row))
      await new Promise((resolve) => (transaction.oncomplete = resolve))
      databases.forEach((item) => item.close())
    },
    { table, change },
  )
}

test('the pre-season: guide, friendly and straight to the next match', async ({ page }) => {
  test.setTimeout(150_000)
  await chooseClub(page, 'real-world-2026', 'br-serie-b', 'fortaleza')
  await page.getByRole('button', { name: 'Começar carreira' }).click()
  await expect(page).toHaveURL(/#\/game$/, { timeout: 60_000 })

  // The guide ticks the screens that were visited
  const guide = page.locator('section').filter({ hasText: 'Primeiros passos' })
  await expect(guide).toContainText('0/7')
  await shot(page, 'guide')
  await guide.getByRole('link', { name: /Veja o calendário/ }).click()

  await page.getByRole('button', { name: 'Marcar amistoso' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Adversário').click()
  await page.getByRole('listbox', { name: 'Adversário' }).getByRole('option').first().click()
  await dialog.getByRole('button', { name: 'Marcar', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Desmarcar' })).toBeVisible()
  await shot(page, 'friendly-arranged')
  await dialog.getByRole('button', { name: 'Fechar' }).last().click()
  await expect(page.getByText('Amistoso', { exact: true }).first()).toBeVisible()
  await shot(page, 'friendly-calendar')

  await page.goto('/#/game')
  await expect(guide).toContainText('1/7')
  await expect(page.getByText('Preparação', { exact: true })).toBeVisible()
  await advanceToMatch(page)
  await page.locator('.glow-action-btn').click()
  await page.getByRole('button', { name: 'Delegar para o Assistente Técnico' }).click()
  await page.locator('.glow-action-btn').click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)
  await expect(page.getByText('Amistoso').first()).toBeVisible()
  await shot(page, 'friendly-inbox')

  // Some weeks without matches pass at once, stopping only for what matters
  const skip = page.getByRole('button', { name: 'Até o próximo jogo' })
  await shot(page, 'skip-button')
  for (let stops = 0; stops < 8 && !page.url().includes('/match/'); stops++) {
    if (!(await skip.isVisible())) break
    await skip.click()
    await expect(page.getByRole('button', { name: 'Parar' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Parar' })).toBeHidden({ timeout: 60_000 })
    await rejectWaitingOffers(page)
  }
  if (!page.url().includes('/match/')) await page.locator('.glow-action-btn').click()
  await expect(page).toHaveURL(/#\/game\/match\//, { timeout: 30_000 })
})

test('a level final goes to extra time', async ({ page }) => {
  test.setTimeout(90_000)
  await createSave(page)
  await advanceToMatch(page)
  await page.getByTitle('Pausar Partida').click()
  await editRows(
    page,
    'matches',
    `if (row.status === 'live') Object.assign(row, {
      competitionId: 'br-copa', round: 9, extraTimeFrom: { home: 0, away: 0 },
      liveState: { ...row.liveState, minute: 89, rngState: 1, homeGoals: 1, awayGoals: 1 },
    })`,
  )
  await page.reload()
  // There is a break before it, with the tactics window
  const tactics = page.getByTestId('match-tactics')
  await expect(tactics).toContainText('Antes da prorrogação', { timeout: 30_000 })
  await expect(tactics.getByTestId('stops-left')).toHaveAttribute('data-left', /[34]/)
  await tactics.getByRole('button', { name: 'Voltar ao jogo' }).click()
  await expect(page.getByText(/TEMPO DA PRORROGAÇÃO/)).toBeVisible({ timeout: 30_000 })
  await shot(page, 'extra-time')
  await page.locator('.glow-action-btn').click()
  await expect(page.getByTestId('cup-decision')).toContainText(['Após a prorrogação'])
  await expect(page.getByText("120'").first()).toBeVisible()
  await shot(page, 'extra-time-over')
})

test('an old career is reminded to export the save', async ({ page }) => {
  await createSave(page)
  const reminder = page.getByText(/Sua carreira fica só neste navegador/)
  await expect(reminder).toBeHidden()
  await editRows(page, 'saves', 'delete row.backupReminderOn')
  await page.reload()
  await expect(reminder).toBeVisible()
  await shot(page, 'backup')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar agora' }).click()
  await page.getByRole('button', { name: 'Salvar e exportar' }).click()
  await download
  await expect(reminder).toBeHidden()
  await page.reload()
  await expect(page.getByText('Primeiros passos')).toBeVisible()
  await expect(reminder).toBeHidden()

  // The guide leaves when dismissed and comes back from the settings
  await page.getByRole('button', { name: 'Dispensar' }).click()
  await expect(page.getByText('Primeiros passos')).toBeHidden()
  await page.goto('/#/game/settings')
  await page.getByRole('radio', { name: 'Mostrar' }).click()
  await page.goto('/#/game')
  await expect(page.getByText('Primeiros passos')).toBeVisible()
})
