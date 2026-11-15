## Context

See proposal.md and specs/transfer-market/spec.md for user-facing behavior. Career data is isolated in a Dexie database, and weekly finance and match updates are committed through the calendar store. Existing saves use schema version 3; transfer offers and history already have tables, but the transfer UI and store do not yet model payment schedules or preferences.

## Goals / Non-Goals

**Goals:**
- Keep payment obligations, notices, renegotiations, and cases deterministic and persistent per career.
- Process career-time events idempotently in the same weekly transaction as club finances.
- Reuse the current club/player data and OVR rules while making them available to market filters.
- Preserve existing saves without destructive migration.

**Non-Goals:**
- Add real-world club debt data or external payment services.
- Model appeals, legal representation, or multiple stages of federation/FIFA proceedings.
- Introduce loan transfers as part of this change.

## Decisions

1. **Persist watchlists and transfer obligations in career tables.** Add a Dexie schema version with `transfer_watchlist` indexed by club/player and `transfer_obligations` indexed by debtor, creditor, and status. Keep existing transfer records as the completed-deal history. This keeps career data isolated and avoids growing embedded club records; alternative: storing all new state in `ClubFinances`, which makes per-deal updates and queries harder.

2. **Represent each proposed payment explicitly.** Extend transfer offers with ordered `{ id, amount, dueDate }` installments. Validate positive amounts, valid ordered career dates, and exact equality with the fee before accepting. A completed deal moves the player immediately and creates an obligation; available cash does not gate the deal, and each actual payment updates both clubs atomically. Alternative: reduce balance by the whole fee at signing, which would not represent future-dated cash flow.

3. **Use career-date processing for debt and enforcement.** On each weekly advance, accrue 1% compound interest at each crossed monthly anniversary on outstanding unpaid transfer principal, recording expenses once. Generate a stable per-obligation patience deadline in the 90–365 day range and 2–5 stable notice dates before it. If still overdue at the deadline, file a case; schedule its ruling 30–90 days later. A case resolved by payment or renegotiation before the ruling closes without a ban. Deterministic dates avoid rerolling events after reload.

4. **Separate user-controlled and simulated director payment decisions.** In manager/director mode, show due installments for explicit payment. In coach mode, the calendar pays an installment only when the resulting balance retains at least the club's current weekly wage; otherwise it stays overdue. On the first notice, the simulated director reschedules overdue installments 90 days later if a renegotiation remains. Payments can make a managed club's balance negative.

5. **Resolve jurisdiction from persisted club country codes.** Backfill `countryCode` on career clubs from their seed league/database definition, and use that value when opening cases. This is required because the current competition type does not carry a country. Same-country cases use the national federation; cross-border cases use FIFA.

6. **Keep search calculations consistent with squad screens.** Extract the current position-aware OVR formula into a shared frontend utility and use it in the market filters rather than introducing a second rating scale. Combine filters client-side over the already-loaded career player list; alternative: add server queries, which are not applicable to the local IndexedDB career.

7. **Renegotiation replaces only unpaid installments.** The user proposes a new future-dated schedule for the remaining principal and accrued interest. A successful renegotiation is recorded in the obligation history, counts toward the two-agreement limit, resets notices/patience, and closes any case before ruling or lifts an existing ban once current. This avoids rewriting paid history.

## Risks / Trade-offs

- [Risk] Calendar retries could duplicate payments, notices, or interest → persist processed dates and event IDs in the obligation and commit them with balances in one Dexie transaction.
- [Risk] Existing club seed data may not contain country codes → backfill from database league metadata when loading/normalizing saves; never infer international status from display names.
- [Risk] Monthly boundaries can be crossed by weekly date increments → accrue by enumerating calendar-month anniversaries from the stored last-accrual date.
- [Risk] Negative balances and contractual debt are different liabilities → show both balance and outstanding scheduled debt separately in finance and transfer views.
- [Risk] A transfer ban can arise while a proposal is open → block registration at acceptance and explain the active restriction; do not mutate ownership or payment schedules.

## Migration Plan

1. Add a Dexie schema version for watchlists and obligations without changing earlier schema declarations.
2. Backfill club country codes during existing career normalization from the source database's league metadata.
3. Treat legacy offers without a payment schedule as a single payment due on the offer's career date when they are still actionable; completed legacy transfers remain unchanged.
4. Rollback is not destructive: older saves retain their old fields and new tables can remain unused if the application is rolled back.
