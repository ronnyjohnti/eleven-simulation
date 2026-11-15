## Why

The transfer market currently offers only a basic name search and immediate offers, making it difficult to identify targets or track recruitment plans. Its cash-only purchase checks also prevent clubs from behaving like real football organizations that finance deals with installments, carry debt, renegotiate obligations, and face sanctions for financial distress.

## What Changes

- Add combinable filters for player name, position, club, age, overall rating, and market value, plus a persistent per-career preference list.
- Allow transfer proposals to include one or more custom-dated payments without requiring the full fee to be immediately available.
- Track unpaid transfer installments and compound 1% monthly interest; allow no more than two renegotiations per debt.
- In manager/director mode, let the user choose whether to pay a due installment even if that makes the balance negative. In coach mode, have the simulated director pay if at least one weekly wage remains afterward; otherwise, let the installment become overdue and attempt renegotiation.
- Generate 2–5 out-of-court notices per overdue debt, with a creditor-specific patience deadline between 90 days and one year. If unresolved at the deadline, route the case to the national federation for same-country clubs or FIFA for cross-border clubs; apply a transfer ban only after an adverse ruling.
- Show relevant financial obligations and transfer restrictions in the market and club-finance views.

## Capabilities

### New Capabilities
- `transfer-market`: Player discovery, saved preference lists, transfer negotiations, and financially viable transfer activity.

### Modified Capabilities

## Impact

- Frontend: `TransfersView.vue`, `FinancesView.vue`, transfer and finance Pinia stores.
- Shared types and career database: saved preferences, installment obligations, debt renegotiation, and transfer-ban state.
- Simulation engine and calendar progression: transfer financing, repayments, interest, financial distress, and sanctions.
- Localization and automated tests for Portuguese, English, and Spanish.
