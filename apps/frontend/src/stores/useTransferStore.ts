import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type Dexie from 'dexie'
import type { Table } from 'dexie'
import type {
  Club,
  Competition,
  InboxMessage,
  LocalizedText,
  LoanPurchase,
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
  addCareerDays,
  buildObligationFromTransfer,
  buildSellOnObligation,
  buyBorrowedPlayer,
  buyerAcceptsCounter,
  canDiscussLoan,
  canSignPreContract,
  checkScheduleBudget,
  contractEndOf,
  createDefaultPaymentSchedule,
  earlyReturnBlock,
  evaluateContractRenewal,
  evaluateFreeAgentOffer,
  evaluateLoanOffer,
  evaluatePlayerInterest,
  evaluatePreContract,
  evaluateTransferOffer,
  getClubTransferBan,
  goalsBeforeTransfer,
  isBorrowed,
  isContractLengthValid,
  isFreeAgent,
  joinClub,
  loanOfDeal,
  loansInProgress,
  loanTalksOpenOn,
  localized,
  MAX_CONTRACT_MONTHS,
  MIN_CONTRACT_MONTHS,
  LocalizedError,
  obligationSchedule,
  ownerIdOf,
  paysReleaseClause,
  payObligationInstallment,
  processExpiredLoans,
  renegotiateTransferObligation,
  rescaleSchedule,
  returnBorrowedPlayer,
  transferWindowOfClubs,
  toCareerDateKey,
  validatePaymentSchedule,
  withoutContractTerms,
  type BudgetOutlook,
  type ContractRenewalResult,
} from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import { readBudgetOutlook } from '@/services/budget-outlook'
import type { SaveDatabase } from '@/db/saveDatabase'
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
  /** What changes in the terms of a loan. */
  loan?: { salaryShare: number; purchase?: LoanPurchase }
}

/** What the manager settles with the player, after his club or without it. */
export interface PlayerTerms {
  salary: number
  contractUntil: string
  releaseClause?: number
  squadRole?: string
}

/** The seller waits this long for the manager to agree with the player. */
const DAYS_TO_SIGN_PLAYER = 14

function getDb(): TransferDatabase {
  const { activeDb } = useActiveDb()
  if (!activeDb.value) throw new Error('No active career database')
  return activeDb.value as TransferDatabase
}

/** Only the managed club has a different budget in each of the next seasons. */
async function outlookOf(db: TransferDatabase, clubId: string): Promise<BudgetOutlook | undefined> {
  const save = useSaveStore().currentSave
  if (!save || save.playerClubId !== clubId) return undefined
  return readBudgetOutlook(db as SaveDatabase, clubId, save.currentDate)
}

