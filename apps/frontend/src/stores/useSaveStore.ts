import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type {
  Save,
  ManagerStatus,
  Competition,
  ExchangeRates,
  Club,
  Player,
  InboxMessage,
} from '@eleven/shared-types'
import Dexie from 'dexie'
import type { Table } from 'dexie'
import {
  ALL_SEED_PLAYERS,
  BRAZIL_SERIE_A_CLUBS,
  BRAZIL_SERIE_B_CLUBS,
  DATABASES,
  FOREIGN_CLUBS,
  getDatabaseCups,
  startingDebts,
  withRealTransferBudget,
  type ClubSeed,
} from '@eleven/database-schema'
import {
  FALLBACK_RATES,
  baseCompetitionId,
  calculateStandings,
  currentSeasonCompetitions,
  describeCupDraw,
  clubRef,
  competitionRef,
  localized,
  seasonLabel,
  titleTypeOf,
  withExchangeRate,
  withFairSponsorValues,
  withIndividualPotential,
  fairWeeklyWage,
  withMarketValue,
  withOwnVenues,
  withVenues,
  managerReputationOf,
} from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import { createDb, getSaveDbName } from '@/db'
import { buildClubEntity } from '@/services/club-entity'
import { createCareerWorld } from '@/services/career-competitions'
import { fetchExchangeRates } from '@/services/exchange-rates'
import { withTitleType } from '@/utils/titles'
import { recordLoansOnPlayers } from '@/services/older-loans'
import { setClubCurrencies, setMoneyContext } from '@/utils/money'
import { updateCupWorld } from '@/services/cup-world'
import { importSaveFile } from '@/services/save-file'
import type { SaveDatabase } from '@/db/saveDatabase'
import {
  convertOlderMatches,
  countOlderBenchEntries,
  hasOlderMatches,
  putMatches,
} from '@/services/match-storage'
import { stampArrival } from '@/utils/inboxOrder'
import { nextBackupReminder } from '@/utils/backup'
import savesRepo from '@/db/applicationRepos/savesRepo'
import { findDatabase } from '@/services/bundled-database'

type CreateSaveOptions = {
  databaseId: string
  leagueId: string
  clubId: string
  startDate: string
}

function createSeedClubs(
  leagueId: string,
  startDate: string,
): Array<Club & { competitionId: string }> {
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
    .map((club) => {
      const full = withRealTransferBudget(
        buildClubEntity(club, leagueId, countryCode, ALL_SEED_PLAYERS),
      )
      const debts = startingDebts(club.id, startDate)
      return { ...full, finances: { ...full.finances, debts } }
    })
}

function seedFromMatchId(id: string): number {
  let seed = 0
  for (const character of id) {
    seed = Math.imul(seed, 31) + character.charCodeAt(0)
  }
  return seed >>> 0
}

/** Players of older databases and saves get their own potential and an up-to-date value. */
const toCareerPlayer = (player: Player) => withMarketValue(withIndividualPotential(player))

/** The generated players come with random wages; the market of each country sets fair ones. */
function withFairWages(players: Player[], clubs: Club[]): Player[] {
  const countries = new Map(clubs.map((club) => [club.id, club.countryCode]))
  return players.map((player) => {
    const valued = toCareerPlayer(player)
    return { ...valued, salary: fairWeeklyWage(valued, countries.get(player.clubId ?? '')) }
  })
}

async function refreshPlayers(table: Table<Player, string>): Promise<void> {
  const players = await table.toArray()
  const outdated = players
    .map(toCareerPlayer)
    .filter((player, index) => player !== players[index])
  if (outdated.length > 0) await table.bulkPut(outdated)
}

/** Prizes from before each competition had its currency: in reais, but for the European cups. */
function withPrizeCurrency(competition: Competition, exchange: ExchangeRates): Competition {
  if (competition.rules.exchangeRate) return competition
  const currency = competition.id.startsWith('eu-') ? 'EUR' : 'BRL'
  const rules = { currency, ...competition.rules }
  return { ...competition, rules: withExchangeRate(rules, competition.country ?? '', exchange) }
}

