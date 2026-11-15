## 1. Career data and finance contracts

- [x] 1.1 Add typed transfer payment schedules, obligations, installment states, notices, renegotiation history, and legal-case state.
- [x] 1.2 Add Dexie schema v4 indexes for career watchlists and transfer obligations without mutating earlier schema versions.
- [x] 1.3 Persist/backfill club country codes and add deterministic date/seed helpers for patience, notices, and ruling dates.

## 2. Market search and preferences

- [x] 2.1 Extract and reuse the position-aware OVR calculation used by squad/tactics screens.
- [x] 2.2 Add combined player-market filters for name, position, club, age, OVR, and value, including clear/reset behavior.
- [x] 2.3 Add a persisted per-career preference list with add/remove controls and a dedicated list view.

## 3. Transfer negotiation and registration

- [x] 3.1 Add custom-dated installment schedules to proposals and validate dates, positive amounts, and total fee.
- [x] 3.2 Remove cash/transfer-budget gating; finalize accepted deals atomically with ownership, salary, history, and obligation writes.
- [x] 3.3 Prevent registering incoming players during an active transfer ban and show a useful reason without partial writes.

## 4. Career-time financial enforcement

- [x] 4.1 Add manager/director installment payments that may make the balance negative, plus coach-mode director decisions using the weekly-wage reserve rule.
- [x] 4.2 Process monthly 1% compound transfer-debt interest and record finance expenses exactly once per career date.
- [x] 4.3 Generate 2–5 out-of-court notices and a stable 90–365 day patience deadline for overdue obligations.
- [x] 4.4 Support at most two renegotiations per debt, preserving paid history and resetting notices/enforcement when the new schedule is current.
- [x] 4.5 File domestic federation or international FIFA cases and schedule 30–90 day rulings; apply/lift transfer bans per the spec.

## 5. Transfer and finance screens

- [x] 5.1 Show installment schedules, overdue amounts, notices, case status, and active transfer bans in the transfer/finance views.
- [x] 5.2 Add due-installment payment and renegotiation interactions with explicit success/error feedback.
- [x] 5.3 Add Portuguese, English, and Spanish labels and messages for new market and finance behavior.

## 6. Verification

- [x] 6.1 Add unit tests for filter composition, schedule validation, interest, notice deadlines, renegotiation limits, case jurisdiction, and sanctions.
- [x] 6.2 Add career-flow tests covering database migration, persistent watchlists, payments in both career modes, and transfer-ban registration blocks.
- [x] 6.3 Run focused tests, frontend typecheck/build, relevant lint, and OpenSpec validation.
