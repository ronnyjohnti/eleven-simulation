import { expect, test, type Page } from '@playwright/test'
import { createSave } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) {
    await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png`, fullPage: true })
  }
}

/** One message of each kind that a career takes long to bring, about people of the save. */
async function receiveMessages(page: Page) {
  await page.evaluate(async () => {
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open(name!)
        request.onsuccess = () => resolve(request.result)
      })
      if (!db.objectStoreNames.contains('inbox_messages')) {
        db.close()
        continue
      }
      const transaction = db.transaction(['players', 'inbox_messages'], 'readwrite')
      const request = transaction.objectStore('players').index('clubId').getAll('flamengo')
      request.onsuccess = () => {
        const people = request.result.map((item: { id: string; name: string }) => ({
          entity: 'player',
          id: item.id,
          name: item.name,
        }))
        const club = (id: string, name: string) => ({ entity: 'club', id, name })
        const league = { entity: 'competition', id: 'br-serie-a', name: 'Série A (Brasil)' }
        const [first, second, third] = people
        const money = (value: number) => ({ money: value })
        const palmeiras = club('palmeiras', 'Palmeiras')
        const bahia = club('bahia', 'Bahia')
        const deal = { player: first, from: bahia, to: palmeiras, fee: money(8e6), value: money(1e6) }
        const awards = { season: '2025', mvp: first, scorer: second, assister: third }
        const kinds: [string, string, object, string?][] = [
          ['injury', 'medical', { player: first, count: 3 }],
          ['clubDeal', 'transfer', deal],
          ['resale', 'transfer', deal, 'profit'],
          ['contractsEnding', 'transfer', { count: 3, players: { list: people.slice(0, 3) } }],
          ['boardWarning', 'board', {}],
          ['inDebt', 'finance', { weeks: 4 }],
          ['awards', 'competition', awards],
          [
            'seasonEnd',
            'competition',
            {
              season: '2025',
              club: palmeiras,
              league,
              promoted: { list: [bahia] },
              relegated: { list: [club('santos', 'Santos')] },
            },
          ],
        ]
        kinds.forEach(([kind, category, params, body = 'body'], index) =>
          transaction.objectStore('inbox_messages').put({
            id: `e2e_${kind}`,
            clubId: 'flamengo',
            date: `2025-01-${10 + index}`,
            category,
            text: {
              title: { key: `news.${kind}.title`, params },
              subtitle: { key: `news.${kind}.subtitle`, params },
              ...(['injury', 'seasonEnd'].includes(kind)
                ? {}
                : { body: { key: `news.${kind}.${body}`, params } }),
            },
            read: false,
          }),
        )
      }
      await new Promise<void>((resolve) => (transaction.oncomplete = () => resolve()))
      db.close()
    }
  })
}

const open = async (page: Page, kind: string) => {
  await page.goto(`/#/game/inbox?messageId=e2e_${kind}`)
  await expect(page.locator('article footer')).toBeVisible()
  if (process.env['SHOTS']) await page.waitForTimeout(600) // The end of the fade between screens
  await expect(page.getByText(/\uE000|\[object|news\./)).toHaveCount(0)
  await shot(page, `msg-${kind}`)
}

test('inbox: messages link to who they name, and each button opens what it says', async ({
  page,
}) => {
  await createSave(page)
  await receiveMessages(page)
  await page.goto('/#/game/squad')
  const message = page.locator('article:has(footer)')
  for (const kind of ['injury', 'resale', 'inDebt', 'awards', 'boardWarning']) {
    await open(page, kind)
  }

  await message.getByRole('link', { name: 'Ver meta e confiança' }).click()
  await expect(page).toHaveURL(/finances\?tab=overview/)
  await expect(page.getByText('Confiança da diretoria').first()).toBeVisible()

  await open(page, 'contractsEnding')
  await message.locator('p').getByRole('link').first().click()
  await expect(page).toHaveURL(/#\/game\/player\//)

  await open(page, 'clubDeal')
  await message.getByRole('link', { name: 'Palmeiras', exact: true }).first().click()
  await expect(page).toHaveURL(/#\/game\/club\/palmeiras/)

  await open(page, 'seasonEnd')
  await expect(message.getByText('Caíram')).toBeVisible()
  await message.getByRole('link', { name: /Ver classificação final/ }).click()
  await expect(page).toHaveURL(/competitions\?id=br-serie-a&tab=table&season=2025/)
})

test('player: each tab has its part, and the link of a tab opens it', async ({ page }) => {
  await createSave(page)
  await page.goto('/#/game/squad')
  await page.locator('a[href*="/game/player/"]').first().click()
  await expect(page.getByRole('heading', { name: 'Radar de Atributos' })).toBeVisible()
  await shot(page, 'player-overview')
  await page.getByRole('tab', { name: /Atributos e posições/ }).click()
  await expect(page.getByRole('heading', { name: 'Versatilidade Posicional' })).toBeVisible()
  await shot(page, 'player-attributes')
  await page.getByRole('tab', { name: /Contrato e mercado/ }).click()
  await expect(page).toHaveURL(/tab=contract/)
  await page.reload()
  await page.getByRole('button', { name: 'Renovar Contrato' }).click()
  await expect(page.getByLabel('Anos de Contrato')).toBeVisible()
  await shot(page, 'player-contract')
  await page.getByRole('tab', { name: /Histórico/ }).click()
  await expect(page.getByText('Histórico de Temporadas')).toBeVisible()
  await shot(page, 'player-history')
})
