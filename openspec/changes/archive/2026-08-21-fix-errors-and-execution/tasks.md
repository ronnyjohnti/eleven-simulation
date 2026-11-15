## 1. Shared foundation — unblock the graph

- [x] 1.1 Create `packages/shared-types/src/transfer.ts` stub exporting `TransferOffer`, `TransferRecord`, `TransferResponse`, `LoanDeal`, `BuyOption` with `status: 'pending' | 'accepted' | 'rejected' | 'countered'` (T-069 contract) and verify `pnpm --filter @eleven/shared-types typecheck` passes
- [x] 1.2 Create `packages/database-schema/src/import-schema.ts` + `src/zod-schemas.ts` minimal Zod schemas + `src/seeds/databases.ts` re-exporting `BRAZIL_SERIE_A_CLUBS` / `BRAZIL_SERIE_A_PLAYERS` and `DatabaseDefinition`; wire `src/index.ts:3-4,7-8` and verify `pnpm --filter @eleven/database-schema typecheck` passes
- [x] 1.3 Verify `pnpm --filter @eleven/localization typecheck` still passes after shared-types fix (no changes expected)

## 2. Simulation engine — barrel stubs

- [x] 2.1 Create `packages/simulation-engine/src/training/index.ts` exporting `applyWeeklyTraining` + `TrainingPlan` / `TrainingFocus` (typed stub, deterministic, updates `fitness` only)
- [x] 2.2 Create `packages/simulation-engine/src/scout/report.ts` exporting `generateScoutReport` + `ScoutReport` (seeded, partial reveal based on scout skill param)
- [x] 2.3 Create `packages/simulation-engine/src/youth/academy.ts` exporting `generateYouthIntake` (3–5 players 15–17y per club, seeded via `SeededRandom`)
- [x] 2.4 Create `packages/simulation-engine/src/transfer/valuation.ts` (`calculateMarketValue`), `transfer/negotiation.ts` (`evaluateTransferOffer`, `evaluatePlayerInterest`), `transfer/ai-market.ts` (`generateAIOffers`) as deterministic stubs matching expected signatures in `src/index.ts:11-13`
- [x] 2.5 Decide `finance/calculator` export in `src/index.ts:7`: either keep commented or provide `src/finance/calculator.ts` stub exporting `calculateWeeklyFinances` + `FinanceResult`; ensure `pnpm --filter @eleven/simulation-engine typecheck` and `pnpm --filter @eleven/simulation-engine build` both pass

## 3. Frontend DB / composable layer — restore deleted architecture

- [x] 3.1 Recreate `apps/frontend/src/db/index.ts` factory `createDb(saveId)` using `bindSchema` from `@eleven/database-schema`, plus `src/composables/useActiveDb.ts` (reactive `db` for active save, open/close lifecycle)
- [x] 3.2 Recreate `src/db/repositories/*` and `src/db/applicationRepos/*` typed repositories: `playersRepo`, `clubsRepo`, `matchesRepo`, `competitionsRepo`, `staffRepo`, `savesRepo` with methods used by `useCalendarStore`, `MatchView`, `SquadView`, `StaffView`, `TransfersView`, `StandingsView`, `CalendarView`
- [x] 3.3 Fix `apps/frontend/src/stores/useAppStore.ts:15` (`string` vs `Ref` mismatch) and add explicit types to `useCalendarStore.ts:28,30,97` implicit-`any` sites (`simulationService`, comparator params)

## 4. Frontend stores / components / services — typed shells

- [x] 4.1 Stub missing Pinia stores to satisfy imports: `useAuthStore` (login/register/logout, `user`/`token`/`isAuthenticated`), `useThemeStore` (`updateThemeVariables`), `useFinanceStore`, `useScoutStore`, `useTrainingStore`, `useYouthStore`, `useTransferStore`, `useTacticsStore`
- [x] 4.2 Create `src/components/base/BaseCard.vue`, `BaseTable.vue`, `BaseButton.vue`, `BaseModal.vue` (CSS-variable tokens only) and `src/components/TacticalBoard.vue` shell; fix `SquadView.vue:76-77`, `StandingsView.vue:68-69` imports
- [x] 4.3 Create `src/services/save-exporter.ts`, `src/services/database-importer.ts`, `src/services/sync.ts` shells (typed, no-op or deterministic) and `src/stores/useCalendarStore` simulation wiring
- [x] 4.4 Fix `src/i18n/index.ts:18` `datetimeFormats` typing to satisfy `vue-i18n` (`DateTimeFormat` literal types, `as const`) and resolve `src/main.ts:3-4` CSS side-effect imports + `src/App.vue:28` / `GameLayout.vue:12,21` prop mismatches

## 5. Strict-type and template cleanup

- [x] 5.1 Add explicit param types to remaining implicit-`any` sites: `NewSaveView.vue:227,228,249,258`, `MatchView.vue:192`, `TacticsView.vue:165,169`, `ScoutView.vue:32`, `StaffView.vue:210,219`, `TransfersView.vue:327,330`, `YouthView.vue:29`, `SettingsView.vue:186`, `StandingsView.vue:82`
- [x] 5.2 Fix `useSaveStore.ts:57` `Club` cast, `TacticsView.vue:89` `possibly undefined`, `TransfersView.vue:327,330` `currentSave` null guard
- [x] 5.3 Run `pnpm --filter frontend lint --fix` for 175 auto-fixable Vue warnings; manually fix `SettingsView.vue:141,173,190` `no-explicit-any` (replace `any` with `unknown` + narrow)

## 6. Working-tree hygiene and verification

- [x] 6.1 Update `.gitignore` to exclude `apps/frontend/src/**/*.js`, `apps/frontend/src/**/*.js.map`, and any generated `*.config.js`; remove existing artifacts (`git rm --cached` + `rm apps/frontend/src/**/*.js{,.map}`)
- [x] 6.2 Run verification sequence and record outputs in PR: `pnpm install --frozen-lockfile && pnpm typecheck` (5/5), `pnpm build` (frontend `vue-tsc -b && vite build` OK), `pnpm lint` (0 errors), `pnpm test` (Vitest passWithNoTests OK)
- [x] 6.3 Run `npx vue-tsc --noEmit` filtered to frontend and `pnpm --filter frontend build` smoke; confirm `pnpm dev` compiles and shell renders without import failures
