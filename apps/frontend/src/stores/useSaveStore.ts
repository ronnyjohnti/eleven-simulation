import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Save, Competition, Match, Club, Player, InboxMessage } from '@eleven/shared-types'
import Dexie from 'dexie'
import type { Table } from 'dexie'
import {
  ALL_SEED_PLAYERS,
  BRAZIL_SERIE_A_CLUBS,
  BRAZIL_SERIE_B_CLUBS,
  DATABASES,
  FOREIGN_CLUBS,
  getRealTransferBudget,
  resolveTransferBudget,
  type ClubSeed,
} from '@eleven/database-schema'
import {
  baseCompetitionId,
  calculateStandings,
  currentSeasonCompetitions,
  describeCupDraw,
  generateCupDraw,
  getDisciplineRules,
  generateLeagueCalendar,
  localized,
  withMarketValue,
} from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import { getSaveDbName } from '@/db'
import { importSaveFile } from '@/services/save-file'
import savesRepo from '@/db/applicationRepos/savesRepo'
import { getCustomDatabase } from '@/services/custom-databases'

const BRAZIL_FOREIGN_PLAYER_LIMIT = 7

type CreateSaveOptions = {
  databaseId: string
  leagueId: string
  clubId: string
  startDate: string
}

type SaveDatabase = Dexie & {
  clubs: Table<Club, string>
  players: Table<Player, string>
  youth_players: Table<Player, string>
  competitions: Table<Competition, string>
  matches: Table<Match, string>
  inbox_messages: Table<InboxMessage, string>
}