/** Careers from before the stadiums were apart and the titles had a kind. */
async function updateVenuesAndTitles(db: SaveDatabase): Promise<void> {
  if ((await db.venues.count()) > 0) return
  const { clubs, venues } = withOwnVenues(await db.clubs.toArray())
  const competitions = (await db.competitions.toArray()).map(withTitleType(clubs))
  const typeOf = new Map(competitions.map((item) => [baseCompetitionId(item.id), titleTypeOf(item)]))
  await db.venues.bulkPut(venues)
  await db.competitions.bulkPut(competitions)
  await db.clubs.bulkPut(
    withVenues(clubs, venues).map((club) => ({
      ...club,
      trophies: (club.trophies ?? []).map((trophy) => {
        const type = trophy.type ?? typeOf.get(baseCompetitionId(trophy.competitionId ?? ''))
        return type ? { ...trophy, type } : trophy
      }),
    })),
  )
}

/** Atomic, so that a week advanced meanwhile is never overwritten with what was read before it. */
async function normalizeSaveWorld(db: SaveDatabase, save: Save): Promise<void> {
  await convertOlderMatches(db)
  await db.transaction(
    'rw',
    [
      db.clubs,
      db.players,
      db.youth_players,
      db.competitions,
      db.matches,
      db.venues,
      db.match_reports,
      db.transfer_offers,
    ],
    async () => {
      await countOlderBenchEntries(db)
      await recordLoansOnPlayers(db, save.currentDate)
      await updateSaveWorld(db, save)
    },
  )
}

