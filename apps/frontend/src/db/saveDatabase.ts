import type Dexie from 'dexie'
import type { Table } from 'dexie'
import type {
  Club,
  Competition,
  InboxMessage,
  Match,
  MatchReport,
  Player,
  PlayerArchive,
  StaffMember,
  TransferObligation,
  TransferOffer,
  TransferRecord,
  TransferWatchlistEntry,
  Venue,
} from '@eleven/shared-types'
import type { TrainingPlan } from '@eleven/simulation-engine'
import type { TacticsRecord } from './repositories/tacticsRepo'

export type StoredStaffMember = StaffMember & { clubId: string }

export type SaveDatabase = Dexie & {
  clubs: Table<Club, string>
  players: Table<Player, string>
  competitions: Table<Competition, string>
  matches: Table<Match, string>
  match_reports: Table<MatchReport, string>
  player_archives: Table<PlayerArchive, string>
  training_plans: Table<TrainingPlan & { id: string }, string>
  transfer_offers: Table<TransferOffer, string>
  transfer_obligations: Table<TransferObligation, string>
  transfers: Table<TransferRecord, string>
  transfer_watchlist: Table<TransferWatchlistEntry, string>
  staff: Table<StoredStaffMember, string>
  youth_players: Table<Player, string>
  inbox_messages: Table<InboxMessage, string>
  tactics: Table<TacticsRecord, string>
  venues: Table<Venue, string>
}
