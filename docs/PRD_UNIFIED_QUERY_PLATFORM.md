# PRD — Unified Query Management Platform

**Product:** Stella Lumen Office Operations → unified query-centric operations platform
**Status:** Stage A proposal for owner approval · **Owner decisions required:** §11
**Source of record:** the existing prototype (audited in `docs/discovery/EXISTING_SYSTEM_AUDIT.md`)

## 1. Vision

A client query is the atomic unit of work. Everything that a query needs — who the client is, what has been promised, what work is outstanding, which evidence exists, which controlled procedure was followed, who approved it and when it must be done — is reachable from that one record, and reports roll up across all of it. Frontline staff keep a fast, single-screen experience; managers and auditors get the connective tissue.

**Not the vision:** a CRM with a support bolt-on, a task board with a ticket form, or four products stitched together with iframes.

## 2. Problem statements (evidence-linked)

| # | Problem | Evidence |
|---|---|---|
| P-1 | There are two case systems and no single query pipeline | `queries` + `tickets`, `/queries` labelled "legacy" — audit S-09 |
| P-2 | Customers exist only as text, so no history can be assembled | `client_name`, `customer_email`, `caller_number` free text — audit §3.4 |
| P-3 | SLA cannot be measured, so compliance is anecdotal | `set_ticket_sla` resets the clock on every transition — S-10 |
| P-4 | Work is not linked to queries | `actions` has no case FK — inventory 3.2 |
| P-5 | Evidence lives in an unversioned, globally readable bucket | `attachments` — S-14, inventory 4.2–4.4 |
| P-6 | There is no controlled procedure execution or evidence trail | no SOP domain — inventory §5 |
| P-7 | Any visitor can become an insider and read everything | open signup + read-all RLS — **S-01** |
| P-8 | Nobody is notified of anything, by any channel | no email/notification — S-12 |
| P-9 | Managers cannot see workload, project or document or compliance state | `/dashboard` only counts tickets |
| P-10 | Admin configuration is one numeric field per status | `/admin/sla` — S-15 |

## 3. Personas and jobs

| Persona | Primary job | Success feels like |
|---|---|---|
| **Requester (client)** | Get an answer without chasing | Submit once; a reference and a private link; status changes without emailing |
| **Frontline agent** | Clear the queue without thrashing | One screen shows customer, history, procedure and evidence; 3 clicks to resolve |
| **Team lead / manager** | Keep promises and balance load | SLA compliance, workload and blockers visible; reassignment is audited |
| **Account manager** | Grow and retain accounts | One account page: cases, deals, documents, interactions |
| **Process owner** | Keep procedures correct and used | Publish v-next; see adoption and step-level evidence |
| **Office administrator** | Keep control | Config, roles, approvals; nothing changes without a trail |
| **Auditor / owner** | Prove what happened | Immutable event history, exports, scoped access |

## 4. Prioritised requirements

Priority: **P0** = without it the platform is unsafe or incoherent · **P1** = required for the unified promise · **P2** = valuable, deferrable.

### 4.1 Platform foundations (Phase 0–1)

| ID | Requirement | Priority | Acceptance criteria (testable) |
|---|---|---|---|
| F-01 | Reproducible build: one package manager, one lockfile, `typecheck`+`lint`+`test` scripts, CI on PR | P0 | `npm ci && npm run typecheck && npm run lint && npm test` passes from a clean clone in CI; lockfile matches `package.json` |
| F-02 | Close S1 exposures (open signup, unauthenticated job endpoint, unsigned webhook, anon call_log update, world-readable chatbot transcripts, unguarded AI function, audit read-all, credentials register) | P0 | Each has a regression test or documented manual proof; threat-model rows marked closed |
| F-03 | Organisations + membership + scoped roles; every business table carries `org_id`; RLS constrains by org | P0 | Cross-org read/write attempts return 0 rows/403 in tests for **every** business table |
| F-04 | Invite-only provisioning, role assignment UI, password reset, MFA available to admins | P0 | New user cannot self-create a working account; reset completes end-to-end; MFA enrolment verified |
| F-05 | Record-level scope (assignee/team/grant), enforced server-side and in RLS | P0 | A staff user cannot read another team's case by ID guess (test matrix in `REGRESSION_AND_TEST_STRATEGY.md`) |
| F-06 | Shared `ActivityEvent` stream with typed events on any subject | P1 | Case/account/project/document/SOP pages show one merged timeline; events are typed, not free text |
| F-07 | Notification service: in-app + email + preferences | P1 | Assignment, mention, status change, SLA breach, approval request all deliver; user can mute per type |
| F-08 | Job queue with retries, idempotency and a visible run log | P0 | Replayed job does not double-write; failed job lands in dead-letter and is visible to admins |

