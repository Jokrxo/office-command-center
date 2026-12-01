# Phased Implementation Plan

No dates are assigned. Each phase is gated on the previous phase's exit criteria and on the owner decisions it lists. Sequencing is justified by dependency, not by preference.

Dependency spine:

```
Phase 0 (safety + reproducibility)
  └─ Phase 1 (tenancy, identity, audit, activity, notifications, jobs)
       ├─ Phase 2 (case spine + clocks)  ──┬─ Phase 3 (CRM)
       │                                    ├─ Phase 4 (work)
       │                                    ├─ Phase 5 (documents)
       │                                    └─ Phase 6 (SOP)
       └────────────────────────────────────┴─ Phase 7 (search, cross-domain dashboards, integrations)
                                                   └─ Phase 8 (hardening, UAT, rollout)
```

Phases 3–5 can overlap in engineering effort but must merge in order, because documents are SOP evidence (5 → 6) and work items reference cases (2 → 4).

---

## Phase 0 — Stabilise, secure, make the build reproducible

**Goal:** the system is safe enough to put real data in, and every later change is verifiable.

| Work | Detail | Acceptance |
|---|---|---|
| 0.1 Reproducible build | Pick **one** package manager (recommend npm: `package-lock.json` is the richer lockfile and CI-friendly). Delete the other lockfile only after owner confirmation. Regenerate lockfile. Add `typecheck`, `test`, `test:scope` scripts | `npm ci && npm run typecheck && npm run lint && npm test` green from clean clone |
| 0.2 CI | GitHub Actions: install, typecheck, lint, unit tests, `wrangler deploy --dry-run`, migration dry-run on ephemeral Postgres | CI required on PR |
| 0.3 Close S1 exposures T-01…T-08 | Invite-only auth; job endpoint HMAC; webhook signature; drop anon call_log update; remove chatbot anon read; `verify_jwt=true` + CORS allow-list + quotas; restrict audit read; retire credentials register | Each row in threat model §2 flips to Closed with a named test |
| 0.4 Baseline verification | 11 core journeys rewritten as smoke scenarios; run by hand against staging and recorded | Smoke report with pass/fail/blocked per journey |
| 0.5 Backup + restore rehearsal | Take backup; restore to a scratch project; verify row counts | Written restore result |
| 0.6 Schema truth | `supabase db diff` against live; reconcile drifts into migrations | Empty diff |
| 0.7 Observability minimum | Structured logs with request ID, error tracking, 3 alerts (5xx, job failure, auth failure spike) | Alert fires in a drill |
| 0.8 Docs hygiene | `.env.example`, `README.md` with run/deploy instructions, environment matrix | New dev can run and deploy following only the README |

**Exit:** no open S1; CI green; restore proven; owner sign-off.
**Blocked by:** owner access (schema dump, test accounts), D-08, D-09.

---

## Phase 1 — Shared foundations

**Goal:** one identity/scope model and the shared services every later phase needs.

| Work | Detail | Acceptance |
|---|---|---|
| 1.1 `organisation`, `membership`, `role`, `permission`, `team` | `org_id` on all business tables (migration §3) | No null `org_id`; org-scoped RLS on new tables |
| 1.2 Provisioning | Invite flow, role assignment UI, password reset, MFA enrolment, session revocation | Invite → accept → sign-in → reset → MFA tested end-to-end |
| 1.3 `authorize()` server helper + scoped client | Permission keys, record-scope resolvers | Unit tests per permission key; 403s are typed |
| 1.4 `activity_event` | Typed events, emitter API, subject indexing | Case/office modules emit; timeline renders merged view |
| 1.5 `notification` + preferences + email provider (D-03) | Delivery job, templates, digest preference | Assignment/mention/status email arrives; mute works |
| 1.6 `job`/`job_run` + `/api/jobs/tick` (HMAC) | Idempotency, retries, dead letter, admin run log | Replay safe; failure visible in admin UI |
| 1.7 Audit hardening | Redaction, restricted read, server-side auth events, `request_id` | Login/logout/role change audited server-side |

