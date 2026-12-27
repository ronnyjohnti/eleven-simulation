import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { createSave } from './helpers'

test.beforeEach(async ({ page }) => {
  await createSave(page)
  await page.goto('/#/game/settings')
})

test('settings: import the bundled database', async ({ page }) => {
  await page.getByRole('button', { name: 'Importar base Mundo Real 2026' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Importar' }).click()
  await expect(page.getByText('sucesso')).toBeVisible({ timeout: 30_000 })
})

test('settings: export the theme, edit it and import it back', async ({ page }) => {
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar tema' }).click()
  const path = await (await downloadPromise).path()
  const theme = JSON.parse(await readFile(path, 'utf8')) as Record<string, string>
  expect(theme['--color-primary']).toBeTruthy()

  const skinInput = page.locator('input[type="file"]').first()
  const importSkin = (content: unknown) =>
    skinInput.setInputFiles({
      name: 'skin.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(content)),
    })

  await importSkin({ ...theme, '--color-primary': '#123456' })
  await expect(page.getByText('Tema personalizado aplicado.')).toBeVisible()
  const primaryColor = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim(),
    )
  expect(await primaryColor()).toBe('#123456')

  await importSkin({ nothing: 'useful' })
  await expect(page.getByText('Não foi possível usar o tema')).toBeVisible()
  // It stays after a reload, until a theme of the game is chosen
  await page.reload()
  await expect(page.getByText('Usando um tema personalizado')).toBeVisible()
  expect(await primaryColor()).toBe('#123456')
  await page.getByRole('radio', { name: 'Escuro' }).click()
  await expect(page.getByText('Usando um tema personalizado')).toBeHidden()
  expect(await primaryColor()).not.toBe('#123456')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

for (const [file, base, chosen, color] of [
  ['refletores', 'dark', 'Claro', 'rgb(15, 32, 38)'],
  ['caderno-de-esportes', 'light', 'Escuro', 'rgb(253, 226, 215)'],
] as const) {
  test(`settings: the ${file} theme recolours the panels`, async ({ page }) => {
    // The file says which theme it is based on, whatever the one in use
    await page.getByRole('radio', { name: chosen }).click()
    await page.locator('input[type="file"]').first().setInputFiles(`../../themes/${file}.json`)
    await expect(page.getByText('Tema personalizado aplicado.')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', base)
    const panel = page.locator('.bg-surface-container-low').first()
    await expect(panel).toHaveCSS('background-color', color)
  })
}
