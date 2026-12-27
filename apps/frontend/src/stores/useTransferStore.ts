import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type Dexie from 'dexie'
import type { Table } from 'dexie'
import type {
  Club,
  InboxMessage,
  Player,
  TransferBanStatus,
  TransferInstallment,
  TransferObligation,
  TransferOffer,
  TransferRecord,
  TransferWatchlistEntry,
} from '@eleven/shared-types'
import {
  buildObligationFromTransfer,
  createDefaultPaymentSchedule,
  evaluateContractRenewal,
  evaluateLoanOffer,
  evaluatePlayerInterest,
  evaluateTransferOffer,
  getClubTransferBan,
  payObligationInstallment,
  processExpiredLoans,
  renegotiateTransferObligation,
  validatePaymentSchedule,
  type ContractRenewalResult,
} from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'

type TransferDatabase = Dexie & {
  clubs: Table<Club, string>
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
  bonuses?: {
    championsLeague?: boolean
    goals15?: boolean
  }
  sellOnClause?: number
  responseScheduledDate?: string
}

function getDb(): TransferDatabase {
  const { activeDb } = useActiveDb()
  if (!activeDb.value) throw new Error('No active career database')
  return activeDb.value as TransferDatabase
}

function formatBanError(ban: TransferBanStatus): string {
  const body = ban.jurisdiction === 'fifa' ? 'FIFA' : (ban.countryCode ?? 'Federation')
  return `Transfer registration blocked: club has an active transfer ban (${body})`
}

async function completeTransfer(
  db: TransferDatabase,
  offer: TransferOffer,
): Promise<{ offer: TransferOffer; obligation?: TransferObligation }> {
  return db.transaction(
    'rw',
    [db.clubs, db.players, db.transfer_offers, db.transfers, db.transfer_obligations],
    async () => {
      const [player, seller, buyer, buyerObligations] = await Promise.all([
        db.players.get(offer.playerId),
        db.clubs.get(offer.toClubId),
        db.clubs.get(offer.fromClubId),
        db.transfer_obligations.where('debtorClubId').equals(offer.fromClubId).toArray(),
      ])
      if (!player || !seller || !buyer || player.clubId !== seller.id) {
        throw new Error('The player or one of the clubs is no longer available')
      }

      const ban = getClubTransferBan(buyerObligations, buyer.id)
      if (ban.active) {
        throw new Error(formatBanError(ban))
      }

      if (offer.type === 'permanent' && (!Number.isFinite(offer.fee) || offer.fee <= 0)) {
        throw new Error('The transfer fee must be greater than zero')
      }
      if (offer.type === 'loan' && (!Number.isFinite(offer.fee) || offer.fee < 0)) {
        throw new Error('The loan fee cannot be negative')
      }

      let schedule = offer.paymentSchedule
      let obligation: TransferObligation | undefined
      if (offer.fee > 0) {
        schedule =
          offer.paymentSchedule && offer.paymentSchedule.length > 0
            ? offer.paymentSchedule
            : createDefaultPaymentSchedule(offer.fee, offer.date, `inst_${offer.id}`)
        const validation = validatePaymentSchedule(schedule, offer.fee)
        if (!validation.valid) {
          throw new Error(validation.reason ?? 'Invalid payment schedule')
        }
      }

      const date = offer.date
      const updatedOffer: TransferOffer = {
        ...offer,
        ...(schedule ? { paymentSchedule: schedule } : {}),
        status: 'accepted',
      }
      delete updatedOffer.responseReason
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
          ...player,
          clubId: buyer.id,
          salary: offer.type === 'permanent' ? offer.salary : player.salary,
        }),
        db.clubs.bulkPut([updatedSeller, updatedBuyer]),
        db.transfer_offers.put(updatedOffer),
        db.transfers.put(record),
      ]

      if (offer.fee > 0) {
        obligation = buildObligationFromTransfer(updatedOffer, record.id, date)
        writes.push(db.transfer_obligations.put(obligation))
      }

      await Promise.all(writes)
      return obligation ? { offer: updatedOffer, obligation } : { offer: updatedOffer }
    },
  )
}

/** An answered offer no longer waits for a response date. */
function withoutScheduledResponse(offer: TransferOffer): TransferOffer {
  const answered = { ...offer }
  delete answered.responseScheduledDate
  return answered
}