function buildClubEntity(
  club: ClubSeed & { countryCode?: string; stadiumName?: string; crestUrl?: string; colors?: { primary: string; secondary: string } },
  leagueId: string,
  countryCode: string | undefined,
  players: Player[],
): Club & { competitionId: string; crestUrl?: string } {
  return {
    ...club,
    competitionId: leagueId,
    ...(countryCode || club.countryCode ? { countryCode: countryCode ?? club.countryCode } : {}),
    colors: club.colors ?? { primary: '#27272A', secondary: '#52525B' },
    finances: {
      balance: club.reputation * 100_000,
      weeklyWage: 0,
      transferBudget: getRealTransferBudget(club.id) ?? club.reputation * 10_000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: {
      name: club.stadiumName ?? `${club.shortName} Arena`,
      capacity: 20_000 + club.reputation * 500,
    },
    tactics: {
      formation: '4-3-3',
      style:
        club.aiProfile.tacticalPreference === 'offensive' ||
        club.aiProfile.tacticalPreference === 'defensive'
          ? club.aiProfile.tacticalPreference
          : 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
    },
    staffIds: [],
    playerIds: players.filter((player) => player.clubId === club.id).map((player) => player.id),
    youthAcademy: { level: Math.max(1, Math.round(club.reputation / 10)) },
  }
}

/** Databases and saves from before each club had its own transfer budget. */
function withRealTransferBudget<T extends Club>(club: T): T {
  const { transferBudget } = club.finances
  return {
    ...club,
    finances: {
      ...club.finances,
      transferBudget: resolveTransferBudget({
        id: club.id,
        reputation: club.reputation,
        transferBudget,
      }),
    },
  }
}

function createSeedClubs(leagueId: string): Array<Club & { competitionId: string }> {
  const countryCode = DATABASES.flatMap((database) => database.leagues).find(
    (league) => league.id === leagueId,
  )?.country
  const allSeeds: Array<ClubSeed & { countryCode?: string; stadiumName?: string }> = [
    ...BRAZIL_SERIE_A_CLUBS,
    ...BRAZIL_SERIE_B_CLUBS,
    ...FOREIGN_CLUBS,
  ]
  const league = DATABASES.flatMap((database) => database.leagues).find((l) => l.id === leagueId)
  if (!league) return []
  const clubSet = new Set(league.clubIds)
  return allSeeds
    .filter((club) => clubSet.has(club.id))
    .map((club) => buildClubEntity(club, leagueId, countryCode, ALL_SEED_PLAYERS))
}

function createMatchStats(): Match['stats'] {
  return {
    homePossession: 50,
    awayPossession: 50,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,
    homexG: 0,
    awayxG: 0,
  }
}

function seedFromMatchId(id: string): number {
  let seed = 0
  for (const character of id) {
    seed = Math.imul(seed, 31) + character.charCodeAt(0)
  }
  return seed >>> 0
}

/** Saves from before the market value came from the player's own quality. */
async function refreshMarketValues(table: Table<Player, string>): Promise<void> {
  const players = await table.toArray()
  const outdated = players
    .map(withMarketValue)
    .filter((player, index) => player !== players[index])
  if (outdated.length > 0) await table.bulkPut(outdated)
}

/** Atomic, so that a week advanced meanwhile is never overwritten with what was read before it. */
function normalizeSaveWorld(db: SaveDatabase, playerClubId: string): Promise<void> {
  return db.transaction(
    'rw',
    [db.clubs, db.players, db.youth_players, db.competitions, db.matches],
    () => updateSaveWorld(db, playerClubId),
  )
}

async function updateSaveWorld(db: SaveDatabase, playerClubId: string): Promise<void> {
  await db.clubs.bulkPut((await db.clubs.toArray()).map(withRealTransferBudget))

  await Promise.all([refreshMarketValues(db.players), refreshMarketValues(db.youth_players)])

  const competitions = await db.competitions.toArray()
  const competition = currentSeasonCompetitions(competitions).find(
    (item) => item.type === 'league' && item.clubIds.includes(playerClubId),
  )
  if (!competition) return

  const existingClubs = new Map((await db.clubs.toArray()).map((club) => [club.id, club]))
  const clubs = createSeedClubs(baseCompetitionId(competition.id)).map((club) => {
    const existing = existingClubs.get(club.id)
    const resolvedCountry = existing?.countryCode || club.countryCode
    return {
      ...club,
      ...existing,
      ...(resolvedCountry ? { countryCode: resolvedCountry } : {}),
    }
  })
  const roundByMatchId = new Map(
    competition.rounds.flatMap((round) => round.matchIds.map((id) => [id, round.number] as const)),
  )
  const matches = await db.matches.where('competitionId').equals(competition.id).toArray()
  const normalizedMatches = matches.map((match) => ({
    ...match,
    round: match.round ?? roundByMatchId.get(match.id) ?? 1,
    status: match.result ? 'simulated' : (match.status ?? 'scheduled'),
    events: match.events ?? [],
    tactics: match.tactics ?? {
      home: {
        formation: '4-3-3',
        style: 'balanced',
        instructions: [],
        lineup: [],
        substitutes: [],
      },
      away: {
        formation: '4-3-3',
        style: 'balanced',
        instructions: [],
        lineup: [],
        substitutes: [],
      },
    },
    stats: match.stats ?? createMatchStats(),
    seed: match.seed ?? seedFromMatchId(match.id),
  }))

  await db.clubs.bulkPut(clubs)
  await db.matches.bulkPut(normalizedMatches)
  const updatedMatches = await db.matches.where('competitionId').equals(competition.id).toArray()
  await db.competitions.put({
    ...competition,
    standings: calculateStandings(
      updatedMatches,
      competition.clubIds,
      competition.rules.pointsForWin,
    ),
  })
}

export const useSaveStore = defineStore('save', () => {
  const currentSave = ref<Save | null>(null)
  const playerClub = ref<Club | null>(null)
  const saves = ref<Save[]>([])
  const { activeDb, activeSaveId, setActiveSaveId } = useActiveDb()

  async function createSave(save: Save, opts?: CreateSaveOptions) {
    setActiveSaveId(save.id)

    const adb = activeDb.value as SaveDatabase | null
    if (!adb) {
      throw new Error('The save database could not be opened')
    }

    const databaseId = opts?.databaseId ?? 'eleven-vanilla'
    const leagueId = opts?.leagueId ?? 'br-serie-a'
    const startDateStr = opts?.startDate ?? save.currentDate

    let dbDef = DATABASES.find((d) => d.id === databaseId)
    let worldClubs: Array<Club & { competitionId: string }> = []
    let worldPlayers: Player[] = []

    if (dbDef) {
      for (const lg of dbDef.leagues) {
        worldClubs.push(...createSeedClubs(lg.id))
      }
      worldPlayers = ALL_SEED_PLAYERS
    } else {
      const custom = getCustomDatabase(databaseId)
      if (!custom) {
        throw new Error(`Unsupported database or league: ${databaseId}/${leagueId}`)
      }
      dbDef = custom.definition
      const leagueByClubId = new Map<string, string>()
      for (const lg of dbDef.leagues) {
        for (const cid of lg.clubIds) {
          leagueByClubId.set(cid, lg.id)
        }
      }
      worldPlayers = custom.players
      worldClubs = custom.clubs.map((c) => {
        const compId = leagueByClubId.get(c.id) ?? leagueId
        const full = buildClubEntity(
          c as unknown as ClubSeed & { countryCode?: string; stadiumName?: string },
          compId,
          c.countryCode,
          worldPlayers,
        )
        return withRealTransferBudget({ ...full, ...c, competitionId: compId })
      })
    }

    const selectedLeague = dbDef.leagues.find((l) => l.id === leagueId)
    if (!selectedLeague || !selectedLeague.clubIds.includes(save.playerClubId)) {
      throw new Error(`Club "${save.playerClubId}" is not part of league "${leagueId}"`)
    }

    const seasonId = new Date(startDateStr).getUTCFullYear().toString()
    const competitions: Competition[] = []
    const matches: Match[] = []

    for (const lg of dbDef.leagues) {
      const calendar = generateLeagueCalendar(lg.clubIds, new Date(startDateStr))
      const isSerieA = lg.id === 'br-serie-a'
      const isSerieB = lg.id === 'br-serie-b'
      const comp: Competition = {
        id: lg.id,
        name: lg.name,
        type: 'league',
        gender: 'male',
        country: lg.country,
        ...(lg.tier !== undefined ? { tier: lg.tier } : {}),
        seasonId,
        clubIds: lg.clubIds,
        rounds: calendar.map((r) => ({
          number: r.number,
          matchIds: r.matchIds.map((mId) => `${lg.id}__${mId}`),
        })),
        rules: {
          teamCount: lg.clubIds.length,
          foreignPlayerLimit: lg.country === 'BRA' ? BRAZIL_FOREIGN_PLAYER_LIMIT : 10,
          transferWindows: [],
          promotionSpots: isSerieB ? 4 : 0,
          relegationSpots: isSerieA ? 4 : isSerieB ? 4 : 2,
          pointsForWin: 3,
          discipline: getDisciplineRules(lg.id),
        },
        standings: lg.clubIds.map((clubId) => ({
          clubId,
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          goalsFor: 0,
          goalsAgainst: 0,
          points: 0,
        })),
      }
      competitions.push(comp)

      calendar.forEach((round) => {
        round.matches.forEach((match, idx) => {
          const rawId = round.matchIds[idx]
          if (!rawId) return
          const id = `${lg.id}__${rawId}`
          matches.push({
            id,
            competitionId: comp.id,
            round: round.number,
            homeClubId: match.homeClubId,
            awayClubId: match.awayClubId,
            date: match.date,
            status: 'scheduled',
            events: [],
            tactics: {
              home: {
                formation: '4-3-3',
                style: 'balanced',
                instructions: [],
                lineup: [],
                substitutes: [],
              },
              away: {
                formation: '4-3-3',
                style: 'balanced',
                instructions: [],
                lineup: [],
                substitutes: [],
              },
            },
            stats: createMatchStats(),
            seed: seedFromMatchId(id),
          })
        })
      })
    }

    // Create Copa do Brasil (knockout cup) with all Brazilian clubs sorted by reputation
    const brazilClubIds = worldClubs
      .filter((c) => c.countryCode === 'BRA' || c.competitionId === 'br-serie-a' || c.competitionId === 'br-serie-b')
      .sort((a, b) => b.reputation - a.reputation)
      .map((c) => c.id)

    if (brazilClubIds.length >= 2) {
      const cupStartDate = new Date(startDateStr)
      cupStartDate.setDate(cupStartDate.getDate() + 3)
      const cupDraw = generateCupDraw(brazilClubIds, cupStartDate, 202501, 1, 'br-copa')
      const cupComp: Competition = {
        id: 'br-copa',
        name: 'Copa do Brasil',
        type: 'cup',
        gender: 'male',
        country: 'BRA',
        seasonId,
        clubIds: brazilClubIds,
        rounds: [cupDraw.round],
        rules: {
          teamCount: brazilClubIds.length,
          foreignPlayerLimit: BRAZIL_FOREIGN_PLAYER_LIMIT,
          transferWindows: [],
          promotionSpots: 0,
          relegationSpots: 0,
          pointsForWin: 3,
          discipline: getDisciplineRules('br-copa'),
        },
      }
      competitions.push(cupComp)
      matches.push(...cupDraw.matches)
    }

    const playerClubObj = worldClubs.find((club) => club.id === save.playerClubId) ?? null
    const cupCompetition = competitions.find((competition) => competition.type === 'cup')
    const initialInbox: InboxMessage[] = [
      {
        id: `inbox_welcome_${save.id}`,
        clubId: save.playerClubId,
        date: startDateStr,
        category: 'competition',
        text: {
          title: localized('news.welcome.title', { club: playerClubObj?.name ?? save.playerClubId }),
          subtitle: cupCompetition
            ? localized('news.welcome.subtitleWithCup', {
                season: seasonId,
                league: selectedLeague.name,
                cup: cupCompetition.name,
              })
            : localized('news.welcome.subtitle', { season: seasonId, league: selectedLeague.name }),
          body: localized('news.welcome.body'),
        },
        read: false,
        actionRoute: '/game/competitions',
      },
      {
        id: `inbox_fifa_${save.id}`,
        clubId: save.playerClubId,
        date: startDateStr,
        category: 'fifa',
        text: {
          title: localized('news.window.title'),
          subtitle: localized('news.window.subtitle', { limit: BRAZIL_FOREIGN_PLAYER_LIMIT }),
          body: localized('news.window.body'),
        },
        read: false,
        actionRoute: '/game/transfers',
      },
    ]

    if (cupCompetition) {
      const clubNames = new Map(worldClubs.map((club) => [club.id, club.name]))
      initialInbox.push({
        id: `inbox_cup_draw_${cupCompetition.id}_r1`,
        clubId: save.playerClubId,
        date: startDateStr,
        category: 'competition',
        ...describeCupDraw(
          cupCompetition.name,
          1,
          matches.filter((match) => match.competitionId === cupCompetition.id),
          save.playerClubId,
          (clubId) => clubNames.get(clubId) ?? clubId,
        ),
        read: false,
        actionRoute: '/game/competitions',
      })
    }

    await adb.clubs.bulkPut(worldClubs)
    await adb.players.bulkPut(worldPlayers.map(withMarketValue))
    await adb.competitions.bulkPut(competitions)
    await adb.matches.bulkPut(matches)
    if (adb.inbox_messages) {
      await adb.inbox_messages.bulkPut(initialInbox)
    }
    await savesRepo.create(save)
    currentSave.value = save
    playerClub.value = playerClubObj
    await listSaves()
  }

  async function loadSave(id: string) {
    const save = await savesRepo.getById(id)
    if (save) {
      currentSave.value = save
      setActiveSaveId(save.id)

      const adb = activeDb.value
      if (adb) {
        const saveDb = adb as SaveDatabase
        await normalizeSaveWorld(saveDb, save.playerClubId)
        playerClub.value = (await saveDb.clubs.get(save.playerClubId)) ?? null
      }
    }
  }

  async function listSaves() {
    saves.value = await savesRepo.getAll()
  }

  async function deleteSave(id: string) {
    await savesRepo.delete(id)

    if (currentSave.value?.id === id) {
      currentSave.value = null
      playerClub.value = null
    }
    if (activeSaveId.value === id) setActiveSaveId(null)
    await listSaves()
    await Dexie.delete(getSaveDbName(id))
  }

  async function importSave(file: Blob): Promise<Save> {
    const save = await importSaveFile(await file.arrayBuffer())
    await listSaves()
    return save
  }

  async function hydrate() {
    if (activeSaveId.value) {
      const save = await savesRepo.getById(activeSaveId.value)
      if (save) {
        currentSave.value = save

        const adb = activeDb.value
        if (adb) {
          const saveDb = adb as SaveDatabase
          await normalizeSaveWorld(saveDb, save.playerClubId)
          playerClub.value = (await saveDb.clubs.get(save.playerClubId)) ?? null
        }
      }
    }
    await listSaves()
  }

  function updateCurrentSaveDate(newDate: string, newSeasons?: Save['seasons']): void {
    if (!currentSave.value) return
    currentSave.value = {
      ...currentSave.value,
      currentDate: newDate,
      ...(newSeasons ? { seasons: newSeasons } : {}),
      updatedAt: new Date().toISOString(),
    }
  }

  return {
    currentSave,
    playerClub,
    saves,
    createSave,
    loadSave,
    listSaves,
    deleteSave,
    importSave,
    hydrate,
    updateCurrentSaveDate,
  }
})