### 4.2 Query core (Phase 2)

| ID | Requirement | Priority | Acceptance criteria |
|---|---|---|---|
| Q-01 | Single `Case` entity replacing `queries` + `tickets`, with a stable reference (`QRY-2026-0001`) | P0 | Existing records visible with **both** old references and origin link; no data lost (row-count + checksum report) |
| Q-02 | Intake from manual, web form, and (later) email/API; source recorded | P1 | Same case shape regardless of channel; source field populated |
| Q-03 | Configurable lifecycle (statuses, transitions, required fields per transition) | P1 | Admin adds a status and a transition rule with no deploy; invalid transition is rejected server-side |
| Q-04 | SLA policies with **non-resetting** clocks: first response, resolution, paused states | P0 | Clock survives status changes; a case moved to "waiting on client" pauses the resolution clock and records pause duration; compliance % computed from clock rows |
| Q-05 | Assignment to user/team/queue, with reassignment history | P1 | Every reassignment emits an activity event with actor + reason |
| Q-06 | Escalation as an audited event (level, reason, target, notification) | P1 | Escalating notifies the target and appears in the timeline; not cleared by status changes |
| Q-07 | Internal vs client-visible communication, one model | P1 | Client magic-link view never returns internal content (test asserts API payload) |
| Q-08 | Merge/link cases, duplicate detection suggestion | P2 | Merged case links to survivor; links are reversible with audit |
| Q-09 | Saved views, bulk actions, queue counts pushed to SQL | P1 | 10k-case org renders a list in <400 ms p95 |
| Q-10 | Outcome, close reason, CSAT, reopen tracking | P1 | Reopened case keeps the prior resolution and increments a reopen counter |

### 4.3 CRM (Phase 3)

| ID | Requirement | Priority | Acceptance criteria |
|---|---|---|---|
| C-01 | `Contact`, `Account` with dedupe on email/phone normalisation | P0 | Two cases with the same email link to one contact |
| C-02 | Case ↔ contact(s)/account link, many-to-one | P0 | Account page lists all its cases; case page shows account and contact |
| C-03 | `Lead` capture → qualification → conversion to contact/account (+optional opportunity) | P1 | Conversion is one audited transaction; converted lead is read-only |
| C-04 | `Opportunity` with pipeline/stage, amount, expected close, per-stage required fields | P1 | Stage advance validated server-side; pipeline board renders |
| C-05 | Account timeline: cases, deals, calls, documents, interactions | P1 | Single timeline with filters |
| C-06 | CRM dashboards: lead conversion, case trend per account, pipeline value | P2 | Numbers reconcile with the underlying tables in a fixtures test |

### 4.4 Work management (Phase 4)

| ID | Requirement | Priority | Acceptance criteria |
|---|---|---|---|
| W-01 | `Project` + `WorkItem` (+ subtasks, assignee, watchers, priority, due date, estimate) | P1 | Create task from a case in ≤2 clicks; case SLA unaffected (assert clock unchanged) |
| W-02 | Dependencies and milestones with blocker surfacing | P2 | Blocked item cannot be completed; blocker named in UI |
| W-03 | List + board views over the same records; calendar for due dates | P1 | Moving a card and editing the list row are the same write |
| W-04 | Project progress, workload, overdue, cross-case initiatives | P1 | Workload per assignee reconciles with open items |
| W-05 | Work templates | P2 | Template instantiates a project with items/dependencies atomically |

### 4.5 Documents (Phase 5)

| ID | Requirement | Priority | Acceptance criteria |
|---|---|---|---|
| D-01 | `Document` + immutable `DocumentVersion`; upload new version never overwrites | P0 | Version history shows every upload with uploader + hash |
| D-02 | Metadata, classification, tags; library/folder organisation | P1 | Search by metadata returns scoped results only |
| D-03 | Grants: user / team / org; expiring links; revocation | P0 | Revoked grant immediately fails; link expiry enforced server-side |
| D-04 | Link documents to case/account/project/SOP evidence | P0 | Same document usable from all four contexts without copying blobs |
| D-05 | Audit **downloads**, not only changes | P0 | Each download writes an audit event with actor + IP + document version |
| D-06 | Retention policy per classification; export/delete on request | P1 | Retention job dry-run report; deletion is soft by default |
| D-07 | MIME allow-list, size cap, filename sanitisation, antivirus hook point | P0 | Upload of `.exe`/`.svg` rejected with a clear error (test) |

