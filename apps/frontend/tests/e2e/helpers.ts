import { expect, type Page } from '@playwright/test'

/** Fills the three steps of a new career, up to the start button. */
export async function chooseClub(page: Page, database: string, league: string, club: string) {
  await page.goto('/#/new-save')
  const next = page.getByRole('button', { name: 'Próximo' })
  await next.click() // Role
  await page.locator(`[data-database="${database}"]`).click()
  await next.click()
  await page.locator(`[data-league="${league}"]`).click()
  await page.locator(`[data-club="${club}"]`).click()
}

export async function createSave(page: Page, database = 'eleven-vanilla') {
  await chooseClub(page, database, 'br-serie-a', 'flamengo')
  await page.getByRole('button', { name: 'Começar carreira' }).click()
  await expect(page).toHaveURL(/#\/game$/, { timeout: 30_000 })
}

export async function finishMatch(page: Page) {
  const advance = page.locator('.glow-action-btn')
  await advance.click() // Skip to full time
  await page.getByRole('button', { name: 'Delegar para o Assistente Técnico' }).click()
  await advance.click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)
}

/** Opens the real world base in the patch editor, at the list of competitions. */
export async function openRealWorldInEditor(page: Page) {
  await page.goto('/#/patch-editor')
  await page.getByRole('button', { name: 'Abrir base ou patch' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Mundo Real|Mundo Real Vem/ }).click()
  await expect(page.getByText(/ aberto: 274 clubes/)).toBeVisible({ timeout: 30_000 })
}

/** The time only passes after the offers in their last day have an answer. */
export async function rejectWaitingOffers(page: Page) {
  const banner = page.getByRole('alert').filter({ hasText: 'hourglass_bottom' })
  if (!(await banner.isVisible())) return
  await banner.getByRole('button').click()
  const reject = page.getByRole('button', { name: /^(Recusar|Reject|Rechazar)$/ })
  await expect(reject.first()).toBeVisible()
  await expect(async () => {
    if (await banner.isVisible()) await reject.first().click({ timeout: 1000 })
    await expect(banner).toBeHidden({ timeout: 500 })
  }).toPass({ timeout: 20_000 })
}

/** Passes the time until the next match, answering the offers that stop it on the way. */
export async function advanceToMatch(page: Page) {
  for (let stops = 0; stops < 5; stops++) {
    const advance = page.locator('.glow-action-btn')
    await expect(advance).toBeEnabled({ timeout: 30_000 })
    await advance.click()
    await expect(page).toHaveURL(/#\/game\/match\/|tab=incoming/, { timeout: 30_000 })
    if (page.url().includes('/match/')) return
    await rejectWaitingOffers(page)
    // The address tells the next stop apart from this one
    await page.goto('/#/game')
    await expect(page.getByRole('button', { name: /^Recusar|^Reject|^Rechazar/ })).toHaveCount(0)
  }
}
