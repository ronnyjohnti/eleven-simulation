## Why

Commit `91953ed` broke the entire execution pipeline by adding barrel re-exports that reference modules that were never committed. `pnpm typecheck` fails (1/5 pass), `pnpm build` fails (0/1), `pnpm test` is blocked, and `pnpm lint` fails — CI (`lint → typecheck → test → e2e`) is red on every push and `pnpm dev` / `pnpm dev:frontend` cannot compile.

## What Changes

- **Restore coherent public APIs**: Make every re-export in `packages/shared-types/src/index.ts`, `packages/simulation-engine/src/index.ts`, and `packages/database-schema/src/index.ts` resolve to an existing file — either by implementing the missing modules or by removing/rewriting the export to a stable contract (no phantom imports).
- **Restore frontend compilability**: Make `apps/frontend` compile under `vue-tsc -b` + `tsc --noEmit` (strict) by providing or removing missing `stores/*`, `composables/*`, `db/repositories/*`, `components/base/*`, `services/*`, and fixing `i18n`, `App.vue`, and implicit-`any` regressions introduced in the same commit.
- **Unblock execution**: Ensure `pnpm build && pnpm typecheck && pnpm test && pnpm lint` pass locally and in CI, and that `pnpm dev` / `vite build` produce a runnable frontend.
- **Clean working tree**: Remove committed build artifacts (`apps/frontend/src/**/*.js`, `*.map`, stray `vite.config.js`) from the working tree and ensure `.gitignore` prevents recurrence.
- **No runtime behavior change** beyond restoring the compilation contract — no new user-facing features; missing domain modules are stubbed with typed, deterministic implementations sufficient to satisfy imports and tests.

## Capabilities

### New Capabilities
- `build-health`: CI and local execution integrity — every workspace package typechecks, builds, lints (zero errors), tests run, and the frontend dev/build pipeline is runnable.

### Modified Capabilities
<!-- No existing specs to modify; this repo has no prior capability specs. -->

## Impact

- **Code**: `packages/shared-types`, `packages/simulation-engine`, `packages/database-schema`, `packages/localization`, `apps/frontend` (views, stores, i18n, db layer, components), root `turbo.json` pipeline, `.gitignore`, CI workflow.
- **APIs**: Public barrel exports (`@eleven/shared-types`, `@eleven/simulation-engine`, `@eleven/database-schema`) become stable again; frontend store/composable APIs become importable.
- **Dependencies**: None added; existing `vitest`, `vue-tsc`, `turbo` pipelines unchanged but unblocked.
- **Systems**: Local dev (`pnpm dev`), production build (`vite build`), and GitHub Actions CI.
