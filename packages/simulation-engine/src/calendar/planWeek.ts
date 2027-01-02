import type {
  Club,
  Company,
  Competition,
  FinanceCategory,
  InboxMessage,
  LoanSpell,
  Match,
  Player,
  Save,
  StaffMember,
  TacticalSetup,
  TransferObligation,
  TransferOffer,
  TransferRecord,
} from '@eleven/shared-types'
import { compareCareerDates } from '../transfer/dates'
import { foreignerRule } from '../match/foreigners'
import { planClubMarket } from '../transfer/clubMarket'
import { describeClubMarket } from '../transfer/marketNews'
import { leagueOfClub } from '../finance/economy'
import { planContractExpiries } from '../transfer/expiries'
import { planPreContracts } from '../transfer/preContracts'
import { transferWindowOfClubs } from '../transfer/window'
import {
  applyTrainingFatigue,
  applyWeeklyRecovery,
  getTrainingSessions,
  type TrainingPlan,
} from '../training'
import { developPlayer } from '../training/development'
import {
  averageWeekResult,
  calculateWeeklyFinances,
  homeMatchesPerWeek,
} from '../finance/calculator'
import { getTransferBudgetYear, installmentYear, nextTransferBudget } from '../transfer/budget'
import {
  isBorrowed,
  loansInProgress,
  loanTalksOpenOn,
  planLoanPurchases,
  payrollsByClub,
  ownerIdOf,
  playersOnPayroll,
} from '../transfer/loans'
import { negotiationCurrency } from '../finance/currency'
import { buyerAcceptsCounter } from '../transfer/negotiation'
import { withMarketValue } from '../transfer/valuation'
import { processTransferObligationsForDate } from '../transfer/obligations'
import { processExpiredLoans } from '../transfer/contracts'
import { createLoanReport, describeLoanReport } from '../transfer/loanReport'
import { getStaffEffects, getStaffWages } from '../staff'
import { planStaffContracts } from '../staff/contracts'
import { hashSeed } from '../transfer/dates'
import { SeededRandom } from '../utils/rng'
import { isFreeAgent, signFreeAgents } from '../transfer/freeAgents'
import { generateAIOffers, generateListedPlayerOffers } from '../transfer/ai-market'
import { editionsOf } from '../competition/seasonDates'
import { progressCup, settleCup } from '../competition/cupProgress'
import { calculateStandings } from '../competition/standings'
import { planWeekClauses } from './clauses'
import { groupSquads, playComputerMatch } from './playMatch'
import { isFriendly } from './friendlies'
import { generateWeeklyDilemma } from './events'
import { getPressContext } from './press'
import { createLiveMatch, involvesClub, scheduledClubMatchesBefore, matchClubIds } from './userMatch'
import { advanceDateByDaysUtc } from '../utils/date'
import { MAX_FINANCE_ENTRIES_HISTORY } from '../constants'
import { amortizeDebts } from '../finance/debts'
import { economyContext, endingDeals, startEconomy, withWeeklyDeals } from '../finance/economy'
import { clubRef, localized, playerRef } from '../utils/localized'

/** The buyer waits this long for the manager to close a sale whose terms were accepted. */
const DAYS_TO_CLOSE_ACCEPTED_COUNTER = 14

export interface WeekSnapshot {
  saveId: string
  playerClubId: string
  currentDate: string // ISO date
  careerMode?: Save['careerMode']
  matches: Match[]
  competitions: Competition[]
  clubs: Club[]
  players: Player[]
  trainingPlan?: TrainingPlan
  /** Staff of the managed club. */
  staff?: StaffMember[]
  savedTactics?: TacticalSetup | null
  transferOffers: TransferOffer[]
  transferObligations: TransferObligation[]
  /** Brands that sponsor clubs in this career. */
  companies?: Company[]
  /** The money ran out some weeks ago, and the squad of the managed club is not being paid. */
  areWagesLate?: boolean
  /** Subjects of the last press conferences, so the next one brings another. */
  recentPressTopics?: string[]
  /** What the players whose loans end this week did for the clubs that borrowed them. */
  loanSpells?: LoanSpell[]
}

export interface WeekPatch {
  nextDate: string
  completedMatches: Match[]
  newMatches: Match[]
  liveMatch?: Match
  userMatchId?: string
  updatedPlayers: Player[]
  updatedClubs: Club[]
  updatedCompetitions: Competition[]
  transferOffersToPut: TransferOffer[]
  transferObligationsToPut: TransferObligation[]
  transfersToPut: TransferRecord[]
  inboxMessages: InboxMessage[]
  /** Staff whose contract ended. */
  leavingStaffIds: string[]
}

