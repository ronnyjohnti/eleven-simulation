export const ENGINE_VERSION = '0.1.0'

export * from './constants'

export { LocalizedError, clubRef, competitionRef, localized, playerRef } from './utils/localized'
export { SeededRandom } from './utils/rng'
export { generateLeagueCalendar } from './calendar'
export { playPast, type PastWorld } from './season/playPast'
export { titleTypeOf, withTrophy } from './competition/trophies'
export * from './finance/venues'
export * from './transfer/loans'
export * from './finance/venueRental'
export {
  alignToCareerWeek,
  competitionsToRenew,
  DEFAULT_SEASON,
  editionYear,
  firstMatchDate,
  lastMatchDate,
  editionsOf,
  matchesByCompetition,
  seasonLabel,
  seasonOf,
  seasonStart,
} from './competition/seasonDates'
export { calculateStandings } from './competition/standings'
export {
  addMissingSecondLegs,
  advanceCupRound,
  generateCupDraw,
  getCupStage,
  type CupRoundAdvanceResult,
  type CupStage,
} from './competition/cup'
export {
  createCupEdition,
  isOfStates,
  cupStartDate,
  inDrawOrder,
  type CupEditionInput,
} from './competition/cupEdition'
export {
  clubsOutsideLeagues,
  countFreeClubs,
  cupPhaseSizes,
  findCupFormatProblem,
  groupMatchdays,
  phaseKind,
  type CupFormatProblem,
} from './competition/cupFormat'
export { groupTables, type GroupTable } from './competition/cupGroups'
export * from './finance/currency'
export { payPrizes, type PrizePayment } from './finance/prizes'
export { aggregateScore, decidingMatches, tieWinnerId, withShootout } from './competition/cupTie'
export { simulateShootout } from './match/shootout'
export {
  baseCompetitionId,
  currentSeasonCompetitions,
  seasonCompetitionId,
} from './competition/currentSeason'
export {
  applyPromotionRelegation,
  type PromotionRelegationResult,
} from './competition/season'
export {
  createMatchSession,
  simulateMatch,
  type HomeTacticsUpdate,
  type MatchScore,
  type MatchSimulationSession,
  type TacticsUpdate,
  type TeamUpdate,
  type TeamMatchInput,
  type SimulationResult
} from './match/simulator'
export {
  averageWeekResult,
  calculateWeeklyFinances,
  expectedHomeMatches,
  homeMatchesPerWeek,
  sustainableWeeklyWages,
  facilityUpkeep,
  homeAttendance,
  matchdayCosts,
  type FinanceResult,
} from './finance/calculator'
export {
  applyWeeklyRecovery,
  applyTrainingFatigue,
  getTrainingSessions,
  trainingFitnessChange,
  weeklyTrainingFitness,
  type TrainingPlan,
  type TrainingFocus,
  type TrainingSession,
} from './training'
export {
  developPlayer,
  focusGrowthBonus,
  forecastDevelopment,
  getFocusAttributes,
  getTrainingCenterLevel,
  trainingCenterFactor,
  type DevelopmentFactors,
  type DevelopmentForecast,
} from './training/development'
export { withIndividualPotential } from './training/potential'
export { estimatePotential, generateScoutReport, type ScoutReport } from './scout/report'
export { suggestSignings, type SigningSuggestion } from './scout/suggestions'
export {
  HIREABLE_ROLES,
  NO_STAFF_EFFECTS,
  canRenewStaff,
  generateStaffCandidates,
  getBestInRole,
  getRoleSkills,
  getStaffEffects,
  getStaffRenewal,
  getStaffSeverance,
  getStaffSkill,
  getStaffWages,
  payStaffSeverance,
  type HireableRole,
  type StaffEffects,
} from './staff'
export { calculateAbility } from './match/strength'
export { isBigMatch } from './match/bigMatch'
export { pitchLevel, type PitchLevel } from './match/pitch'
export { EXTRA_TIME_MINUTES, MATCH_MINUTES } from './match/simulator'
export { extraTimeFrom } from './competition/cupTie'
export {
  FRIENDLY_COMPETITION_ID,
  MAX_SCHEDULED_FRIENDLIES,
  createFriendly,
  freeWeeks,
  friendlyOpponents,
  isFriendly,
} from './calendar/friendlies'
export { foreignerRule, isForeigner, type ForeignerRule } from './match/foreigners'
export { countryIso2, ISO2_BY_FOOTBALL_CODE } from './utils/countries'
export {
  generateYouthIntake,
  getYouthAcademyQuality,
  type YouthAcademyQuality,
} from './youth/academy'
export {
  canAffordOffer,
  checkScheduleBudget,
  getTransferBudgetYear,
  getTransferBudgetYears,
  installmentYear,
  nextTransferBudget,
  rescaleSchedule,
  type BudgetOutlook,
  type ScheduleBudgetYear,
  type TransferBudgetYear,
} from './transfer/budget'
export {
  buildSeasonSnapshot,
  createNextSeasonCompetition,
  isSeasonComplete,
  rolloverPlayersForNewSeason,
} from './season/rollover'
export {
  pairLeagueTiers,
  planSeasonRollover,
  type SeasonRolloverSnapshot,
  type SeasonRolloverPatch,
} from './season/planSeasonRollover'
export { getRetirementChance } from './season/squadRenewal'
export {
  evaluateFreeAgentOffer,
  getFreeAgentDemand,
  isFreeAgent,
  joinClub,
} from './transfer/freeAgents'
export {
  canSignPreContract,
  evaluatePreContract,
  getPreContractDemand,
  planPreContracts,
  preContractOpensOn,
} from './transfer/preContracts'
export {
  MAX_CONTRACT_MONTHS,
  MIN_CONTRACT_MONTHS,
  TRANSFER_BONUSES,
  bonusValue,
  clauseWageFactor,
  contractEndOf,
  isContractLengthValid,
  paysReleaseClause,
  withoutContractTerms,
} from './transfer/terms'
export { generateAIOffers, generateListedPlayerOffers } from './transfer/ai-market'
export {
  BONUS_GOALS,
  buildSellOnObligation,
  getActiveClauses,
  goalsBeforeTransfer,
  type ActiveClause,
} from './transfer/clauses'
export { getContinentalSpots } from './competition/continental'
export { calculateMarketValue, withMarketValue } from './transfer/valuation'
export {
  buyerAcceptsCounter,
  evaluatePlayerInterest,
  evaluateTransferOffer,
  forecastFeeResponse,
  getAskingPrice,
  getOfferWorth,
  type FeeForecast,
} from './transfer/negotiation'
export { createLoanReport, loanStartOf, summarizeLoanSpell } from './transfer/loanReport'
export {
  evaluateContractRenewal,
  evaluateLoanOffer,
  processExpiredLoans,
  returnBorrowedPlayer,
  type ContractRenewalResult,
  type ExpiredLoansResult,
} from './transfer/contracts'
export {
  addCareerDays,
  addCareerMonths,
  compareCareerDates,
  daysBetweenCareerDates,
  generateNoticeSchedule,
  generatePatienceDeadline,
  generateRulingDate,
  hashSeed,
  isValidCareerDate,
  parseCareerDateParts,
  toCareerDateKey,
} from './transfer/dates'
export {
  MAX_TRANSFER_RENEGOTIATIONS,
  MONTHLY_TRANSFER_INTEREST_RATE,
  buildObligationFromTransfer,
  createDefaultPaymentSchedule,
  determineLegalJurisdiction,
  getClubTransferBan,
  getInstallmentTotalDue,
  getObligationOverdueTotal,
  getObligationRemainingTotal,
  payObligationInstallment,
  processTransferObligationsForDate,
  renegotiateTransferObligation,
  validatePaymentSchedule,
  type PayInstallmentResult,
  type ProcessObligationsInput,
  type ProcessObligationsResult,
  type ScheduleValidationErrorCode,
  type ScheduleValidationResult,
} from './transfer/obligations'
export { fairWeeklyWage } from './transfer/wages'
export {
  averagePositionIncome,
  broadcastShares,
  generateBroadcastOffers,
  isBroadcastDealActive,
  signBroadcastDeal,
  weeklyBroadcastIncome,
} from './finance/broadcast'
export {
  LOAN_MONTHS,
  loanLimit,
  payDebt,
  takeLoan,
  weeklyAmortization,
  weeklyInterest,
} from './finance/debts'
export {
  economyContext,
  leagueOfClub,
  startEconomy,
  withWeeklyDeals,
  type EconomyContext,
} from './finance/economy'
export {
  boardStatus,
  evaluateBoardConfidence,
  fairSponsorValue,
  generateSponsorOffers,
  getStadiumUpgradeQuote,
  getYouthAcademyUpgradeCost,
  signSponsorDeal,
  upgradeStadium,
  upgradeYouthAcademy,
  getTrainingCenterUpgradeCost,
  upgradeTrainingCenter,
  withFairSponsorValues,
  type BoardConfidenceReport,
  type StadiumUpgradeQuote,
} from './finance/clubManagement'
export {
  planWeek,
  type WeekSnapshot,
  type WeekPatch,
} from './calendar/planWeek'
export { createLiveMatch, scheduledClubMatchesBefore } from './calendar/userMatch'
export { cupPhaseText, describeCupDraw, progressCup, settleCup, type CupProgress, type CupProgressInput } from './competition/cupProgress'
export { generateWeeklyDilemma } from './calendar/events'
export { pressTopicOf } from './calendar/press'
export { advanceDateByDaysUtc } from './utils/date'
export {
  projectTacticsImpact,
  type TacticsImpact,
} from './match/substitutionImpact'
export type { ChangesLeft } from './match/substitutions'
export { applyMatchConsequences } from './match/consequences'
export { createMatchReport, withDetails, withoutDetails } from './match/report'
export {
  addToArchive,
  competitionAwards,
  historyBySeason,
  recordMatch,
  splitOldHistory,
  sumHistory,
  withAwards,
  type PlayerTotals,
} from './season/playerRecords'
export { calculateMatchRating, getPlayerForm, type PlayerForm } from './match/form'
export {
  getDisciplineRules,
  getMatchSuspensions,
  getSuspension,
  isOneYellowFromBan,
} from './competition/discipline'
export {
  buildTactics,
  createTeamMatchInput,
  replaceUnavailablePlayers,
  rearrangeLineup,
  bestPosition,
  getTacticalModifiers,
  type TacticalModifiers,
} from './match/tactics'
export { generateManagerJobOffers, type JobOffersInput } from './season/careerOffers'
export {
  STARTING_CONFIDENCE,
  WEEKS_TO_LATE_WAGES,
  boardOf,
  withBoardOpinion,
  managerReputationOf,
  reviewManagerSeason,
  reviewManagerWeek,
  type ManagerContext,
  type ManagerUpdate,
} from './season/board'
export { leagueReputationChanges, withReputationChange } from './season/reputation'
export { planContractExpiries } from './transfer/expiries'
export {
  defaultTransferWindows,
  getTransferWindow,
  transferWindowOfClubs,
  transferWindowsOf,
  type TransferWindowStatus,
} from './transfer/window'
export { planComputerTactics, styleForScore } from './match/computerTactics'
export { injuryLength } from './match/injuries'
