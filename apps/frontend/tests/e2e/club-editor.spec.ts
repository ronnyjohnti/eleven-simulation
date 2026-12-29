import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { chooseClub, createSave, openRealWorldInEditor } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) {
    await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png`, fullPage: true })
  }
}
async function pick(page: Page, field: string | RegExp, search: string) {
  await page.getByRole('button', { name: field }).first().click()
  await page.getByRole('combobox', { name: /^Buscar em/ }).fill(search)
  await page.keyboard.press('Enter')
}

test('a club is edited in tabs, and what is changed is what the game reads', async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000)
  const problems: string[] = []
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text())
  })
  await openRealWorldInEditor(page)

  // A brand and a television company to sign with
  await page.getByRole('tab', { name: /Marcas e TVs/ }).click()
  await page.getByRole('button', { name: 'Nova empresa' }).click()
  await page.locator('[data-company]').first().getByLabel('Nome').fill('Marca do Teste')
  await page.locator('[data-company]').first().getByLabel('Nome').blur()
  await shot(page, 'companies')

  await page.getByRole('tab', { name: /^\S+ Clubes|^Clubes/ }).click()
  await page.getByLabel('Buscar clube...').fill('flamengo')
  await expect(page.locator('[data-club]')).toHaveCount(1)
  await page.getByLabel('Buscar clube...').fill('')
  await page.getByLabel(/^\s*Estado/).selectOption('Ceará')
  await expect(page.locator('[data-club]')).toHaveCount(2)
  await shot(page, 'clubs')
  await page.locator('[data-club="fortaleza"]').getByText('Fortaleza').click()
  await shot(page, 'club-general')

  await page.getByRole('tab', { name: /Estádios$/ }).click()
  await expect(page.getByText(/É de outro dono: o clube paga R\$/)).toBeVisible()
  await page.getByRole('button', { name: 'Novo estádio' }).click()
  await page.getByText('Estádio Municipal', { exact: true }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Arena do Leão')
  await page.getByLabel('Capacidade', { exact: true }).fill('30000')
  await page.getByLabel('Capacidade', { exact: true }).blur()
  await pick(page, /^Estádio principal/, 'Arena do Le')
  await expect(page.getByText('sem aluguel, só manutenção')).toBeVisible()
  await shot(page, 'club-stadiums')

  await page.getByRole('tab', { name: 'Finanças' }).click()
  await shot(page, 'club-finances')
  await page.getByRole('tab', { name: 'Patrocínio e TV' }).click()
  await page.getByRole('button', { name: 'Adicionar patrocinador' }).click()
  await pick(page, /^Empresa/, 'Marca do Teste')
  await pick(page, /^TV ou streaming/, 'caz')
  await shot(page, 'club-sponsors')

  await page.getByRole('tab', { name: /Títulos/ }).click()
  await page.getByRole('button', { name: 'Adicionar Título' }).click()
  await pick(page, /^Competição/, 'libertadores')
  await expect(page.getByLabel('Tipo de título')).toHaveValue('continental')
  await shot(page, 'club-titles')
  await page.getByRole('tab', { name: 'Estrutura e mercado' }).click()
  await shot(page, 'club-structure')

  // The squad, a player and a transfer
  await page.getByRole('tab', { name: /Jogadores/ }).last().click()
  await page.getByLabel('Posições').selectOption('GK')
  const rows = page.locator('[data-player]')
  const keepers = await rows.count()
  await shot(page, 'club-squad')
  const playerId = await rows.first().getAttribute('data-player')
  await pick(page, /^Clube de /, 'arsenal')
  await expect(rows).toHaveCount(keepers - 1)

  await page.getByRole('tab', { name: /Jogadores/ }).first().click()
  await page.getByLabel('Buscar jogador...').fill(playerId!)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('£')
  await rows.first().getByRole('button').nth(1).click()
  await page.getByLabel('Salário por mês').fill('100000')
  await page.getByLabel('Salário por mês').blur()
  await expect(page.getByLabel('Salário por mês')).toHaveValue('100000')
  await shot(page, 'player')

  await page.getByRole('tab', { name: /Estádios/ }).click()
  await page.getByLabel('Buscar estádio ou cidade...').fill('maracan')
  await shot(page, 'stadiums')
  await page.locator('[data-venue]').getByText('Maracanã').click()
  await expect(page.getByLabel('Nome do órgão')).toHaveValue('Governo do Rio de Janeiro')
  await shot(page, 'stadium')

  // A cup of the Northeast, by region
  await page.getByRole('tab', { name: /Competições/ }).click()
  await page.getByRole('button', { name: 'Nova competição' }).click()
  await page.getByRole('radio', { name: /Grupos e mata-mata/ }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Copa do Nordeste')
  await page.getByRole('button', { name: 'Nordeste', exact: true }).click()
  await page.getByLabel('Número de clubes').selectOption('16')
  await shot(page, 'regional-cup')
  await page.getByRole('button', { name: 'Criar', exact: true }).click()
  await expect(page.getByText('Formato válido: 16 clubes')).toBeVisible()
  await page.getByRole('tab', { name: 'Dados gerais' }).last().click()
  await expect(page.getByLabel('Tipo de título')).toContainText('Automático (Regional)')
  await shot(page, 'cup-general')
  await page.getByRole('tab', { name: 'Premiação' }).click()
  await page.getByRole('button', { name: 'Adicionar acordo' }).click()
  await pick(page, /^Empresa/, 'Marca do Teste')
  await shot(page, 'cup-deals')

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar JSON (.json)' }).click()
  const file = testInfo.outputPath('patch.json')
  await (await download).saveAs(file)
  const patch = JSON.parse(readFileSync(file, 'utf8'))
  const club = patch.clubs.find(({ id }: { id: string }) => id === 'fortaleza')
  expect(club.stadium).toMatchObject({ name: 'Arena do Leão', capacity: 30_000 })
  expect(club.finances.sponsors[0]).toMatchObject({ sponsorName: 'Marca do Teste' })
  expect(club.finances.broadcast).toMatchObject({ companyId: 'cazetv', leagueId: 'br-serie-b' })
  expect(club.trophies[0]).toMatchObject({ type: 'continental' })
  expect(club.playerIds).not.toContain(playerId)
  expect(patch.database.cups.at(-1)).toMatchObject({ deals: [{ role: 'title' }] })
  expect(patch.database.cups.at(-1).states).toHaveLength(9)
  expect(problems).toEqual([])

  // The game plays with it
  await createSave(page)
  await page.goto('/#/game/settings')
  patch.database.id = 'patch-teste'
  await page.locator('input[accept*=".elevenpatch"]').setInputFiles({
    name: 'patch.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(patch)),
  })
  await page.getByRole('dialog').getByRole('button', { name: 'Importar' }).click()
  await expect(page.getByText('sucesso')).toBeVisible({ timeout: 30_000 })
  await chooseClub(page, 'patch-teste', 'br-serie-b', 'fortaleza')
  await page.getByRole('button', { name: 'Começar carreira' }).click()
  await expect(page).toHaveURL(/#\/game$/, { timeout: 30_000 })
  await page.goto('/#/game/finances?tab=sponsors')
  await expect(page.getByText('Marca do Teste').first()).toBeVisible({ timeout: 20_000 })
  await page.goto('/#/game/finances?tab=infrastructure')
  await expect(page.getByText('Arena do Leão').first()).toBeVisible()
  await shot(page, 'infrastructure-owned')

  // It leaves its own stadium empty and rents the big one
  await pick(page, /^Jogar em outro estádio/, 'castel')
  await expect(page.getByText('Governo do Ceará')).toBeVisible()
  await page.getByRole('button', { name: 'Alugar e usar como principal' }).click()
  await expect(page.getByText('O estádio é alugado')).toBeVisible()
  await shot(page, 'infrastructure-rented')
  await page.goto('/#/game/club/fortaleza?tab=trophies')
  await page.getByRole('tab', { name: 'Troféus' }).click()
  await expect(page.getByText('Continental')).toBeVisible()
  await shot(page, 'trophies')
  await page.goto('/#/game/competitions')
  await page.getByRole('button', { name: /Copa do Nordeste/ }).click()
  await page.getByRole('tab', { name: 'Regulamento e campeões' }).click()
  await expect(page.getByText(/Patrocinador principal: Marca do Teste/)).toBeVisible()
})
