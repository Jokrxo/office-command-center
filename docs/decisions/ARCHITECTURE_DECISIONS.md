# Architecture Decisions

Format: context → decision → consequences. Status: `proposed` (needs owner approval) · `accepted` · `superseded`. No decision here is implemented.

---

## ADR-001 — Extend the prototype; do not rewrite

**Status:** proposed (owner approval required)
**Context:** The prototype is the system of record with real customer data, a working audit trail and DB-enforced financial controls. The prompt forbids replacing it or building a parallel app.
**Decision:** Evolve in place. New modules live in the same app, same database, same deployment. Consolidate the two case tables into one successor entity rather than starting a new case system.
**Consequences:** (+) no greenfield migration risk, existing behaviour preserved, audit continuity. (−) the legacy schema constrains naming and migration order; changes must keep backward-compatible reads for at least one release.

## ADR-002 — Modular monolith, not services

**Status:** proposed
**Context:** One small team, one product, one database, Cloudflare Workers + Supabase.
**Decision:** A single deployable with enforced module boundaries (`src/modules/<domain>`), shared server-function contracts, and no cross-module table writes.
**Consequences:** (+) operational simplicity, transactional integrity across domains, fast iteration. (−) boundary discipline is review-enforced; future extraction depends on these contracts being real, so they must be documented and tested.

## ADR-003 — Add `org_id` now, single organisation seeded

**Status:** proposed (owner decision D-01)
**Context:** No tenancy exists. Adding it later means rewriting every policy, index and query under load with live data.
**Decision:** Introduce `organisation` + `membership` and `org_id NOT NULL` on all business tables in Phase 1, seeding one org. All policies and indexes lead with `org_id`.
**Consequences:** (+) multi-tenancy becomes a feature, not a migration; cross-org denial becomes testable. (−) one extra column plus indexes and a backfill in Phase 1; every future table must include it, enforced by a migration lint.
**Alternatives rejected:** per-tenant schemas (heavy on Supabase); no tenancy (unacceptable once a second company or external client appears).

## ADR-004 — One canonical `Case`; legacy records preserved by reference

**Status:** proposed (owner decision D-02)
**Context:** `queries` and `tickets` are parallel case systems with different vocabularies, comments and numbering (audit S-09).
**Decision:** A single `case` entity. Legacy rows keep `legacy_ref` (`Q####` / `T####`) and stay reachable through an archived read-only view. Magic-link tokens continue to resolve. Dual-write for one release, then contract.
**Consequences:** (+) one pipeline, one reporting source, one comment model. (−) non-trivial backfill and a window with two write paths; requires the flags and backout in `DATA_MIGRATION_PLAN.md`.

## ADR-005 — Clocks as append-only rows, never a timestamp column

**Status:** proposed
**Context:** `tickets.sla_due_at` is recomputed on every status change and clears escalation, so SLA is unmeasurable (S-10).
**Decision:** `clock` rows per clock instance (first response, resolution) with `started_at`, `due_at`, `paused_*`, `breached_at`, `stopped_at`; a policy table defines durations and pause statuses.
**Consequences:** (+) defensible compliance metrics, pause/ageing reporting, breach history. (−) more rows plus a background evaluator; the UI reads a computed view, not a column.

## ADR-006 — Server-owned writes with `authorize()`; RLS as defence-in-depth

**Status:** proposed
**Context:** The browser writes directly to PostgREST; validation is client-side; RLS is permissive (T-10).
**Decision:** Business mutations move to server functions with Zod validation and an `authorize(userId, permission, scope)` gate. RLS is tightened to org + record predicates but is not the primary control.
**Consequences:** (+) validation, audit and rules in one place; broad PostgREST writes can be revoked. (−) more server code and slower first iteration; optimistic UI needs explicit handling.

## ADR-007 — Documents: immutable versions, mutable pointer, grants

**Status:** proposed
**Context:** `attachments` has no versioning, no ACL, and staff-wide read.
**Decision:** `document` (mutable metadata + `current_version_id`) → `document_version` (immutable, one blob each) → `blob_object`. Access via `share_grant` (user/team/org) with optional expiry; signed URLs minted only after a scope check.
**Consequences:** (+) audit-defensible evidence, safe sharing, no accidental overwrites. (−) storage grows with versions; retention policy required; migration must map existing paths.

## ADR-008 — SOP runs pin the SOP version; no automatic migration

**Status:** proposed
**Context:** Controlled procedure execution must be reproducible; the prompt requires existing runs to retain their original version.
**Decision:** `workflow_run.sop_version_id` is immutable. Publishing a new version never touches existing runs. Migration is an explicit, audited action creating new runs.
**Consequences:** (+) defensible evidence of which procedure was followed. (−) users may execute an outdated version until retrained; compliance reporting must distinguish versions.

## ADR-009 — Reuse the claims dual-sign-off pattern for approvals

**Status:** proposed
**Context:** `enforce_claim_payment_rules` already enforces two-party approval in the database — a rare, working control.
**Decision:** Generalise it into one `approval` table (target_kind: sop_version/document/claim) with `approver ≠ author` enforced server-side and mirrored in a DB trigger where feasible.
**Consequences:** (+) one approval implementation, consistent audit. (−) claims embed approval columns today; keep those for compatibility and map them into `approval` rather than replacing in the same release.

## ADR-010 — One `ActivityEvent` stream; `audit_event` stays separate

