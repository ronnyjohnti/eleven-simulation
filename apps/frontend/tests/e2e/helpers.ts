import { expect, type Page } from '@playwright/test'

export async function createSave(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '+ Novo Save' }).click()

  const next = page.getByRole('button', { name: 'Próximo' })
  await next.click() // Career mode
  await next.click() // Gender
  await page.locator('select').selectOption('eleven-vanilla')
  await next.click()
  await page.locator('select').selectOption('br-serie-a')
  await next.click()
  await page.locator('select').selectOption('flamengo')
  await page.locator('.wizard-actions .right button').click()

  await expect(page).toHaveURL(/#\/game$/, { timeout: 30_000 })
}
