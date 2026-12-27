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