async function updateSaveWorld(
  db: SaveDatabase,
  { playerClubId, currentDate, exchange = FALLBACK_RATES }: Save,
): Promise<void> {
  await updateCupWorld(db)
  await db.competitions.bulkPut(
    (await db.competitions.toArray()).map((item) => withPrizeCurrency(item, exchange)),
  )
  await db.clubs.bulkPut(
    (await db.clubs.toArray()).map((club) => withFairSponsorValues(withRealTransferBudget(club))),
  )

  await updateVenuesAndTitles(db)

  await Promise.all([refreshPlayers(db.players), refreshPlayers(db.youth_players)])

  const competitions = await db.competitions.toArray()
  const competition = currentSeasonCompetitions(competitions).find(
    (item) => item.type === 'league' && item.clubIds.includes(playerClubId),
  )
  if (!competition) return

  const existingClubs = new Map((await db.clubs.toArray()).map((club) => [club.id, club]))
  const clubs = createSeedClubs(baseCompetitionId(competition.id), currentDate).map((club) => {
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

/** Asks the browser not to erase the careers when the disk gets full. It may refuse. */
function keepStoredData(): void {
  void globalThis.navigator?.storage?.persist?.().catch(() => false)
}

export const useSaveStore = defineStore('save', () => {
  const currentSave = ref<Save | null>(null)
  const playerClub = ref<Club | null>(null)
  const saves = ref<Save[]>([])
  const { activeDb, activeSaveId, setActiveSaveId } = useActiveDb()
  watch([currentSave, playerClub], ([save, club]) => setMoneyContext(save, club), {
    immediate: true,
    flush: 'sync',
  })

  async function createSave(newSave: Save, opts?: CreateSaveOptions) {
    keepStoredData()
    let save = newSave
    setActiveSaveId(save.id)

    const adb = activeDb.value as SaveDatabase | null
    if (!adb) {
      throw new Error('The save database could not be opened')
    }

    const databaseId = opts?.databaseId ?? 'eleven-vanilla'
    const leagueId = opts?.leagueId ?? 'br-serie-a'

    let dbDef = DATABASES.find((d) => d.id === databaseId)
    let worldClubs: Array<Club & { competitionId: string }> = []
    let worldPlayers: Player[] = []

    if (dbDef) {
      for (const lg of dbDef.leagues) {
        worldClubs.push(...createSeedClubs(lg.id, dbDef.startDate))
      }
      worldPlayers = withFairWages(ALL_SEED_PLAYERS, worldClubs)
    } else {
      const custom = await findDatabase(databaseId)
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
      const customCups = getDatabaseCups(dbDef)
      worldPlayers = custom.players
      worldClubs = custom.clubs.map((c) => {
        const compId =
          leagueByClubId.get(c.id) ??
          customCups.find((cup) => cup.id === (c as { competitionId?: string }).competitionId)?.id ??
          customCups.find((cup) => cup.country === c.countryCode)?.id ??
          leagueId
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

    const exchange = await fetchExchangeRates()
    const world = createCareerWorld({
      exchange,
      definition: dbDef,
      clubs: worldClubs,
      players: worldPlayers.map(toCareerPlayer),
      saveId: save.id,
      playerClubId: save.playerClubId,
      leagueId,
      baseDate: opts?.startDate ?? save.currentDate,
    })
    const { competitions, matches, startDate: startDateStr } = world
    save = {
      ...save,
      currentDate: startDateStr,
      backupReminderOn: nextBackupReminder(startDateStr),
      exchange,
      ...(dbDef.companies ? { companies: dbDef.companies } : {}),
    }
    worldClubs = world.clubs
    const ownCompetition = competitions.find(({ id }) => id === leagueId)
    const foreignLimit = ownCompetition?.rules.foreignPlayerLimit
    const seasonId = ownCompetition ? seasonLabel(ownCompetition) : ''

    const playerClubObj = worldClubs.find((club) => club.id === save.playerClubId) ?? null
    // News only of the cups the manager will see begin
    const newCups = competitions.filter((item) => item.type === 'cup' && item.rounds.length === 1)
    const cupCompetition = newCups.find((cup) => cup.clubIds.includes(save.playerClubId))
    const initialInbox: InboxMessage[] = [
      {
        id: `inbox_welcome_${save.id}`,
        clubId: save.playerClubId,
        date: startDateStr,
        category: 'competition',
        text: {
          title: localized('news.welcome.title', { club: playerClubObj ? clubRef(playerClubObj) : save.playerClubId }),
          subtitle: cupCompetition
            ? localized('news.welcome.subtitleWithCup', {
                season: seasonId,
                league: competitionRef(ownCompetition ?? selectedLeague),
                cup: competitionRef(cupCompetition),
              })
            : localized('news.welcome.subtitle', { season: seasonId, league: competitionRef(ownCompetition ?? selectedLeague) }),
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
          subtitle:
            typeof foreignLimit === 'number'
              ? localized('news.window.subtitleWithLimit', { limit: foreignLimit })
              : localized('news.window.subtitle'),
          body: localized('news.window.body'),
        },
        read: false,
        actionRoute: '/game/transfers',
      },
    ]

    const clubNames = new Map(worldClubs.map((club) => [club.id, club.name]))
    for (const cup of newCups) {
      initialInbox.push({
        id: `inbox_cup_draw_${cup.id}_r1`,
        clubId: save.playerClubId,
        date: startDateStr,
        category: 'competition',
        ...describeCupDraw(
          cup,
          1,
          matches.filter((match) => match.competitionId === cup.id),
          save.playerClubId,
          (clubId) => clubNames.get(clubId) ?? clubId,
        ),
        read: false,
        actionRoute: '/game/competitions',
      })
    }

    await adb.clubs.bulkPut(worldClubs)
    await adb.venues.bulkPut(world.venues)
    await adb.players.bulkPut(world.players)
    await adb.competitions.bulkPut(competitions)
    await putMatches(adb, matches)
    if (adb.inbox_messages) {
      await adb.inbox_messages.bulkPut(stampArrival(initialInbox))
    }
    await savesRepo.create(save)
    currentSave.value = save
    playerClub.value = playerClubObj
    setClubCurrencies(worldClubs)
    await listSaves()
  }

  /** Whether opening the career converts it for good, which the manager has to agree with. */
  async function needsConversion(id: string): Promise<boolean> {
    const db = createDb(id) as SaveDatabase
    try {
      return await hasOlderMatches(db)
    } finally {
      db.close()
    }
  }

  async function loadSave(id: string) {
    keepStoredData()
    const save = await savesRepo.getById(id)
    if (save) {
      currentSave.value = save
      setActiveSaveId(save.id)

      const adb = activeDb.value
      if (adb) {
        const saveDb = adb as SaveDatabase
        await normalizeSaveWorld(saveDb, save)
        setClubCurrencies(await saveDb.clubs.toArray())
        playerClub.value = (await saveDb.clubs.get(save.playerClubId)) ?? null
      }
    }
  }

  /** Leaves the career: nothing of it stays open until the manager comes back to it. */
  function closeCareer(): void {
    setActiveSaveId(null)
    currentSave.value = null
    playerClub.value = null
  }

  async function renameSave(id: string, newName: string): Promise<void> {
    const name = newName.trim()
    if (!name) return
    await savesRepo.update(id, { name })
    if (currentSave.value?.id === id) currentSave.value = { ...currentSave.value, name }
    saves.value = saves.value.map((save) => (save.id === id ? { ...save, name } : save))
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
    // A career still to be converted waits on the first screen for the manager's word
    if (activeSaveId.value && (await needsConversion(activeSaveId.value))) setActiveSaveId(null)
    if (activeSaveId.value) {
      const save = await savesRepo.getById(activeSaveId.value)
      if (save) {
        currentSave.value = save

        const adb = activeDb.value
        if (adb) {
          const saveDb = adb as SaveDatabase
          await normalizeSaveWorld(saveDb, save)
          setClubCurrencies(await saveDb.clubs.toArray())
          playerClub.value = (await saveDb.clubs.get(save.playerClubId)) ?? null
        }
      }
    }
    await listSaves()
  }

  async function updateManager(changes: ManagerStatus): Promise<void> {
    const save = currentSave.value
    if (!save) return
    const manager = { ...save.manager, ...changes }
    await savesRepo.update(save.id, { manager })
    currentSave.value = { ...save, manager }
  }

  async function setBackupReminder(saveId: string, date: string): Promise<void> {
    const changes = { backupReminderOn: date }
    await savesRepo.update(saveId, changes)
    if (currentSave.value?.id === saveId) currentSave.value = { ...currentSave.value, ...changes }
    saves.value = saves.value.map((save) => (save.id === saveId ? { ...save, ...changes } : save))
  }

  /** The manager leaves the club, or the lack of one, behind, and takes only his name along. */
  async function takeOverClub(clubId: string): Promise<void> {
    const save = currentSave.value
    if (!save) return
    const reputation = Math.round(managerReputationOf(save.manager ?? {}, playerClub.value ?? undefined))
    await savesRepo.update(save.id, {
      playerClubId: clubId,
      manager: { reputation },
      updatedAt: new Date().toISOString(),
    })
    await loadSave(save.id)
  }

  function updateCurrentSaveDate(
    newDate: string,
    newSeasons?: Save['seasons'],
    newManager?: ManagerStatus,
  ): void {
    if (!currentSave.value) return
    currentSave.value = {
      ...currentSave.value,
      currentDate: newDate,
      ...(newSeasons ? { seasons: newSeasons } : {}),
      ...(newManager ? { manager: newManager } : {}),
      updatedAt: new Date().toISOString(),
    }
  }

  return {
    currentSave,
    playerClub,
    saves,
    createSave,
    loadSave,
    needsConversion,
    listSaves,
    closeCareer,
    renameSave,
    deleteSave,
    importSave,
    hydrate,
    updateCurrentSaveDate,
    updateManager,
    setBackupReminder,
    takeOverClub,
  }
})
