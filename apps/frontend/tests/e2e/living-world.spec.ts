import { expect, test } from '@playwright/test'
import { createSave } from './helpers'

test('living world: other clubs trade players', async ({ page }) => {
  test.setTimeout(90_000)
  await createSave(page, 'real-world-2026')
  const advance = page.locator('.glow-action-btn')
  // The first weeks of the year have the window open and, in Brazil, no match
  const date = page.locator('header').getByText(/de 2026/i)
  for (let week = 0; week < 2; week++) {
    const before = await date.innerText()
    await advance.click()
    await expect(date).not.toHaveText(before, { timeout: 30_000 })
    await expect(advance).toBeEnabled({ timeout: 30_000 })
  }

  await page.goto('/#/game/transfers?tab=history&scope=all')
  const scope = page.getByLabel('Mostrar')
  await expect(scope).toHaveValue('all', { timeout: 30_000 })
  const deals = page.locator('.base-table').filter({ has: scope }).locator('tbody tr')
  await expect(deals.first()).toBeVisible()
  const world = await deals.count()

  await scope.selectOption('club')
  await expect.poll(() => deals.count()).toBeLessThan(world)
})
