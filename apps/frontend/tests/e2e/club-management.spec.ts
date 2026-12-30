import { expect, test, type Page } from '@playwright/test'
import { createSave } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) {
    await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png`, fullPage: true })
  }
}

test.beforeEach(async ({ page }) => {
  await createSave(page)
})

test('staff: hire a coach, see the effect and the wages, then dismiss him', async ({ page }) => {
  await page.goto('/#/game/staff')
  await page.getByRole('button', { name: 'Ver candidatos' }).first().click()
  const candidate = page.getByRole('dialog').getByRole('article').first()
  const name = await candidate.locator('strong').first().innerText()
  await candidate.getByRole('button', { name: 'Contratar' }).click()
  await expect(page.getByText(`${name} agora faz parte da comissão.`)).toBeVisible()
  await expect(page.getByText('1/5')).toBeVisible()

  await page.goto('/#/game/training')
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  await expect(page.getByText(/na evolução dos jogadores de linha/)).toBeVisible()
  await page.goto('/#/game/finances')
  await expect(page.getByText('Comissão técnica', { exact: true })).toBeVisible()

  await page.goto('/#/game/staff')
  await page.getByRole('button', { name: 'Demitir' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Demitir' }).click()
  await expect(page.getByText(`${name} deixou o clube.`)).toBeVisible()
  await expect(page.getByText('0/5')).toBeVisible()
})

test('training: a ready-made plan is kept after a reload', async ({ page }) => {
  await page.goto('/#/game/training')
  const recovery = page.getByRole('button', { name: 'Recuperação' })
  await recovery.click()
  await expect(recovery).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Pontos de condição física recuperados por semana')).toBeVisible()
  await page.reload()
  await expect(recovery).toHaveAttribute('aria-pressed', 'true')
})

test('youth: promote one player and release another, both after confirming', async ({ page }) => {
  await page.goto('/#/game/youth')
  await expect(page.getByRole('heading', { name: 'Base & Jovens' })).toBeVisible()
  const rows = page.locator('tbody tr')
  const count = await rows.count()

  await rows.first().getByRole('button', { name: 'Promover' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  await expect(rows).toHaveCount(count)
  await rows.first().getByRole('button', { name: 'Promover' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Promover' }).click()
  await expect(page.getByText(/faz parte do elenco profissional/)).toBeVisible()

  await rows.first().getByRole('button', { name: 'Dispensar' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Dispensar' }).click()
  await expect(rows).toHaveCount(count - 2)
})

/** Changes the career as it is saved, and opens it again. */
async function updateSave(page: Page, changes: Record<string, unknown>) {
  await page.evaluate(async (values) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('ElevenSimulation')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const store = db.transaction('saves', 'readwrite').objectStore('saves')
    await new Promise<void>((resolve, reject) => {
      const read = store.getAll()
      read.onsuccess = () => {
        const write = store.put({ ...read.result[0], ...values })
        write.onsuccess = () => resolve()
        write.onerror = () => reject(write.error)
      }
    })
    db.close()
  }, changes)
  await page.reload()
}

test('history: a dismissed manager cannot go on until he takes another club', async ({ page }) => {
  await page.goto('/#/game/history?tab=jobs')
  await expect(page.getByText('Nenhuma proposta no momento.')).toBeVisible()
  const reason = { key: 'history.jobReasons.experienced' }
  const offer = { clubId: 'palmeiras', clubName: 'Palmeiras', reputation: 86, budget: 1, reason }
  await updateSave(page, {
    manager: {
      reputation: 80,
      dismissal: { clubId: 'flamengo', date: '2026-01-05', reason: 'results' },
      jobOffers: { offers: [offer], until: '2026-02-05' },
    },
  })
  await expect(page.getByRole('alert')).toContainText(/Você foi demitido do .*Flamengo/)
  await shot(page, 'dismissed')
  await page.goto('/#/game')
  // The screen that is leaving still answers clicks while it fades
  await expect(page.getByRole('article').filter({ hasText: 'Palmeiras' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Histórico' })).toHaveCount(0)
  await page.getByRole('button', { name: /Avançar/ }).first().click()
  await expect(page).toHaveURL(/history\?tab=jobs/)

  await page.getByRole('article').getByRole('button', { name: 'Assumir clube' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Assumir clube' }).click()
  await expect(page.getByText(/Você assumiu o comando de .*Palmeiras!/)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.goto('/#/game/staff')
  await expect(page.locator('header').filter({ hasText: 'Comissão Técnica' })).toContainText(
    'Palmeiras',
  )
})

test('the transfer window opens and closes, and squad actions work once a week', async ({ page }) => {
  await page.goto('/#/game/transfers')
  await expect(page.getByText('Janela de Transferências: Aberta')).toBeVisible()
  await shot(page, 'window-open')
  await updateSave(page, { currentDate: '2026-05-04T00:00:00.000Z' })
  await expect(page.getByText('Janela de Transferências: Fechada')).toBeVisible()
  await expect(page.getByText(/Só jogadores livres ou no fim do contrato podem ser contratados/)).toBeVisible()
  await shot(page, 'window-closed')

  await page.goto('/#/game/squad')
  await expect(page.getByText(/Janela de Transferências: Fechada \(Abre em/)).toBeVisible()
  const rest = page.getByRole('button', { name: 'Descanso Coletivo' })
  await rest.click()
  await expect(rest).toBeDisabled()
  await page.reload()
  await expect(rest).toBeDisabled()
  await shot(page, 'squad')
})
