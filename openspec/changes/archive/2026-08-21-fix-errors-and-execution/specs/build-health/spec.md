## Purpose

Guarantees that the monorepo's public contracts are coherent and that local development and CI can execute end-to-end without phantom imports or strict-type regressions.

## ADDED Requirements

### Requirement: Barrel exports SHALL resolve to existing modules

Every re-export in a package's public barrel (`packages/shared-types/src/index.ts`, `packages/simulation-engine/src/index.ts`, `packages/database-schema/src/index.ts`) SHALL resolve to a file that exists on disk and typechecks. No barrel SHALL reference a missing path.

#### Scenario: Shared-types barrel resolves
- **WHEN** a consumer imports `@eleven/shared-types`
- **THEN** `tsc --noEmit` in `packages/shared-types` and any dependent package passes with zero `TS2307` errors and the export set is importable

#### Scenario: Simulation-engine barrel resolves
- **WHEN** a consumer imports `@eleven/simulation-engine`
- **THEN** `tsc --noEmit` and `tsc` (build) in `packages/simulation-engine` pass with zero `TS2307` errors for `training`, `scout/report`, `youth/academy`, `transfer/*`, and `finance/calculator` (or the export is intentionally not exposed)

#### Scenario: Database-schema barrel resolves
- **WHEN** a consumer imports `@eleven/database-schema`
- **THEN** `tsc --noEmit` passes with zero `TS2307` errors for `import-schema`, `zod-schemas`, and `seeds/databases`

### Requirement: Workspace CI gates SHALL pass with zero errors

The repository SHALL pass the CI pipeline defined in `.github/workflows/ci.yml` — `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` — with zero errors (warnings allowed only if explicitly permitted by config).

#### Scenario: Typecheck gate passes
- **WHEN** `pnpm typecheck` (turbo) is run on a clean checkout after `pnpm install --frozen-lockfile`
- **THEN** all 5 packages (`@eleven/database-schema`, `@eleven/localization`, `@eleven/shared-types`, `@eleven/simulation-engine`, `frontend`) report `typecheck: done` with exit code 0

#### Scenario: Build gate passes
- **WHEN** `pnpm build` is run
- **THEN** every package with a `build` task completes with exit code 0 and emits its declared `outputs` (`dist/**` where applicable); `frontend` completes `vue-tsc -b && vite build` with exit code 0

#### Scenario: Lint gate passes without errors
- **WHEN** `pnpm lint` is run
- **THEN** exit code is 0; no `@typescript-eslint/no-explicit-any` errors remain in `apps/frontend/src/views/SettingsView.vue`; Vue style warnings are either fixed or explicitly allowed via config

#### Scenario: Test gate passes
- **WHEN** `pnpm test` is run
- **THEN** all Vitest suites run and pass; packages with `passWithNoTests` do not fail due to missing `dist` or unresolved workspace imports

### Requirement: Frontend SHALL be runnable in dev and preview

The frontend app SHALL start via `pnpm --filter frontend dev` and build via `pnpm --filter frontend build` (`vue-tsc -b && vite build`) without type errors, and SHALL render the shell (`App.vue`, router, i18n) without import failures for stores, composables, DB repositories, base components, or services.

#### Scenario: Dev server compiles
- **WHEN** `pnpm --filter frontend dev` is started and `pnpm --filter frontend typecheck` (`vue-tsc --noEmit`) is run
- **THEN** no `TS2307` errors remain for `useAuthStore`, `useThemeStore`, `useFinanceStore`, `useScoutStore`, `useTrainingStore`, `useYouthStore`, `useTransferStore`, `useTacticsStore`, `useActiveDb`, `db/repositories/*`, `components/base/*`, `services/*`; no implicit-`any` errors under `strict` remain in stores/views

#### Scenario: i18n and assets resolve
- **WHEN** the frontend builds
- **THEN** `src/i18n/index.ts` datetimeFormats match `vue-i18n` `DateTimeFormat` types, and side-effect CSS imports (`@/assets/css/tokens.css`, `@/assets/main.css`) resolve via the Vite/tsconfig alias

### Requirement: Working tree SHALL be free of compiled artifacts

The repository working tree SHALL NOT contain compiled frontend artifacts (`apps/frontend/src/**/*.js`, `**/*.js.map`, `playwright.config.js` compiled output, `vite.config.js` compiled output) as untracked files; `.gitignore` SHALL exclude them and `git status` on a clean checkout SHALL show no untracked `*.js.map` under `apps/frontend/src`.

#### Scenario: Clean status after build
- **WHEN** `pnpm build` is run and then `git status --porcelain` is inspected
- **THEN** no `?? apps/frontend/src/*.vue.js` or `*.js.map` entries appear (artifacts are in `dist/` or ignored)

### Requirement: Missing domain modules SHALL have minimal typed stubs

If a referenced domain module (transfer, training, scout, youth, import-schema, etc.) is not fully implemented in this change, the change SHALL still provide a minimal, strictly-typed stub that satisfies the barrel contract, exports the names expected by callers, and behaves deterministically (no side effects, no network), so that downstream code and tests can import it.

#### Scenario: Stub satisfies callers
- **WHEN** `TransfersView.vue` imports `TransferOffer` from `@eleven/shared-types` and `calculateMarketValue` from `@eleven/simulation-engine`
- **THEN** the imports resolve, types are correct, and calling the stub function returns a value of the declared type without throwing
