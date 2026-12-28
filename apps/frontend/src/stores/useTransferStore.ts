import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type Dexie from 'dexie'
import type { Table } from 'dexie'
import type {
  Club,
  Competition,
  InboxMessage,
  LocalizedText,
  Player,
  PlayerListing,
  TransferBanStatus,
  TransferBonuses,
  TransferInstallment,
  TransferObligation,
  TransferOffer,
  TransferRecord,
  TransferWatchlistEntry,
} from '@eleven/shared-types'
import {
  addCareerMonths,
  buildObligationFromTransfer,
  buildSellOnObligation,
  buyerAcceptsCounter,
  checkScheduleBudget,
  compareCareerDates,
  createDefaultPaymentSchedule,
  evaluateContractRenewal,
  evaluateFreeAgentOffer,
  evaluateLoanOffer,
  evaluatePlayerInterest,
  evaluateTransferOffer,
  getClubTransferBan,
  goalsBeforeTransfer,
  isFreeAgent,
  joinClub,
  localized,
  LocalizedError,
  payObligationInstallment,
  processExpiredLoans,
  renegotiateTransferObligation,
  rescaleSchedule,
  transferWindowOfClubs,
  validatePaymentSchedule,
  type ContractRenewalResult,
} from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import { useSaveStore } from './useSaveStore'

type TransferDatabase = Dexie & {
  clubs: Table<Club, string>
  competitions: Table<Competition, string>
  players: Table<Player, string>
  transfer_offers: Table<TransferOffer, string>
  transfers: Table<TransferRecord, string>
  transfer_watchlist: Table<TransferWatchlistEntry, string>
  transfer_obligations: Table<TransferObligation, string>
  inbox_messages?: Table<InboxMessage, string>
}

export interface CounterOfferPayload {
  fee: number
  downpayment?: number
  schedule?: TransferInstallment[]
  bonuses?: TransferBonuses
  sellOnClause?: number
  responseScheduledDate?: string
}

function getDb(): TransferDatabase {
  const { activeDb } = useActiveDb()
  if (!activeDb.value) throw new Error('No active career database')
  return activeDb.value as TransferDatabase
}

function assertWithinBudget(
  buyer: Club,
  obligations: TransferObligation[],
  schedule: TransferInstallment[],
): void {
  const exceeded = checkScheduleBudget(buyer, obligations, schedule).find((year) => !year.fits)
  if (!exceeded) return
  throw new LocalizedError(
    localized('errors.transferBudget', {
      club: buyer.name,
      year: String(exceeded.year),
      available: { money: exceeded.available },
      required: { money: exceeded.required },
    }),
  )
}

function banError(ban: TransferBanStatus): LocalizedError {
  return new LocalizedError(
    localized(ban.jurisdiction === 'fifa' ? 'errors.transferBanFifa' : 'errors.transferBanFederation'),
    `Transfer registration blocked: club has an active transfer ban (${ban.jurisdiction})`,
  )
}

/** A club registers players of other clubs only in its window, and the managed one with money. */
async function assertCanSign(
  db: TransferDatabase,
  buyer: Club,
  date: string,
  fromClub = true,
): Promise<void> {
  const isManaged = buyer.id === useSaveStore().currentSave?.playerClubId
  if (isManaged && buyer.finances.balance < 0) {
    throw new LocalizedError(localized('errors.signingsInDebt'))
  }
  if (!fromClub) return
  const window = transferWindowOfClubs(await db.competitions.toArray(), date)(buyer)
  if (!window.isOpen) {
    throw new LocalizedError(
      localized('errors.windowClosed', { club: buyer.name, date: { date: window.changesOn } }),
    )
  }
}

/** Replaces the club's answer, including one saved in the format of older saves. */
function withResponse(offer: TransferOffer, responseText?: LocalizedText): TransferOffer {
  const updated = { ...offer }
  delete updated.responseReason
  delete updated.responseText
  return responseText ? { ...updated, responseText } : updated
}

function withoutListing(player: Player): Player {
  const unlisted = { ...player }
  delete unlisted.listedFor
  return unlisted
}

