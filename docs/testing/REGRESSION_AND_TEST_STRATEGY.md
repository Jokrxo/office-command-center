# Regression and Test Strategy

The prototype has **zero automated tests** and no CI. This document defines what must exist before Phase 1 edit rights are handed out, and how every later phase proves it did not break the baseline.

## 1. Test pyramid for this system

| Layer | What it covers | Tooling | Runs |
|---|---|---|---|
| Schema/DB tests | Triggers, generated columns, RLS policies, transition rules | `pgTAP` or SQL assertion scripts against ephemeral Postgres | CI, every PR |
| Unit | Pure logic (`claimCycle`, date/clock math, money, validators) | `vitest` | CI, every PR |
| Server-function tests | Validation, authorization, idempotency, clock math | `vitest` + local Supabase stack | CI |
| Scope matrix tests | Every actor × resource × operation combination | SQL + server-function harness | CI (blocking for any RLS change) |
| Journey E2E | The 11 core journeys | Playwright against staging | Nightly + pre-release |
| Smoke | App boots, auth works, one case created, one document uploaded | Playwright (5 assertions) | Post-deploy |
| Manual/a11y | Keyboard, screen reader labels, mobile layout | Checklist | Per phase |

**Blocking rule:** a phase cannot ship if schema, unit, server-function or scope tests fail. Journey E2E failures block release, not merge.

## 2. Phase 0 baseline test set (build this first)

### 2.1 Smoke (must pass on every deploy)
1. `/` renders and the ticket form posts → `T-…` reference + magic link.
2. `/ticket/{token}` loads the case, shows customer-visible comments only, accepts a reply.
3. `/auth` sign-in works for a seeded user; `/dashboard` loads; `/tickets` lists.
4. Case status change persists and appears in `/audit`.
5. A document upload to a legacy query succeeds and downloads.
6. Unknown route → 404 page; signed-out `/dashboard` → `/auth`.

### 2.2 Pure unit tests (extract logic first)
- `paymentDueDate` / `currentCycleDue` / `daysUntil` for: 1st, 15th, 16th, month-end, leap February, December→January rollover.
- `cycleLabel` formatting and null handling.
- `money()` formatting for 0, negative, and 2+ decimals.
- Clock math (Phase 2): elapsed excludes paused time; breach computed from `due_at`.

### 2.3 Schema/trigger tests
| Assertion | Why |
|---|---|
| `set_ticket_sla` sets `sla_due_at` and `status_changed_at` on insert | Baseline SLA behaviour |
| `enforce_claim_payment_rules` rejects `status='paid'` without both approvals | Financial control |
| `enforce_claim_payment_rules` rejects management approval by `staff` | Role enforcement |
| `log_audit` writes before/after on update of `tickets` | Audit integrity |
| `audit_log` has no INSERT policy (client insert fails) | Documents the T-19 defect until fixed |
| `travel_claims.amount` = distance × rate (generated) | Money correctness |
| `timesheets.total_hours` = clock_out − clock_in | Pay correctness |
| `attachments` rejects rows with both/neither parent | Integrity |

### 2.4 Scope matrix (the test that matters most)
Runner: for each row, act as the given actor (anon key, or JWT for the seeded user/role) and assert row count / status.

| Actor | Operation | Resource | Expected (current) | Expected (target) |
|---|---|---|---|---|
| anon | SELECT | `tickets`, `queries`, `claims`, `credentials`, `audit_log` | 0 rows | 0 rows |
| anon | INSERT | `tickets` | allowed | allowed + rate limit |
| anon | UPDATE | `call_logs` with `call_sid` | **allowed (bug)** | denied |
| anon | SELECT | `chatbot_conversations` | **allowed (bug)** | denied |
| anon | SELECT | `faq` (unpublished) | 0 rows | 0 rows |
| staff | SELECT | another team's case | allowed | denied |
| staff | DELETE | `timesheets` | **allowed (bug)** | denied unless owner/admin |
| staff | UPDATE | `user_roles` | denied | denied |
| staff | UPDATE | `ticket_status_config` | denied | denied |
| manager | DELETE | `queries` | allowed | allowed (within org) |
| admin | SELECT | other org's case | n/a (single org) | 0 rows |
| authenticated | SELECT | `audit_log` | **all rows** | scoped + permission-gated |
| authenticated | INSERT | `audit_log` | denied (silently) | denied (explicitly) |
| any | POST | `/api/public/hooks/sla-tick` | **accepted (bug)** | 401 |
| any | POST | `/api/public/hooks/twilio-voice` unsigned | **accepted (bug)** | 403 |
| any | invoke | `ai-assistant` without JWT | **accepted (bug)** | 401 |

