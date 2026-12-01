# Discovery Report — Stage A response

This is the document the consolidation prompt asks for as the **first response**: nine numbered findings, then the decisions the owner must make. **No code, schema or data was changed.** Stage B begins only on approval.

---

## 1. Repository and stack inventory

- **Repository:** `Jokrxo/office-command-center`, branch `main`, head `e8f590f`; 9 SQL migrations, 22 route files, 46 shadcn primitives, ~8,800 lines of application code.
- **Stack:** TanStack Start 1.168 + TanStack Router 1.170, React 19, Vite 7, Tailwind 4, TypeScript strict. Backend is **Supabase** (Postgres + RLS + Auth + Storage + Realtime + one Deno edge function). Hosting target **Cloudflare Workers** via `wrangler.jsonc`; build orchestration by `@lovable.dev/vite-tanstack-config@2.28.0`.
- **Toolchain health:** two lockfiles committed and `npm ci` **fails** (lockfile out of sync with `package.json`); no `typecheck`, `test` or `db` scripts; no CI; no README, no `.env.example`; `.env` is committed.
- **Runtime gaps:** `SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY`, `GOOGLE_MAPS_API_KEY` are referenced but absent locally, so the job hooks, AI drafting and Maps distance lookup cannot work in a local checkout.

## 2. Existing Query Management System module map

Two parallel case systems plus eleven office modules:

| Group | Modules |
|---|---|
| Case-like | `tickets` (`/tickets`, `/`, `/ticket/:token`, `/admin/sla`) and legacy `queries` (`/queries`, commented "legacy" in the sidebar) |
| Communication | `/calls` (Twilio webhook + realtime), `/chat` (public AI chatbot), FAQ/Knowledge base |
| Work | `/actions` (flat action list), `/objectives`, `/flagships` |
| People/finance | `/employees`, `/meetings`, `/training`, `/claims`, `/travel`, `/timesheets`, `/budget` |
| Office | `/ict`, `/credentials`, `/registers` |
| Governance | `/audit` (trail with field-level diff + CSV) |
| Admin | `/admin/faq`, `/admin/feedback`, `/admin/sla` |
| Server | `/api/public/hooks/sla-tick`, `/api/public/hooks/twilio-voice`, `lookupDistance` server fn, `ai-assistant` edge function |

The two case systems share nothing: different status vocabularies (`waiting_on_client` vs `pending`), different comment tables, different reference formats (`Q####` vs `T-####`), no foreign key between them.

## 3. Current database and security model

- **28 tables, 6 enums**, three `SECURITY DEFINER` token RPCs, and universal `log_audit` triggers on most business tables. Notably good: `audit_log` before/after JSONB with a diff UI, and a **DB-enforced claim dual sign-off** (management approval + office-administrator authorisation) with a payments cycle function.
- **Authorization is single-tenant and permissive.** There is no organisation, team or record-scope column anywhere. Most business tables allow `SELECT/INSERT/UPDATE ... USING (true)` for `authenticated`. Role gating exists only for some deletes, `user_roles`, `ticket_status_config` and claims sign-off.
- **Authentication is open self-signup** with email+password; a new signup is granted `staff` by trigger and immediately inherits read access to every business table including `credentials`, `claims`, `timesheets` and `audit_log`. No invite flow, no password reset, no MFA, no role-assignment UI.
- **Anonymous access is wider than intended:** insert on `tickets`/`feedback`/`ticket_comments`/`call_logs`/`chatbot_conversations`, **update on `call_logs`**, and **read on `chatbot_conversations`**.
- **Two server endpoints mutate data with the service role and no authentication**: `sla-tick` and `twilio-voice` (no signature verification). The AI edge function runs with `verify_jwt = false` and CORS `*`.

## 4. Baseline feature inventory and critical defects

Full inventory: `docs/discovery/BASELINE_FEATURE_INVENTORY.md` (47 features: 19 working, 17 partial, 5 broken, 6 not present). Full defect register: `docs/discovery/EXISTING_SYSTEM_AUDIT.md` §7 (S-01…S-27 + 10 code-level bugs); threat model: `docs/security/THREAT_MODEL.md` (T-01…T-22).

**Must be fixed before building anything:**

| ID | Defect |
|---|---|
| S-01 | Open self-signup + read-all RLS → any visitor reads the whole office dataset |
| S-02 | `sla-tick` is an unauthenticated public POST that mutates ticket state with the service role |
| S-03 | Voice webhook is unauthenticated and unverified (`X-Twilio-Signature` not checked) |
| S-04 | Anonymous `UPDATE` policy on `call_logs` |
| S-05 | `chatbot_conversations` readable by anyone |
| S-06 | `ai-assistant` has `verify_jwt=false` + CORS `*` → open LLM proxy |
| S-07 | `audit_log` readable by every authenticated user, with full PII snapshots |
| S-08 | `credentials` register is a shared readable index of system accounts |

**Structural defects that shape the design:**

| ID | Defect |
|---|---|
| S-09 | Two parallel case systems with no link |
| S-10 | SLA clock resets on every status change and wipes escalation → compliance unmeasurable |
| S-11 | Nothing schedules the SLA job; no retries or idempotency |
| S-12 | No email at all — magic links, resolutions and escalations notify nobody |
| S-14 | Attachments are readable by all staff and attach only to queries/actions |
| S-15 | Seven different deadline mechanisms, no shared clock |
| S-16 | Office modules are disconnected CRUD with no relationship to cases |
| S-18/19 | No tests, no CI, stale lockfiles |

