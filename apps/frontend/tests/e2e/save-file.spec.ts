import { test, expect } from '@playwright/test'
import { createSave } from './helpers'

test('saves: export a career, delete it and bring it back from the file', async ({ page }, info) => {
  await createSave(page)
  await page.goto('/')

  const rows = page.locator('.save-row')
  await expect(rows).toHaveCount(1)
  const name = 'Minha carreira no Fla'

  const downloadPromise = page.waitForEvent('download')
  await rows.getByRole('button', { name: 'Exportar' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nome da carreira').fill(name)
  if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/export.png` })
  await dialog.getByRole('button', { name: 'Salvar e exportar' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^Minha_carreira_no_Fla-.*\.elevensave$/)
  await expect(dialog).toBeHidden()
  await expect(rows.locator('.name')).toHaveText(name)
  const path = info.outputPath(download.suggestedFilename())
  await download.saveAs(path)

  await rows.getByRole('button', { name: 'Excluir' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir carreira' }).click()
  await expect(rows).toHaveCount(0)

  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles({
    name: 'broken.elevensave',
    mimeType: 'application/zip',
    buffer: Buffer.from('not a save'),
  })
  await expect(page.getByText('Este arquivo não é um save válido')).toBeVisible()

  await fileInput.setInputFiles(path)
  await expect(rows.locator('.name')).toHaveText(name)
  await rows.getByRole('button', { name: 'Abrir' }).click()
  await expect(page).toHaveURL(/#\/game$/)
  await expect(page.getByText('Flamengo').first()).toBeVisible()
})
