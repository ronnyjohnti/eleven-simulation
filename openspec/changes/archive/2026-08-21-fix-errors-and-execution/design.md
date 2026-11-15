## Context

The repo is a pnpm + Turborepo monorepo (`apps/frontend` Vue 3 + Vite, `packages/shared-types`, `packages/simulation-engine`, `packages/database-schema`, `packages/localization`, `apps/backend-api` Laravel). Commit `91953ed` rewrote barrel files to re-export 10+ modules that do not exist on disk (`shared-types/transfer`, `simulation-engine/training`, `scout/report`, `youth/academy`, `transfer/*`, `database-schema/import-schema`, etc.) and deleted `apps/frontend/src/db/*` + `composables/*` while views/stores now import the deleted paths. Turbo's `build.dependsOn: ["^build"]` + `typecheck.dependsOn: ["^build"]` makes every downstream task fail when an upstream barrel fails. See `proposal.md` for motivation and `specs/build-health/spec.md` for the contract.

Constraints: `tsconfig` is strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), frontend uses `vue-tsc -b` + `vite`, path alias `@/*`, Dexie multi-DB factory, and CI expects `pnpm lint/typecheck/test/build` green.

## Goals / Non-Goals

**Goals:**
- Make all barrel exports resolvable with zero `TS2307` without changing the intended public API names callers already use.
- Make `apps/frontend` compile under strict `vue-tsc` with zero `TS2307`/implicit-`any` errors.
- Unblock `turbo run build/typecheck/test/lint` and `vite dev/build` so CI and local execution work.
- Keep behavior deterministic and stub-friendly where full domain logic is out of scope for this fix.

**Non-Goals:**
- Full domain implementations for transfer market, training, scout, youth, or import/export (those remain stubs unless trivial to complete from `TASKS.md` formulas).
- UX redesign, skin system completion, or backend changes beyond what blocks the typecheck.
- Migrating away from Turborepo, Dexie, or Vue; adding new runtime dependencies.

## Decisions

### D1 — Lean stubs over export removal

**Decision:** Create minimal, strictly-typed stub modules for every phantom import instead of deleting the re-exports.

**Rationale:** Callers already exist (`TransfersView.vue:282` imports `TransferOffer`, `useCalendarStore` imports `simulationService`, etc.). Removing exports would force 30+ caller edits and contradict `TASKS.md` where `T-069..T-074`, `T-097`, `T-099`, `T-100`, `T-125` are marked DONE — the intent was to have those modules. Stubs preserve the intended surface and satisfy `specs/build-health` with the smallest diff.

**Alternatives considered:**
- *Delete exports* — fewer new files but churns all callers and hides missing features.
- *Full implementations now* — ideal but expands scope into 5 domain engines (valuation formula, AI market heuristics, training curves) that need their own specs; deferred to follow-up changes.

**Stub contract:** Each stub exports the exact name + type from the barrel, is pure/deterministic, throws no runtime error, and is documented as `STUB` so a follow-up can replace it.

### D2 — Frontend missing modules: recreate the Deleted DB/composable layer + stub stores

**Decision:** Re-introduce the `src/db` + `src/composables/useActiveDb` layer as it existed pre-`91953ed` (per `git show HEAD~1:apps/frontend/src/db/index.ts`), then adapt it to the current multi-DB `bindSchema` contract (`database-schema/src/migrations.ts` already exports `bindSchema`). Stub missing Pinia stores (`useAuthStore`, `useThemeStore`, `useFinanceStore`, etc.) and `components/base/*` with typed shells that match the prop signatures used in views.

**Rationale:** `T-130`, `T-136..T-140` describe the repository-pattern + `createDb(saveId)` + `useActiveDb` architecture. Re-creating that layer restores the intended pattern and fixes ~30 `TS2307`s at once. Store stubs avoid deep store logic in this change; they expose `state`/`actions` shapes used by views so `vue-tsc` passes.

**Alternative:** Inline all DB calls in views — rejected, reverses `T-130` refactor and reintroduces tight coupling.

### D3 — i18n datetime fix + strict `any` cleanup

**Decision:** Fix `src/i18n/index.ts:18` by typing `datetimeFormats` as `Record<string, DateTimeFormat>` with `as const` on literal year/month/day values (`"numeric"` literal, not `string`), or cast via `satisfies`. Fix implicit-`any` by adding explicit param types (`(a: Standing) => ...`) and fixing `useAppStore.ts:15` (`string` → expected `Ref` or config object).

**Alternative:** Loosen `tsconfig` strict flags — rejected, violates `T-135`.

### D4 — Lint + working-tree hygiene

**Decision:** Run `eslint --fix` for 175 auto-fixable Vue warnings, manually fix the 4 `no-explicit-any` in `SettingsView.vue:141,173,190`, and extend `.gitignore` + remove tracked `apps/frontend/src/**/*.js`/`*.js.map` artifacts (they appear to be `vue-tsc` emit leftovers, not sources).

**Rationale:** CI runs `pnpm lint` without `--fix`; warnings blocked only because errors exist, but tree pollution causes reviewer noise and cache misses.

### D5 — Validation order

**Decision:** Fix in topological order: `shared-types` → `database-schema` → `simulation-engine` → `localization` → `frontend`. Each layer is verified with `pnpm --filter <pkg> typecheck` before moving downstream, matching `turbo`'s `^build` graph.

## Risks / Trade-offs

- **Stub drift → caller assumptions break** → Stubs include exact types from call sites; add `// STUB: replace with T-0xx` and a `tasks.md` follow-up linking to the domain specs.
- **Frontend store stubs hide missing behavior** → Views will render shell but actions are no-ops; mitigate by typing returns (`Promise<void>`) and logging `console.warn` in dev so gaps are visible without crashing.
- **Dexie multi-DB migration** → `bindSchema` already exists; risk is double-binding versions. Mitigation: factory calls `bindSchema(db)` exactly once per `saveId`, closes previous instance on switch (existing `useActiveDb` pattern).
- **Over-stubbing masks real spec debt** → Tracked via `specs/build-health` which requires callers to import successfully; full domain specs remain `TODO` in follow-ups, not in this change.
- **`.gitignore` change affects devs** → Add `apps/frontend/src/**/*.js` + `**/*.js.map` + `apps/frontend/*.config.js` (if generated) but keep `apps/frontend/vite.config.ts` source.

## Migration Plan

1. Land stubs and barrel fixes; verify `pnpm typecheck` → `pnpm build` → `pnpm lint` → `pnpm test` locally (no migration, no data change).
2. CI validates on PR; no DB migration (IndexedDB schema unchanged beyond `bindSchema` already present).
3. Rollback: revert the single change commit; previous `HEAD` remains build-broken, so rollback is to a known-broken state — acceptable because this change is strictly additive/fix-only.
4. Follow-ups: one change per domain (`transfer-market`, `training-scout-youth`, `import-export`) to replace stubs with real implementations behind feature-flag-free incremental PRs.

## Open Questions

- Should `simulation-engine/src/transfer/valuation.ts` stub reuse the formula documented in `T-070` now (attributes/age/potential/position/reputation), or defer to `transfer-market` follow-up? Default is defer (stub returns deterministic `baseValue` from attributes).
- Does `database-schema/src/seeds/databases.ts` need to enumerate only `brazil-serie-a` or also support custom databases for `T-125`? Assume `brazil-serie-a` only for this change; import-schema generic JSON shape is stubbed.
