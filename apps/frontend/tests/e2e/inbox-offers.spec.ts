import { expect, test, type Page } from '@playwright/test'
import { createSave } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) {
    await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png`, fullPage: true })
  }
}

/** An offer for the most valuable player of the managed club, with its message in the inbox. */
async function receiveOffer(page: Page): Promise<{ playerId: string; name: string }> {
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
    const transaction = db.transaction(
      ['players', 'transfer_offers', 'inbox_messages'],
      'readwrite',
    )
    type Row = { id: string; name: string; clubId: string; value: number; salary: number }
    const players = await new Promise<Row[]>((resolve) => {
      const request = transaction.objectStore('players').getAll()
      request.onsuccess = () => resolve(request.result as Row[])
    })
    const player = players
      .filter((item) => item.clubId === 'flamengo')
      .sort((a, b) => b.value - a.value)[0]!
    const date = '2025-01-01T00:00:00.000Z'
    transaction.objectStore('transfer_offers').put({
      id: 'e2e',
      playerId: player.id,
      fromClubId: 'palmeiras',
      toClubId: 'flamengo',
      type: 'permanent',
      fee: 20_000_000,
      salary: player.salary,
      contractYears: 3,
      status: 'pending',
      date,
      patienceDays: 14,
      responseDeadline: '2025-01-20T00:00:00.000Z',
    })
    transaction.objectStore('inbox_messages').put({
      id: 'inbox_offer_e2e',
      clubId: 'flamengo',
      date: '2025-01-02T00:00:00.000Z',
      category: 'transfer',
      text: {
        title: { key: 'news.offer.title', params: { player: player.name } },
        subtitle: {
          key: 'news.offer.subtitle',
          params: { from: 'Palmeiras', to: 'Flamengo', fee: { money: 20_000_000 } },
        },
      },
      read: false,
      relatedEntityId: player.id,
      relatedEntityType: 'player',
    })
    await new Promise((resolve) => (transaction.oncomplete = resolve))
    return { playerId: player.id, name: player.name }
  })
}

test('inbox: a negotiated offer shows its terms in place of the buttons', async ({ page }) => {
  await createSave(page)
  await receiveOffer(page)
  await page.goto('/#/game/inbox?messageId=inbox_offer_e2e')

  const negotiate = page.getByRole('button', { name: 'Negociar', exact: true })
  await expect(negotiate).toBeVisible()
  await expect(page.getByText(/TMS|INBOX_OF|\/game\/inbox/)).toHaveCount(0)
  await shot(page, 'offer')

  await negotiate.click()
  await page.getByRole('button', { name: '20%', exact: true }).click()
  await page.getByRole('checkbox', { name: /15\+ gols/ }).check()
  await shot(page, 'modal')
  await page.getByRole('button', { name: 'Enviar Contraproposta' }).click()

  await page.getByRole('button', { name: 'Fechar', exact: true }).first().click()

  const terms = page.locator('section', { hasText: 'Valores negociados' }).last()
  await expect(page.getByText('Contraproposta enviada')).toBeVisible()
  await expect(terms.getByText('20%')).toBeVisible()
  await expect(terms.getByText('Bônus por 15 ou mais gols na temporada')).toBeVisible()
  await expect(terms.getByText(/continental/)).toHaveCount(0)
  await expect(negotiate).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Aceitar/ })).toHaveCount(0)
  await shot(page, 'countered')
})

test('squad: a player goes to the market and the table sorts by contract', async ({ page }) => {
  await createSave(page)
  const { playerId, name } = await receiveOffer(page)
  await page.goto(`/#/game/player/${playerId}`)
  await page.getByRole('button', { name: 'Listar para venda' }).click()
  await expect(page.getByRole('button', { name: 'Tirar da lista de venda' })).toBeVisible()
  await shot(page, 'player')

  await page.goto('/#/game/squad')
  await expect(page.getByRole('row').filter({ hasText: name }).getByText('À venda')).toBeVisible()
  const header = page.getByRole('columnheader', { name: /Contrato/ }).first()
  await header.click()
  const first = page.locator('tbody tr').first()
  const ascending = await first.innerText()
  await header.click()
  await expect(first).not.toHaveText(ascending, { useInnerText: true })
  await shot(page, 'squad')
})

test('inbox: the cup draw opens its bracket and the match report comes on top', async ({
  page,
}) => {
  await createSave(page)
  await page.goto('/#/game/inbox')
  await page.getByRole('heading', { name: /Copa do Brasil: confrontos sorteados/ }).first().click()
  await page.getByRole('link', { name: /chaveamento/i }).click()
  await expect(page).toHaveURL(/competitions\?.*tab=bracket/)
  await expect(page.getByRole('heading', { name: /Copa do Brasil/ }).first()).toBeVisible()
  await expect(page.getByRole('tab', { name: /Chaveamento|Mata-mata/ })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await shot(page, 'bracket')

  const advance = page.locator('.glow-action-btn')
  await advance.click()
  await expect(page).toHaveURL(/#\/game\/match\//, { timeout: 30_000 })
  await advance.click()
  await shot(page, 'press')
  await page.getByRole('button', { name: 'Delegar para o Assistente Técnico' }).click()
  await advance.click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)
  // The report of the match just played is on top of the messages of the week
  await expect(page.getByRole('heading', { level: 4 }).first()).toContainText(/\d+ ?[x–-] ?\d+/)
  await shot(page, 'after-match')
})
