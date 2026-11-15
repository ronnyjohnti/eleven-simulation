# transfer-market Specification

## Purpose

The transfer market helps a club identify and track targets, negotiate player acquisitions, and manage the resulting obligations and financial enforcement throughout a career.

## Requirements

### Requirement: Search and filter the player market
The system MUST let the user search the available market by player name and combine filters for position, club, age range, overall-rating range, and market-value range. Clearing filters MUST restore the unfiltered market results.

#### Scenario: Combined market filters
- **WHEN** the user selects a position and age range and enters a name query
- **THEN** the market shows only players matching all active criteria

#### Scenario: Clearing filters
- **WHEN** the user clears the active search and filters
- **THEN** the market returns to its default available-player list

### Requirement: Maintain a career preference list
The system MUST let the user add and remove players from a preference list that persists independently for each career save. A listed player MUST remain identifiable if their club changes.

#### Scenario: Save a market target
- **WHEN** the user adds a player to the preference list and reloads the career
- **THEN** that player remains on the list

#### Scenario: Remove a market target
- **WHEN** the user removes a player from the preference list
- **THEN** the player no longer appears in that career's list

### Requirement: Negotiate transfer fees with a dated payment schedule
The system MUST support transfer proposals with one or more positive installments, each with a career-calendar due date. Installment amounts MUST sum to the agreed transfer fee, and due dates MUST be valid and ordered. The user MUST be able to propose installments without sufficient current balance or transfer budget. Once both clubs and the player accept, ownership and contractual salary MUST update and the agreed payment obligation MUST be recorded.

#### Scenario: Submit an offer without available cash
- **WHEN** the user submits a valid transfer proposal whose fee exceeds the buying club's balance or transfer budget
- **THEN** the proposal is evaluated normally and is not rejected solely for insufficient available funds

#### Scenario: Complete an installment-based transfer
- **WHEN** both clubs and the player accept a proposal with a valid payment schedule
- **THEN** the player joins the buying club and the complete schedule is recorded as a transfer obligation

#### Scenario: Reject an invalid payment schedule
- **WHEN** a proposed schedule has a non-positive installment, unordered/invalid date, or installment total different from the fee
- **THEN** the system rejects the proposal with an actionable validation error and makes no partial transfer changes

### Requirement: Service and accrue interest on transfer obligations
The system MUST expose scheduled transfer installments to the career and finance views. In manager/director mode, the user MUST choose whether to pay a due installment; payment MUST be allowed to make the club's balance negative. An unpaid installment MUST remain overdue. In coach mode, the simulated director MUST pay a due installment only when doing so leaves at least one current weekly wage in the club balance; otherwise it MUST remain overdue. The system MUST compound interest monthly at 1% on outstanding transfer debt and record the accrued interest as a finance expense.

#### Scenario: Pay a due installment in manager mode
- **WHEN** the user pays an installment whose amount is greater than the club's current balance
- **THEN** the installment is paid and the club balance becomes negative by the shortfall

#### Scenario: Leave an installment overdue
- **WHEN** a due installment is not paid by the user or the simulated director's reserve rule prevents payment
- **THEN** the installment remains unpaid and enters the creditor-notification process

#### Scenario: Accrue monthly interest
- **WHEN** an outstanding transfer debt passes a monthly career-date boundary
- **THEN** the outstanding debt increases by 1% compound interest and the expense is recorded once for that period

### Requirement: Notify and renegotiate overdue transfer debts
For each debt that remains overdue, the system MUST schedule between two and five out-of-court notices before its creditor-specific patience deadline, which MUST be between 90 days and one year after the first missed due date. A notice MUST be visible to the managed club and offer a way to negotiate the debt. In coach mode, the simulated director MUST attempt to move overdue installments 90 days forward on the first notice if a renegotiation remains. The user or simulated director MUST be able to renegotiate a debt at most twice; each successful renegotiation MUST replace its remaining payment schedule, retain an auditable history, and reset the enforcement clock while the agreement remains current.

#### Scenario: Deliver an out-of-court notice
- **WHEN** a scheduled notice date is reached while a transfer installment remains overdue
- **THEN** the notice is recorded and shown to the managed club with the debt and creditor identified

#### Scenario: Renegotiate an overdue debt
- **WHEN** the user agrees a new valid schedule for an overdue debt fewer than two times
- **THEN** the system records the renegotiation, updates future due dates and amounts, and cancels pending enforcement for that debt while the new schedule is current

#### Scenario: Enforce the renegotiation limit
- **WHEN** a user attempts to renegotiate a debt that has already been renegotiated twice
- **THEN** the system prevents the renegotiation and preserves the existing obligation

#### Scenario: Simulated director responds to a notice
- **WHEN** the career is in coach mode and a notice arrives for an overdue debt with fewer than two prior renegotiations
- **THEN** the simulated director reschedules overdue installments 90 days later and records the renegotiation

### Requirement: Escalate unresolved debts and enforce transfer bans
If an overdue debt remains unresolved at its patience deadline, the system MUST open a case with the relevant national football federation when debtor and creditor clubs share a country, or FIFA when their countries differ. The system MUST schedule a ruling 30–90 days after filing. If the debt is still overdue at the ruling date, the ruling MUST be adverse; if it is settled or successfully renegotiated before the ruling, the case MUST close without a ban. A transfer ban MUST begin only after an adverse ruling and MUST prevent the debtor club from registering incoming transfers. The ban MUST be lifted when the overdue obligation is settled or successfully renegotiated and is current.

#### Scenario: Route a domestic dispute
- **WHEN** the patience deadline expires for a debt between clubs in the same country
- **THEN** the system opens a case with that country's national federation

#### Scenario: Route an international dispute
- **WHEN** the patience deadline expires for a debt between clubs in different countries
- **THEN** the system opens a case with FIFA

#### Scenario: Apply and lift a transfer ban
- **WHEN** the governing body rules against the debtor club and later the overdue obligation is settled or brought current through renegotiation
- **THEN** the system blocks incoming registrations after the ruling and lifts the ban after the obligation is brought current

#### Scenario: Resolve a case before its ruling
- **WHEN** the debtor settles or successfully renegotiates the overdue obligation before the scheduled ruling date
- **THEN** the case closes without an adverse ruling or transfer ban