**Exit:** cross-org and cross-scope test matrix green; notifications deliver; jobs replay-safe.
**Owner decisions:** D-01, D-03, D-08.

---

## Phase 2 — Query core consolidation

**Goal:** one case spine, honest SLA, safe intake, usable queues.

| Work | Detail | Acceptance |
|---|---|---|
| 2.1 `case` + statuses/categories/transitions + backfill | Migration §4 (expand → backfill → dual-write → switch → contract) | Row/comment/attachment parity; legacy refs resolve; magic links still work |
| 2.2 Clock engine | `clock`/`clock_policy`; first-response + resolution; pause on `waiting_on_client`; breach events | Clock unchanged by status churn; pause duration recorded; compliance % reproducible |
| 2.3 Transitions with rules | Required fields per transition; reason required for certain moves; server-enforced | Resolve without summary → rejected (fixes bug 7.1.1) |
| 2.4 Assignment/escalation | Queue, user, team; escalation events with reason; notifications | Escalation survives transitions; target notified |
| 2.5 Intake hardening | Public form: captcha/honeypot, rate limit, length caps, acknowledgement email | Abuse controls verified; ack email delivered |
| 2.6 Queues + saved views + SQL counts | Paged list RPC, saved views, bulk actions | 10k-case list p95 < 400 ms |
| 2.7 Case detail redesign | Summary + timeline + work + documents + procedure (progressive disclosure) | Agent completes journey 2 in one screen |
| 2.8 Dashboard v2 | SQL aggregates: volume, SLA compliance, ageing, CSAT, workload | Numbers reconcile with tables in fixtures test |

**Exit:** journeys 1, 2, 5, 10 (case parts) pass; `queries` route retired to archived view (D-02).
**Owner decisions:** D-02.

---

## Phase 3 — CRM

| Work | Detail | Acceptance |
|---|---|---|
| 3.1 `account`/`contact` + derivation from existing customer strings | Review report before creating records; no auto-merge across names | ≥90% of cases linked to a contact in staging |
| 3.2 Case ↔ contact/account links + account page | Cases, calls, documents, interactions on one page | Journey 6 passes |
| 3.3 `lead` capture + conversion | Audited single transaction | Converted lead read-only; audit rows present |
| 3.4 `opportunity`, pipeline, stages, per-stage required fields | Stage board + validation | Invalid advance rejected server-side |
| 3.5 CRM dashboards | Conversion, per-account case trend, pipeline value | Reconciles with fixtures |
| 3.6 Custom fields v1 | Definitions for contact/account/case | Admin adds a field without deploy |

**Exit:** journeys 6 and parts of 2 (customer context) pass; no duplicate contact created in the dedupe test.

---

## Phase 4 — Work management

| Work | Detail | Acceptance |
|---|---|---|
| 4.1 `project`/`work_item` + backfill from `actions` | Synthetic "Operations" project; owner-unresolved flags | No case SLA change when tasks created (journey 4) |
| 4.2 Create-task-from-case | Pre-filled link, 2 clicks | Journey 4 passes |
| 4.3 Views: list + board (+ calendar) | One record, three renderers | Board move == list edit |
| 4.4 Dependencies, milestones, blockers | Cycle prevention | Blocked item cannot complete |
| 4.5 Progress/workload/overdue | Cached progress recomputed; workload per assignee | Reconciles with open items |
| 4.6 Templates | Atomic instantiation | Template with 3 items + 1 dependency creates all |

**Exit:** journey 4 and workload dashboard pass.

---

## Phase 5 — Document management

| Work | Detail | Acceptance |
|---|---|---|
| 5.1 `document`/`document_version`/`blob_object` + attachment backfill | Same storage path, no re-upload initially | Version 1 exists for every legacy attachment; hash verified |
| 5.2 Libraries/folders/metadata/classification/tags | Shallow tree | Metadata filter scoped |
| 5.3 Grants + expiring links + revocation | `share_grant`, signed URLs after scope check | Revoked grant fails immediately; expiry enforced |
| 5.4 Links to case/account/project/step_run | `document_link` | One document visible from all contexts |
| 5.5 Upload hardening | MIME allow-list, 25 MB, sanitisation, scan hook | `.exe`/`.svg` rejected |
| 5.6 Download audit + retention job | Reads audited; retention dry-run | Journey 7 passes; audit row per download |
| 5.7 Org-prefixed storage migration (optional, later) | Copy → verify → flip → delete | Hash sample matches |

