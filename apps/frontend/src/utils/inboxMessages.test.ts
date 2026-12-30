import { describe, expect, it } from 'vitest'
import type { Club, Competition, InboxMessage, LocalizedText, Player } from '@eleven/shared-types'
import { messages as translations } from '@eleven/localization'
import { router } from '@/router'
import { messageParts, textParts } from './gameText'
import {
  actionsOf,
  createEntityFinder,
  factsOf,
  kindOf,
  needsAnswer,
  subjectsOf,
} from './inboxMessages'

const nobody = () => undefined
const club = { entity: 'club', id: 'santos', name: 'Santos' } as const
const cup = { entity: 'competition', id: 'br-copa_s2026', name: 'Copa' } as const
const player = { entity: 'player', id: 'p1', name: 'Rui' } as const

function message(name: string, params: LocalizedText['params'] = {}, id = 'x'): InboxMessage {
  const text = { key: `news.${name}.title`, params }
  return {
    id,
    clubId: 'santos',
    date: '2026-05-01',
    category: 'transfer',
    text: { title: text, subtitle: text },
    read: false,
  }
}

/** What each label promises, and where it has to lead. */
const cases: [InboxMessage, string[]][] = [
  [message('match', { competition: cup }, 'inbox_match_m1'), ['viewMatch /game/match/m1', 'viewCompetition /game/competitions?id=br-copa&tab=overview']],
  [message('injury', { player }), ['viewPlayer /game/player/p1', 'viewSquad /game/squad', 'viewTactics /game/tactics']],
  [message('youth', { player }), ['viewPlayer /game/player/p1', 'viewYouth /game/youth']],
  [message('scoutReport', { player }), ['viewPlayer /game/player/p1', 'viewReports /game/scout?tab=reports']],
  [message('loanEnding', { player, club }), ['viewContract /game/player/p1?tab=contract']],
  [message('preContractLost', { player, club }), ['viewContract /game/player/p1?tab=contract']],
  [message('seasonEnd', { club, league: cup, season: '2026' }), ['viewFinalTable /game/competitions?id=br-copa&tab=table&season=2026']],
  [message('cupChampion', { cup, club }), ['viewCompetition /game/competitions?id=br-copa&tab=overview']],
  [message('boardWarning'), ['viewBoard /game/finances?tab=overview']],
  [message('staffLeft'), ['viewStaff /game/staff']],
  [message('jobOffers'), ['viewJobs /game/history?tab=jobs']],
  [message('resale', { player }), ['viewObligations /game/transfers?tab=obligations']],
  [message('clubDeal', { player }), ['viewDeals /game/transfers?tab=history&scope=league']],
]

describe('messages of the inbox', () => {
  it.each(cases)('leads where the label says: $text.title.key', (item, expected) => {
    const actions = actionsOf(item, nobody).map(
      ({ label, to }) => `${label} ${router.resolve(to).fullPath}`,
    )
    expect(actions).toEqual(expected)
  })

  it('has a name for every action, fact and kind that it may show', () => {
    const { actions, facts } = translations['pt-BR'].inbox as unknown as Record<
      string,
      Record<string, string>
    >
    for (const name of Object.keys(translations['pt-BR'].news)) {
      const item = message(name, { player, club, cup, date: { date: '2026-01-01' }, count: 1 })
      for (const { label, to } of actionsOf(item, nobody)) {
        expect(actions).toHaveProperty(label)
        expect(router.resolve(to).matched.length, label).toBeGreaterThan(0)
      }
      for (const { label } of factsOf(item)) expect(facts).toHaveProperty(label)
      if (name !== 'seasonOver' && !name.startsWith('counterS') && !name.startsWith('counterL')) {
        expect(kindOf(item), name).not.toBe('other')
      }
    }
  })

  it('keeps who is named apart from the words, also inside lists', () => {
    const text = {
      key: 'news.contractsEnded.body',
      params: { players: { list: [player, { ...player, id: 'p2', name: 'Leo' }] } },
    }
    expect(textParts(text)).toEqual([
      expect.any(String),
      player,
      ', ',
      { ...player, id: 'p2', name: 'Leo' },
      '.',
    ])
  })

  it('lists the other deals of the week, each with its links', () => {
    const bahia = { entity: 'club', id: 'bahia', name: 'Bahia' } as const
    const leo = { ...player, id: 'p2', name: 'Leo' }
    const other = { key: 'news.clubDeal.item', params: { player: leo, from: bahia, to: club } }
    const params = { player, from: club, to: bahia, fee: { money: 1 }, deals: { list: [{ text: other }] } }
    const parts = textParts({ key: 'news.clubDeal.others', params })
    const text = parts.map((part) => (typeof part === 'string' ? part : part.name)).join('')
    expect(text).toContain('Outros negócios da semana: Leo (Bahia → Santos).')
    expect(parts.slice(-6)).toEqual([leo, ' (', bahia, ' → ', club, ').'])
  })

  it('finds by name who the texts of older saves are about', () => {
    const find = createEntityFinder(
      [{ id: 'santos', name: 'Santos FC', shortName: 'Santos' } as Club],
      [{ id: 'br-copa_s2026', name: 'Copa' } as Competition],
      [
        { id: 'p1', name: 'Rui' } as Player,
        { id: 'p2', name: 'Leo' } as Player,
        { id: 'p3', name: 'Leo' } as Player,
      ],
    )
    const old = message('cupChampion', { cup: 'Copa', club: 'Santos' })
    expect(subjectsOf(old, find).map(({ id }) => id)).toEqual(['br-copa', 'santos'])
    expect(messageParts(old, 'subtitle', find)).toContainEqual(club)
    // Two players with one name: neither is linked
    expect(find('Leo')).toBeUndefined()
    expect(find('Rui')?.id).toBe('p1')
  })

  it('is urgent only while it waits for an answer', () => {
    expect(needsAnswer(message('awards'))).toBe(false)
    expect(needsAnswer(message('boardUltimatum'))).toBe(true)
    const press = { ...message('press'), options: [{ id: 'a' }] } as InboxMessage
    expect(needsAnswer(press)).toBe(true)
    expect(needsAnswer({ ...press, selectedOptionId: 'a' })).toBe(false)
  })
})