const WEEKS_IN_YEAR = 52
/** What a week without wages takes from the morale of each player. */
const MORALE_LOST_WITHOUT_WAGES = 3
/** Weekly cost of a balance below zero for the managed club, about 1% a month. */
const OVERDRAFT_RATE = 0.0025

/** A good doctor may bring an injured player back a match earlier. */
function treatInjury(player: Player, chance: number, saveId: string, date: string): Player {
  const matches = player.injuryMatchesRemaining ?? 0
  if (matches === 0 || chance === 0) return player
  const roll = new SeededRandom(hashSeed(`${saveId}:${player.id}:treatment:${date}`)).next()
  return roll < chance ? { ...player, injuryMatchesRemaining: matches - 1 } : player
}

function transferOfferSeed(saveId: string, weekDate: string): number {
  let seed = 0
  for (const character of `${saveId}:${weekDate}`) {
    seed = Math.imul(seed ^ character.charCodeAt(0), 16777619)
  }
  return seed >>> 0
}

/**
 * Pure weekly simulation planner (Functional Core).
 * Takes a snapshot of all state before advancing, simulates training, matches,
 * finances, loans, offers, cup rounds, and dilemma events, and returns
 * a complete patch of all changes ready to be persisted atomically.
 */
export function planWeek(snapshot: WeekSnapshot): WeekPatch {
  const nextDate = advanceDateByDaysUtc(snapshot.currentDate, 7)
  const nextDateTime = new Date(nextDate).getTime()

  // 1. Identify scheduled matches due to be played in this window
  const matchesToSimulate = snapshot.matches.filter((match) => {
    if (match.status !== 'scheduled') return false
    return new Date(match.date).getTime() < nextDateTime
  })

  // 2. Recovery and evolution of every player, following the training plan in the user club
  const trainingPlan: TrainingPlan = snapshot.trainingPlan ?? {
    focus: 'physical',
    intensity: 50,
    clubId: snapshot.playerClubId,
    weekId: 'recurring',
  }
  const sessions = getTrainingSessions(trainingPlan)
  const staff = snapshot.staff ?? []
  const coaching = getStaffEffects(staff)
  const snapshotClubsById = new Map(snapshot.clubs.map((club) => [club.id, club]))
  const recoveredPlayers = applyWeeklyRecovery(
    snapshot.players.filter((player) => !player.retired),
  ).map((player) =>
    withMarketValue(
      developPlayer(player, {
        saveId: snapshot.saveId,
        date: nextDate,
        club: snapshotClubsById.get(player.clubId ?? ''),
        ...(player.clubId === snapshot.playerClubId ? { sessions, coaching } : {}),
      }),
    ),
  )
  const userClubPlayers = recoveredPlayers.filter((p) => p.clubId === snapshot.playerClubId)
  const trainedPlayers = applyTrainingFatigue(
    userClubPlayers,
    sessions,
    coaching.trainingFatigue,
  )
    .map((player) => treatInjury(player, coaching.earlyRecovery, snapshot.saveId, nextDate))
    .map((player) =>
      snapshot.areWagesLate
        ? { ...player, morale: Math.max(0, player.morale - MORALE_LOST_WITHOUT_WAGES) }
        : player,
    )
  const trainedMap = new Map(trainedPlayers.map((p) => [p.id, p]))

  // Mutable player map for folding match consequences
  const currentPlayersById = new Map<string, Player>(
    recoveredPlayers.map((p) => [
      p.id,
      isFreeAgent(p) && !p.freeSince ? { ...p, freeSince: nextDate } : (trainedMap.get(p.id) ?? p),
    ]),
  )

  // 3. Weekly Finances
  const homeClubIds = (matches: Match[]) =>
    new Set(matches.map((match) => matchClubIds(match).homeClubId))
  const homeMatchClubIds = homeClubIds(matchesToSimulate)
  const officialHomeClubIds = homeClubIds(matchesToSimulate.filter((match) => !isFriendly(match)))

  const payrolls = payrollsByClub(currentPlayersById.values())

  const economy = economyContext(
    {
      saveId: snapshot.saveId,
      managedClubId: snapshot.playerClubId,
      date: nextDate,
      ...(snapshot.companies ? { companies: snapshot.companies } : {}),
    },
    snapshot.competitions,
    snapshot.clubs,
  )
  const startsBudgetYear =
    installmentYear({ dueDate: nextDate }) !== installmentYear({ dueDate: snapshot.currentDate })
  /** Exactly what the screens promised for the instalments of the new year. */
  const budgetOfNewYear = (club: Club) =>
    nextTransferBudget(
      club,
      averageWeekResult({
        club,
        players: playersOnPayroll(snapshot.players, club.id),
        matches: snapshot.matches,
        date: snapshot.currentDate,
        staffWages: getStaffWages(staff),
      }) * WEEKS_IN_YEAR,
    )
  const updatedClubsList = snapshot.clubs.map((snapshotClub) => {
    const clubPlayers = payrolls.get(snapshotClub.id) ?? []
    const club =
      snapshotClub.finances.operatingRevenue === undefined
        ? startEconomy(
            snapshotClub,
            clubPlayers,
            homeMatchesPerWeek(snapshotClub.id, snapshot.matches, snapshot.currentDate),
            economy,
          )
        : withWeeklyDeals(snapshotClub, economy)
    const hasDebtPlan = club.finances.broadcastIncome !== undefined
    const financeResult = calculateWeeklyFinances(club, clubPlayers, {
      date: nextDate,
      homeMatch: homeMatchClubIds.has(club.id),
      isFriendly: !officialHomeClubIds.has(club.id),
      staffWages: club.id === snapshot.playerClubId ? getStaffWages(staff) : 0,
    })

    const { breakdown } = financeResult
    // The clubs of the computer settle what they owe with their owners at the end of the season
    const overdraft =
      club.id === snapshot.playerClubId
        ? Math.round(Math.max(0, -financeResult.balance) * OVERDRAFT_RATE)
        : 0
    const entries = (lines: [category: FinanceCategory, text: string, amount: number][]) =>
      lines
        .filter(([, , amount]) => amount > 0)
        .map(([category, text, amount]) => ({
          amount,
          category,
          text: localized(`finances.entries.${text}`),
          date: nextDate,
        }))
    const revenues = [
      ...club.finances.revenues,
      ...entries([
        ['sponsorship', 'sponsorship', breakdown.sponsorshipRevenue],
        ['broadcast', 'broadcast', breakdown.broadcastRevenue],
        ['operating', 'operating', breakdown.operatingRevenue],
        ['tickets', 'tickets', breakdown.ticketRevenue],
        ['rent', 'rentReceived', breakdown.rentReceived],
      ]),
    ].slice(-MAX_FINANCE_ENTRIES_HISTORY)

    const expenses = [
      ...club.finances.expenses,
      ...entries([
        ['wages', 'wages', breakdown.wages],
        ['staff', 'staffWages', breakdown.staffWages],
        ['maintenance', 'maintenance', breakdown.maintenance],
        ['rent', 'rentPaid', breakdown.rentPaid],
        ['administration', 'administration', breakdown.administration],
        ['debt', 'debtWeek', breakdown.debtPayment],
        ['interest', 'interest', breakdown.debtInterest],
        ['interest', 'overdraft', overdraft],
      ]),
    ].slice(-MAX_FINANCE_ENTRIES_HISTORY)

    return {
      ...club,
      finances: {
        ...club.finances,
        balance: financeResult.balance - overdraft,
        ...(club.id === snapshot.playerClubId && startsBudgetYear
          ? { transferBudget: budgetOfNewYear(snapshotClub) }
          : {}),
        debts: hasDebtPlan ? amortizeDebts(club.finances.debts, nextDate) : club.finances.debts,
        weeklyWage: financeResult.weeklyWages,
        revenues,
        expenses,
      },
    }
  })

  const currentClubsById = new Map<string, Club>(updatedClubsList.map((c) => [c.id, c]))

  // 4. Transfer Obligations
  const obligationResult = processTransferObligationsForDate({
    obligations: snapshot.transferObligations,
    clubs: Array.from(currentClubsById.values()),
    currentDate: nextDate,
    playerClubId: snapshot.playerClubId,
    careerMode: snapshot.careerMode ?? 'manager',
  })
  for (const c of obligationResult.clubs) {
    currentClubsById.set(c.id, c)
  }

  // 5. Loans that end, with a sale or with the return of the player
  const loanPurchases = planLoanPurchases({
    managedClubId: snapshot.playerClubId,
    date: nextDate,
    players: Array.from(currentPlayersById.values()),
    clubs: Array.from(currentClubsById.values()),
    offers: snapshot.transferOffers,
    obligations: obligationResult.obligations,
  })
  for (const { player } of loanPurchases) currentPlayersById.set(player.id, player)
  const activeLoans = loansInProgress(
    snapshot.transferOffers,
    Array.from(currentPlayersById.values()),
  )
  const loanResult = processExpiredLoans(
    activeLoans,
    Array.from(currentPlayersById.values()),
    Array.from(currentClubsById.values()),
    nextDate,
  )
  for (const p of loanResult.players) {
    currentPlayersById.set(p.id, p)
  }
  for (const c of loanResult.clubs) {
    currentClubsById.set(c.id, c)
  }

  const borrowedIds = new Set([
    ...activeLoans
      .filter((loan) => compareCareerDates(loan.endDate, nextDate) > 0)
      .map(({ playerId }) => playerId),
    ...[...currentPlayersById.values()].flatMap(({ id, loan }) =>
      loan && compareCareerDates(loan.loanUntil, nextDate) > 0 ? [id] : [],
    ),
  ])
  const contracts = planContractExpiries({
    saveId: snapshot.saveId,
    managedClubId: snapshot.playerClubId,
    isManagedByHand: snapshot.careerMode !== 'coach',
    currentDate: snapshot.currentDate,
    date: nextDate,
    clubs: Array.from(currentClubsById.values()),
    players: Array.from(currentPlayersById.values()),
    borrowedIds,
  })
  for (const player of contracts.players) currentPlayersById.set(player.id, player)
  for (const club of contracts.clubs) currentClubsById.set(club.id, club)

  const staffContracts = planStaffContracts(staff, snapshot.playerClubId, nextDate)
  const inboxMessages: InboxMessage[] = [...staffContracts.messages, ...contracts.messages]
  const managedClub = snapshotClubsById.get(snapshot.playerClubId)
  for (const deal of managedClub ? endingDeals(managedClub, snapshot.currentDate, nextDate) : []) {
    inboxMessages.push({
      id: `inbox_deal_${deal}_${nextDate.slice(0, 10)}`,
      clubId: snapshot.playerClubId,
      date: nextDate,
      category: 'finance',
      text: {
        title: localized(`news.dealEnded.${deal}Title`),
        subtitle: localized('news.dealEnded.subtitle'),
        body: localized(`news.dealEnded.${deal}Body`),
      },
      read: false,
      actionRoute: `/game/finances?tab=${deal === 'broadcast' ? 'broadcast' : 'sponsors'}`,
    })
  }
  const clubOf = (id: string) => clubRef(currentClubsById.get(id) ?? { id, name: id })
  for (const { player, offer } of loanPurchases) {
    if (![offer.fromClubId, offer.toClubId].includes(snapshot.playerClubId)) continue
    inboxMessages.push({
      id: `inbox_${offer.id}`,
      clubId: snapshot.playerClubId,
      date: nextDate,
      category: 'transfer',
      text: {
        title: localized('news.loanPurchase.title', { player: playerRef(player) }),
        subtitle: localized('news.loanPurchase.subtitle', {
          club: clubOf(offer.fromClubId),
          fee: {
            money: offer.fee,
            currency: negotiationCurrency(
              currentClubsById.get(offer.fromClubId),
              currentClubsById.get(offer.toClubId),
            ),
          },
        }),
        body: localized('news.loanPurchase.body'),
      },
      read: false,
      actionRoute: `/game/player/${player.id}`,
    })
  }
  for (const player of currentPlayersById.values()) {
    if (player.clubId !== snapshot.playerClubId || !player.loan || !isBorrowed(player)) continue
    if (player.loan.purchase?.type === 'obligation') continue
    const opensOn = loanTalksOpenOn(player.loan)
    if (
      compareCareerDates(opensOn, nextDate) > 0 ||
      compareCareerDates(opensOn, snapshot.currentDate) <= 0
    ) {
      continue
    }
    inboxMessages.push({
      id: `inbox_loan_ending_${player.id}_${nextDate.slice(0, 10)}`,
      clubId: snapshot.playerClubId,
      date: nextDate,
      category: 'transfer',
      text: {
        title: localized('news.loanEnding.title', { player: playerRef(player) }),
        subtitle: localized('news.loanEnding.subtitle', { date: { date: player.loan.loanUntil } }),
        body: localized('news.loanEnding.body', { club: clubOf(player.loan.loanedFromClubId) }),
      },
      read: false,
      actionRoute: `/game/player/${player.id}`,
    })
  }
  const snapshotPlayers = new Map(snapshot.players.map((player) => [player.id, player]))
  const returned = loanResult.records
    .filter(({ fromClubId, toClubId }) => [fromClubId, toClubId].includes(snapshot.playerClubId))
    .flatMap(({ playerId }) => currentPlayersById.get(playerId) ?? [])
    .filter((player) => {
      const spell = snapshot.loanSpells?.find(({ playerId }) => playerId === player.id)
      // Who left at the end of his contract has no place in the squad to talk about
      if (!spell || player.clubId !== snapshot.playerClubId) return true
      const club = clubOf(spell.clubId)
      const report = createLoanReport({
        spell,
        player,
        squad: [...currentPlayersById.values()].filter(
          ({ clubId, retired }) => clubId === snapshot.playerClubId && !retired,
        ),
        judgingPotential: coaching.judgingPotential,
        abilityAtStart: snapshotPlayers.get(player.id)?.loan?.abilityAtStart,
      })
      inboxMessages.push(
        describeLoanReport(report, {
          player,
          club,
          managedClubId: snapshot.playerClubId,
          date: nextDate,
        }),
      )
      return false
    })
  const ownReturns = returned.length
  if (ownReturns > 0) {
    inboxMessages.push({
      id: `loan_return_${nextDate.slice(0, 10)}_${ownReturns}`,
      clubId: snapshot.playerClubId,
      date: nextDate,
      category: 'transfer',
      text: {
        title: localized('news.loanReturn.title'),
        subtitle: localized('news.loanReturn.subtitle', { count: ownReturns }),
        body: localized('news.loanReturn.players', { players: { list: returned.map(playerRef) } }),
      },
      read: false,
    })
  }

  // 6. Scheduled Offers & Expirations
  const windowOf = transferWindowOfClubs(snapshot.competitions, nextDate)
  const transferOffersToPut: TransferOffer[] = []
  for (const offer of snapshot.transferOffers) {
    const isOpen = offer.status === 'pending' || offer.status === 'countered'
    if (isOpen && contracts.players.some(({ id, clubId }) => id === offer.playerId && !clubId)) {
      transferOffersToPut.push({
        ...offer,
        status: 'rejected',
        responseText: localized('transfers.reasons.contractEnded'),
      })
      continue
    }
    const negotiated = currentPlayersById.get(offer.playerId)
    if (
      isOpen &&
      negotiated &&
      // The club that borrowed him may be negotiating with the owner
      (ownerIdOf(negotiated) !== offer.toClubId ||
        negotiated.preContract !== undefined ||
        (isBorrowed(negotiated) && negotiated.clubId !== offer.fromClubId))
    ) {
      transferOffersToPut.push({
        ...offer,
        status: 'rejected',
        responseText: localized('transfers.reasons.playerUnavailable'),
      })
      continue
    }
    const buyingClub = currentClubsById.get(offer.fromClubId)
    if (
      isOpen &&
      offer.toClubId === snapshot.playerClubId &&
      buyingClub &&
      negotiated?.clubId !== buyingClub.id &&
      !windowOf(buyingClub).isOpen
    ) {
      transferOffersToPut.push({
        ...offer,
        status: 'rejected',
        responseText: localized('transfers.reasons.buyerWindowClosed'),
      })
      inboxMessages.push({
        id: `inbox_offer_window_${offer.id}`,
        clubId: offer.toClubId,
        date: nextDate,
        category: 'transfer',
        text: {
          title: localized('news.offerWindowClosed.title', {
            player: playerRef(negotiated ?? { id: offer.playerId, name: offer.playerId }),
          }),
          subtitle: localized('news.offerWindowClosed.subtitle', { club: clubRef(buyingClub) }),
          body: localized('news.offerWindowClosed.body', { club: clubRef(buyingClub) }),
        },
        read: false,
        actionRoute: '/game/transfers',
      })
      continue
    }
    if (offer.status === 'pending' && offer.responseDeadline) {
      if (compareCareerDates(nextDate, offer.responseDeadline) > 0) {
        const expiredOffer: TransferOffer = {
          ...offer,
          status: 'rejected',
          responseText: localized(
            offer.clubAgreed ? 'transfers.reasons.agreementExpired' : 'transfers.reasons.expired',
          ),
        }
        transferOffersToPut.push(expiredOffer)
        if (offer.toClubId === snapshot.playerClubId) {
          inboxMessages.push({
            id: `inbox_offer_expired_${offer.id}`,
            clubId: offer.toClubId,
            date: nextDate,
            category: 'transfer',
            text: {
              title: localized('news.offerExpired.withPlayer', {
                player: playerRef(
                  negotiated ?? { id: offer.playerId, name: offer.playerId },
                ),
              }),
              subtitle: localized('news.offerExpired.subtitle'),
              body: localized('news.offerExpired.body', { club: clubOf(offer.fromClubId) }),
            },
            read: false,
            actionRoute: '/game/transfers',
          })
        }
        continue
      }
    }

    if (
      (offer.status === 'pending' || offer.status === 'countered') &&
      offer.responseScheduledDate &&
      nextDateTime >= new Date(offer.responseScheduledDate).getTime()
    ) {
      const player = currentPlayersById.get(offer.playerId)
      const buyer = currentClubsById.get(offer.fromClubId)
      if (player && buyer && offer.status === 'countered') {
        const accepted = buyerAcceptsCounter(buyer, obligationResult.obligations, offer, player)
        const fee = {
          money: offer.fee,
          currency: negotiationCurrency(buyer, currentClubsById.get(offer.toClubId)),
        }
        const isLoan = offer.type === 'loan'
        const responseText = accepted
          ? isLoan
            ? localized('transfers.reasons.loanCounterAccepted', { club: buyer.name })
            : localized('transfers.reasons.counterAccepted', { club: buyer.name, fee })
          : localized('transfers.reasons.counterRejected', { club: buyer.name })
        // An accepted counter-offer goes back to the manager, who closes the sale
        const updated: TransferOffer = {
          ...offer,
          status: accepted ? 'pending' : 'rejected',
          responseText,
          ...(accepted
            ? {
                patienceDays: DAYS_TO_CLOSE_ACCEPTED_COUNTER,
                responseDeadline: advanceDateByDaysUtc(nextDate, DAYS_TO_CLOSE_ACCEPTED_COUNTER),
              }
            : {}),
        }
        delete updated.responseScheduledDate
        const params = { player: playerRef(player) }
        inboxMessages.push({
          id: accepted ? `inbox_offer_${offer.id}` : `inbox_counter_res_${offer.id}`,
          clubId: snapshot.playerClubId,
          date: nextDate,
          category: 'transfer',
          text: {
            title: accepted
              ? localized('news.counterAccepted.title', params)
              : localized('news.counterRejected.title', params),
            subtitle: isLoan
              ? localized('news.counterLoanSubtitle', { club: clubRef(buyer) })
              : localized('news.counterSubtitle', { club: clubRef(buyer), fee }),
            body: responseText,
          },
          read: false,
          actionRoute: '/game/transfers',
        })
        transferOffersToPut.push(updated)
      }
    }
  }

  // 7. AI Generated Transfer Offers
  const canRegister = (club: Club) => windowOf(club).isOpen
  const existingOfferIds = new Set(snapshot.transferOffers.map((o) => o.id))
  for (const o of transferOffersToPut) existingOfferIds.add(o.id)

  const budgetYear = installmentYear({ dueDate: nextDate })
  const clubsWithBudgetLeft = Array.from(currentClubsById.values(), (club) => ({
    ...club,
    finances: {
      ...club.finances,
      transferBudget: getTransferBudgetYear(club, obligationResult.obligations, budgetYear)
        .available,
    },
  }))
  const weeklyOffers = generateAIOffers(
    clubsWithBudgetLeft,
    Array.from(currentPlayersById.values()),
    transferOfferSeed(snapshot.saveId, nextDate),
    nextDate,
    snapshot.playerClubId,
    canRegister,
  ).filter((o) => !existingOfferIds.has(o.id))

  const latestOffers = new Map(
    [...snapshot.transferOffers, ...transferOffersToPut, ...weeklyOffers].map((o) => [o.id, o]),
  )
  const negotiatedIds = new Set(
    Array.from(latestOffers.values())
      .filter((o) => o.status === 'pending' || o.status === 'countered')
      .map((o) => o.playerId),
  )
  weeklyOffers.push(
    ...generateListedPlayerOffers({
      clubs: Array.from(currentClubsById.values()),
      players: Array.from(currentPlayersById.values()).filter(
        (p) => p.clubId === snapshot.playerClubId && p.listedFor && !negotiatedIds.has(p.id),
      ),
      obligations: obligationResult.obligations,
      seed: transferOfferSeed(snapshot.saveId, nextDate),
      date: nextDate,
      canRegister,
    }),
  )

  for (const offer of weeklyOffers) {
    transferOffersToPut.push(offer)
    if (offer.toClubId === snapshot.playerClubId || offer.fromClubId === snapshot.playerClubId) {
      const targetPlayer = currentPlayersById.get(offer.playerId)
      const shortRef = (id: string) =>
        clubRef({ id, name: currentClubsById.get(id)?.shortName ?? id })
      const fromName = shortRef(offer.fromClubId)
      const toName = shortRef(offer.toClubId)
      inboxMessages.push({
        id: `inbox_offer_${offer.id}`,
        clubId: snapshot.playerClubId,
        date: nextDate,
        category: 'transfer',
        text: {
          title: localized('news.offer.title', {
            player: playerRef(targetPlayer ?? { id: offer.playerId, name: offer.playerId }),
          }),
          subtitle:
            offer.type === 'loan'
              ? localized('news.offer.loanSubtitle', { from: fromName, to: toName })
              : localized('news.offer.subtitle', {
                  from: fromName,
                  to: toName,
                  fee: {
                    money: offer.fee,
                    currency: negotiationCurrency(
                      currentClubsById.get(offer.fromClubId),
                      currentClubsById.get(offer.toClubId),
                    ),
                  },
                }),
        },
        read: false,
        actionRoute: '/game/transfers',
      })
    }
  }

  const signings = signFreeAgents({
    saveId: snapshot.saveId,
    managedClubId: snapshot.playerClubId,
    date: nextDate,
    clubs: Array.from(currentClubsById.values()),
    players: Array.from(currentPlayersById.values()),
  })
  for (const player of signings.players) currentPlayersById.set(player.id, player)
  for (const club of signings.clubs) currentClubsById.set(club.id, club)

  const openOffers = [...snapshot.transferOffers, ...transferOffersToPut].filter(
    ({ status, sellOnClause, bonuses }) =>
      status === 'pending' || status === 'countered' || sellOnClause || bonuses,
  )
  const market = planClubMarket({
    saveId: snapshot.saveId,
    managedClubId: snapshot.playerClubId,
    date: nextDate,
    clubs: Array.from(currentClubsById.values()),
    players: Array.from(currentPlayersById.values()),
    unavailableIds: new Set([...borrowedIds, ...openOffers.map(({ playerId }) => playerId)]),
    canRegister,
    foreignerRuleOf: (club) =>
      foreignerRule(leagueOfClub(club, snapshot.competitions), club.countryCode),
  })
  for (const { player } of market.deals) currentPlayersById.set(player.id, player)
  for (const club of market.clubs) currentClubsById.set(club.id, club)
  const marketNews = describeClubMarket(market.deals, {
    managedClubId: snapshot.playerClubId,
    date: nextDate,
    clubs: currentClubsById,
    players: currentPlayersById,
    competitions: snapshot.competitions,
  })
  if (marketNews) inboxMessages.push(marketNews)

  // In a career of coach the directors take care of the contracts
  if (snapshot.careerMode !== 'coach') {
    const preContracts = planPreContracts({
      saveId: snapshot.saveId,
      managedClubId: snapshot.playerClubId,
      date: nextDate,
      clubs: Array.from(currentClubsById.values()),
      players: Array.from(currentPlayersById.values()),
      unavailableIds: new Set(
        openOffers
          .filter(({ status }) => status === 'pending' || status === 'countered')
          .map(({ playerId }) => playerId),
      ),
    })
    for (const player of preContracts.players) currentPlayersById.set(player.id, player)
    inboxMessages.push(...preContracts.messages)
  }

  // 8. Match Simulation & Consequences Fold
  // The manager commands every match of the club: the first one now, and any other of the same
  // week stays scheduled until `scheduledClubMatchesBefore` brings it up on the next advance.
  const userMatch = scheduledClubMatchesBefore(
    snapshot.matches,
    snapshot.playerClubId,
    nextDate,
  )[0]

  const matchesToSimulateInBackground = matchesToSimulate
    .filter((match) => !involvesClub(match, snapshot.playerClubId))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

  const completedMatches: Match[] = []
  const snapshotMatchesById = new Map(snapshot.matches.map((match) => [match.id, match]))
  const competitionById = new Map(snapshot.competitions.map((comp) => [comp.id, { ...comp }]))

  const squads = groupSquads(currentPlayersById.values())
  for (const match of matchesToSimulateInBackground) {
    const played = playComputerMatch(match, {
      playersById: currentPlayersById,
      squads,
      clubsById: currentClubsById,
      competition: competitionById.get(match.competitionId),
      firstLeg: snapshotMatchesById.get(match.firstLegId ?? ''),
    })
    completedMatches.push(played.match)
    // Next matches see the updated fitness and history
    for (const player of played.players) currentPlayersById.set(player.id, player)
  }

  // 9. Prepare User Live Match if present
  const liveMatch = userMatch
    ? createLiveMatch(
        userMatch,
        Array.from(currentPlayersById.values()),
        snapshot.playerClubId,
        snapshot.savedTactics,
        {
          clubs: Object.values(matchClubIds(userMatch)).flatMap(
            (id) => currentClubsById.get(id) ?? [],
          ),
          competition: competitionById.get(userMatch.competitionId),
          firstLeg: snapshotMatchesById.get(userMatch.firstLegId ?? ''),
        },
      )
    : undefined

  // 10. Cup Competitions Progression
  const newMatches: Match[] = []
  const cupCompetitions = Array.from(competitionById.values()).filter(
    (c) => c.type === 'cup' && !c.championId,
  )

  const allMatchesByComp = new Map<string, Match[]>()
  for (const m of [...snapshot.matches, ...completedMatches]) {
    const list = allMatchesByComp.get(m.competitionId) ?? []
    list.push(m)
    allMatchesByComp.set(m.competitionId, list)
  }

  for (const cup of cupCompetitions) {
    const cupMatches = allMatchesByComp.get(cup.id) ?? []
    const progress = progressCup({
      saveId: snapshot.saveId,
      playerClubId: snapshot.playerClubId,
      date: nextDate,
      cup,
      matches: cupMatches,
      findCup: (id) => {
        const [found] = editionsOf([...competitionById.values()], id)
        return found && { cup: found, matches: allMatchesByComp.get(found.id) ?? [] }
      },
      clubs: Array.from(currentClubsById.values()),
    })
    if (!progress) continue

    for (const match of progress.updatedMatches) {
      const index = completedMatches.findIndex((completed) => completed.id === match.id)
      if (index >= 0) completedMatches[index] = match
      else completedMatches.push(match)
    }
    competitionById.set(cup.id, progress.cup)
    newMatches.push(...progress.newMatches)
    for (const club of settleCup([...currentClubsById.values()], progress, nextDate)) {
      currentClubsById.set(club.id, club)
    }
    if (progress.message) inboxMessages.push(progress.message)
  }

  // 11. Standings Recalculation for leagues with completed matches
  const affectedCompetitionIds = new Set(completedMatches.map((m) => m.competitionId))
  for (const competitionId of affectedCompetitionIds) {
    const comp = competitionById.get(competitionId)
    if (!comp || comp.type !== 'league') continue

    // Aggregate all matches for this competition
    const existingMatches = snapshot.matches.filter(
      (m) =>
        m.competitionId === competitionId &&
        m.status === 'simulated' &&
        !completedMatches.some((cm) => cm.id === m.id),
    )
    const compMatches = [
      ...existingMatches,
      ...completedMatches.filter((m) => m.competitionId === competitionId),
    ]

    competitionById.set(competitionId, {
      ...comp,
      standings: calculateStandings(compMatches, comp.clubIds, comp.rules.pointsForWin),
    })
  }

  // 12. Clauses of past sales: bonuses reached and shares of resales
  const playedIds = new Set(completedMatches.map((m) => m.id))
  const clauses = planWeekClauses({
    saveId: snapshot.saveId,
    managedClubId: snapshot.playerClubId,
    date: nextDate,
    clubs: Array.from(currentClubsById.values()),
    players: Array.from(currentPlayersById.values()),
    offers: Array.from(
      new Map(
        [...snapshot.transferOffers, ...transferOffersToPut].map((o) => [o.id, o]),
      ).values(),
    ),
    obligations: obligationResult.obligations,
    competitions: Array.from(competitionById.values()),
    matches: [...snapshot.matches.filter((m) => !playedIds.has(m.id)), ...completedMatches],
    canRegister,
  })
  for (const { player, seller, buyer, offer } of clauses.resales) {
    currentPlayersById.set(player.id, player)
    currentClubsById.set(seller.id, seller)
    currentClubsById.set(buyer.id, buyer)
    transferOffersToPut.push(offer)
  }
  inboxMessages.push(...clauses.messages)

  // 13. Weekly Dilemma (press conference or locker room)
  const squadPlayers = Array.from(currentPlayersById.values()).filter(
    (p) => p.clubId === snapshot.playerClubId,
  )
  const dilemma = generateWeeklyDilemma(
    snapshot.saveId,
    snapshot.playerClubId,
    nextDate,
    squadPlayers,
    getPressContext({
      clubId: snapshot.playerClubId,
      matches: snapshot.matches,
      competitions: Array.from(competitionById.values()),
      clubs: snapshot.clubs,
      squad: squadPlayers,
      date: nextDate,
      hasOffers: transferOffersToPut.some(
        (o) => o.toClubId === snapshot.playerClubId && o.status === 'pending',
      ),
      recentTopics: snapshot.recentPressTopics ?? [],
    }),
  )
  if (dilemma) {
    inboxMessages.push(dilemma)
  }

  return {
    nextDate,
    completedMatches,
    newMatches,
    ...(liveMatch ? { liveMatch } : {}),
    ...(userMatch ? { userMatchId: userMatch.id } : {}),
    updatedPlayers: Array.from(currentPlayersById.values()),
    updatedClubs: Array.from(currentClubsById.values()),
    updatedCompetitions: Array.from(competitionById.values()),
    transferOffersToPut: [...transferOffersToPut, ...loanPurchases.map(({ offer }) => offer)],
    transferObligationsToPut: [
      ...obligationResult.obligations,
      ...loanPurchases.flatMap(({ obligations }) => obligations),
      ...clauses.obligations,
    ],
    transfersToPut: [
      ...loanPurchases.map(({ record }) => record),
      ...loanResult.records,
      ...contracts.records,
      ...signings.records,
      ...market.deals.map(({ record }) => record),
      ...clauses.resales.map(({ record }) => record),
    ],
    inboxMessages,
    leavingStaffIds: staffContracts.leavingIds,
  }
}