function assertWithinBudget(
  buyer: Club,
  obligations: TransferObligation[],
  schedule: TransferInstallment[],
  outlook?: BudgetOutlook,
): void {
  const exceeded = checkScheduleBudget(buyer, obligations, schedule, outlook).find(
    (year) => !year.fits,
  )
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

/** Only the owner of a player may sell or lend him and, while he is away, only to who has him. */
function assertNegotiable(player: Player, sellerId: string, buyerId: string, date: string): void {
  if (player.preContract) throw new LocalizedError(localized('errors.preContractSigned'))
  const { loan } = player
  if (!loan || !isBorrowed(player)) return
  if (loan.loanedFromClubId !== sellerId) throw new LocalizedError(localized('errors.sellOnLoan'))
  if (canDiscussLoan(player, buyerId, date)) return
  if (player.clubId !== buyerId) {
    throw new LocalizedError(
      localized('errors.playerOnLoan', { date: { date: loan.loanUntil } }),
    )
  }
  throw new LocalizedError(
    loan.purchase?.type === 'obligation'
      ? localized('errors.loanAlreadySold')
      : localized('errors.loanTalksClosed', { date: { date: loanTalksOpenOn(loan) } }),
  )
}

/** Who receives the release clause cannot refuse the sale. */
function assertMayRefuse(offer: TransferOffer, player: Player | undefined): void {
  if (player && ownerIdOf(player) === offer.toClubId && paysReleaseClause(offer, player)) {
    throw new LocalizedError(localized('errors.releaseClausePaid'))
  }
}

/** The price that a loan makes the buyer pay at its end, in the budget of that year. */
function purchaseSchedule({ id, loan }: TransferOffer): TransferInstallment[] {
  return loan?.purchase?.type === 'obligation'
    ? obligationSchedule(loan.purchase, loan.endDate, `${id}_purchase`)
    : []
}

function withoutListing(player: Player): Player {
  const unlisted = { ...player }
  delete unlisted.listedFor
  return unlisted
}

async function completeTransfer(
  db: TransferDatabase,
  offer: TransferOffer,
): Promise<{ offer: TransferOffer; obligations: TransferObligation[] }> {
  const outlook = await outlookOf(db, offer.fromClubId)
  const today = useSaveStore().currentSave?.currentDate ?? offer.date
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
      if (!player || !seller || !buyer || ![player.clubId, ownerIdOf(player)].includes(seller.id)) {
        throw new LocalizedError(localized('errors.partiesUnavailable'))
      }
      assertNegotiable(player, seller.id, buyer.id, today)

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
        assertWithinBudget(buyer, buyerObligations, schedule, outlook)
      }

      const laterPrice = purchaseSchedule(offer)
      if (laterPrice.length > 0) assertWithinBudget(buyer, buyerObligations, laterPrice, outlook)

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

      const isSale = offer.type === 'permanent'
      const unbound = isSale ? withoutContractTerms(player) : withoutListing(player)
      delete unbound.loan
      const writes: Promise<unknown>[] = [
        db.players.put({
          ...unbound,
          clubId: buyer.id,
          ...(offer.type === 'permanent'
            ? {
                salary: offer.salary,
                contractUntil: contractEndOf(offer),
                ...(offer.releaseClause ? { releaseClause: offer.releaseClause } : {}),
              }
            : { loan: loanOfDeal(offer.loan!, player) }),
        }),
        db.clubs.bulkPut([updatedSeller, updatedBuyer]),
        db.transfer_offers.put(updatedOffer),
        db.transfers.put(record),
      ]

      if (offer.fee > 0) {
        obligations.push(buildObligationFromTransfer(updatedOffer, record.id, date))
      }
      if (laterPrice.length > 0) {
        const fee = laterPrice[0]!.amount
        obligations.push(
          buildObligationFromTransfer(
            { ...updatedOffer, fee, paymentSchedule: laterPrice },
            `${record.id}_purchase`,
            date,
          ),
        )
      }
      // The club that sold him to the seller may be due part of the profit
      const sale =
        offer.type === 'permanent'
          ? { fee: offer.fee, schedule: schedule ?? [] }
          : { fee: laterPrice[0]?.amount ?? 0, schedule: laterPrice }
      const sellOn = buildSellOnObligation(
        playerOffers,
        { id: player.id, clubId: seller.id },
        { ...sale, date },
      )
      if (sellOn) obligations.push(sellOn)
      if (obligations.length > 0) writes.push(db.transfer_obligations.bulkPut(obligations))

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
  const outlook = shallowRef<BudgetOutlook>()
  const isLoading = ref(false)
  const loadedClubId = ref<string | null>(null)

  const transferBan = computed<TransferBanStatus>(() =>
    loadedClubId.value ? getClubTransferBan(obligations.value, loadedClubId.value) : { active: false },
  )

  const watchlistedPlayerIds = computed(() => new Set(watchlist.value.map((entry) => entry.playerId)))

  async function loadObligations(clubId: string): Promise<void> {
    const db = getDb()
    await Promise.all([
      db.transfer_obligations.toArray().then((all) => {
        obligations.value = all.filter(
          (obl) => obl.debtorClubId === clubId || obl.creditorClubId === clubId,
        )
      }),
      outlookOf(db, clubId).then((expected) => (outlook.value = expected)),
    ])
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
      const isParty = (row: { fromClubId: string; toClubId: string }) =>
        row.fromClubId === clubId || row.toClubId === clubId
      // Each one is shown as soon as it is read: an answer given while the others were still being
      // read would be undone by the older list
      await Promise.all([
        db.transfer_offers.toArray().then((all) => (offers.value = all.filter(isParty))),
        db.transfers.toArray().then((all) => {
          worldHistory.value = all
          history.value = all.filter(isParty)
        }),
        db.transfer_watchlist
          .where('clubId')
          .equals(clubId)
          .toArray()
          .then((all) => {
            watchlist.value = all.sort((a, b) => b.addedAt.localeCompare(a.addedAt))
          }),
        loadObligations(clubId),
      ])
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
  async function signFreeAgent(offer: TransferOffer): Promise<TransferOffer> {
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
          contractEndOf(offer),
          offer.date,
          offer.releaseClause,
        )
        if (!terms.accepted || !terms.newContractUntil) {
          throw new LocalizedError(terms.reason ?? localized('transfers.reasons.notInterested'))
        }
        await Promise.all([
          db.players.put(
            joinClub(
              player,
              buyer.id,
              offer.salary,
              terms.newContractUntil,
              offer.releaseClause,
            ),
          ),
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
    showOffer(signed)
    await refreshHistory()
    return signed
  }

  /** Agrees with a player whose contract is ending: he comes for free when it does. */
  async function signPreContract(offer: TransferOffer): Promise<TransferOffer> {
    const db = getDb()
    const signed: TransferOffer = { ...withResponse(offer), fee: 0, status: 'accepted' }
    const club = await db.clubs.get(offer.fromClubId)
    if (club) await assertCanSign(db, club, offer.date, false)
    await db.transaction(
      'rw',
      [db.clubs, db.players, db.transfer_offers, db.transfer_obligations],
      async () => {
        const [player, buyer, owner, buyerObligations] = await Promise.all([
          db.players.get(offer.playerId),
          db.clubs.get(offer.fromClubId),
          db.clubs.get(offer.toClubId),
          db.transfer_obligations.where('debtorClubId').equals(offer.fromClubId).toArray(),
        ])
        if (player?.preContract) throw new LocalizedError(localized('errors.preContractSigned'))
        if (!player || !buyer || !canSignPreContract(player, buyer.id, offer.date)) {
          throw new LocalizedError(localized('errors.preContractUnavailable'))
        }
        const ban = getClubTransferBan(buyerObligations, buyer.id)
        if (ban.active) throw banError(ban)
        const { salary, releaseClause } = offer
        const clause = releaseClause ? { releaseClause } : {}
        const terms = { salary, contractUntil: contractEndOf(offer), ...clause }
        const answer = evaluatePreContract(player, buyer, owner, terms, offer.date)
        if (!answer.accepted) {
          throw new LocalizedError(answer.reason ?? localized('transfers.reasons.notInterested'))
        }
        await Promise.all([
          db.players.put({
            ...withoutListing(player),
            preContract: { clubId: buyer.id, ...terms, signedAt: toCareerDateKey(offer.date) },
          }),
          db.transfer_offers.put(signed),
        ])
      },
    )
    showOffer(signed)
    return signed
  }

  function showOffer(offer: TransferOffer): void {
    offers.value = [offer, ...offers.value.filter(({ id }) => id !== offer.id)]
  }

  /** The club said yes: the terms with the player are still missing. */
  async function agreeWithClub(offer: TransferOffer): Promise<TransferOffer> {
    const today = useSaveStore().currentSave?.currentDate ?? offer.date
    const agreed: TransferOffer = {
      ...withResponse(offer, localized('transfers.reasons.clubAgreed')),
      status: 'pending',
      clubAgreed: true,
      patienceDays: DAYS_TO_SIGN_PLAYER,
      responseDeadline: addCareerDays(toCareerDateKey(today), DAYS_TO_SIGN_PLAYER),
    }
    await getDb().transfer_offers.put(agreed)
    showOffer(agreed)
    return agreed
  }

  /** Closes a purchase that the club accepted. The manager may try other terms if he refuses. */
  async function signPlayer(id: string, terms: PlayerTerms): Promise<TransferOffer> {
    const db = getDb()
    const offer = await db.transfer_offers.get(id)
    if (!offer?.clubAgreed || offer.status !== 'pending') {
      throw new LocalizedError(localized('errors.offerUnavailable'))
    }
    const [player, buyer] = await Promise.all([
      db.players.get(offer.playerId),
      db.clubs.get(offer.fromClubId),
    ])
    if (!player || !buyer) throw new LocalizedError(localized('errors.partiesUnavailable'))
    const date = useSaveStore().currentSave?.currentDate ?? offer.date
    await assertCanSign(db, buyer, date, player.clubId !== buyer.id)
    if (!isContractLengthValid(date, terms.contractUntil)) {
      throw new LocalizedError(
        localized('transfers.reasons.contractLength', {
          min: MIN_CONTRACT_MONTHS,
          max: MAX_CONTRACT_MONTHS / 12,
        }),
      )
    }
    const interest = evaluatePlayerInterest(player, buyer, terms.salary, terms.releaseClause)
    if (!interest.interested) {
      throw new LocalizedError(interest.reason ?? localized('transfers.reasons.notInterested'))
    }
    // The payments begin when the deal is closed
    const today = toCareerDateKey(date)
    const paymentSchedule = offer.paymentSchedule?.map((payment) =>
      toCareerDateKey(payment.dueDate) < today ? { ...payment, dueDate: today } : payment,
    )
    const completed = await completeTransfer(db, {
      ...offer,
      ...terms,
      date,
      ...(paymentSchedule ? { paymentSchedule } : {}),
    })
    showOffer(completed.offer)
    showObligations(completed.obligations)
    await refreshHistory()
    return completed.offer
  }

  /** The club makes the offer; the answer says whether the player still has to agree. */
  async function sendOffer(offer: TransferOffer): Promise<TransferOffer> {
    if (offer.preContract) return signPreContract(offer)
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
      ![player.clubId, ownerIdOf(player)].includes(seller.id) ||
      !Number.isFinite(offer.fee) ||
      (offer.type === 'permanent' && offer.fee <= 0) ||
      (offer.type === 'loan' && (offer.fee < 0 || !offer.loan)) ||
      (offer.loan?.purchase && !(offer.loan.purchase.fee > 0)) ||
      !Number.isFinite(offer.salary) ||
      offer.salary < 0
    ) {
      throw new LocalizedError(localized('errors.invalidOffer'))
    }
    assertNegotiable(player, seller.id, buyer.id, offer.date)

    const ban = getClubTransferBan(buyerObligations, buyer.id)
    if (ban.active) {
      throw banError(ban)
    }
    // Who already plays for the club does not need the window to stay
    await assertCanSign(db, buyer, offer.date, player.clubId !== buyer.id)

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
      assertWithinBudget(buyer, buyerObligations, schedule, await outlookOf(db, buyer.id))
    }

    const laterPrice = purchaseSchedule(offer)
    if (laterPrice.length > 0) {
      assertWithinBudget(buyer, buyerObligations, laterPrice, await outlookOf(db, buyer.id))
    }

    const normalizedOffer: TransferOffer = {
      ...offer,
      ...(schedule ? { paymentSchedule: schedule } : {}),
    }

    if (normalizedOffer.responseScheduledDate) {
      await db.transfer_offers.put(normalizedOffer)
      showOffer(normalizedOffer)
      return normalizedOffer
    }

    const response =
      normalizedOffer.type === 'loan'
        ? evaluateLoanOffer(normalizedOffer, player, seller)
        : evaluateTransferOffer(normalizedOffer, player, seller, buyer)
    let updatedOffer: TransferOffer

    if (response.decision === 'accepted' && offer.awaitsPlayer && offer.type === 'permanent') {
      return agreeWithClub(normalizedOffer)
    }
    if (response.decision === 'accepted') {
      const interest =
        normalizedOffer.type === 'loan'
          ? { interested: true }
          : evaluatePlayerInterest(
              player,
              buyer,
              normalizedOffer.salary,
              normalizedOffer.releaseClause,
            )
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
        ...(response.counterOffer?.loan ? { loan: response.counterOffer.loan } : {}),
        ...(schedule && fee > 0 ? { paymentSchedule: rescaleSchedule(schedule, fee) } : {}),
      }
      await db.transfer_offers.put(updatedOffer)
    }

    showOffer(updatedOffer)
    if (updatedOffer.status === 'accepted') await refreshHistory()
    return updatedOffer
  }

  async function acceptOffer(id: string): Promise<TransferOffer> {
    const db = getDb()
    const offer = await db.transfer_offers.get(id)
    if (!offer || (offer.status !== 'pending' && offer.status !== 'countered')) {
      throw new LocalizedError(localized('errors.offerUnavailable'))
    }
    // The terms are the ones the manager asked for, and the buyer has not agreed to them yet
    if (offer.status === 'countered' && offer.responseScheduledDate) {
      throw new LocalizedError(localized('errors.counterUnanswered'))
    }
    // Only `signPlayer` has the terms that are missing
    if (offer.clubAgreed) return offer
    const [player, buyer, buyerObligations] = await Promise.all([
      db.players.get(offer.playerId),
      db.clubs.get(offer.fromClubId),
      db.transfer_obligations.where('debtorClubId').equals(offer.fromClubId).toArray(),
    ])
    if (!player || !buyer || ![player.clubId, ownerIdOf(player)].includes(offer.toClubId)) {
      throw new LocalizedError(localized('errors.partiesUnavailable'))
    }

    const ban = getClubTransferBan(buyerObligations, buyer.id)
    if (ban.active) {
      throw banError(ban)
    }
    await assertCanSign(
      db,
      buyer,
      useSaveStore().currentSave?.currentDate ?? offer.date,
      player.clubId !== buyer.id,
    )

    if (offer.awaitsPlayer && offer.type === 'permanent') {
      assertNegotiable(player, offer.toClubId, buyer.id, offer.date)
      return agreeWithClub(offer)
    }

    if (offer.type !== 'loan') {
      const interest = evaluatePlayerInterest(player, buyer, offer.salary, offer.releaseClause)
      if (!interest.interested) {
        const rejected = {
          ...withResponse(offer, interest.reason ?? localized('transfers.reasons.notInterested')),
          status: 'rejected' as const,
        }
        await db.transfer_offers.put(rejected)
        offers.value = offers.value.map((item) => (item.id === id ? rejected : item))
        return rejected
      }
    }

    const completed = await completeTransfer(db, offer)
    offers.value = offers.value.map((item) => (item.id === id ? completed.offer : item))
    showObligations(completed.obligations)
    await refreshHistory()
    return completed.offer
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
    assertMayRefuse(offer, player)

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
        ...(offer.loan ? { loan: offer.loan } : {}),
      },
    }
    delete baseOffer.paymentSchedule
    const newLoan = typeof counterData === 'object' ? counterData.loan : undefined
    if (offer.loan && newLoan) {
      const agreed = { ...offer.loan }
      delete agreed.purchase
      baseOffer.loan = { ...agreed, ...newLoan }
    }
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
    assertMayRefuse(offer, await db.players.get(offer.playerId))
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
    contractUntil: string,
    currentDate: string,
    releaseClause?: number,
  ): Promise<ContractRenewalResult> {
    const db = getDb()
    const player = await db.players.get(playerId)
    if (!player || !player.clubId) {
      throw new Error('Player or club was not found')
    }
    if (isBorrowed(player)) throw new LocalizedError(localized('errors.renewOnLoan'))
    if (player.preContract) throw new LocalizedError(localized('errors.preContractSigned'))
    const club = await db.clubs.get(player.clubId)
    if (!club) {
      throw new Error('Club was not found')
    }

    const evaluation = evaluateContractRenewal(
      player,
      club,
      offeredSalary,
      contractUntil,
      currentDate,
      releaseClause,
    )
    if (evaluation.accepted && evaluation.newContractUntil) {
      const renewed: Player = {
        ...player,
        salary: Math.round(offeredSalary),
        contractUntil: evaluation.newContractUntil,
      }
      delete renewed.releaseClause
      if (releaseClause) renewed.releaseClause = releaseClause
      await db.players.put(renewed)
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
      if (isBorrowed(player)) {
        throw new LocalizedError(localized('errors.releaseOnLoan'))
      }
      const club = await db.clubs.get(player.clubId)
      if (!club) {
        throw new Error('Club was not found')
      }
      const updatedPlayer: Player = {
        ...withoutContractTerms(player),
        clubId: null,
        // He joins the club with which he already signed
        ...(player.preContract ? { preContract: player.preContract } : {}),
      }
      const updatedClub: Club = {
        ...club,
        playerIds: club.playerIds.filter((id) => id !== playerId),
      }
      await Promise.all([db.players.put(updatedPlayer), db.clubs.put(updatedClub)])
    })
  }

  /** Sends a borrowed player back before the end, when the loan allows it. */
  async function returnLoan(playerId: string, date: string): Promise<void> {
    const db = getDb()
    await db.transaction('rw', [db.players, db.clubs, db.transfers], async () => {
      const player = await db.players.get(playerId)
      if (!player?.loan || !isBorrowed(player)) {
        throw new LocalizedError(localized('errors.partiesUnavailable'))
      }
      const block = earlyReturnBlock(player)
      if (block) {
        throw new LocalizedError(
          localized(block === 'obligation' ? 'errors.loanAlreadySold' : 'errors.noEarlyReturn'),
        )
      }
      const [owner, borrower] = await Promise.all([
        db.clubs.get(player.loan.loanedFromClubId),
        db.clubs.get(player.clubId!),
      ])
      if (!owner || !borrower) throw new LocalizedError(localized('errors.partiesUnavailable'))
      const result = returnBorrowedPlayer(player, owner, borrower, date)
      await Promise.all([
        db.players.put(result.player),
        db.clubs.bulkPut([result.owner, result.borrower]),
        db.transfers.put(result.record),
      ])
    })
    await refreshHistory()
  }

  /** Uses the option to buy that was agreed in the loan. */
  async function buyFromLoan(playerId: string, date: string): Promise<void> {
    const db = getDb()
    const player = await db.players.get(playerId)
    if (!player?.clubId || !isBorrowed(player) || player.loan?.purchase?.type !== 'option') {
      throw new LocalizedError(localized('errors.partiesUnavailable'))
    }
    const [buyer, buyerObligations, playerOffers] = await Promise.all([
      db.clubs.get(player.clubId),
      db.transfer_obligations.where('debtorClubId').equals(player.clubId).toArray(),
      db.transfer_offers.filter((offer) => offer.playerId === playerId).toArray(),
    ])
    if (!buyer) throw new LocalizedError(localized('errors.partiesUnavailable'))
    const ban = getClubTransferBan(buyerObligations, buyer.id)
    if (ban.active) throw banError(ban)
    await assertCanSign(db, buyer, date, false)
    const result = buyBorrowedPlayer(player, playerOffers, date)
    assertWithinBudget(
      buyer,
      buyerObligations,
      result.offer.paymentSchedule ?? [],
      await outlookOf(db, buyer.id),
    )
    await db.transaction(
      'rw',
      [db.players, db.transfer_offers, db.transfers, db.transfer_obligations],
      () =>
        Promise.all([
          db.players.put(result.player),
          db.transfer_offers.put(result.offer),
          db.transfers.put(result.record),
          db.transfer_obligations.bulkPut(result.obligations),
        ]),
    )
    offers.value = [result.offer, ...offers.value]
    showObligations(result.obligations)
    await refreshHistory()
  }

  /** Puts the player on the market, or takes him off it with an empty list. */
  async function setPlayerListing(playerId: string, listedFor: PlayerListing[]): Promise<Player> {
    const db = getDb()
    return db.transaction('rw', [db.players, db.transfer_offers], async () => {
      const player = await db.players.get(playerId)
      if (!player?.clubId) throw new LocalizedError(localized('errors.partiesUnavailable'))
      if (listedFor.length > 0 && isBorrowed(player)) {
        throw new LocalizedError(localized('errors.listOnLoan'))
      }
      if (listedFor.length > 0 && player.preContract) {
        throw new LocalizedError(localized('errors.preContractSigned'))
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
    const [players, clubs] = await Promise.all([db.players.toArray(), db.clubs.toArray()])
    const activeLoans = loansInProgress(acceptedOffers, players)
    if (activeLoans.length === 0) return []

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
    outlook,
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
    signPlayer,
    counterOffer,
    rejectOffer,
    payInstallment,
    renegotiateDebt,
    renewContract,
    releaseClubPlayer,
    returnLoan,
    buyFromLoan,
    setPlayerListing,
    processDueLoanReturns,
  }
})
