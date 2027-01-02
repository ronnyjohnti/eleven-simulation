import { test, expect, type Page } from '@playwright/test'
import { advanceToMatch, createSave, finishMatch } from './helpers'

const advanceButton = (page: Page) => page.locator('.glow-action-btn')

async function makeSubstitution(page: Page, formation: string) {
  await page.getByRole('button', { name: 'Tática e trocas' }).click()
  const tactics = page.getByTestId('match-tactics')
  await expect(tactics.getByRole('button', { name: formation })).toHaveAttribute('aria-pressed', 'true')
  await tactics.locator('button.token').last().click()
  await tactics.getByTestId('match-bench').getByRole('button').first().click()
  await expect(tactics.getByTestId('tactics-impact')).toContainText('%')
  await tactics.getByRole('button', { name: 'Confirmar e voltar ao jogo' }).click()

  // The window only closes when the engine accepts the substitution.
  await expect(tactics).toBeHidden()
}

test('core loop: create save, play matches, and persist data', async ({ page }) => {
  test.setTimeout(120_000)
  await createSave(page)

  // Formation picked on the home screen, without ever saving a lineup
  await page.getByRole('button', { name: '3-5-2', exact: true }).click()

  const weeks = 3
  let started = 0
  for (let match = 1; ; match++) {
    await expect(advanceButton(page)).toBeEnabled({ timeout: 30_000 })
    // A cup tie may fall in the same week as the league match: the manager commands both
    const hasPendingMatch = await advanceButton(page).getByText('Próximo jogo da semana').isVisible()
    if (!hasPendingMatch && started === weeks) break
    if (!hasPendingMatch) started++

    await advanceToMatch(page)
    if (match === 1) await makeSubstitution(page, '3-5-2')
    await finishMatch(page)
  }

  await page.goto('/#/game/standings')
  const clubRow = page.locator('.standings-table tbody tr').filter({ hasText: 'Flamengo' })
  const played = clubRow.locator('td').nth(2)
  await expect(played).toHaveText(String(weeks))

  // Reload to prove the results came from the saved game
  await page.reload()
  await expect(played).toHaveText(String(weeks))
})
