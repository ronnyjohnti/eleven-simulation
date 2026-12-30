import { expect, test, type Page } from '@playwright/test'
import { advanceToMatch, createSave, finishMatch } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) {
    await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png` })
  }
}

type Loan = { loanUntil: string; noEarlyReturn?: boolean; purchase?: object }

/** Puts a player of Arsenal in the squad of Flamengo, and a waiting offer for one of its own. */
async function borrow(page: Page, loan: Loan): Promise<string> {
  const id = await page.evaluate(async (loan) => {
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open(name!)
        request.onsuccess = () => resolve(request.result)
      })
      if (!db.objectStoreNames.contains('players')) {
        db.close()
        continue
      }
      const transaction = db.transaction('players', 'readwrite')
      const players = transaction.objectStore('players')
      let id = ''
      const request = players.index('clubId').getAll('arsenal')
      request.onsuccess = () => {
        const player = request.result[3]
        id = player.id
        players.put({
          ...player,
          name: 'Emprestado Teste',
          clubId: 'flamengo',
          value: 1_000_000,
          loan: { loanedFromClubId: 'arsenal', wageSharePercentage: 50, ...loan },
        })
      }
      await new Promise<void>((resolve) => (transaction.oncomplete = () => resolve()))
      db.close()
      return id
    }
    return ''
  }, loan)
  await page.goto(`/#/game/player/${id}?tab=contract`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Emprestado Teste')
  return id
}

test.beforeEach(async ({ page }) => createSave(page))