/** The club that borrowed a player cannot dispose of him. */
async function isBorrowed(db: TransferDatabase, player: Player): Promise<boolean> {
  const now = useSaveStore().currentSave?.currentDate
  const loans = await db.transfer_offers
    .where('status')
    .equals('accepted')
    .filter(
      ({ loan, playerId }) =>
        playerId === player.id &&
        loan?.toClubId === player.clubId &&
        (!now || compareCareerDates(loan!.endDate, now) > 0),
    )
    .count()
  return loans > 0 || Boolean(player.loan && player.loan.loanedFromClubId !== player.clubId)
}

async function completeTransfer(
  db: TransferDatabase,
  offer: TransferOffer,
): Promise<{ offer: TransferOffer; obligations: TransferObligation[] }> {
  return db.transaction(
    'rw',
    [db.clubs, db.players, db.transfer_offers, db.transfers, db.transfer_obligations],
    async () => {
      const [player, seller, buyer, buyerObligations, playerOffers] = await Promise.all([
        db.players.get(offer.playerId),
        db.clubs.get(offer.toClubId),
        db.clubs.get(offer.fromClubId),
        db.transfer_obligations.where('debtorClubId').equals(offer.fromClubId).toArray(),
        db.transfer_offers.filter(({ playerId }) => playerId === offer.playerId).toArray(),
      ])
      if (!player || !seller || !buyer || player.clubId !== seller.id) {
        throw new LocalizedError(localized('errors.partiesUnavailable'))
      }

      const ban = getClubTransferBan(buyerObligations, buyer.id)
      if (ban.active) {
        throw banError(ban)
      }

      if (offer.type === 'permanent' && (!Number.isFinite(offer.fee) || offer.fee <= 0)) {
        throw new LocalizedError(localized('errors.feeRequired'))
      }
      if (offer.type === 'loan' && (!Number.isFinite(offer.fee) || offer.fee < 0)) {
        throw new LocalizedError(localized('errors.loanFeeNegative'))
      }

      let schedule = offer.paymentSchedule
      const obligations: TransferObligation[] = []
      if (offer.fee > 0) {
        schedule =
          offer.paymentSchedule && offer.paymentSchedule.length > 0
            ? offer.paymentSchedule
            : createDefaultPaymentSchedule(offer.fee, offer.date, `inst_${offer.id}`)
        const validation = validatePaymentSchedule(schedule, offer.fee)
        if (!validation.valid) {
          throw new LocalizedError(validation.reason ?? localized('errors.invalidOffer'))
        }
        assertWithinBudget(buyer, buyerObligations, schedule)
      }

      const date = offer.date
      const updatedOffer: TransferOffer = {
        ...withResponse(offer),
        ...(schedule ? { paymentSchedule: schedule } : {}),
        ...(offer.type === 'permanent' ? { goalsBeforeTransfer: goalsBeforeTransfer(player) } : {}),
        status: 'accepted',
      }
      const record: TransferRecord = {
        id: `transfer_${offer.id}`,
        playerId: player.id,
        fromClubId: seller.id,
        toClubId: buyer.id,
        type: offer.type,
        fee: offer.fee,
        date,
      }

      const updatedSeller: Club = {
        ...seller,
        playerIds: seller.playerIds.filter((id) => id !== player.id),
      }
      const updatedBuyer: Club = {
        ...buyer,
        playerIds: [...new Set([...buyer.playerIds, player.id])],
      }

      const writes: Promise<unknown>[] = [
        db.players.put({
          ...withoutListing(player),
          clubId: buyer.id,
          ...(offer.type === 'permanent'
            ? {
                salary: offer.salary,
                contractUntil: addCareerMonths(date, offer.contractYears * 12),
              }
            : {}),
        }),
        db.clubs.bulkPut([updatedSeller, updatedBuyer]),
        db.transfer_offers.put(updatedOffer),
        db.transfers.put(record),
      ]

      if (offer.fee > 0) {
        obligations.push(buildObligationFromTransfer(updatedOffer, record.id, date))
        // The club that sold him to the seller may be due part of the profit
        const sellOn =
          offer.type === 'permanent' && schedule
            ? buildSellOnObligation(playerOffers, player, { fee: offer.fee, schedule, date })
            : undefined
        if (sellOn) obligations.push(sellOn)
        writes.push(db.transfer_obligations.bulkPut(obligations))
      }

      await Promise.all(writes)
      return { offer: updatedOffer, obligations }
    },
  )
}