## 5. Existing architecture diagram

See `docs/architecture/CURRENT_ARCHITECTURE.md` (system context, container view, topology, intake and SLA sequences, authorization flow, ER diagram). Summary:

```mermaid
flowchart LR
    B[Browser: React 19 + TanStack Start] -->|publishable key, RLS only| SB[Supabase: PostgREST + RPCs]
    B -->|anon/authed| AUTH[GoTrue]
    B -->|signed URLs| ST[(Storage: attachments)]
    B -->|no JWT| AI[Edge fn ai-assistant] --> LLM[Lovable AI gateway]
    W[Worker SSR] -->|service role, no auth| TICK[/api/public/hooks/sla-tick/]
    TICK --> DB[(Postgres 28 tables)]
    WEBHOOK[/api/public/hooks/twilio-voice/] --> DB
    SB --> DB
```

## 6. Key risks and unknowns

| Risk / unknown | Impact | How to close |
|---|---|---|
| Deployed schema may differ from the 9 repo migrations | Every migration instruction is unsafe until known | `supabase db diff`, schema dump (Phase 0) |
| No staging environment or test accounts | Journeys and RLS changes cannot be verified | Create staging project + seeded users |
| No row counts / real volumes | Index and pagination decisions are guesses | Read-only count queries |
| Whether `sla-tick` is scheduled at all | Auto-advance/escalation may never run | Inspect `cron.job` / Worker triggers |
| Supabase auth settings (confirmations, password policy) | S-01 blast radius | Project settings export |
| `.env` committed with a live project ref | Secret-hygiene pattern | Rotate where needed, add `.env.example` |
| REA not run (no authorised access, no browser TTY here) | Capability matrix is documented-capability, not observed | Owner-run sessions (D-04) |
| POPIA role/retention not decided | Document and case retention design blocked | Owner + legal review (D-07) |

## 7. Proposed unified domain model and target architecture

Details: `docs/architecture/TARGET_ARCHITECTURE.md`, `docs/architecture/ENTITY_RELATIONSHIP_DIAGRAM.md`.

- **Modular monolith** (same app, same DB), modules: platform (identity/scope/config/activity/notifications/search/jobs), case (+clocks), CRM, work, documents, SOP, and the existing office modules.
- **`Case` as the spine**: reference, status/category configuration, assignment, escalation, comments (internal/client), outcome, CSAT — and *optional* links to account/contact, work items, documents and SOP runs. Standalone records remain first-class.
- **Six shared primitives** justify the "unified" claim: actor+scope, typed `ActivityEvent`, one workflow engine (case statuses, project statuses, SOP step runs), document versions, a clock service, and a configurable-field registry.
- **Compatibility preserved:** `audit_log`, claims dual sign-off, magic-link token RPCs, realtime call log, `ticket_status_config` → `SLAPolicy`, the visual design language.

## 8. PRD and phased implementation plan

- **PRD:** `docs/PRD_UNIFIED_QUERY_PLATFORM.md` — 10 problem statements, 7 personas, 55 prioritised requirements with testable acceptance criteria, 11 journey scenarios, NFRs, success metrics, dependencies, 9 owner decisions.
- **Plan:** `docs/implementation/PHASED_IMPLEMENTATION_PLAN.md` — Phase 0 (security + reproducibility) → 1 (tenancy/foundations) → 2 (case spine + clocks) → 3 (CRM) → 3–6 merge in order → 7 (search/dashboards/integrations) → 8 (hardening, UAT, rollout). Each phase has work items, acceptance criteria, exit gates and a rollback story (`docs/operations/DEPLOYMENT_AND_ROLLBACK.md`).
- **Migration:** `docs/architecture/DATA_MIGRATION_PLAN.md` — additive-first, dual-write for one release, batched idempotent backfill, verification queries, and a per-phase backout.

## 9. Questions requiring owner decisions

| ID | Question | Recommendation | Blocks |
|---|---|---|---|
| D-01 | One organisation, or multi-tenant from day one? | `org_id` now, one org seeded | Phase 1 |
| D-02 | Keep the legacy `queries` module visible during migration? | Read-only archive behind a flag | Phase 2 |
| D-03 | Which transactional email provider (magic links + notifications)? | Choose one now; nothing customer-facing works without it | Phase 1 |
| D-04 | Run REA sessions, or accept the documented-capability matrix? | ≥2 products per domain before Phase 3 scope freezes | Phases 3–6 scope |
| D-05 | SOP training/quizzes in scope, or acknowledgements only? | Acknowledgements now, quizzes deferred | Phase 6 |
| D-06 | Any new paid vendor (search, virus scan, e-sign)? | None in Phases 0–5 | Phase 0 |
| D-07 | Retention periods per data classification | Confirm with legal/POPIA review | Phase 5 |
| D-08 | Replace the credentials register with a real secret manager? | Yes — it should not live in this database | Phase 0/1 |
| D-09 | Confirm "archive, never delete" for existing modules and data | Yes | Phase 0 |

**Also needed to proceed safely:** read-only database access (schema dump + row counts), a staging Supabase project, and two seeded test accounts (admin + staff).

---

## Proposed next step

Approve this report (or annotate it), answer D-01…D-09, and grant staging/database access. **Phase 0 then starts with the eight S1 fixes and a reproducible build** — no feature work until those are closed, because any new module built on the current authorization model would inherit the same exposure.
