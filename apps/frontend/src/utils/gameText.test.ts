import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FinanceEntry, InboxMessage, TransferOffer } from '@eleven/shared-types'
import { LocalizedError, localized } from '@eleven/simulation-engine'
import { i18n, setAppLocale } from '@/i18n'
import {
  errorText,
  financeCategoryCode,
  financeCategoryLabel,
  financeDescription,
  isOfferMessage,
  messageBody,
  messageSubtitle,
  messageTitle,
  offerIdFromMessage,
  offerResponse,
  optionLabel,
  optionResponse,
  translate,
} from './gameText'

vi.hoisted(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  })
})

const baseMessage: InboxMessage = {
  id: 'inbox_dm_m1_p1',
  clubId: 'flamengo',
  date: '2026-01-04T00:00:00.000Z',
  category: 'medical',
  read: false,
}

beforeEach(() => setAppLocale('en-US'))
afterEach(() => vi.restoreAllMocks())

describe('texts saved as key and params', () => {
  const message: InboxMessage = {
    ...baseMessage,
    text: {
      title: localized('news.injury.title', { player: 'Pedro' }),
      subtitle: localized('news.injury.subtitle', { count: 1 }),
    },
  }

  it('reads the same message in the language in use', () => {
    expect(messageTitle(message)).toBe('Medical: Pedro injured')
    setAppLocale('es-ES')
    expect(messageTitle(message)).toBe('Enfermería: Pedro lesionado')
    setAppLocale('pt-BR')
    expect(messageTitle(message)).toBe('DM: Pedro lesionado')
  })

  it('uses the singular and the plural', () => {
    expect(messageSubtitle(message)).toBe('Expected back in 1 match')
    expect(translate(localized('news.injury.subtitle', { count: 3 }))).toBe(
      'Expected back in 3 matches',
    )
  })

  it('formats money and dates when displaying', () => {
    expect(
      translate(localized('news.counterSubtitle', { club: 'Milan', fee: { money: 5_200_000 } })),
    ).toBe('Milan • R$ 5.2M')
    const draw = localized('news.cupDraw.bodyHome', {
      cup: 'Copa',
      round: 1,
      opponent: 'Bahia',
      date: { date: '2026-01-31T00:00:00.000Z' },
    })
    expect(translate(draw)).toContain('1/31/2026')
    setAppLocale('pt-BR')
    expect(translate(draw)).toContain('31/01/2026')
  })
})

describe('texts of older saves', () => {
  it('shows the saved inbox texts as they are', () => {
    const message: InboxMessage = {
      ...baseMessage,
      title: 'DM: Pedro lesionado',
      subtitle: 'Previsão de retorno em 2 jogo(s)',
    }
    expect(messageTitle(message)).toBe('DM: Pedro lesionado')
    expect(messageSubtitle(message)).toBe('Previsão de retorno em 2 jogo(s)')
    expect(messageBody(message)).toBe('')
    const option = { id: 'opt_1', label: 'Conto com você', responseMessage: 'Ficou motivado' }
    expect(optionLabel(option)).toBe('Conto com você')
    expect(optionResponse(option)).toBe('Ficou motivado')
  })

  it('shows the saved answer of an offer', () => {
    expect(offerResponse({ responseReason: 'Low morale' } as TransferOffer)).toBe('Low morale')
    expect(offerResponse({} as TransferOffer)).toBe('')
  })

  it('translates the finance category and keeps the description', () => {
    const entry: FinanceEntry = {
      amount: 10,
      category: 'Salários',
      description: 'Folha salarial semanal',
      date: '2026-01-04',
    }
    expect(financeCategoryCode(entry.category)).toBe('wages')
    expect(financeCategoryLabel(entry.category)).toBe('Wages')
    expect(financeDescription(entry)).toBe('Folha salarial semanal')
    expect(financeCategoryLabel('Outra coisa')).toBe('Outra coisa')
  })
})

describe('offer messages', () => {
  it.each([
    ['inbox_offer_o1', 'o1'],
    ['inbox_offer_expired_o1', 'o1'],
    ['inbox_offer_eval_o1', 'o1'],
  ])('finds the offer of %s', (id, offerId) => {
    const message = { ...baseMessage, id }
    expect(isOfferMessage(message)).toBe(true)
    expect(offerIdFromMessage(message)).toBe(offerId)
  })

  it('ignores other messages', () => {
    expect(isOfferMessage({ ...baseMessage, id: 'inbox_counter_res_o1' })).toBe(false)
  })
})

describe('errors shown to the player', () => {
  it('translates errors the player can cause', () => {
    const cause = new LocalizedError(localized('errors.maxSubstitutions'), 'Developer message')
    expect(errorText(cause)).toBe('All substitutions have been used.')
  })

  it('hides the detail of unexpected failures', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(errorText(new Error('No active save is available'))).toBe(
      i18n.global.t('errors.unexpected'),
    )
    expect(log).toHaveBeenCalledOnce()
  })
})