export const useTransferStore = defineStore('transfer', () => {
  const offers = ref<TransferOffer[]>([])
  const history = ref<TransferRecord[]>([])
  /** Deals of every club, which the history can show by league. */
  const worldHistory = shallowRef<TransferRecord[]>([])
  const watchlist = ref<TransferWatchlistEntry[]>([])
  const obligations = ref<TransferObligation[]>([])
  const isLoading = ref(false)
  const loadedClubId = ref<string | null>(null)

  const transferBan = computed<TransferBanStatus>(() =>
    loadedClubId.value ? getClubTransferBan(obligations.value, loadedClubId.value) : { active: false },
  )

  const watchlistedPlayerIds = computed(() => new Set(watchlist.value.map((entry) => entry.playerId)))

  async function loadObligations(clubId: string): Promise<void> {
    const all = await getDb().transfer_obligations.toArray()
    obligations.value = all.filter(
      (obl) => obl.debtorClubId === clubId || obl.creditorClubId === clubId,
    )
  }

  /** Lists new debts, except the ones between other clubs. */
  function showObligations(created: TransferObligation[]): void {
    const ids = new Set(created.map(({ id }) => id))
    const clubId = loadedClubId.value
    obligations.value = [
      ...created.filter(
        (item) => !clubId || item.debtorClubId === clubId || item.creditorClubId === clubId,
      ),
      ...obligations.value.filter(({ id }) => !ids.has(id)),
    ]
  }

  async function loadTransferData(clubId: string): Promise<void> {
    isLoading.value = true
    try {
      const db = getDb()
      loadedClubId.value = clubId
      const [allOffers, allHistory, clubWatchlist, allObligations] = await Promise.all([
        db.transfer_offers.toArray(),
        db.transfers.toArray(),
        db.transfer_watchlist.where('clubId').equals(clubId).toArray(),
        db.transfer_obligations.toArray(),
      ])
      offers.value = allOffers.filter(
        (offer) => offer.fromClubId === clubId || offer.toClubId === clubId,
      )
      worldHistory.value = allHistory
      history.value = allHistory.filter(
        (record) => record.fromClubId === clubId || record.toClubId === clubId,
      )
      watchlist.value = clubWatchlist.sort((a, b) => b.addedAt.localeCompare(a.addedAt))
      obligations.value = allObligations.filter(
        (obl) => obl.debtorClubId === clubId || obl.creditorClubId === clubId,
      )
    } finally {
      isLoading.value = false
    }
  }

  function isWatchlisted(playerId: string): boolean {
    return watchlistedPlayerIds.value.has(playerId)
  }

  async function addToWatchlist(clubId: string, playerId: string, addedAt: string): Promise<void> {
    const db = getDb()
    const existing = await db.transfer_watchlist
      .where('[clubId+playerId]')
      .equals([clubId, playerId])
      .first()
    if (existing) return
    const entry: TransferWatchlistEntry = {
      id: `watch_${clubId}_${playerId}`,
      clubId,
      playerId,
      addedAt,
    }
    await db.transfer_watchlist.put(entry)
    watchlist.value = [entry, ...watchlist.value.filter((item) => item.id !== entry.id)]
  }

  async function removeFromWatchlist(clubId: string, playerId: string): Promise<void> {
    const db = getDb()
    await db.transfer_watchlist.where('[clubId+playerId]').equals([clubId, playerId]).delete()
    watchlist.value = watchlist.value.filter(
      (item) => !(item.clubId === clubId && item.playerId === playerId),
    )
  }

  async function toggleWatchlist(
    clubId: string,
    playerId: string,
    addedAt: string,
  ): Promise<boolean> {
    if (isWatchlisted(playerId)) {
      await removeFromWatchlist(clubId, playerId)
      return false
    }
    await addToWatchlist(clubId, playerId, addedAt)
    return true
  }

  /** Signs a player without a club: there is no fee, only the terms with the player. */
  async function signFreeAgent(offer: TransferOffer): Promise<void> {
    const db = getDb()
    const signed: TransferOffer = { ...withResponse(offer), fee: 0, status: 'accepted' }
    const club = await db.clubs.get(offer.fromClubId)
    if (club) await assertCanSign(db, club, offer.date, false)
    await db.transaction(
      'rw',
      [db.clubs, db.players, db.transfer_offers, db.transfers, db.transfer_obligations],
      async () => {
        const [player, buyer, buyerObligations] = await Promise.all([
          db.players.get(offer.playerId),
          db.clubs.get(offer.fromClubId),
          db.transfer_obligations.where('debtorClubId').equals(offer.fromClubId).toArray(),
        ])
        if (!player || !buyer || !isFreeAgent(player)) {
          throw new LocalizedError(localized('errors.partiesUnavailable'))
        }
        const ban = getClubTransferBan(buyerObligations, buyer.id)
        if (ban.active) throw banError(ban)
        const terms = evaluateFreeAgentOffer(
          player,
          buyer,
          offer.salary,
          offer.contractYears,
          offer.date,
        )
        if (!terms.accepted || !terms.newContractUntil) {
          throw new LocalizedError(terms.reason ?? localized('transfers.reasons.notInterested'))
        }
        await Promise.all([
          db.players.put(joinClub(player, buyer.id, offer.salary, terms.newContractUntil)),
          db.clubs.put({ ...buyer, playerIds: [...new Set([...buyer.playerIds, player.id])] }),
          db.transfer_offers.put(signed),
          db.transfers.put({
            id: `transfer_${offer.id}`,
            playerId: player.id,
            fromClubId: '',
            toClubId: buyer.id,
            type: 'permanent',
            fee: 0,
            date: offer.date,
          }),
        ])
      },
    )
    offers.value = [signed, ...offers.value.filter((item) => item.id !== signed.id)]
    await refreshHistory()
  }

  async function sendOffer(offer: TransferOffer): Promise<void> {
    if (!offer.toClubId) return signFreeAgent(offer)
    const db = getDb()
    const [player, buyer, seller, buyerObligations] = await Promise.all([
      db.players.get(offer.playerId),
      db.clubs.get(offer.fromClubId),
      db.clubs.get(offer.toClubId),
      db.transfer_obligations.where('debtorClubId').equals(offer.fromClubId).toArray(),
    ])
    if (
      !player ||
      !buyer ||
      !seller ||
      player.clubId !== seller.id ||
      !Number.isFinite(offer.fee) ||
      (offer.type === 'permanent' && offer.fee <= 0) ||
      (offer.type === 'loan' && (offer.fee < 0 || !offer.loan)) ||
      !Number.isFinite(offer.salary) ||
      offer.salary < 0
    ) {
      throw new LocalizedError(localized('errors.invalidOffer'))
    }

    const ban = getClubTransferBan(buyerObligations, buyer.id)
    if (ban.active) {
      throw banError(ban)
    }
    await assertCanSign(db, buyer, offer.date)

    let schedule = offer.paymentSchedule
    if (offer.fee > 0) {
      schedule =
        offer.paymentSchedule && offer.paymentSchedule.length > 0
          ? offer.paymentSchedule
          : createDefaultPaymentSchedule(offer.fee, offer.date, `inst_${offer.id}`)
      const validation = validatePaymentSchedule(schedule, offer.fee, offer.date)
      if (!validation.valid) {
        throw new LocalizedError(validation.reason ?? localized('errors.invalidOffer'))
      }
      assertWithinBudget(buyer, buyerObligations, schedule)
    }

    const normalizedOffer: TransferOffer = {
      ...offer,
      ...(schedule ? { paymentSchedule: schedule } : {}),
    }

    if (normalizedOffer.responseScheduledDate) {
      await db.transfer_offers.put(normalizedOffer)
      offers.value = [normalizedOffer, ...offers.value.filter((item) => item.id !== normalizedOffer.id)]
      return
    }

    const response =
      normalizedOffer.type === 'loan'
        ? evaluateLoanOffer(normalizedOffer, player, seller)
        : evaluateTransferOffer(normalizedOffer, player, seller, buyer)
    let updatedOffer: TransferOffer

    if (response.decision === 'accepted') {
      const interest =
        normalizedOffer.type === 'loan'
          ? { interested: true }
          : evaluatePlayerInterest(player, buyer, normalizedOffer.salary)
      if (!interest.interested) {
        updatedOffer = {
          ...withResponse(
            normalizedOffer,
            interest.reason ?? localized('transfers.reasons.notInterested'),
          ),
          status: 'rejected',
        }
        await db.transfer_offers.put(updatedOffer)
      } else {
        const completed = await completeTransfer(db, normalizedOffer)
        updatedOffer = completed.offer
        showObligations(completed.obligations)
      }
    } else {
      const fee = response.counterOffer?.fee ?? normalizedOffer.fee
      updatedOffer = {
        ...withResponse(normalizedOffer, response.reason),
        status: response.decision,
        fee,
        ...(schedule && fee > 0 ? { paymentSchedule: rescaleSchedule(schedule, fee) } : {}),
      }
      await db.transfer_offers.put(updatedOffer)
    }

    offers.value = [updatedOffer, ...offers.value.filter((item) => item.id !== normalizedOffer.id)]
    if (updatedOffer.status === 'accepted') await refreshHistory()
  }

  async function acceptOffer(id: string): Promise<void> {
    const db = getDb()
    const offer = await db.transfer_offers.get(id)
    if (!offer || (offer.status !== 'pending' && offer.status !== 'countered')) {
      throw new LocalizedError(localized('errors.offerUnavailable'))
    }
    // The terms are the ones the manager asked for, and the buyer has not agreed to them yet
    if (offer.status === 'countered' && offer.responseScheduledDate) {
      throw new LocalizedError(localized('errors.counterUnanswered'))
    }
    const [player, buyer, buyerObligations] = await Promise.all([
      db.players.get(offer.playerId),
      db.clubs.get(offer.fromClubId),
      db.transfer_obligations.where('debtorClubId').equals(offer.fromClubId).toArray(),
    ])
    if (!player || !buyer || player.clubId !== offer.toClubId) {
      throw new LocalizedError(localized('errors.partiesUnavailable'))
    }

    const ban = getClubTransferBan(buyerObligations, buyer.id)
    if (ban.active) {
      throw banError(ban)
    }
    await assertCanSign(db, buyer, useSaveStore().currentSave?.currentDate ?? offer.date)

    if (offer.type !== 'loan') {
      const interest = evaluatePlayerInterest(player, buyer, offer.salary)
      if (!interest.interested) {
        const rejected = {
          ...withResponse(offer, interest.reason ?? localized('transfers.reasons.notInterested')),
          status: 'rejected' as const,
        }
        await db.transfer_offers.put(rejected)
        offers.value = offers.value.map((item) => (item.id === id ? rejected : item))
        return
      }
    }

    const completed = await completeTransfer(db, offer)
    offers.value = offers.value.map((item) => (item.id === id ? completed.offer : item))
    showObligations(completed.obligations)
    await refreshHistory()
  }

  async function counterOffer(id: string, counterData: number | CounterOfferPayload): Promise<void> {
    const db = getDb()
    const offer = await db.transfer_offers.get(id)
    if (!offer || (offer.status !== 'pending' && offer.status !== 'countered')) {
      throw new LocalizedError(localized('errors.offerUnavailable'))
    }
    const [player, buyer, buyerObligations] = await Promise.all([
      db.players.get(offer.playerId),
      db.clubs.get(offer.fromClubId),
      db.transfer_obligations.where('debtorClubId').equals(offer.fromClubId).toArray(),
    ])
    if (!player || !buyer) throw new LocalizedError(localized('errors.partiesUnavailable'))

    const counterFee = typeof counterData === 'number' ? counterData : counterData.fee
    const downpayment = typeof counterData === 'object' ? counterData.downpayment : undefined
    const schedule = typeof counterData === 'object' ? counterData.schedule : undefined
    const bonuses = typeof counterData === 'object' ? counterData.bonuses : undefined
    const sellOnClause = typeof counterData === 'object' ? counterData.sellOnClause : undefined
    const responseScheduledDate =
      typeof counterData === 'object' && counterData.responseScheduledDate
        ? counterData.responseScheduledDate
        : undefined

    // The previous schedule adds up to the previous fee
    const baseOffer: TransferOffer = {
      ...withResponse(offer),
      originalTerms: offer.originalTerms ?? {
        fee: offer.fee,
        ...(offer.paymentSchedule ? { paymentSchedule: offer.paymentSchedule } : {}),
      },
    }
    delete baseOffer.paymentSchedule
    const countered: TransferOffer = {
      ...baseOffer,
      fee: counterFee,
      ...(downpayment !== undefined ? { downpayment } : {}),
      ...(schedule && schedule.length > 0 ? { paymentSchedule: schedule } : {}),
      ...(bonuses ? { bonuses } : {}),
      ...(sellOnClause !== undefined ? { sellOnClause } : {}),
    }

    if (responseScheduledDate) {
      const updated: TransferOffer = {
        ...countered,
        status: 'countered',
        responseScheduledDate,
        responseText: localized('transfers.reasons.counterSent'),
      }
      await db.transfer_offers.put(updated)
      offers.value = offers.value.map((item) => (item.id === id ? updated : item))
      return
    }

    if (!buyerAcceptsCounter(buyer, buyerObligations, countered, player)) {
      const rejected = {
        ...withResponse(offer, localized('transfers.reasons.counterTooHigh')),
        status: 'rejected' as const,
      }
      await db.transfer_offers.put(rejected)
      offers.value = offers.value.map((item) => (item.id === id ? rejected : item))
      return
    }

    const updated = {
      ...countered,
      status: 'pending' as const,
      responseText: localized('transfers.reasons.counterInPrinciple'),
    }
    await db.transfer_offers.put(updated)
    offers.value = offers.value.map((item) => (item.id === id ? updated : item))
  }

  async function rejectOffer(id: string): Promise<void> {
    const db = getDb()
    const offer = await db.transfer_offers.get(id)
    if (!offer || (offer.status !== 'pending' && offer.status !== 'countered')) {
      throw new LocalizedError(localized('errors.offerUnavailable'))
    }
    const rejected = { ...offer, status: 'rejected' as const }
    await db.transfer_offers.put(rejected)
    offers.value = offers.value.map((item) => (item.id === id ? rejected : item))
  }

  async function payInstallment(
    obligationId: string,
    installmentId: string,
    paymentDate: string,
  ): Promise<void> {
    const db = getDb()
    const updatedObligation = await db.transaction(
      'rw',
      [db.clubs, db.players, db.transfer_obligations],
      async () => {
        const obligation = await db.transfer_obligations.get(obligationId)
        if (!obligation) throw new Error('Transfer obligation was not found')
        const [debtor, creditor, player] = await Promise.all([
          db.clubs.get(obligation.debtorClubId),
          db.clubs.get(obligation.creditorClubId),
          db.players.get(obligation.playerId),
        ])
        if (!debtor || !creditor) {
          throw new LocalizedError(localized('errors.partiesUnavailable'))
        }
        const paid = payObligationInstallment(
          obligation,
          installmentId,
          debtor,
          creditor,
          paymentDate,
          player?.name,
        )
        await Promise.all([
          db.transfer_obligations.put(paid.obligation),
          db.clubs.bulkPut([paid.debtorClub, paid.creditorClub]),
        ])
        return paid.obligation
      },
    )
    obligations.value = obligations.value.map((item) =>
      item.id === obligationId ? updatedObligation : item,
    )
  }

  async function renegotiateDebt(
    obligationId: string,
    newSchedule: TransferInstallment[],
    date: string,
  ): Promise<void> {
    const db = getDb()
    const updatedObligation = await db.transaction('rw', db.transfer_obligations, async () => {
      const obligation = await db.transfer_obligations.get(obligationId)
      if (!obligation) throw new Error('Transfer obligation was not found')
      const next = renegotiateTransferObligation(obligation, newSchedule, date, 'user')
      await db.transfer_obligations.put(next)
      return next
    })
    obligations.value = obligations.value.map((item) =>
      item.id === obligationId ? updatedObligation : item,
    )
  }

  async function refreshHistory(): Promise<void> {
    const records = await getDb().transfers.toArray()
    worldHistory.value = records
    history.value = loadedClubId.value
      ? records.filter(
          (record) =>
            record.fromClubId === loadedClubId.value || record.toClubId === loadedClubId.value,
        )
      : records
  }

  async function renewContract(
    playerId: string,
    offeredSalary: number,
    contractYears: number,
    currentDate: string,
  ): Promise<ContractRenewalResult> {
    const db = getDb()
    const player = await db.players.get(playerId)
    if (!player || !player.clubId) {
      throw new Error('Player or club was not found')
    }
    const club = await db.clubs.get(player.clubId)
    if (!club) {
      throw new Error('Club was not found')
    }

    const evaluation = evaluateContractRenewal(
      player,
      club,
      offeredSalary,
      contractYears,
      currentDate,
    )
    if (evaluation.accepted && evaluation.newContractUntil) {
      await db.players.put({
        ...player,
        salary: Math.round(offeredSalary),
        contractUntil: evaluation.newContractUntil,
      })
    }
    return evaluation
  }

  async function releaseClubPlayer(playerId: string): Promise<void> {
    const db = getDb()
    await db.transaction('rw', [db.players, db.clubs, db.transfer_offers], async () => {
      const player = await db.players.get(playerId)
      if (!player || !player.clubId) {
        throw new Error('Player is not contracted to a club')
      }
      // Otherwise the borrower could release and sign for free the player of another club
      if (await isBorrowed(db, player)) {
        throw new LocalizedError(localized('errors.releaseOnLoan'))
      }
      const club = await db.clubs.get(player.clubId)
      if (!club) {
        throw new Error('Club was not found')
      }
      const updatedPlayer: Player = { ...withoutListing(player), clubId: null }
      const updatedClub: Club = {
        ...club,
        playerIds: club.playerIds.filter((id) => id !== playerId),
      }
      await Promise.all([db.players.put(updatedPlayer), db.clubs.put(updatedClub)])
    })
  }

  /** Puts the player on the market, or takes him off it with an empty list. */
  async function setPlayerListing(playerId: string, listedFor: PlayerListing[]): Promise<Player> {
    const db = getDb()
    return db.transaction('rw', [db.players, db.transfer_offers], async () => {
      const player = await db.players.get(playerId)
      if (!player?.clubId) throw new LocalizedError(localized('errors.partiesUnavailable'))
      if (listedFor.length > 0 && (await isBorrowed(db, player))) {
        throw new LocalizedError(localized('errors.listOnLoan'))
      }
      const updated = withoutListing(player)
      if (listedFor.length > 0) updated.listedFor = [...listedFor]
      await db.players.put(updated)
      return updated
    })
  }

  async function processDueLoanReturns(currentDate: string): Promise<string[]> {
    const db = getDb()
    const acceptedOffers = await db.transfer_offers.where('status').equals('accepted').toArray()
    const activeLoans = acceptedOffers
      .filter((offer) => offer.type === 'loan' && offer.loan)
      .map((offer) => offer.loan!)
    if (activeLoans.length === 0) return []

    const [players, clubs] = await Promise.all([db.players.toArray(), db.clubs.toArray()])
    const result = processExpiredLoans(activeLoans, players, clubs, currentDate)
    if (result.returnedLoanIds.length === 0) return []

    await db.transaction('rw', [db.players, db.clubs, db.transfers], async () => {
      await Promise.all([
        db.players.bulkPut(result.players),
        db.clubs.bulkPut(result.clubs),
        db.transfers.bulkPut(result.records),
      ])
    })
    await refreshHistory()
    return result.returnedLoanIds
  }

  return {
    offers,
    history,
    worldHistory,
    watchlist,
    obligations,
    transferBan,
    isLoading,
    loadTransferData,
    loadObligations,
    isWatchlisted,
    addToWatchlist,
    removeFromWatchlist,
    toggleWatchlist,
    sendOffer,
    acceptOffer,
    counterOffer,
    rejectOffer,
    payInstallment,
    renegotiateDebt,
    renewContract,
    releaseClubPlayer,
    setPlayerListing,
    processDueLoanReturns,
  }
})