**Status:** proposed
**Context:** The audit log is a change log (before/after JSON), not a user-facing timeline; CRM/work/SOP all need timelines.
**Decision:** Two tables with different semantics: `audit_event` (compliance, restricted read, redacted) and `activity_event` (product timeline, typed, readable in context). Never merge them.
**Consequences:** (+) correct retention and access models for each. (−) two emitters; a shared helper writes both where an action is both activity and audit.

## ADR-011 — Jobs: authenticated tick endpoint + queue table

**Status:** proposed
**Context:** `sla-tick` is an unauthenticated public mutation endpoint (S-02), nothing schedules it (S-11), and there is no idempotency.
**Decision:** A single `/api/jobs/tick` endpoint authenticated by HMAC with a replay window, writing to a `job` table; workers claim jobs with an idempotency key, retry with backoff, and dead-letter. Visible run log for admins.
**Consequences:** (+) safe scheduling, observable processing, safe replays. (−) more infrastructure than a cron GET; an external scheduler must be configured and monitored.

## ADR-012 — Keep the current visual language; unify primitives instead of restyling

**Status:** proposed
**Context:** The app has coherent OKLCH tokens and shadcn components, but duplicated badge maps and six hand-rolled tables.
**Decision:** Extend existing tokens; introduce `<DataTable>` and `<StatusBadge domain>`; no redesign.
**Consequences:** (+) no user retraining, less churn. (−) legacy screens keep ad-hoc tables until touched; track them in the feature inventory.

## ADR-013 — Package manager: npm with a single regenerated lockfile

**Status:** proposed (owner check)
**Context:** Both `bun.lockb` and a stale `package-lock.json` are committed; `npm ci` fails (audit §11).
**Decision:** Standardise on npm, regenerate `package-lock.json`, remove `bun.lockb` after confirmation, add `typecheck`/`test` scripts and CI using `npm ci`.
**Consequences:** (+) reproducible builds, working CI. (−) if the Lovable workflow expects bun, confirm its toolchain before deleting anything.

## ADR-014 — AI: keep it, but gate and quota it

**Status:** proposed
**Context:** AI reply drafting and the customer chatbot are useful; the function is unauthenticated with CORS `*` and no quota (S-06), and prompt injection is unmitigated (T-13).
**Decision:** Keep both modes; require JWT for staff drafting; keep the public chatbot behind a same-origin proxy with per-session quota and input caps; treat all retrieved content as untrusted data; log every invocation with mode and token estimate; never let the model write records.
**Consequences:** (+) useful assistance without an open proxy. (−) some UX friction (quota messages) and a cost view to maintain.

## ADR-015 — No real-time collaborative editing

**Status:** proposed
**Context:** The prompt allows it only with a validated editor; adopting one is a major dependency and security surface.
**Decision:** Upload + version + preview + comment. SOP prose is authored in a simple form. No co-editing.
**Consequences:** (+) scope control, fewer failure modes. (−) users may ask for Google-Docs-style editing; answer with export/import instead.

## ADR-016 — Keep finance/HR office modules; add identity, don't rebuild

**Status:** proposed (owner decision D-09)
**Context:** `claims`, `travel_claims`, `timesheets`, `budget_items` and the registers are working and outside the four target domains.
**Decision:** Preserve behaviour; add `org_id` and user FKs (`staff_member` → `membership.user_id`, via a migration review list); link claims/travel to documents as evidence in Phase 5.
**Consequences:** (+) no disruption to payroll-adjacent workflows. (−) those tables keep bespoke status vocabularies until Phase 7 automation touches them.

## ADR-017 — Defer search infrastructure

**Status:** proposed
**Context:** Global search is required (U-01) but content search is not.
**Decision:** Postgres-based scoped search (trigram/`tsvector` over titles, references and metadata) first; no external search service until the 800 ms p95 budget is breached at real volumes.
**Consequences:** (+) no new vendor, no sync pipeline. (−) a future migration if full-text/OCR is needed; index maintenance cost on writes.

## ADR-018 — Security fixes land before any feature phase

**Status:** proposed
**Context:** Eight S1 findings make the current system unsafe to extend — any visitor can read everything.
**Decision:** Phase 0 is a hard gate. No Phase 1+ work merges while an S1 remains open.
**Consequences:** (+) safety and trust. (−) visible feature work pauses, and invite-only auth changes onboarding, so staff communication is required.

---

## Decision log summary

| ID | Decision | Status | Owner input |
|---|---|---|---|
| ADR-001 | Extend, don't rewrite | proposed | D-09 |
| ADR-002 | Modular monolith | proposed | — |
| ADR-003 | `org_id` now, one org | proposed | **D-01** |
| ADR-004 | One `Case`, legacy by reference | proposed | **D-02** |
| ADR-005 | Clock rows, not timestamps | proposed | — |
| ADR-006 | Server-owned writes | proposed | — |
| ADR-007 | Immutable document versions + grants | proposed | — |
| ADR-008 | SOP runs version-pinned | proposed | **D-05** |
| ADR-009 | Reuse dual sign-off for approvals | proposed | — |
| ADR-010 | Activity ≠ audit | proposed | — |
| ADR-011 | Authenticated job queue | proposed | — |
| ADR-012 | Keep visual language | proposed | — |
| ADR-013 | npm + one lockfile | proposed | owner check |
| ADR-014 | Gated, quota'd AI | proposed | — |
| ADR-015 | No co-editing | proposed | — |
| ADR-016 | Preserve finance/HR modules | proposed | **D-09** |
| ADR-017 | Postgres search first | proposed | **D-06** |
| ADR-018 | Security gate before features | proposed | — |
