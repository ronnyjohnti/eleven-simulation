import { test, expect } from '@playwright/test'
import { chooseClub, createSave } from './helpers'

const DATABASE = {
  version: '1.0',
  database: {
    id: 'base-teste',
    name: 'Base de Teste',
    description: 'Dois clubes',
    startDate: '2026-01-04T00:00:00.000Z',
    leagues: [{ id: 'liga', name: 'Liga Teste', country: 'BRA', tier: 1, clubIds: ['a', 'b'] }],
  },
  clubs: ['a', 'b'].map((id) => ({
    id,
    name: `Clube ${id.toUpperCase()}`,
    shortName: id.toUpperCase(),
    countryCode: 'BRA',
    gender: 'male',
    reputation: 50,
    aiProfile: {
      type: 'buyer',
      spendingAggression: 50,
      youthFocus: 50,
      tacticalPreference: 'balanced',
    },
  })),
}

const jsonFile = (content: unknown) => ({
  name: 'base.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(content)),
})

test('settings open without a career, and what they change stays', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Início' }).getByText('Configurações').click()
  await expect(page).toHaveURL(/#\/settings$/)
  await expect(page.getByText('Carreira aberta')).toBeHidden()

  await page.getByRole('radio', { name: 'Claro' }).click()
  await page.getByRole('radio', { name: 'English' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('a database imported at the start is for new careers only', async ({ page }) => {
  await createSave(page)
  await page.goto('/#/settings')
  const input = page.locator('input[type="file"]').last()

  await input.setInputFiles(jsonFile({ version: '1.0', clubs: DATABASE.clubs }))
  await expect(page.getByText('O arquivo não tem as ligas da base')).toBeVisible()

  await input.setInputFiles(jsonFile(DATABASE))
  await expect(page.getByText('Importação concluída com sucesso!')).toBeVisible()

  // The career that was open did not receive the clubs
  await page.goto('/#/game/club/a')
  await expect(page.getByText('Clube A')).toBeHidden()

  await chooseClub(page, 'base-teste', 'liga', 'b')
  await expect(page.getByRole('heading', { name: 'Clube B' })).toBeVisible()
})
