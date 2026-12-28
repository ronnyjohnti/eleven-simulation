import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import { expect, test, type Page } from '@playwright/test'
import { createSave, finishMatch, openRealWorldInEditor } from './helpers'

const shot = async (page: Page, name: string) => {
  if (process.env['SHOTS']) {
    await page.screenshot({ path: `${process.env['SHOTS']}/${name}.png`, fullPage: true })
  }
}

test('a cup with groups made in the editor is played by a career', async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  await openRealWorldInEditor(page)
  await shot(page, 'catalog')

  // A league can become a cup and go back
  const valid = page.getByText('Formato válido: 20 clubes')
  await page.locator('[data-competition="br-serie-a"]').click()
  await page.getByLabel('Tipo de Competição').selectOption('cup')
  await expect(valid).toBeVisible()
  await page.getByRole('tab', { name: 'Dados gerais' }).last().click()
  await page.getByLabel('Tipo de Competição').selectOption('league')
  await expect(valid).toBeHidden()

  // It goes back below the second division, so the rest starts from the original base
  await page.getByRole('button', { name: 'Abrir base ou patch' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Mundo Real/ }).click()
  await page.getByRole('button', { name: 'Descartar alterações' }).click()
  await expect(page.locator('[data-competition="br-serie-a"]')).toContainText('1ª divisão')

  await page.getByRole('button', { name: 'Nova competição' }).click()
  await page.getByRole('radio', { name: /Grupos e mata-mata/ }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Copa dos Grupos')
  await shot(page, 'new-competition')
  await page.getByRole('button', { name: 'Criar', exact: true }).click()
  const ready = page.getByText('Formato válido: 32 clubes em 5 fases.')
  await expect(ready).toBeVisible()
  await page.getByRole('tab', { name: 'Premiação' }).click()
  await page.getByLabel('Prêmio do campeão (R$)').fill('5000000')
  await page.getByLabel('Prêmio do campeão (R$)').blur()

  // Three groups cannot be made with 32 clubs, and the editor says so
  await page.getByRole('tab', { name: /^account_tree Fases|^Fases/ }).click()
  await page.getByRole('button', { name: /^1 Fase de grupos/ }).click()
  const groups = page.getByLabel('Grupos', { exact: true })
  await groups.fill('3')
  await groups.blur()
  await expect(page.getByText(/não se dividem igualmente/)).toBeVisible()
  await groups.fill('8')
  await groups.blur()
  await expect(ready).toBeVisible()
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

test('the list of competitions is filtered, and names are searched instead of typed', async ({
  page,
}) => {
  await openRealWorldInEditor(page)
  const rows = page.locator('[data-competition]')
  await expect(rows).toHaveCount(14)
  await page.getByLabel('Abrangência').selectOption('Continental')
  await expect(rows).toHaveCount(4)
  await page.getByLabel('Continente').selectOption('América do Sul')
  await expect(rows).toHaveCount(2)
  await page.getByLabel('Tipo de disputa').selectOption('Mata-mata')
  await expect(page.getByText('Nenhuma competição com estes filtros.')).toBeVisible()
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await page.getByLabel('País').selectOption('Brasil')
  await expect(rows).toHaveCount(3)

  // Clubs of a league, by name; the filters are still there on the way back
  await page.locator('[data-competition="br-serie-b"]').click()
  await page.getByRole('tab', { name: /Clubes \(20\)/ }).last().click()
  await page.getByRole('button', { name: /^Adicionar clube em/ }).click()
  await page.getByRole('combobox', { name: /^Buscar em/ }).fill('braganti')
  await shot(page, 'club-search')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('tab', { name: /Clubes \(21\)/ })).toBeVisible()
  await page.getByRole('tab', { name: 'Dados gerais' }).last().click()
  await page.getByRole('button', { name: /^País: Brasil/ }).click()
  await page.getByRole('combobox', { name: 'Buscar em: País' }).fill('alem')
  await page.getByRole('option', { name: /Alemanha/ }).click()
  await page.getByRole('button', { name: 'Voltar para a lista' }).click()
  await expect(rows).toHaveCount(2)
  await expect(page.locator('[data-competition="br-serie-a"]')).toContainText('19 clubes')
})

test('a league says when its clubs may register players', async ({ page }, testInfo) => {
  await openRealWorldInEditor(page)
  await page.locator('[data-competition="br-serie-a"]').click()
  await page.getByRole('tab', { name: /Regras/ }).last().click()
  const closes = page.getByLabel('Fecha em')
  await expect(closes.first()).toHaveValue('05/03')
  await closes.first().fill('20/04')
  await closes.first().blur()
  await closes.last().fill('99/99')
  await closes.last().blur()
  await expect(closes.last()).toHaveValue('02/09')
  await shot(page, 'windows')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar JSON (.json)' }).click()
  const file = testInfo.outputPath('patch.json')
  await (await download).saveAs(file)
  const { database } = JSON.parse(readFileSync(file, 'utf8'))
  const league = database.leagues.find(({ id }: { id: string }) => id === 'br-serie-a')
  expect(league.transferWindows).toEqual([
    { start: '01-01', end: '04-20' },
    { start: '07-10', end: '09-02' },
  ])
})

test('a patch opened in the editor keeps its images when it is exported', async ({
  page,
}, testInfo) => {
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  )
  const base = JSON.parse(
    readFileSync('public/databases/eleven-real-world-2026.json', 'utf8'),
  ) as { clubs: { id: string }[]; players: { id: string }[] }
  const source = new JSZip()
  source.file('patch.json', '{"version":"1.0.0","name":"P","author":"Someone"}')
  source.file(
    'database.json',
    JSON.stringify({
      ...base,
      clubs: base.clubs.filter(({ id }) => ['flamengo', 'al-hilal'].includes(id)),
      players: base.players.filter(({ id }) => ['fm_19067093', 'tm_102017'].includes(id)),
    }),
  )
  source.file('graphics/clubs/al-hilal.png', pixel)
  source.file('graphics/faces/tm_102017.jpg', pixel)
  source.file('face-credits.json', '{"tm_102017":{"author":"Photographer"}}')

  await page.goto('/#/patch-editor')
  await page.getByRole('button', { name: 'Abrir base ou patch' }).click()
  await page.locator('input[accept*=".elevenpatch"]').setInputFiles({
    name: 'mine.elevenpatch',
    mimeType: 'application/zip',
    buffer: await source.generateAsync({ type: 'nodebuffer' }),
  })
  await expect(page.getByText('2 clubes, 2 jogadores e ')).toBeVisible()
  await page.getByRole('tab', { name: 'Imagens' }).click()
  await shot(page, 'images')
  // The image of the patch is on the screen, though the patch is not installed
  await page.getByRole('tab', { name: /Clubes \(2\)/ }).click()
  const crest = page.getByRole('button', { name: 'Trocar a imagem: Al-Hilal' }).locator('img')
  await expect(crest).toHaveAttribute('src', /^blob:/)

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar patch' }).click()
  const file = testInfo.outputPath('patch.elevenpatch')
  await (await download).saveAs(file)
  const exported = await JSZip.loadAsync(readFileSync(file))
  expect(Buffer.from(await exported.file('graphics/clubs/al-hilal.png')!.async('nodebuffer'))).toEqual(
    pixel,
  )
  expect(exported.file('graphics/faces/face_tm_102017.jpg')).not.toBeNull()
  // A photo that comes with the game goes along
  expect(exported.file('graphics/faces/face_19067093.png')).not.toBeNull()
  expect(JSON.parse(await exported.file('face-credits.json')!.async('string'))).toHaveProperty(
    'tm_102017.author',
    'Photographer',
  )
  expect(JSON.parse(await exported.file('patch.json')!.async('string')).author).toBe('Someone')
})