### 4.6 SOP (Phase 6)

| ID | Requirement | Priority | Acceptance criteria |
|---|---|---|---|
| S-01 | Author SOPs with scope, owner, roles, prerequisites, ordered steps, warnings, evidence requirement | P1 | Draft saved with step order and evidence flags |
| S-02 | Lifecycle Draft → Review → Published → Retired with approver ≠ author | P0 | Author cannot self-approve (server rejects); approval recorded with reason |
| S-03 | Launch a run from a published version against a case/project/account; run pins `sop_version_id` | P0 | Editing the SOP afterwards leaves the existing run's steps unchanged (test) |
| S-04 | Per-step assignee, due date, outcome, evidence attachment, escalation | P0 | Step cannot be marked complete without required evidence |
| S-05 | Acknowledgements/training assignments and completion records | P2 | User must acknowledge the published version before launching a run (configurable) |
| S-06 | Compliance reporting: runs started/completed/overdue, per SOP and per team | P1 | Report reconciles with run rows |

### 4.7 Unified intelligence (Phase 7)

| ID | Requirement | Priority | Acceptance criteria |
|---|---|---|---|
| U-01 | Global search across cases, contacts, accounts, work, documents, SOPs | P1 | Results never include records outside the searcher's scope (negative tests per entity) |
| U-02 | Cross-domain dashboards: volume, SLA, workload, project health, document activity, SOP compliance | P1 | All numbers computed in SQL, paginated, cached briefly |
| U-03 | Reporting/exports with permission checks and audit | P2 | Export is itself an audited event |
| U-04 | Webhooks/API for approved integrations | P2 | Signed payload, replay-safe |
| U-05 | Guarded automation (rule → action with dry-run and run log) | P2 | Rule cannot be saved without a preview of matches |

## 5. Core journeys — acceptance scenarios

Each is written as a scenario the test suite must express (see `REGRESSION_AND_TEST_STRATEGY.md` for the mapping).

1. **Intake → classification → assignment → clock.** Given a public submission, when it is saved, then a case exists with a reference, a category, an assignment (rule or queue) and a running first-response clock; an acknowledgement email is queued.
2. **Agent context.** Given a case, when an agent opens it, then the linked contact/account, that account's previous cases, attached documents and the recommended published SOP are visible within one screen, and no unpermitted record is fetched.
3. **SOP execution.** Given a published SOP and a case, when the agent launches it, then a run is created pinned to that version; each step records assignee, timestamp, outcome and evidence; a step with missing required evidence cannot be completed.
4. **Work without SLA damage.** Given a case with a running clock, when tasks are created and their due dates set, then the case clock's elapsed and due values are byte-identical before and after.
5. **Escalation with accountability.** Given a case, when a manager escalates, then an event with actor/reason/level is recorded, the target is notified, and the escalation survives subsequent status changes.
6. **Account view.** Given an account, when opened, then cases, opportunities, calls, documents and interactions are listed with consistent identity.
7. **Document upload + versioning.** Given a case with a document, when a new version is uploaded, then a new immutable version exists, the previous version remains retrievable, access is limited by grant, and both upload and download are audited.
8. **SOP revision.** Given a published SOP with active runs, when a new version is published, then existing runs keep their original version; any migration requires an explicit audited action.
9. **Management dashboards.** Given an org with data, when a manager opens the dashboard, then volume, SLA compliance, workload, project progress, document activity and SOP compliance all reconcile with the underlying tables.
10. **Admin configuration.** Given an admin, when they add a status, category, SLA policy, custom field or role, then the change takes effect without a deploy and is audited.
11. **Scoped search.** Given a user without access to a record, when they search for its exact reference, then it is not returned, and no snippet leaks its existence.

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Tenancy | Org isolation at server and DB layers; automated cross-org denial tests |
| Auth | Invite-only, reset, MFA for admins, session revocation, no session token in logs |
| Validation | All input validated server-side (Zod) before writes; typed results |
| Files | MIME allow-list, 25 MB cap, sanitised names, private storage, signed URLs, download audit |
| Privacy | POPIA assessment before launch; data-classification table; deletion/export on request; retention per class |
| Audit | Status, assignment, permission, document access, SOP approval, workflow evidence, export all audited |
| Accessibility | WCAG 2.2 AA core journeys, keyboard-navigable rows, visible focus, labelled icon buttons |
| Performance | List p95 < 400 ms @50k cases; search < 800 ms; pagination everywhere |
| Reliability | Jobs idempotent, retried, dead-lettered; restore rehearsal quarterly |
| Observability | Structured logs with request ID, error tracking, ≥5 alerts, admin-visible job log |
| Compatibility | Responsive down to 360 px; sidebar as a sheet below `md` |

