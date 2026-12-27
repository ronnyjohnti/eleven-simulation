import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { createSave, finishMatch } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) {
    await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png`, fullPage: true })
  }
}

test('a cup with groups made in the editor is played by a career', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await page.goto('/#/patch-editor')
  await page.getByRole('button', { name: 'Carregar Patch Mundo Real no Editor' }).click()
  await expect(page.getByRole('button', { name: /^Clubes \([1-9]/ })).toBeVisible()
  await page.getByRole('button', { name: /^Ligas & Copas/ }).click()

  // A league can become a cup and go back
  const types = page.locator('select:has(option[value="cup"]):not(:has(option[value="clubs"]))')
  await types.first().selectOption('cup')
  await expect(page.getByText('Formato válido: 20 clubes')).toBeVisible()
  await types.last().selectOption('league')
  await expect(page.getByText('Formato válido: 20 clubes')).toBeHidden()

  // It goes back below the second division, so the rest starts from the original base
  await page.getByRole('button', { name: 'Carregar Patch Mundo Real no Editor' }).click()
  await expect(types.first().locator('xpath=ancestor::tr')).toContainText('br-serie-a')

  await page.getByLabel('Modelo da copa').selectOption('groups')
  await page.getByRole('button', { name: '+ Nova Copa' }).click()
  await expect(page.getByText('Formato válido: 32 clubes em 5 fases.').last()).toBeVisible()
  await page.getByLabel('Nome da copa').last().fill('Copa dos Grupos')
  await page.getByLabel('Prêmio do campeão (R$)').last().fill('5000000')
  await page.getByLabel('Prêmio do campeão (R$)').last().blur()

  // Three groups cannot be made with 32 clubs, and the editor says so
  const groups = page.getByLabel('Grupos', { exact: true }).last()
  await groups.fill('3')
  await groups.blur()
  await expect(page.getByText(/não se dividem igualmente/)).toBeVisible()
  await groups.fill('8')
  await groups.blur()
  await expect(page.getByText('Formato válido: 32 clubes em 5 fases.').last()).toBeVisible()
  await shot(page, 'editor')

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar JSON (.json)' }).click()
  const file = testInfo.outputPath('patch.json')
  await (await download).saveAs(file)
  const patch = JSON.parse(readFileSync(file, 'utf8'))
  expect(patch.database.cups.at(-1)).toMatchObject({
    name: 'Copa dos Grupos',
    prizes: { champion: 5_000_000 },
    phases: [{ kind: 'groups', groups: 8, qualify: [{ places: [1, 2] }] }, {}, {}, {}, {}],
  })

  // A cup decided in the first week, to see its prizes paid
  patch.database.id = 'patch-teste'
  patch.database.name = 'Patch de Teste'
  patch.database.cups.push({
    id: 'supercopa',
    name: 'Supercopa',
    country: 'BRA',
    daysAfterLeague: 5,
    prizes: { champion: 7_000_000, runnerUp: 3_000_000 },
    phases: [
      {
        weeks: [0],
        prize: 1_000_000,
        entries: [{ from: 'clubs', clubIds: ['flamengo', 'palmeiras'] }],
      },
    ],
  })

  const buffer = Buffer.from(JSON.stringify(patch))
  await createSave(page)
  await page.goto('/#/game/settings')
  await page
    .locator('input[accept*=".elevenpatch"]')
    .setInputFiles({ name: 'patch.json', mimeType: 'application/json', buffer })
  await page.getByRole('dialog').getByRole('button', { name: 'Importar' }).click()
  await expect(page.getByText('sucesso')).toBeVisible({ timeout: 30_000 })

  await createSave(page, 'patch-teste')
  await page.goto('/#/game/competitions')
  await page.getByRole('button', { name: /Copa dos Grupos/ }).click()
  await expect(page.getByText('Grupos e mata-mata')).toBeVisible()
  await page.getByRole('tab', { name: 'Classificação' }).click()
  await expect(page.getByRole('heading', { name: 'Grupo H' })).toBeVisible()
  await expect(page.locator('.standings-table tbody tr')).toHaveCount(32)
  await shot(page, 'groups')
  await page.getByRole('tab', { name: 'Jogos' }).click()
  await expect(page.getByRole('heading', { name: 'Fase de grupos • Rodada 1' })).toBeVisible()
  await page.getByRole('tab', { name: 'Regulamento e campeões' }).click()
  await expect(page.getByText('Fase de grupos: 8 grupos, 6 rodadas')).toBeVisible()
  await expect(page.getByText('1º ao 2º: Oitavas de final')).toBeVisible()
  await expect(page.getByText('Campeão: R$ 5.0M')).toBeVisible()
  await shot(page, 'rules')

  // The league match and then the final
  const balance = page.getByText('Saldo', { exact: true }).first().locator('..')
  const balanceBefore = await balance.innerText()
  const advance = page.locator('.glow-action-btn')
  for (let match = 0; match < 4; match++) {
    await expect(advance).toBeEnabled({ timeout: 30_000 })
    const isPending = await advance.getByText('Próximo jogo da semana').isVisible()
    if (match > 0 && !isPending) break
    await advance.click()
    await expect(page).toHaveURL(/#\/game\/match\//, { timeout: 30_000 })
    await finishMatch(page)
  }
  await page.goto('/#/game/finances')
  await page.getByRole('tab', { name: 'Movimentações' }).click()
  await expect(page.getByText('Premiação: Supercopa, Final')).toBeVisible()
  await expect(page.getByText(/Prêmio de (campeão|vice): Supercopa/)).toBeVisible()
  await expect(balance).not.toHaveText(balanceBefore)
  await shot(page, 'prizes')
})
