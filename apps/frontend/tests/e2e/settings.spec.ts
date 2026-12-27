import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { createSave } from './helpers'

test.beforeEach(async ({ page }) => {
  await createSave(page)
  await page.goto('/#/game/settings')
})

test('settings: import the bundled database', async ({ page }) => {
  await page.getByRole('button', { name: 'Importar Base de Dados ou Patch', exact: true }).click()
  await expect(page.getByText('sucesso')).toBeVisible({ timeout: 30_000 })
})

test('settings: export the theme, edit it and import it back', async ({ page }) => {
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar tema JSON' }).click()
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
  await expect(page.getByText('Tema customizado carregado com sucesso!')).toBeVisible()
  const applied = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim(),
  )
  expect(applied).toBe('#123456')

  await importSkin({ nothing: 'useful' })
  await expect(page.getByText('Erro ao ler o arquivo JSON')).toBeVisible()
})
