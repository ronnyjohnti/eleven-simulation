import { test, expect } from '@playwright/test'
import { createSave } from './helpers'

test('a career of an earlier version is only converted after the manager agrees', async ({ page }) => {
  test.setTimeout(60_000)
  await createSave(page)

  // Matches as the earlier versions kept them, with everything inside
  await page.evaluate(async () => {
    const name = (await indexedDB.databases())
      .map((item) => item.name!)
      .find((item) => /^ElevenSimulation__[0-9a-f]{8}-/.test(item))! // Not the one of the images
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(name)
      request.onsuccess = () => resolve(request.result)
    })
    await new Promise<void>((resolve) => {
      const transaction = db.transaction('matches', 'readwrite')
      const store = transaction.objectStore('matches')
      const all = store.getAll()
      all.onsuccess = () =>
        all.result.forEach((match) => store.put({ ...match, events: [], stats: { homeShots: 0 } }))
      transaction.oncomplete = () => resolve()
    })
    db.close()
  })

  // Reloading inside the career must not convert it either
  await page.reload()
  await expect(page).toHaveURL(/#\/(saves)?$/)
  const open = page.locator('.save-row').getByRole('button', { name: 'Abrir' })
  await open.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('não pode ser desfeito')

  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Exportar cópia' }).click()
  expect((await download).suggestedFilename()).toMatch(/\.elevensave$/)
  await dialog.getByRole('button', { name: 'Atualizar e abrir' }).click()
  await expect(page).toHaveURL(/#\/game$/, { timeout: 30_000 })

  // Converted once: the next time it opens at once
  await page.goto('/')
  await open.click()
  await expect(page).toHaveURL(/#\/game$/)
})
