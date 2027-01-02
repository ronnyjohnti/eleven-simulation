import { test, expect } from '@playwright/test'
import { advanceToMatch, createSave } from './helpers'

test('calendar and competitions show the match just played, for any club', async ({ page }) => {
  test.setTimeout(90_000)
  await createSave(page)

  const advance = page.locator('.glow-action-btn')
  await advanceToMatch(page)
  const matchUrl = page.url()
  await advance.click() // Skip to full time
  await page.getByRole('button', { name: 'Delegar para o Assistente Técnico' }).click()
  await advance.click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)

  // The managed club: month and list, with the details of a played match
  await page.goto('/#/game/calendar')
  const playedDay = page.locator('[data-day="2025-01-01"] button')
  const score = (await playedDay.innerText()).match(/\d+ – \d+/)![0]
  await playedDay.click()
  const details = page.getByRole('dialog')
  await expect(details).toContainText(score)

  // Who started is there, and leads to the record of the player in that competition
  const starters = details.locator('li').filter({ has: page.locator('a[href*="/player/"]') })
  await expect(starters.nth(21)).toBeVisible()
  await expect(details.getByText(/\d+ desarmes? •|\d+ defesas?/).first()).toBeVisible()
  if (process.env['SHOTS']) {
    await starters.first().scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${process.env['SHOTS']}/match-defending.png` })
    await page.setViewportSize({ width: 390, height: 844 })
    await starters.nth(3).scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${process.env['SHOTS']}/match-defending-phone.png` })
    await page.setViewportSize({ width: 1280, height: 720 })
  }
  await starters.first().getByRole('link').click()
  await expect(page).toHaveURL(/#\/game\/player\//)
  const season = page.locator('section').filter({ hasText: 'Esta temporada' })
  await expect(season.getByText('Assistências')).toBeVisible()
  if (process.env['SHOTS']) await page.waitForTimeout(600) // The end of the fade between screens
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/player-season.png`, fullPage: true })
  await page.getByRole('tab', { name: /Histórico/ }).click()
  await expect(page.getByRole('row').filter({ hasText: 'Série A (Brasil)' }).first()).toBeVisible()
  await page.goto('/#/game/calendar')
  await playedDay.click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.getByRole('button', { name: 'Lista' }).click()
  await page.getByRole('button', { name: 'Série A (Brasil)' }).click()
  const rows = page.getByTestId('club-fixtures').locator('li')
  await expect(rows).toHaveCount(38)
  await expect(rows.first()).toContainText(score)

  // Another club, reached from the calendar, has its own
  const opponent = rows.first().getByRole('link')
  const opponentName = await opponent.locator('span.truncate').innerText()
  await opponent.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(opponentName)
  await page.getByRole('tab', { name: 'Calendário' }).click()
  // Shown as the manager left the other calendar
  await page.getByRole('button', { name: 'Mês' }).click()
  await expect(page.locator('[data-day="2025-01-01"]')).toContainText(score)

  // From there straight to a third club: the screen must follow
  await page.getByRole('button', { name: 'Lista' }).click()
  const third = rows.nth(1).getByRole('link')
  const thirdName = await third.locator('span.truncate').innerText()
  await third.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(thirdName)

  // Competitions: fixtures by round, table and the cup
  await page.goto('/#/game/competitions?tab=fixtures')
  await expect(page.getByLabel('Selecionar rodada').locator('option:checked')).toHaveText('Rodada 2')
  await page.getByRole('button', { name: 'Rodada anterior' }).click()
  await expect(page.getByRole('button', { name: score }).first()).toBeVisible()
  await page.getByRole('tab', { name: 'Classificação' }).click()
  await expect(page.locator('.standings-table tbody tr')).toHaveCount(20)
  await page.getByRole('button', { name: 'Copa do Brasil' }).click()
  await page.getByRole('tab', { name: 'Mata-mata' }).click()
  await expect(page.getByRole('heading', { name: 'Fase 1' })).toBeVisible()

  // A match of the past is only looked at: no press conference, and the button leads out
  await page.goto(matchUrl)
  await page.reload()
  await expect(advance).toContainText('Continuar')
  if (process.env['SHOTS']) await page.waitForTimeout(4000)
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/replay.png` })
  await advance.click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)
})