export const useTransferStore = defineStore('transfer', () => {
  const offers = ref<TransferOffer[]>([])
  const history = ref<TransferRecord[]>([])
  const watchlist = ref<TransferWatchlistEntry[]>([])
  const obligations = ref<TransferObligation[]>([])
  const isLoading = ref(false)
  const loadedClubId = ref<string | null>(null)

  const transferBan = computed<TransferBanStatus>(() =>
    loadedClubId.value ? getClubTransferBan(obligations.value, loadedClubId.value) : { active: false },
  )

  const watchlistedPlayerIds = computed(() => new Set(watchlist.value.map((entry) => entry.playerId)))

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

  async function sendOffer(offer: TransferOffer): Promise<void> {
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
      throw new Error('The transfer offer is invalid')
    }

    const ban = getClubTransferBan(buyerObligations, buyer.id)
    if (ban.active) {
      throw new Error(formatBanError(ban))
    }

    let schedule = offer.paymentSchedule
    if (offer.fee > 0) {
      schedule =
        offer.paymentSchedule && offer.paymentSchedule.length > 0
          ? offer.paymentSchedule
          : createDefaultPaymentSchedule(offer.fee, offer.date, `inst_${offer.id}`)
      const validation = validatePaymentSchedule(schedule, offer.fee, offer.date)
      if (!validation.valid) {
        throw new Error(validation.reason ?? 'Invalid payment schedule')
      }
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
        : evaluateTransferOffer(normalizedOffer, player, seller)
    let updatedOffer: TransferOffer
    let createdObligation: TransferObligation | null = null

    if (response.decision === 'accepted') {
      const interest =
        normalizedOffer.type === 'loan'
          ? { interested: true }
          : evaluatePlayerInterest(player, buyer, normalizedOffer.salary)
      if (!interest.interested) {
        updatedOffer = {
          ...normalizedOffer,
          status: 'rejected',
          responseReason: interest.reason ?? 'The player is not interested in joining',
        }
        await db.transfer_offers.put(updatedOffer)
      } else {
        const completed = await completeTransfer(db, normalizedOffer)
        updatedOffer = completed.offer
        createdObligation = completed.obligation ?? null
      }
    } else {
      updatedOffer = {
        ...normalizedOffer,
        status: response.decision,
        fee: response.counterOffer?.fee ?? normalizedOffer.fee,
        ...(response.reason ? { responseReason: response.reason } : {}),
      }
      await db.transfer_offers.put(updatedOffer)
    }

    offers.value = [updatedOffer, ...offers.value.filter((item) => item.id !== normalizedOffer.id)]
    if (createdObligation) {
      obligations.value = [
        createdObligation,
        ...obligations.value.filter((item) => item.id !== createdObligation.id),
      ]
    }
    if (updatedOffer.status === 'accepted') await refreshHistory()
  }

  async function acceptOffer(id: string): Promise<void> {
    const db = getDb()
    const offer = await db.transfer_offers.get(id)
    if (!offer || (offer.status !== 'pending' && offer.status !== 'countered')) {
      throw new Error('Esta proposta não está mais disponível para aceite')
    }
    const [player, buyer, buyerObligations] = await Promise.all([
      db.players.get(offer.playerId),
      db.clubs.get(offer.fromClubId),
      db.transfer_obligations.where('debtorClubId').equals(offer.fromClubId).toArray(),
    ])
    if (!player || !buyer || player.clubId !== offer.toClubId) {
      throw new Error('O jogador ou o clube comprador não estão mais disponíveis')
    }

    const ban = getClubTransferBan(buyerObligations, buyer.id)
    if (ban.active) {
      throw new Error(formatBanError(ban))
    }

    if (offer.type !== 'loan') {
      const interest = evaluatePlayerInterest(player, buyer, offer.salary)
      if (!interest.interested) {
        const rejected = {
          ...offer,
          status: 'rejected' as const,
          responseReason: interest.reason ?? 'The player is not interested in the move',
        }
        await db.transfer_offers.put(rejected)
        offers.value = offers.value.map((item) => (item.id === id ? rejected : item))
        return
      }
    }

    const completed = await completeTransfer(db, offer)
    offers.value = offers.value.map((item) => (item.id === id ? completed.offer : item))
    if (completed.obligation) {
      const created = completed.obligation
      obligations.value = [created, ...obligations.value.filter((item) => item.id !== created.id)]
    }
    await refreshHistory()
  }

  async function counterOffer(id: string, counterData: number | CounterOfferPayload): Promise<void> {
    const db = getDb()
    const offer = await db.transfer_offers.get(id)
    if (!offer || (offer.status !== 'pending' && offer.status !== 'countered')) {
      throw new Error('Esta proposta não pode receber contraproposta')
    }
    const [player, buyer] = await Promise.all([
      db.players.get(offer.playerId),
      db.clubs.get(offer.fromClubId),
    ])
    if (!player || !buyer) throw new Error('Dados de negociação inválidos')

    const counterFee = typeof counterData === 'number' ? counterData : counterData.fee
    const downpayment = typeof counterData === 'object' ? counterData.downpayment : undefined
    const schedule = typeof counterData === 'object' ? counterData.schedule : undefined
    const bonuses = typeof counterData === 'object' ? counterData.bonuses : undefined
    const sellOnClause = typeof counterData === 'object' ? counterData.sellOnClause : undefined
    const responseScheduledDate =
      typeof counterData === 'object' && counterData.responseScheduledDate
        ? counterData.responseScheduledDate
        : undefined

    if (responseScheduledDate) {
      const updated: TransferOffer = {
        ...offer,
        fee: counterFee,
        ...(downpayment !== undefined ? { downpayment } : {}),
        ...(schedule && schedule.length > 0 ? { paymentSchedule: schedule } : {}),
        ...(bonuses ? { bonuses } : {}),
        ...(sellOnClause !== undefined ? { sellOnClause } : {}),
        status: 'countered',
        responseScheduledDate,
        responseReason: 'Contraproposta enviada ao clube interessado',
      }
      await db.transfer_offers.put(updated)
      offers.value = offers.value.map((item) => (item.id === id ? updated : item))
      return
    }

    const maxBudget = Math.min(buyer.finances.balance, buyer.finances.transferBudget)
    if (counterFee > maxBudget || counterFee > player.value * 1.5) {
      const rejected = {
        ...offer,
        status: 'rejected' as const,
        responseReason: 'O clube comprador considerou o valor da contraproposta excessivo',
      }
      await db.transfer_offers.put(rejected)
      offers.value = offers.value.map((item) => (item.id === id ? rejected : item))
      return
    }

    const updated = {
      ...offer,
      fee: counterFee,
      status: 'pending' as const,
      responseReason: 'Contraproposta aceita em princípio pelo comprador',
    }
    await db.transfer_offers.put(updated)
    offers.value = offers.value.map((item) => (item.id === id ? updated : item))
  }

  async function processScheduledOffers(currentDate: string): Promise<void> {
    const db = getDb()
    const allOffers = await db.transfer_offers.toArray()
    const nowTime = new Date(currentDate).getTime()

    for (const offer of allOffers) {
      // 1. Check patience deadline expiration for pending incoming offers
      if (offer.status === 'pending' && offer.responseDeadline) {
        if (nowTime > new Date(offer.responseDeadline).getTime()) {
          const expiredOffer: TransferOffer = {
            ...offer,
            status: 'rejected',
            responseReason: 'Proposta cancelada: o clube comprador perdeu a paciência devido à demora na resposta.',
          }
          await db.transfer_offers.put(expiredOffer)
          if (db.inbox_messages) {
            await db.inbox_messages.put({
              id: `inbox_offer_expired_${offer.id}`,
              clubId: offer.toClubId,
              date: currentDate,
              category: 'transfer',
              title: 'Proposta Expirada',
              subtitle: 'O clube comprador retirou a proposta por falta de resposta dentro do prazo de paciência.',
              read: false,
              actionRoute: '/game/transfers',
            })
          }
          continue
        }
      }

      // 2. Check scheduled club response (1h to 3 days delay)
      if (
        (offer.status === 'pending' || offer.status === 'countered') &&
        offer.responseScheduledDate &&
        nowTime >= new Date(offer.responseScheduledDate).getTime()
      ) {
        const [player, buyer, seller] = await Promise.all([
          db.players.get(offer.playerId),
          db.clubs.get(offer.fromClubId),
          db.clubs.get(offer.toClubId),
        ])
        if (!player || !buyer || !seller) continue

        // If offer is a counter-proposal to AI buyer
        if (offer.status === 'countered') {
          const maxBudget = Math.min(buyer.finances.balance, buyer.finances.transferBudget)
          const accepted = offer.fee <= maxBudget && offer.fee <= player.value * 1.6
          const updated: TransferOffer = {
            ...withoutScheduledResponse(offer),
            status: accepted ? 'accepted' : 'rejected',
            responseReason: accepted
              ? `O ${buyer.name} aceitou sua contraproposta de R$ ${(offer.fee / 1_000_000).toFixed(1)}M!`
              : `O ${buyer.name} considerou os termos da contraproposta incompatíveis com seu orçamento.`,
          }
          await db.transfer_offers.put(updated)

          if (db.inbox_messages) {
            await db.inbox_messages.put({
              id: `inbox_counter_res_${offer.id}_${Date.now()}`,
              clubId: offer.toClubId,
              date: currentDate,
              category: 'transfer',
              title: accepted ? `Contraproposta Aceita: ${player.name}` : `Contraproposta Recusada: ${player.name}`,
              subtitle: `${buyer.name} • ${accepted ? 'Termos aceitos' : 'Negociações encerradas'}`,
              body: updated.responseReason,
              read: false,
              actionRoute: '/game/transfers',
            })
          }
          continue
        }

        // Outgoing offer to AI seller
        const evaluation = evaluateTransferOffer(offer, player, seller)
        let resolvedOffer: TransferOffer

        if (evaluation.decision === 'accepted') {
          resolvedOffer = {
            ...withoutScheduledResponse(offer),
            status: 'accepted',
            responseReason: `A diretoria do ${seller.name} aceitou a proposta formal!`,
          }
          if (db.inbox_messages) {
            await db.inbox_messages.put({
              id: `inbox_offer_eval_${offer.id}`,
              clubId: offer.fromClubId,
              date: currentDate,
              category: 'transfer',
              title: `Proposta Aceita: ${player.name}`,
              subtitle: `${seller.name} aceitou a proposta de R$ ${(offer.fee / 1_000_000).toFixed(1)}M`,
              body: `A diretoria do ${seller.name} aprovou a transferência. Prossiga para acertar os termos contratuais com o atleta.`,
              read: false,
              actionRoute: '/game/transfers?tab=outgoing',
            })
          }
        } else if (evaluation.decision === 'countered' && evaluation.counterOffer) {
          resolvedOffer = {
            ...withoutScheduledResponse(offer),
            status: 'countered',
            fee: evaluation.counterOffer.fee,
            responseReason: `${seller.name} exige R$ ${(evaluation.counterOffer.fee / 1_000_000).toFixed(1)}M para liberar o atleta.`,
          }
          if (db.inbox_messages) {
            await db.inbox_messages.put({
              id: `inbox_offer_eval_${offer.id}`,
              clubId: offer.fromClubId,
              date: currentDate,
              category: 'transfer',
              title: `Contraproposta do Clube: ${player.name}`,
              subtitle: `${seller.name} exige R$ ${(evaluation.counterOffer.fee / 1_000_000).toFixed(1)}M`,
              body: resolvedOffer.responseReason,
              read: false,
              actionRoute: '/game/transfers?tab=outgoing',
            })
          }
        } else {
          resolvedOffer = {
            ...withoutScheduledResponse(offer),
            status: 'rejected',
            responseReason: evaluation.reason ?? `Proposta recusada pelo ${seller.name}.`,
          }
          if (db.inbox_messages) {
            await db.inbox_messages.put({
              id: `inbox_offer_eval_${offer.id}`,
              clubId: offer.fromClubId,
              date: currentDate,
              category: 'transfer',
              title: `Proposta Recusada: ${player.name}`,
              subtitle: `${seller.name} recusou a proposta`,
              body: resolvedOffer.responseReason,
              read: false,
              actionRoute: '/game/transfers?tab=outgoing',
            })
          }
        }
        await db.transfer_offers.put(resolvedOffer)
      }
    }
  }

  async function rejectOffer(id: string): Promise<void> {
    const db = getDb()
    const offer = await db.transfer_offers.get(id)
    if (!offer || (offer.status !== 'pending' && offer.status !== 'countered')) {
      throw new Error('Esta proposta não está mais pendente')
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
          throw new Error('One of the clubs on this obligation is no longer available')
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
    await db.transaction('rw', [db.players, db.clubs], async () => {
      const player = await db.players.get(playerId)
      if (!player || !player.clubId) {
        throw new Error('Player is not contracted to a club')
      }
      const club = await db.clubs.get(player.clubId)
      if (!club) {
        throw new Error('Club was not found')
      }
      const updatedPlayer: Player = { ...player, clubId: null }
      const updatedClub: Club = {
        ...club,
        playerIds: club.playerIds.filter((id) => id !== playerId),
      }
      await Promise.all([db.players.put(updatedPlayer), db.clubs.put(updatedClub)])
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
    watchlist,
    obligations,
    transferBan,
    isLoading,
    loadTransferData,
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
    processDueLoanReturns,
    processScheduledOffers,
  }
})
