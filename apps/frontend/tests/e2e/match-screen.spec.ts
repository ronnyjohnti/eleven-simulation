import { expect, test, type Page } from '@playwright/test'
import { advanceToMatch, createSave, finishMatch } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png` })
}
/** Nothing of the page is out of sight, in any direction. */
const expectNoScroll = async (page: Page) => {
  const { scrollWidth, scrollHeight, clientWidth, clientHeight } = await page.evaluate(() => {
    const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement
    return { scrollWidth, scrollHeight, clientWidth, clientHeight }
  })
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
  expect(scrollHeight).toBeLessThanOrEqual(clientHeight)
}
const setDuration = (page: Page, duration: string) =>
  page.evaluate((value) => localStorage.setItem('eleven:match-duration', value), duration)

test('match: whole screen, live ratings, half-time window and changes of several players', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1366, height: 768 })
  await createSave(page)
  await setDuration(page, 'fast')
  await page.reload()
  await advanceToMatch(page)

  const screen = page.getByTestId('match-live-screen')
  const sidebar = page.locator('aside')
  await expect(screen).toBeVisible()
  await expect(sidebar).toBeHidden()
  await expect(page.locator('.token').first()).toBeVisible()
  await expectNoScroll(page)
  const panel = page.getByTestId('match-team-panel')
  await expect(panel.getByRole('listitem')).toHaveCount(11)
  await expect(panel.getByRole('listitem').first()).toContainText(/\d+%\s*\d\.\d/)
  await shot(page, 'match-live')

  // The window opens by itself at half-time
  const tactics = page.getByTestId('match-tactics')
  await expect(async () => {
    const hurt = tactics.filter({ hasText: 'se machucou' })
    if (await hurt.isVisible()) await hurt.getByRole('button', { name: 'Voltar ao jogo' }).click()
    await expect(tactics).toContainText('Intervalo', { timeout: 500 })
  }).toPass({ timeout: 30_000 })
  const stops = tactics.getByTestId('stops-left')
  const substitutions = tactics.getByTestId('substitutions-left')
  const left = Number(await substitutions.getAttribute('data-left'))
  const stopsBefore = await stops.getAttribute('data-left')
  await expectNoScroll(page)
  await shot(page, 'tactics-half-time')

  const tokens = tactics.locator('button.token')
  const reserves = tactics.getByTestId('match-bench').getByRole('button')
  for (let change = 0; change < 2; change++) {
    await tokens.nth(8 + change).click()
    await reserves.first().click()
  }
  await expect(tactics.getByTestId('planned-swaps').getByRole('listitem')).toHaveCount(2)
  await expect(substitutions).toHaveAttribute('data-left', String(left - 2))
  await expect(stops).toHaveAttribute('data-left', stopsBefore!) // Half-time is free
  await tactics.getByRole('button', { name: '4-4-2' }).click()
  await tactics.getByRole('button', { name: 'Pressão Total' }).click()
  await expect(tactics.getByTestId('tactics-impact')).toContainText('%')
  await tokens.nth(3).click()
  await shot(page, 'tactics-planned')
  await tactics.getByRole('button', { name: 'Confirmar e voltar ao jogo' }).click()
  await expect(tactics).toBeHidden()

  // In play, the whole group takes a single stop
  await page.getByRole('button', { name: 'Tática e trocas' }).click()
  await expect(tactics.getByRole('button', { name: '4-4-2' })).toHaveAttribute('aria-pressed', 'true')
  await expect(substitutions).toHaveAttribute('data-left', String(left - 2))
  await tokens.nth(5).click()
  await reserves.first().click()
  await expect(substitutions).toHaveAttribute('data-left', String(left - 3))
  await shot(page, 'tactics-in-play')
  await tactics.getByRole('button', { name: 'Desfazer tudo' }).click()
  await expect(substitutions).toHaveAttribute('data-left', String(left - 2))
  await tactics.getByRole('button', { name: 'Voltar ao jogo' }).click()
  await shot(page, 'match-second-half')

  await finishMatch(page)
  await expect(sidebar).toBeVisible()
})

test('match on a phone: one part at a time, without scrolling', async ({ page }) => {
  test.setTimeout(120_000)
  await createSave(page)
  await setDuration(page, 'normal')
  await page.reload()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await advanceToMatch(page)
  await expect(page.locator('.token').first()).toBeVisible()
  await page.waitForTimeout(1500)
  await expectNoScroll(page)
  await shot(page, 'phone-pitch')
  for (const [name, file] of [
    ['Times', 'teams'],
    ['Números', 'stats'],
    ['Lances', 'events'],
  ] as const) {
    await page.getByRole('button', { name, exact: true }).click()
    await expectNoScroll(page)
    await shot(page, `phone-${file}`)
  }

  await page.getByRole('button', { name: 'Tática e trocas' }).click()
  const tactics = page.getByTestId('match-tactics')
  await expect(tactics.locator('button.token').first()).toBeVisible()
  await expectNoScroll(page)
  await tactics.locator('button.token').nth(9).click()
  await shot(page, 'phone-tactics')
  await tactics.getByRole('button', { name: 'Trocar', exact: true }).click()
  await shot(page, 'phone-bench')
  await tactics.getByTestId('match-bench').getByRole('button').first().click()
  await expect(tactics.getByTestId('stops-left')).toHaveAttribute('data-left', '2')
  await shot(page, 'phone-tactics-changed')
  await tactics.getByRole('button', { name: 'Plano', exact: true }).click()
  await expectNoScroll(page)
  await shot(page, 'phone-plan')
  await tactics.getByRole('button', { name: 'Confirmar e voltar ao jogo' }).click()
  await expect(tactics).toBeHidden()
  await finishMatch(page)
})