test('a borrowed player shows both contracts and goes back to his club', async ({ page }) => {
  await borrow(page, { loanUntil: '2025-12-31' })
  await expect(page.getByText('Emprestado pelo Arsenal FC')).toBeVisible()
  await expect(page.getByText('Contrato com Arsenal FC até')).toBeVisible()
  await expect(page.getByText(/Empréstimo ao .*Flamengo até/)).toBeVisible()
  await expect(page.getByText('Arsenal FC: £')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Renovar Contrato' })).toHaveCount(0)
  // Ten months before the end it is too early to talk
  await expect(page.getByText('A partir de 31/10/2025')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Prolongar empréstimo' })).toBeDisabled()
  await shot(page, 'loan-player')
  await page.getByText('Contrato com Arsenal FC até').scrollIntoViewIfNeeded()
  await shot(page, 'loan-contract')

  await page.getByRole('button', { name: 'Devolver jogador' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Devolver', exact: true }).click()
  await expect(page.getByText('Emprestado pelo Arsenal FC')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Fazer proposta' })).toBeVisible()
  await page.getByRole('tab', { name: /Histórico/ }).click()
  await expect(page.getByText('Fim do empréstimo')).toBeVisible()
})

test('in the last months the loan is extended, with an option to buy', async ({ page }) => {
  await borrow(page, { loanUntil: '2025-02-15', noEarlyReturn: true })
  await expect(page.getByRole('button', { name: 'Devolver jogador' })).toBeDisabled()
  await page.getByRole('button', { name: 'Prolongar empréstimo' }).click()
  await expect(page.getByText('Até 15/02/2026')).toBeVisible()
  await page.getByRole('button', { name: 'Opção', exact: true }).click()
  await expect(page.getByText('O clube deve pedir mais')).toBeVisible()
  await page.getByLabel('Preço de compra combinado').fill('1500000')
  await page.getByRole('checkbox', { name: /Sem devolução antes do fim/ }).check()
  await expect(page.getByText('O clube deve aceitar')).toBeVisible()
  await shot(page, 'loan-extension')
  await page.getByRole('button', { name: 'Enviar Proposta ao Clube' }).click()

  await expect(page.getByText('Aceita', { exact: true })).toBeVisible()
  await expect(page.getByText('15/02/2026').first()).toBeVisible()
  await shot(page, 'loan-extended')
  // The option is used at any time
  await page.getByRole('button', { name: /^shopping_bag Comprar por/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Comprar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Renovar Contrato' })).toBeVisible()
  await expect(page.getByText('Emprestado pelo Arsenal FC')).toHaveCount(0)
})

test('the search opens any player, club or competition', async ({ page }) => {
  await page.keyboard.press('Control+Alt+KeyF')
  const search = page.getByRole('dialog', { name: 'Pesquisa' })
  const field = search.getByRole('combobox')
  await expect(field).toBeFocused()
  await field.fill('palmei')
  await expect(search.getByRole('option').first()).toContainText('Palmeiras')
  await shot(page, 'search-clubs')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Palmeiras')
  await expect(search).toHaveCount(0)

  // From one player straight to another
  const openPlayer = async (term: string) => {
    await page.getByRole('button', { name: 'Pesquisar' }).click()
    await field.fill(term)
    const option = search.getByRole('option').filter({ has: page.locator('img, svg') }).last()
    await expect(option).toBeVisible({ timeout: 15_000 })
    await option.click()
    await expect(page).toHaveURL(/#\/game\/player\//)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(new RegExp(term, 'i'))
  }
  await openPlayer('Bruno')
  await shot(page, 'search-player')
  await openPlayer('Pedro')

  await page.keyboard.press('Control+Alt+KeyF')
  await field.fill('serie a br')
  await search.getByRole('option').filter({ hasText: 'Série A (Brasil)' }).click()
  await expect(page).toHaveURL(/#\/game\/competitions\?id=br-serie-a/)
  await page.keyboard.press('Control+Alt+KeyF')
  await page.keyboard.press('Escape')
  await expect(search).toHaveCount(0)
})

test('a player of the club shows the offers he received, and a loan is answered there', async ({
  page,
}) => {
  const id = await page.evaluate(async () => {
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open(name!)
        request.onsuccess = () => resolve(request.result)
      })
      if (!db.objectStoreNames.contains('players')) {
        db.close()
        continue
      }
      const transaction = db.transaction(['players', 'transfer_offers'], 'readwrite')
      let id = ''
      const request = transaction.objectStore('players').index('clubId').getAll('flamengo')
      request.onsuccess = () => {
        id = request.result[5].id
        const deal = { playerId: id, fromClubId: 'flamengo', toClubId: 'arsenal' }
        transaction.objectStore('transfer_offers').put({
          id: 'wanted',
          playerId: id,
          fromClubId: 'arsenal',
          toClubId: 'flamengo',
          type: 'loan',
          fee: 0,
          salary: 1000,
          contractYears: 1,
          status: 'pending',
          date: '2025-01-01',
          loan: { ...deal, id: 'deal', startDate: '2025-01-01', endDate: '2026-01-01', salaryShare: 0.5 },
        })
      }
      await new Promise<void>((resolve) => (transaction.oncomplete = () => resolve()))
      db.close()
      return id
    }
    return ''
  })
  await page.goto(`/#/game/player/${id}?tab=contract`)
  await expect(page.getByText('Propostas Recebidas')).toBeVisible()
  await expect(page.getByText('Empréstimo até: 01/01/2026')).toBeVisible()
  await shot(page, 'own-offers')
  await page.getByRole('button', { name: 'Contrapropor' }).click()
  await page.getByLabel('Parte do salário paga por eles').selectOption('0.75')
  await page.getByRole('button', { name: 'Opção', exact: true }).click()
  await shot(page, 'loan-counter')
  await page.getByRole('button', { name: 'Enviar Contraproposta' }).click()
  await expect(page.getByText('Aguardando resposta do clube')).toBeVisible()
  // The answer comes with the next days, after the match of this week
  await advanceToMatch(page)
  await finishMatch(page)
  await advanceToMatch(page)
  await finishMatch(page)
  await page.getByText(/^Contraproposta aceita/).first().click()
  await expect(page.getByText('Opção de compra').first()).toBeVisible()
  await shot(page, 'loan-inbox')
})