**Exit:** journey 7 passes; no storage policy allows cross-scope read.

---

## Phase 6 — SOP and process

| Work | Detail | Acceptance |
|---|---|---|
| 6.1 Authoring + steps | Ordered, typed, evidence flags | Draft saves ordering and flags |
| 6.2 Lifecycle + approvals | Draft→review→published→retired; approver ≠ author | Self-approval rejected (server) |
| 6.3 Runs pinned to version | Launch on case/project/account | Editing SOP leaves existing run intact (journey 8) |
| 6.4 Step runs + evidence | Assignee, due, outcome, evidence via `document_link`, escalation | Step without required evidence cannot complete (journey 3) |
| 6.5 Training/acknowledgements | Assign, acknowledge, gate run launch (configurable) | Unacknowledged user blocked per config |
| 6.6 Compliance reporting | Runs started/completed/overdue per SOP/team | Reconciles with run rows |
| 6.7 FAQ → knowledge page (optional) | Preserve provenance | Old links still resolve |

**Exit:** journeys 3 and 8 pass; approval history exportable.

---

## Phase 7 — Unified intelligence and integrations

| Work | Detail | Acceptance |
|---|---|---|
| 7.1 Global search | Scoped, typed results across cases/contacts/accounts/work/documents/SOPs | Journey 11 passes including negative scope tests |
| 7.2 Cross-domain dashboards | Volume, SLA, workload, project health, document activity, SOP compliance | All reconcile; p95 targets met |
| 7.3 Saved views shared + reporting exports | Export audited | Export permission enforced |
| 7.4 Automation rules with dry-run | Rule → action, preview matches, run log | Cannot enable without preview |
| 7.5 API/webhooks | Signed, replay-safe | Signature verified; replay rejected |
| 7.6 Email/calendar integration (optional) | Inbound email → case (if approved) | Idempotent by message-id |

**Exit:** journey 9 and 11 pass; no unscoped result in the search test matrix.

---

## Phase 8 — Hardening and rollout

| Work | Detail |
|---|---|
| 8.1 External security review or structured self-review against this threat model |
| 8.2 Performance validation at target volumes (seed 50k cases, 5k documents) |
| 8.3 Accessibility pass (WCAG 2.2 AA) on the 11 journeys + mobile navigation fix |
| 8.4 UAT with real staff on staging; defect triage |
| 8.5 Migration runbook rehearsal on a copy of production |
| 8.6 Training material + 30-min walkthrough per persona |
| 8.7 Staged rollout: pilot team → all staff → customers (new magic-link expiry policy communicated) |
| 8.8 Decommission: archive `legacy_*`, remove feature flags, publish known limitations |

**Exit:** owner sign-off, zero open P0, rollback rehearsed, support runbook published.

---

## Cross-phase definition of done

Every phase must ship with: scope + user stories; schema changes with migrations and backout; API changes; test cases (unit + scope + journey); acceptance evidence; release note; updated threat model and feature inventory row statuses; and a working preview the owner can see.

## Delivery risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| No live schema truth / no test accounts | Migration advice may be unsafe | Make Phase 0.6/0.4 blocking |
| Single-developer bus factor | Slow, inconsistent | Module contracts + this doc set + tests as the contract |
| Scope creep from "parity" | Never ships | Reference matrix §5/§6 rejections are binding |
| Owner unavailable for decisions | Phase 1 stalls | Decisions D-01/D-02/D-03 asked before Phase 1 starts |
| Data migration on live single project | Outage/data loss | Staging project + rehearsed runbook + feature flags |
| Security fixes change behaviour users rely on | Complaints | Announce invite-only and token expiry before enabling |
