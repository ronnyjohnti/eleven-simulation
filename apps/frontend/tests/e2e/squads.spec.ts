import { expect, test } from '@playwright/test'
import { createSave } from './helpers'

test('the squad of a club is a table that sorts by any column', async ({ page }, info) => {
  await createSave(page, 'real-world-2026')
  await page.goto('/#/game/club/palmeiras')
  const rows = page.locator('[data-player]')
  await expect(rows.first()).toBeVisible()

  const ages = async () =>
    (await rows.locator('td:nth-child(4)').allInnerTexts()).map((text) => Number(text))
  const age = page.getByRole('columnheader', { name: 'Idade' })
  await age.click()
  await expect(age).toHaveAttribute('aria-sort', 'descending')
  expect(await ages()).toEqual((await ages()).sort((a, b) => b - a))
  await page.getByRole('button', { name: 'Idade' }).press('Enter')
  await expect(age).toHaveAttribute('aria-sort', 'ascending')
  expect(await ages()).toEqual((await ages()).sort((a, b) => a - b))
  await page.screenshot({ path: info.outputPath('club-squad.png') })

  const id = await rows.first().getAttribute('data-player')
  await rows.first().locator('td').nth(3).click()
  await expect(page).toHaveURL(new RegExp(`/game/player/${id}$`))

  await page.goto('/#/game/squad')
  const value = page.getByRole('columnheader', { name: 'Valor Merc.' })
  await value.click()
  await expect(value).toHaveAttribute('aria-sort', 'descending')
  await page.screenshot({ path: info.outputPath('my-squad.png'), fullPage: true })
})

test('the clubs of the computer change players and the squad shows who came on', async ({
  page,
}, info) => {
  await createSave(page, 'real-world-2026')
  await page.goto('/#/game/club/palmeiras')
  // The career begins with the matches of the season that came before it already played
  const played = page.locator('[data-player] td:nth-child(9)')
  await expect(played.filter({ hasText: /^\s*\d+ \([1-9]\d*\)/ }).first()).toBeVisible()
  await page.getByRole('columnheader', { name: 'Jogos' }).click()
  await page.screenshot({ path: info.outputPath('bench.png') })
})
