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
      const transaction = db.transaction(['players', 'inbox_messages', 'transfers'], 'readwrite')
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
        const others = [
          [second, bahia, palmeiras],
          [third, palmeiras, bahia],
        ].map(([player, from, to]) => ({
          text: { key: 'news.clubDeal.item', params: { player, from, to } },
        }))
        const moves: [string, string, string, number, string][] = [
          ['', 'bahia', 'permanent', 0, '2022-01-12'],
          ['bahia', 'palmeiras', 'loan', 500_000, '2023-01-20'],
          ['palmeiras', 'bahia', 'loan', 0, '2023-12-31'],
          ['bahia', 'flamengo', 'permanent', 8_000_000, '2024-07-15'],
        ]
        moves.forEach(([fromClubId, toClubId, type, fee, date], index) =>
          transaction.objectStore('transfers').put({
            id: `${type === 'loan' && !fee ? 'loan_return' : 'e2e'}_${index}`,
            playerId: second.id,
            fromClubId,
            toClubId,
            type,
            fee,
            date,
          }),
        )
        const awards = { season: '2025', mvp: first, scorer: second, assister: third }
        const loanReport = {
          playerId: first.id,
          clubId: 'bahia',
          startedAt: '2024-07-15',
          clubMatches: 40,
          appearances: 34,
          starts: 31,
          minutes: 2710,
          goals: 9,
          assists: 5,
          yellowCards: 6,
          redCards: 1,
          averageRating: 6.5234,
          defending: {
            tackles: 61,
            interceptions: 1,
            clearances: 88,
            blocks: 0,
            saves: 0,
            duels: 320,
            duelsWon: 190,
          },
          performance: 'excellent',
          roleThere: 'undisputed',
          roleHere: 'contender',
          rank: 3,
          groupSize: 5,
          rivals: [second, third],
          ability: 74,
          abilityAtStart: 70,
        }
        const kinds: [string, string, object, string?][] = [
          ['injury', 'medical', { player: first, count: 3 }],
          ['clubDeal', 'transfer', { ...deal, deals: { list: others } }, 'others'],
          ['loanReport', 'transfer', { player: first, club: bahia }],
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
              ...(['injury', 'seasonEnd', 'loanReport'].includes(kind)
                ? {}
                : { body: { key: `news.${kind}.${body}`, params } }),
            },
            ...(kind === 'loanReport' ? { loanReport } : {}),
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
  test.setTimeout(60_000)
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

  // The other deals of the week lead to their players, whose changes of club have a price
  await open(page, 'clubDeal')
  const others = message.locator('p').filter({ hasText: 'Outros negócios da semana' })
  await expect(others.locator('a[href*="/player/"]')).toHaveCount(3)
  const other = others.locator('a[href*="/player/"]').nth(1)
  const name = (await other.innerText()).trim()
  await other.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
  await page.getByRole('tab', { name: /Histórico/ }).click()
  const moves = page.locator('section').filter({ hasText: 'Transferências' }).getByRole('listitem')
  await expect(moves).toHaveCount(4)
  await expect(moves.first()).toContainText(/Bahia.*Flamengo.*R\$/s)
  await expect(moves.nth(1)).toContainText('Fim do empréstimo')
  await expect(moves.nth(2)).toContainText('Empréstimo • R$')
  await expect(moves.nth(3)).toContainText(/Sem clube.*Bahia.*Livre/s)
  if (process.env['SHOTS']) await page.waitForTimeout(600)
  await shot(page, 'player-transfers')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot(page, 'player-transfers-mobile')
  await page.setViewportSize({ width: 1280, height: 720 })

  await open(page, 'loanReport')
  await expect(message).toContainText('Titular absoluto')
  await expect(message).toContainText('34/40')
  await expect(message).toContainText(
    '61 desarmes • 1 interceptação • 88 cortes • 190 de 320 duelos ganhos',
  )
  await expect(message).toContainText('70 → 74')
  await expect(message).toContainText('3º de 5 na função')
  await expect(message).toContainText('Recomendação do analista')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(message.getByText('Briga pela vaga')).toBeVisible()
  await shot(page, 'msg-loanReport-mobile')
  await page.setViewportSize({ width: 1280, height: 720 })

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
  await expect(page.getByLabel('Mês', { exact: true })).toBeVisible()
  await shot(page, 'player-contract')
  await page.getByRole('tab', { name: /Histórico/ }).click()
  await expect(page.getByText('Histórico de Temporadas')).toBeVisible()
  await shot(page, 'player-history')
})