The bug rows are the **regression tests for Phase 0**: they must flip from "allowed" to "denied" and stay denied.

## 3. The 11 journeys as executable scenarios

| # | Journey | Key assertions |
|---|---|---|
| J1 | Intake → classify → assign → clock starts | `case.reference` exists; `clock.kind='first_response'` running; acknowledgement notification queued; source recorded |
| J2 | Agent sees context | contact/account shown; previous cases listed; documents listed; recommended SOP shown; **no unpermitted record fetched** (assert network payload) |
| J3 | Launch SOP → steps record evidence | `workflow_run.sop_version_id` = published version; step without required evidence cannot complete; each completed step has actor + timestamp |
| J4 | Tasks without touching SLA | `clock.elapsed_seconds` and `due_at` identical before/after task creation |
| J5 | Escalate / reassign with audit | `escalation` row with reason; activity event; notification sent; escalation survives a later status change |
| J6 | Account view | cases + opportunities + calls + documents for the account; contact identity consistent |
| J7 | Document upload + version | version 2 added, version 1 still retrievable; grant enforced; download audited |
| J8 | SOP revision | existing run's steps unchanged after new version published; new run uses new version |
| J9 | Dashboards reconcile | every KPI equals the SQL count for the same fixtures |
| J10 | Admin config without deploy | new status/category/SLA/custom field appears in UI and validation; change audited |
| J11 | Scoped search | permitted results found; forbidden exact reference returns nothing and leaks no snippet |

## 4. Regression discipline for preserved behaviour

Rows marked `working` in `docs/discovery/BASELINE_FEATURE_INVENTORY.md` get a **characterization test before refactoring** — capture current behaviour, then change, then prove the test still passes (or that the intended difference is documented and approved).

Highest-value characterization targets:
1. Claims dual sign-off (approve/authorise/pay/withhold/reject matrix).
2. `claim_payment_due` boundary dates.
3. Ticket SLA computation on insert and transition.
4. Audit diff rendering for insert/update/delete.
5. Magic-link read path (token → ticket + comments + agent contact), including that internal comments never appear.

## 5. Test data strategy

- **Never** test against production. Use local Supabase (`supabase start`) for CI and a dedicated staging project for journeys.
- Seed fixtures: 2 orgs, 3 teams, 5 users (admin/manager/staff/process_owner/auditor), 200 cases across statuses with realistic clock states, 500 work items, 100 documents with 2–3 versions, 20 SOPs with 3 versions and 40 runs, 50 contacts/accounts.
- Fixtures are versioned in `supabase/seed.sql` + a scripted generator; they must be deterministic (fixed IDs) so assertions are stable.
- Personal data in fixtures is synthetic; never copy production rows.

## 6. Gaps that must be closed before claiming "verified"

| Gap | Why it blocks a claim |
|---|---|
| No live schema truth | DB tests may assert against a schema that differs from production |
| No test accounts | Journeys cannot be run end-to-end; role behaviour unverified |
| No staging environment | Migration rehearsal impossible |
| `npm ci` broken | CI cannot be trusted until fixed |
| No error tracking | E2E flakiness will be diagnosed by guesswork |

## 7. Reporting and gates

- Every PR: test results attached; scope matrix result attached if RLS touched.
- Every phase exit: a `verification-report.md` listing each acceptance criterion → evidence (test name or manual record).
- A failing test is fixed or explicitly quarantined with an owner and an expiry date **in the same PR** — never silently skipped. Adding `skip`/`only` requires a linked issue.
- Coverage target: 80% on `src/modules/**` logic and 100% of authorization branches (not a vanity number — authorization is where money and privacy live).
