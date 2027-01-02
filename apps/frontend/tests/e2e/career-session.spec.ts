import { expect, test, type Page } from '@playwright/test'
import { advanceToMatch, createSave } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png` })
}

test('the badges of the inbox follow what is read', async ({ page }) => {
  await createSave(page)
  const menu = page.getByRole('navigation', { name: 'Menu principal' }).getByRole('link', {
    name: /Caixa de entrada/i,
  })
  const bell = page.getByRole('link', { name: 'Caixa de entrada', exact: true })
  const unread = async () => Number((await menu.innerText()).match(/\d+/)?.[0] ?? 0)
  await expect.poll(unread).toBeGreaterThan(1)
  const before = await unread()
  await menu.click()
  await expect.poll(unread).toBe(before - 1) // The first one opens by itself
  await expect(bell).toContainText(String(before - 1))
  await page.getByRole('button', { name: /Marcar tod/ }).click()
  await expect.poll(unread).toBe(0)
  await expect(bell).not.toContainText(/\d/)
})

test('leaving the career by any way closes its database', async ({ page }) => {
  await page.addInitScript(() => {
    const open = new Set<IDBDatabase>()
    Object.assign(window, {
      openCareers: () =>
        [...open].map(({ name }) => name).filter(
          // The images are shared by every career
          (name) => name.startsWith('ElevenSimulation__') && !name.endsWith('__Graphics'),
        ),
    })
    const original = indexedDB.open.bind(indexedDB)
    IDBFactory.prototype.open = function (...args) {
      const request = original(...args)
      request.addEventListener('success', () => open.add(request.result))
      return request
    }
    const close = IDBDatabase.prototype.close
    IDBDatabase.prototype.close = function () {
      open.delete(this)
      close.call(this)
    }
  })
  const openCareers = () =>
    page.evaluate(() => (window as unknown as { openCareers: () => string[] }).openCareers())
  const reopen = async () => {
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page).toHaveURL(/#\/game$/)
    await expect.poll(openCareers).toHaveLength(1)
  }
  await createSave(page)
  await expect.poll(openCareers).toHaveLength(1)

  await page.getByRole('button', { name: /logout/ }).click()
  await expect(page).toHaveURL(/#\/$/)
  await expect.poll(openCareers).toEqual([])
  await reopen()

  await page.goBack()
  await expect(page).not.toHaveURL(/#\/game/)
  await expect.poll(openCareers).toEqual([])
  // Its screens do not open without it
  await page.goto('/#/game/squad')
  await expect(page).toHaveURL(/#\/$/)
  await reopen()

  await page.goto('/#/game/settings')
  await page.getByRole('link', { name: /carreiras/i }).click()
  await expect(page).toHaveURL(/#\/$/)
  await expect.poll(openCareers).toEqual([])

  // Opened at the start, the game does not open the career either
  await page.reload()
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeVisible()
  expect(await openCareers()).toEqual([])
})

test('instant result: the match ends without being watched, with the changes made', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await createSave(page)
  const options = page.getByRole('button', { name: 'Mais opções' })
  const instant = page.getByRole('menuitem', { name: 'Resultado imediato' })
  await options.click()
  await page.getByRole('heading', { name: 'Primeiros passos' }).click()
  await expect(instant).toBeHidden() // A click outside closes it
  await page.setViewportSize({ width: 390, height: 844 })
  await options.click()
  await expect(instant).toBeInViewport({ ratio: 1 })
  await shot(page, 'instant-button-phone')
  await page.keyboard.press('Escape')
  await expect(instant).toBeHidden()
  await page.setViewportSize({ width: 1280, height: 720 })
  await options.click()
  await shot(page, 'instant-button')
  await instant.click()
  await expect(page).toHaveURL(/#\/game\/match\//, { timeout: 30_000 })
  await expect(page.getByTestId('match-tactics')).toBeHidden()
  const delegate = page.getByRole('button', { name: 'Delegar para o Assistente Técnico' })
  await expect(delegate).toBeVisible()
  await shot(page, 'instant-result')
  await delegate.click()
  await page.locator('.glow-action-btn').click()
  await expect(page).toHaveURL(/#\/game\/inbox$/)
})

test('themes: the screens in the soft and dark ones', async ({ page }) => {
  test.skip(!process.env['SHOTS'], 'Only to look at')
  test.setTimeout(120_000)
  await createSave(page)
  await advanceToMatch(page)
  await expect(page.locator('.token').first()).toBeVisible()
  await page.getByTitle('Pausar Partida').click()
  for (const theme of ['soft', 'dark']) {
    const set = () => page.evaluate((name) => (document.documentElement.dataset['theme'] = name), theme)
    await set()
    await shot(page, `${theme}-match`)
  }
  await page.locator('.glow-action-btn').click()
  await page.getByRole('button', { name: 'Delegar para o Assistente Técnico' }).click()
  await page.locator('.glow-action-btn').click()
  await expect(page).toHaveURL(/inbox$/)
  for (const theme of ['soft', 'dark']) {
    for (const screen of ['', '/squad', '/tactics', '/inbox', '/settings', '/finances']) {
      await page.goto(`/#/game${screen}`)
      await page.evaluate((name) => (document.documentElement.dataset['theme'] = name), theme)
      await page.waitForTimeout(900)
      await shot(page, `${theme}${screen.replace('/', '-') || '-home'}`)
    }
  }
})