## 7. Out of scope (this engagement)

Real-time collaborative document editing · native mobile apps · marketing automation · e-commerce/invoicing · OCR/full-content search (deferred) · AI autonomous record writes · multi-region · third-party marketplace · payroll · document e-signature (until a vendor is approved).

## 8. Success metrics

| Metric | Baseline | Target after Phase 2 | Target after Phase 6 |
|---|---|---|---|
| Cases with a linked contact/account | 0% | ≥90% | ≥95% |
| SLA compliance measurable | no | yes | yes + per-team |
| Median time to first response | unmeasured | measured | −25% |
| % cases with a SOP run where policy requires it | 0% | n/a | ≥80% |
| Documents with a recorded version history | 0% | n/a | 100% of new |
| Escalations notified | 0 | 100% | 100% |
| Cross-tenant/scope leaks | unknown | 0 in test matrix | 0 |
| Open P0 security findings | 6 | 0 | 0 |

## 9. Assumptions

1. Single organisation today; multi-org must be possible without re-architecting (hence `org_id` from Phase 1).
2. Supabase stays the provider (Postgres + Auth + Storage). No new database vendor without a decision.
3. Cloudflare Workers remains the host; server functions stay within Workers limits (no long-running work; use the job queue).
4. Existing claims/travel/timesheet modules remain in scope but unchanged in behaviour, except identity FKs and scope.
5. Email is needed (magic links, notifications) — a provider must be chosen (`D-03`).
6. The owner can supply test accounts and a schema dump, without which Phase 0 verification is incomplete.

## 10. Dependencies between requirements

```
F-01 → everything (build must be reproducible)
F-03 → F-05 → Q-*, C-*, W-*, D-*, S-* (nothing is safe before tenancy/scope)
F-06 → timelines in Q/C/W/D/S
F-07 → Q-06 (escalation notify), S-04 (step escalation), D-03 (share notices)
F-08 → Q-04 (clock ticks), F-07 (delivery), D-06 (retention), S-06 (compliance calc)
D-01 → S-04 (evidence) 
C-01 → C-02 → Q-* account context
```

## 11. Owner decisions required

| ID | Decision | Recommended | Blocks |
|---|---|---|---|
| D-01 | One organisation or multi-tenant from day one? | **Add `org_id` now, single org seeded** — cheap now, expensive later | Phase 1 |
| D-02 | Keep the legacy `queries` module visible during migration, or hide behind a flag? | Read-only archive view, flagged | Phase 2 |
| D-03 | Email provider (transactional) | Choose one; needed for magic links + notifications | Phase 1 (F-07) |
| D-04 | REA sessions: run them, or accept the documented-capability matrix? | Run ≥2 products per domain before Phase 3 scope freezes | CRM/work/doc/SOP scope |
| D-05 | SOP training/quizzes in scope? | Acknowledgements now, quizzes deferred | Phase 6 |
| D-06 | Any new paid vendor (search, virus scan, e-sign)? | None in Phases 0–5 | Phase 0 |
| D-07 | Data retention periods per classification | Confirm with legal/POPIA review | Phase 5 |
| D-08 | Is the credentials register to be replaced by a real secret manager? | Yes — out of the ordinary app DB | Phase 0/1 |
| D-09 | Confirm "keep everything, delete nothing" for existing modules | Yes — archive, never drop | Phase 0 |

## 12. Release criteria per phase

A phase ships only when: its acceptance criteria have automated or documented verification; no new P0 security finding is open; `typecheck`/`lint`/`test` are green; the rollback path in `docs/operations/DEPLOYMENT_AND_ROLLBACK.md` has been rehearsed for any migration; and the owner has seen a working preview of the user-visible change.
