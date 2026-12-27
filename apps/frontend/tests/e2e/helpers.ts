import { expect, type Page } from '@playwright/test'

export async function createSave(page: Page, database = 'eleven-vanilla') {
  await page.goto('/')
  await page.getByRole('button', { name: '+ Novo Save' }).click()

  const next = page.getByRole('button', { name: 'Próximo' })
  await next.click() // Career mode
  await next.click() // Gender
  await page.locator('select').selectOption(database)
  await next.click()
  await page.locator('select').selectOption('br-serie-a')
  await next.click()
  await page.locator('select').selectOption('flamengo')
  await page.locator('.wizard-actions .right button').click()

  await expect(page).toHaveURL(/#\/game$/, { timeout: 30_000 })
}

export async function finishMatch(page: Page) {
  const advance = page.locator('.glow-action-btn')
  await advance.click() // Skip to full time
  await page.getByRole('button', { name: 'Delegar para o Assistente Técnico' }).click()
  await advance.click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)
}
