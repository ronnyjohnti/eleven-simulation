import { test, expect, type Page } from '@playwright/test'
import { advanceToMatch, createSave } from './helpers'

const LANGUAGES = [
  {
    locale: 'en-US',
    delegatePress: 'Delegate to Assistant Coach',
    substitutions: 'Tactics and subs',
    close: 'Return to the match',
    welcome: 'Welcome to',
    wages: 'Weekly wage bill',
    candidates: 'See candidates',
    next: 'Next',
  },
  {
    locale: 'es-ES',
    delegatePress: 'Delegar en el Asistente Técnico',
    substitutions: 'Táctica y cambios',
    close: 'Volver al partido',
    welcome: 'Bienvenido a',
    wages: 'Masa salarial semanal',
    candidates: 'Ver candidatos',
    next: 'Siguiente',
  },
]

const SCREENS = [
  '',
  '/squad',
  '/tactics',
  '/transfers',
  '/finances',
  '/competitions',
  '/staff',
  '/history',
  '/settings',
  '/calendar',
  '/training',
  '/scout',
  '/youth',
  '/club/palmeiras',
]

/** Words that exist only in Portuguese, plus the endings that no proper name in the game has. */
const PORTUGUESE =
  /(?<!\p{L})(?:não|você|seu|sua|seus|suas|uma|jogos?|jogador(?:es)?|rodada|elenco|proposta|salários?|receitas?|gols|artilharia|assistências|anos de idade|lugares|nível|orçamento|diretoria|patrocínios?|troféus|reputação|temporadas? encerrada|mês|parcelas?|empréstimo|treinos?|finalizações|escanteios|cartões|desarmes|médias?|\p{L}+(?:ção|ções))(?!\p{L})/iu
const CLUB_NAMES = /Associação/gi
const RAW_KEY = /\b(?:news|errors|finances|transfers|match|standings|history|clubView|staff|scout|training|youth|settings)\.\w+\.\w+/

async function expectTranslated(page: Page) {
  const texts = await page.evaluate(() => {
    const attributes = ['title', 'placeholder', 'aria-label']
    return [
      ...document.body.innerText.split('\n'),
      ...[...document.querySelectorAll('[title], [placeholder], [aria-label]')].flatMap((element) =>
        attributes.map((name) => element.getAttribute(name) ?? ''),
      ),
    ]
  })
  const lines = texts
    .map((line) => line.replace(CLUB_NAMES, ''))
    .filter((line) => PORTUGUESE.test(line) || RAW_KEY.test(line))
  expect.soft(lines, page.url()).toEqual([])
}

async function expectTabsTranslated(page: Page) {
  const tabs = page.getByRole('tab')
  await expect(tabs.first()).toBeVisible() // `all()` does not wait for the screen
  for (const tab of await tabs.all()) {
    await tab.click()
    await expectTranslated(page)
  }
}

/** Adds to the open save a message in the format used before texts became translation keys. */
async function addMessageOfOlderSave(page: Page) {
  await page.evaluate(async () => {
    const open = (name: string) =>
      new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    const databases = await Promise.all(
      (await indexedDB.databases()).map(({ name }) => open(name!)),
    )
    const db = databases.find((item) => item.objectStoreNames.contains('inbox_messages'))!
    const transaction = db.transaction('inbox_messages', 'readwrite')
    transaction.objectStore('inbox_messages').put({
      id: 'inbox_cup_draw_br-copa_old',
      clubId: 'flamengo',
      date: '2030-01-01T00:00:00.000Z',
      category: 'competition',
      title: 'Copa do Brasil: Fase 1 sorteada',
      subtitle: '16 confrontos definidos no mata-mata',
      body: 'TODOS OS CONFRONTOS SORTEADOS (1 jogos):\n• Flamengo vs Bahia',
      read: false,
    })
    await new Promise<void>((resolve) => (transaction.oncomplete = () => resolve()))
    databases.forEach((item) => item.close())
  })
}

for (const language of LANGUAGES) {
  test(`plays in ${language.locale} without Portuguese on screen`, async ({ page }) => {
    test.setTimeout(180_000)
    await createSave(page)
    await page.evaluate((locale) => localStorage.setItem('eleven_locale', locale), language.locale)
    await page.reload()

    const advance = page.locator('.glow-action-btn')
    for (let match = 0; match < 4; match++) {
      await expect(advance).toBeEnabled({ timeout: 30_000 })
      await advanceToMatch(page)
      await expectTranslated(page)
      if (match === 0) {
        await page.getByRole('button', { name: language.substitutions }).click()
        await expectTranslated(page)
        const close = page.getByRole('button', { name: language.close })
        await close.click()
        await expect(close).toBeHidden()
      }
      await advance.click()
      const delegate = page.getByRole('button', { name: language.delegatePress })
      await expect(delegate).toBeVisible()
      await expectTranslated(page)
      await delegate.click()
      await advance.click()
      await expect(page).toHaveURL(/#\/game\/inbox$/)
    }

    // Every message, opened
    const messages = page.locator('.group.cursor-pointer')
    await expect(messages.filter({ hasText: language.welcome })).toHaveCount(1)
    for (const message of await messages.all()) {
      await message.click()
      await expectTranslated(page)
    }

    for (const screen of SCREENS) {
      await page.goto(`/#/game${screen}`)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(300)
      await expectTranslated(page)
      if (['/competitions', '/club/palmeiras', '/finances', '/scout', '/history'].includes(screen)) {
        await page.reload() // Never the tabs of the screen before, still open for a moment
        await expectTabsTranslated(page)
      }
      if (screen === '/finances') {
        await page.getByRole('tab').nth(1).click() // The movements
        await expect(page.getByText(language.wages).first()).toBeVisible()
      }
      if (screen === '/competitions') {
        // The cup has its own tabs and rules
        await page.getByRole('button', { name: 'Copa do Brasil' }).click()
        await expectTabsTranslated(page)
      }
      if (screen === '/staff') {
        await page.getByRole('button', { name: language.candidates }).first().click()
        await expect(page.getByRole('dialog')).toBeVisible()
        await expectTranslated(page)
      }
      if (screen === '/calendar') {
        await page.locator('[data-day] button').first().click()
        await expect(page.getByRole('dialog')).toBeVisible()
        await expectTranslated(page)
      }
    }

    for (const screen of ['/', '/settings', '/new-save']) {
      await page.goto(`/#${screen}`)
      await expect(page.locator('main h1')).toBeAttached()
      await expectTranslated(page)
    }
    const nextStep = page.getByRole('button', { name: language.next })
    for (const option of ['[data-database]', '[data-club]']) {
      await nextStep.click()
      await expect(page.locator(option).first()).toBeVisible()
      await expectTranslated(page)
    }
    await page.locator('[data-club]').first().click()
    await expectTranslated(page)
    await page.goto('/#/patch-editor')
    const editorTabs = page.getByRole('tab')
    await expect(editorTabs.first()).toBeVisible() // `all()` does not wait for the screen
    for (const tab of await editorTabs.all()) {
      await tab.click()
      await expectTranslated(page)
    }

    // A message of an older save stays readable, in the language it was written
    await addMessageOfOlderSave(page)
    await page.goto('/#/')
    await page.getByRole('button', { name: /^(play_arrow\s*)?(Continue|Continuar)$/ }).click()
    await expect(page).toHaveURL(/#\/game$/, { timeout: 30_000 })
    await page.goto('/#/game/inbox')
    await page.getByText('Copa do Brasil: Fase 1 sorteada').first().click()
    await expect(page.getByText('• Flamengo vs Bahia')).toBeVisible()
  })
}
