# Existing System Audit — Office Command Center (Stella Lumen)

**Stage A deliverable (forensic discovery). No code, schema or data was modified.**
Audit date: 2026-12-01 · Repository: `Jokrxo/office-command-center` @ `main` (`e8f590f`) · Supabase project ref: `jcgoaeumuukwjcczumzh`

## 0. How this audit was produced (evidence standard)

| Method | What it covers | Limits |
|---|---|---|
| Static review of every route, component, hook, lib, migration, edge function and config in the repo (≈8,800 LOC excl. `components/ui`) | Structure, behaviour, authorization reachable from code, schema, triggers, RLS policies | Does not prove a feature runs |
| Migration replay reading (9 files, 879 SQL lines) | Tables, enums, functions, triggers, policies as *declared in the repo* | Does **not** prove the deployed project matches (no schema introspection key available) |
| Live reachability probe with the project's *publishable* (anon) key — read-only `SELECT ... limit 1` on 10 tables | Confirms the project answers; every probe returned `HTTP 200 []` | Empty result set means either an empty dataset or RLS filtering; cannot distinguish without an authenticated/service-role key |
| Dependency install attempt | `npm ci` fails: committed `package-lock.json` is out of sync with `package.json` (details §11) | — |

**Not available in this environment:** service-role key, test accounts, deployed URL, database dump, logs/metrics, REA access. Consequently every status below is a **code-level** finding. Anything requiring a runtime click-through is marked `unverified at runtime`, and the runtime test cases that must close each gap are listed in `docs/testing/REGRESSION_AND_TEST_STRATEGY.md`.

> **Baseline claim discipline:** no finding in this document says a feature "works" unless the code path and the schema it depends on both exist and agree. Where they disagree, the finding is recorded as `partial` or `broken` with the disagreement stated.

---

## 1. Repository, framework and runtime inventory

| Item | Value | Evidence |
|---|---|---|
| App name | `tanstack_start_ts` (product name: **Stella Lumen — Office Operations**) | `package.json`, `AppSidebar.tsx` |
| Framework | TanStack Start `1.168.60` + TanStack Router `1.170.41` (file-based routes, server functions, server routes) | `package.json`, `src/routes/*`, `src/routeTree.gen.ts` (706 generated lines) |
| UI layer | React `19.2`, Vite `7.3`, Tailwind CSS `4.2` (`@tailwindcss/vite`), shadcn/Radix (46 primitives in `src/components/ui`), `lucide-react`, `recharts` 3, `sonner`, `date-fns` 4 | `package.json`, `src/components/ui/*` |
| Forms/validation | `react-hook-form` + `zod` **installed but unused in feature code** — every feature form uses plain `useState` | `src/routes/_app.claims.tsx`, `_app.tickets.tsx`, `CrudModule.tsx` (no `useForm` import outside `ui/form.tsx`) |
| State management | None (no Redux/Zustand/Query cache in use): every page holds its own `useState` and re-fetches on mount | `_app.tickets.tsx`, `_app.dashboard.tsx` |
| Auth client | `@supabase/supabase-js` `^2.104` via a proxy singleton; session storage is either `localStorage` or a Lovable editor postMessage broker | `src/integrations/supabase/client.ts`, `previewAuthStorage.ts` |
| Backend | **Supabase** (hosted Postgres + RLS + Auth + Storage + Realtime + one Deno Edge Function) | `supabase/config.toml`, migrations, `supabase/functions/ai-assistant/index.ts` |
| Hosting target | Cloudflare Workers via `@cloudflare/vite-plugin` (build-only) and `wrangler.jsonc` (`name: tanstack-start-app`, `compatibility_date: 2025-09-24`, `nodejs_compat`, entry `@tanstack/react-start/server-entry`) | `wrangler.jsonc`, `vite.config.ts` |
| Build orchestration | `@lovable.dev/vite-tanstack-config@2.28.0` wraps TanStack Start, React, Tailwind, tsconfig paths, Cloudflare, dev tagger and sandbox host/port detection | `vite.config.ts` |
| Package manager | **Ambiguous**: `bun.lockb` *and* `package-lock.json` both committed, plus `bunfig.toml`. `package-lock.json` is stale | §11 |
| Scripts | `dev` (`vite dev`), `build`, `build:dev`, `preview`, `lint` (`eslint .`), `format` | `package.json` |
| **Missing scripts** | no `typecheck` (`tsc --noEmit` exists in `tsconfig.json` but is never invoked), no `test`, no `test:e2e`, no `db:*` migration script | `package.json` |
| TypeScript | `strict: true`, `noEmit`, path alias `@/* → ./src/*`, `noUnusedLocals: false` | `tsconfig.json` |
| Lint | ESLint flat config, `typescript-eslint` recommended + react-hooks + prettier; **`@typescript-eslint/no-unused-vars` disabled** (dead code is invisible to lint) | `eslint.config.js` |
| Env vars present in `.env` (names only) | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PROJECT_ID`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`, `VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY`, `..._TRACKING_ID` | `.env` |
| Env vars referenced but **absent** locally | `SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY`, `GOOGLE_MAPS_API_KEY` | `client.server.ts`, `maps.functions.ts`, `api/public/hooks/*` |

**Runtime consequence:** with the committed `.env`, the app boots but two server routes and both AI/Maps integrations throw at call time. This is a *deployment-environment* gap, not necessarily a production gap — the deployed Worker is presumed to hold the secrets. `unverified at runtime`.

---

## 2. Module map (routes → data → backend)

### 2.1 Public surface (no login)

| Route | File | What it does | Data touched |
|---|---|---|---|
| `/` | `routes/index.tsx` | Marketing/support landing + ticket submission form; on success shows `T-####` and a magic link | `tickets` (anon INSERT), returns `ticket_number`, `access_token` |
| `/faq` | `routes/faq.tsx` | Public knowledge base list | `faq` (published only) |
| `/chat` | `routes/chat.tsx` | AI chatbot; writes transcript to DB then invokes edge function | `chatbot_conversations`, `faq`, function `ai-assistant` |
| `/ticket/$token` | `routes/ticket.$token.tsx` | Customer status view via `access_token`, public reply form, CSAT form, assigned-agent contact card | RPC `get_ticket_by_token`, `get_ticket_comments_by_token`, `get_ticket_agent_contact`; `ticket_comments` (anon INSERT), `feedback` (anon INSERT) |
| `/auth` | `routes/auth.tsx` | Email+password sign-in / **open self-signup** | `auth.users` → trigger `handle_new_user` creates `profiles` + default `staff` role |

### 2.2 Staff workspace (inside `_app` layout, auth-guarded)

| Route | File | Purpose | Tables |
|---|---|---|---|
| `/dashboard` | `_app.dashboard.tsx` | KPIs (open, overdue, avg resolution, CSAT) + status pie + category bar | `tickets`, `feedback` (client-side aggregation) |
| `/tickets` | `_app.tickets.tsx` | Ticket queue: status chips, overdue filter, text search, drill-down with comments, internal notes, AI reply draft, escalate, resolve dialog, customer magic link | `tickets`, `ticket_comments`, `faq`, function `ai-assistant` |
| `/queries` | `_app.queries.tsx` | **Legacy** client query register: create, status/priority/category edit, comments, attachments, escalate | `queries`, `query_comments`, `attachments` |
| `/actions` | `_app.actions.tsx` | Flat action/objective list (department, area, objective, responsibility, activity, due date, status) | `actions` |
| `/calls` | `_app.calls.tsx` | Call log with realtime subscription; lifecycle columns fed by the Twilio webhook | `call_logs` (realtime) |
| `/performance` | `_app.performance.tsx` | Per-employee metric vs target entries | `performance_entries` |
| `/objectives`, `/flagships` | `_app.objectives.tsx`, `_app.flagships.tsx` | Progress-tracked goals | `objectives`, `flagships` |
| `/employees`, `/meetings`, `/training` | resp. files | Staff directory, meetings, training records | `employees`, `meetings`, `training` |
| `/claims` | `_app.claims.tsx` | Expense claims with **twice-monthly payment cycles** and **dual sign-off** (management approval + office-administrator authorisation) | `claims` (+ DB trigger enforcement) |
| `/travel` | `_app.travel.tsx` | Travel claims: distance × rate (generated column), Google Maps distance lookup, dual sign-off, payment cycle | `travel_claims`, server fn `lookupDistance` |
| `/timesheets` | `_app.timesheets.tsx` | Clock in/out with DB-generated `total_hours` | `timesheets` |
| `/budget`, `/ict`, `/credentials`, `/registers` | resp. files | Budget items, ICT asset register, credentials register, generic registers (all via `CrudModule`) | `budget_items`, `ict_assets`, `credentials`, `registers` |
| `/audit` | `_app.audit.tsx` | Audit trail: module/user/action/date filters, CSV export, field-level before/after diff drawer over the JSONB payload | `audit_log` |
| `/profile` | `_app.profile.tsx` | Own profile incl. WhatsApp number used on the customer magic-link page | `profiles` |
| `/admin/faq` | `_app.admin.faq.tsx` | Knowledge-base CRUD, publish toggle | `faq` |
| `/admin/feedback` | `_app.admin.feedback.tsx` | CSAT review | `feedback` |
| `/admin/sla` | `_app.admin.sla.tsx` | Edit per-status `timeframe_hours` (the only runtime workflow configuration that exists) | `ticket_status_config` |

### 2.3 Server surface

| Endpoint | File | Auth | Notes |
|---|---|---|---|
| `POST /api/public/hooks/sla-tick` | `api/public/hooks/sla-tick.ts` | **None** (called by "pg_cron") | Service-role client; advances overdue tickets to `next_status`, else sets `escalated` |
| `POST /api/public/hooks/twilio-voice` | `api/public/hooks/twilio-voice.ts` | **None** (Twilio webhook) | Accepts form-encoded or JSON; upserts `call_logs` by `CallSid`; returns TwiML |
| `lookupDistance` server fn | `lib/maps.functions.ts` | `requireSupabaseAuth` middleware | Lovable Google-Maps connector gateway |
| `ai-assistant` edge function | `supabase/functions/ai-assistant/index.ts` | **`verify_jwt = false`** | Two modes: `suggest_reply`, `chatbot`; calls `ai.gateway.lovable.dev`; CORS `*` |

### 2.4 Design system and layout

- Two shells: `AppLayout` (sidebar + sticky header with date/time, **decorative** search box, bell with a hard-coded red dot, avatar) and bespoke headers on `/`, `/auth`, `/ticket/$token`.
- Tokens are OKLCH custom properties in `src/styles.css` (`--primary`, `--success`, `--warning`, `--chart-2`, sidebar tokens). Status/priority semantics are **duplicated** as Tailwind class maps in `_app.tickets.tsx` and `_app.queries.tsx` (`statusBadge`, `priorityBadge`).
- Repeated hand-rolled table markup (tickets, queries, audit, claims, travel, timesheets) instead of the shipped `ui/table.tsx`.
- Mobile: sidebar is `hidden md:flex` with **no mobile replacement** (no sheet/nav drawer wired) — staff on phones cannot navigate.
- Accessibility gaps: `<div onClick>`-free but `<tr onClick>` rows are not keyboard-focusable; icon-only buttons sometimes lack `aria-label`; no `aria-live` for toasts beyond sonner's own region; colour-only status signalling.

---

## 3. Database and security model (as declared in the repo)

### 3.1 Entities (28 tables, 6 enums)

`app_role(admin, manager, staff)` · `query_status` · `ticket_status` · `ticket_category` · `priority_level` · `action_status` · `generic_status`

| Domain | Tables |
|---|---|
| Identity | `profiles`, `user_roles` (+ `auth.users` trigger `handle_new_user`) |
| Query/case (v1, "legacy") | `queries`, `query_comments` |
| Query/case (v2, "tickets") | `tickets`, `ticket_comments`, `ticket_status_config` |
| Work | `actions` |
| Communication | `call_logs`, `chatbot_conversations` |
| Customer voice | `feedback`, `faq` |
| Documents | `attachments` (+ private storage bucket `attachments`) |
| Office registers | `objectives`, `meetings`, `training`, `claims`, `travel_claims`, `timesheets`, `credentials`, `ict_assets`, `employees`, `budget_items`, `flagships`, `registers` |
| Performance | `performance_entries` |
| Governance | `audit_log` |

### 3.2 Functions and triggers

`has_role`, `handle_new_user`, `log_audit` (universal JSONB before/after audit), `set_updated_at` **and** `update_updated_at_column` (two functions doing the same thing), `set_ticket_sla` (SLA clock + escalation reset), `claim_payment_due`, `enforce_claim_payment_rules`, `enforce_travel_claim_payment_rules`, and three `SECURITY DEFINER` public RPCs: `get_ticket_by_token`, `get_ticket_comments_by_token`, `get_ticket_agent_contact`.

Positive patterns worth preserving:
- `log_audit` trigger + `audit_log` with `old_value`/`new_value` JSONB and a UI diff viewer is genuinely good and rare in prototypes.
- Dual sign-off enforced **in the database** (`enforce_claim_payment_rules`), not just in the UI — the correct shape for SOP approval later.
- Generated columns (`travel_claims.amount`, `timesheets.total_hours`) keep derived money/hours in one place.
- `attachments` check constraint forces exactly one parent (`query_id XOR action_id`).

### 3.3 Authorization model

Roles live in `user_roles` (`admin` / `manager` / `staff`); the client reads them with `useAuth()` and hides buttons. **Enforcement** is RLS-only:

| Class | Examples | Policy |
|---|---|---|
| Read all | `queries`, `tickets`, `attachments`, `audit_log`, `credentials`, `claims`, `timesheets`, all office registers | `FOR SELECT TO authenticated USING (true)` |
| Write all | `tickets` UPDATE, `queries` INSERT/UPDATE, `timesheets`/`travel_claims` INSERT/UPDATE/**DELETE** | `USING (true)` / `WITH CHECK (true)` |
| Role-gated | delete on `queries`, `actions`, `call_logs`, `faq`, `tickets`; `user_roles` management; `ticket_status_config`; claims sign-off (trigger) | `has_role(auth.uid(),'admin'|'manager')` |
| Owner-gated | office registers UPDATE (`created_by = auth.uid() OR admin`), `profiles` self-update | — |
| Anonymous | `tickets` INSERT, `ticket_comments` INSERT (`is_customer AND NOT is_internal`), `feedback` INSERT, `chatbot_conversations` INSERT **and SELECT (true)**, `call_logs` INSERT **and UPDATE** | see §7 defects S-04…S-08 |

**There is no tenant, organisation, team or record-level scope anywhere in the schema.** `profiles`, `queries`, `tickets`, `claims`, `credentials` and `audit_log` have no `org_id` column. The application is single-tenant by construction. This is the single largest gap against the target design, and it is a *schema* gap, not a UI gap.

### 3.4 Data integrity observations

- Customer identity is **denormalised text** on every record: `queries.client_name/client_contact`, `tickets.customer_name/customer_email/customer_phone`, `call_logs.caller_name/caller_number`, `claims.claimant`, `timesheets.staff_member`, `travel_claims.staff_member`. No `contacts`/`accounts` table exists → the same customer cannot be reliably correlated across tickets, calls and claims.
- `tickets.assigned_to` (uuid) and `tickets.assigned_to_email` (text) are both used and can disagree; the UI edits the email only (`_app.tickets.tsx`, "Assigned to (email)").
- `actions.responsibility` is free text, not a user FK → work cannot be attributed to a person.
- `attachments` supports `queries` and `actions` only; tickets, claims, travel claims, timesheets and SOP-like procedures have **no** attachment path.
- `ticket_comments` has no FK on `author_id`; `audit_log.user_id` has no FK either (intentional for retention, but means deleted users leave unattributable rows).

---

## 4. Authentication, session and provisioning

| Control | State | Evidence |
|---|---|---|
| Password sign-in | Present | `routes/auth.tsx` → `signInWithPassword` |
| **Self-registration** | **Open to anyone with the URL** | `routes/auth.tsx` → `signUp`; trigger `handle_new_user` grants `staff` |
| Email confirmation | Whatever the Supabase project setting is (not in repo) | `supabase/config.toml` has no auth block |
| Password reset | **Not implemented** (no `resetPasswordForEmail`, no `/reset` route) | grep: absent |
| Invite / admin provisioning | **Not implemented** — there is no way to create a user except that user signing up themselves | `_app.employees.tsx` is a text table, not user management |
| Role assignment UI | **Not implemented** — roles are set by direct SQL; `user_roles` is displayed read-only in the sidebar footer | `AppSidebar.tsx`, `useAuth.ts` |
| MFA/2FA | **Not implemented** (seeded action item "Enable MFA across all user accounts" is itself a TODO) | migration 2 seed data |
| Session lifecycle | Supabase client with `persistSession` + `autoRefreshToken`; broker storage on Lovable preview zones | `client.ts`, `previewAuthStorage.ts` |
| Route protection | Client-side `beforeLoad` in `_app.tsx` (`supabase.auth.getUser()` → redirect) **plus** a second guard in `AppLayout` (`useAuth` → `<Navigate>`) | duplicate/defence-in-depth, but both are client-side |
| Server-side auth | `requireSupabaseAuth` middleware verifies the bearer token with `getClaims` — used by exactly **one** server function (`lookupDistance`) | `auth-middleware.ts`, `maps.functions.ts` |
| Login audit | Client-initiated `logAudit({module:'auth',action:'login'})` only on the password path, best-effort, not awaited on failure | `lib/audit.ts`, `routes/auth.tsx` |

**Risk:** self-signup + "read all to authenticated" means any person who can reach `/auth` obtains read access to the entire office dataset — including `credentials` (system + username + notes), `claims`, `timesheets`, `audit_log`, all tickets and all attachments. See `docs/security/THREAT_MODEL.md` T-01.

---

## 5. Files, storage, imports and exports

- Single private bucket `attachments`; object path `{userId}/{uuid}-{filename}`; upload/download/delete only via the `Attachments` component on `/queries` and `/actions`.
- **No versioning, no metadata beyond mime/size, no classification, no tags, no share grants, no retention, no preview, no content search.** Deleting an attachment deletes the storage object first, then the row; a failed row delete orphans the file (no compensating job).
- `storage.objects` SELECT policy allows *any authenticated user* to read *any* object in the bucket — every user can download every attachment once they learn the path, and the `attachments` table exposes all paths to every user.
- Exports: CSV export exists only on the audit trail (`_app.audit.tsx`, `exportCsv`, client-side blob). No other module exports.
- Imports: none. No `ImportJob`/`ExportJob` concept.
- Serving: signed URLs with 60 s TTL (`createSignedUrl`) — correct primitive, wrong scope.

---

## 6. Integrations, notifications and AI

| Integration | State | Evidence |
|---|---|---|
| Twilio-compatible voice webhook | Present, **unauthenticated and unsigned** | `api/public/hooks/twilio-voice.ts` |
| Supabase Realtime | Present for `call_logs` only | migration 5 `ALTER PUBLICATION supabase_realtime ADD TABLE public.call_logs` |
| Lovable AI gateway (chat + reply drafting) | Present via edge function, **`verify_jwt=false`**, CORS `*` | `supabase/config.toml`, `functions/ai-assistant/index.ts` |
| Google Maps distance (travel claims) | Present via Lovable connector gateway; needs `LOVABLE_API_KEY` + `GOOGLE_MAPS_API_KEY` | `lib/maps.functions.ts` |
| Email (transactional) | **Not present.** No email provider, no templates, no queue. Customer magic link is displayed in the browser only — a customer who does not save it cannot recover their ticket | grep: no mailer |
| Notifications | **Not present as a mechanism.** Bell icon is decorative; `/admin/sla` copy promises "the assignee + admin are notified" — nothing sends anything | `AppLayout.tsx`, `_app.admin.sla.tsx` |
| Webhooks (outbound) | None | — |
| Calendar | Not present | — |
| SLA scheduler | `sla-tick` route exists but nothing in the repo schedules it (no `pg_cron` SQL, no Worker cron in `wrangler.jsonc`) | migration files contain no `cron.schedule` |

---

## 7. Defects and risk register (critical first)

Severity: **S1** = data exposure or destructive abuse, **S2** = broken/lossy behaviour, **S3** = quality/maintainability.

| ID | Sev | Finding | Evidence | Consequence |
|---|---|---|---|---|
| S-01 | S1 | **Open self-signup grants full read of the office dataset.** `signUp` is public; new users get `staff`; every business table is `SELECT ... USING (true)` for `authenticated`. | `routes/auth.tsx`, migration 1 policies, migration 4 loop | Any visitor becomes an insider. `credentials`, `claims`, `audit_log`, all customer data readable. |
| S-02 | S1 | **`sla-tick` is an unauthenticated public POST that mutates every overdue ticket** with the service role. | `api/public/hooks/sla-tick.ts` | Anyone can drive ticket status forward/into escalation repeatedly; SLA data becomes untrustworthy; cheap DoS on workflow state. |
| S-03 | S1 | **`twilio-voice` webhook is unauthenticated and does not verify `X-Twilio-Signature`.** | `api/public/hooks/twilio-voice.ts` | Forged calls/recordings/phone numbers written to `call_logs`; combined with S-04, anonymous writes bypass RLS entirely. |
| S-04 | S1 | **Anonymous UPDATE on `call_logs`:** policy `public update call by sid` is `FOR UPDATE TO anon USING (call_sid IS NOT NULL)`. | migration 5 | Any anonymous client with the publishable key can rewrite the caller name/number/recording of any logged call that has a SID. |
| S-05 | S1 | **`chatbot_conversations` is world-readable** (`FOR SELECT TO anon USING (true)`) and writable by anon. | migration 4 | Public read of every support transcript. Privacy/POPIA exposure. |
| S-06 | S1 | **`ai-assistant` runs with `verify_jwt = false` and `Access-Control-Allow-Origin: *`.** | `supabase/config.toml`, `functions/ai-assistant/index.ts` | Open LLM proxy: any third-party page can spend the owner's AI credits and use the function as a free chat backend. |
| S-07 | S1 | **Every `audit_log` row is readable by every authenticated user**, and `log_audit` snapshots the *entire* row — including customer PII and `credentials` notes. | migration 1, `_app.audit.tsx` | Audit becomes a PII/lookup surface; least privilege violated. |
| S-08 | S1 | **`credentials` register is a plaintext-adjacent shared secret index** (system, username, notes) with read-all and owner/admin update. | migration 4 | One compromised staff account enumerates every system account. Not a vault; must be replaced by an audited secret reference. |
| S-09 | S2 | **Two parallel case systems**: `queries` (`/queries`, labelled "Queries (legacy)") and `tickets`. Different status enums (`waiting_on_client` vs `pending`), different comment tables, different numbering (`Q####` vs `T-####`), no link between them. | migrations 1 & 4, `_app.queries.tsx`, `_app.tickets.tsx` | Cannot report a single query pipeline; work is split and double-entered. This is the core consolidation problem. |
| S-10 | S2 | **SLA clock resets on every status change** (`set_ticket_sla` sets `sla_due_at = now() + hours` and clears `escalated`) | migration 4 | Time-to-resolve is not measured from intake; escalation disappears on any touch; "SLA compliance" KPIs are not defensible. |
| S-11 | S2 | **Nothing schedules `sla-tick`** — no `pg_cron` or Worker cron in the repo. | migrations, `wrangler.jsonc` | Auto-advance/escalation silently does not run unless configured out-of-band. |
| S-12 | S2 | **No email at all**: magic link, resolution summary, escalation and CSAT are never sent. `/admin/sla` promises notification. | codebase-wide | Customers depend on the browser tab; escalations notify nobody. |
| S-13 | S2 | **Global search box in the header does nothing** (uncontrolled input, no handler). | `AppLayout.tsx` | Users believe search exists. |
| S-14 | S2 | **Attachments are readable by all staff regardless of record ownership**, and unattached to tickets/claims/travel. | migration 3 storage/table policies | Document leak surface; no document domain. |
| S-15 | S2 | **Duplicate deadline mechanisms**: `queries.escalated` (no clock), `tickets.sla_due_at`, `actions.due_date`, `claims.payment_due_date`, `travel_claims.payment_due_date`, `training.expires_on`, `ict_assets.warranty_expires`. | schema | No single deadline/notification service; seven bespoke implementations. |
| S-16 | S2 | **Dead space in the app**: `flagships`, `objectives`, `registers`, `budget_items` are generic CRUD with no relationship to queries, work or documents. | `_app.*.tsx` via `CrudModule` | Trial balloon modules; risk of "disconnected mini-apps" the target design forbids. |
| S-17 | S2 | **AI is a black box with no guardrails**: no prompt-injection handling, no rate limit, no per-user quota, no model allow-list, no audit of AI-generated content beyond a boolean `is_ai_suggested`. | `functions/ai-assistant/index.ts` | Cost and output-quality risk; AI drafts cannot be audited. |
| S-18 | S3 | **No tests of any kind, no CI**, no typecheck script. | repo-wide | Every change is unverified; Stage B cannot proceed safely without a baseline. |
| S-19 | S3 | **Stale, duplicated lockfiles** — `npm ci` fails; `bun.lockb` cannot be validated here. | §11 | Builds are not reproducible; "works on my machine" drift. |
| S-20 | S3 | **Dead code and lint blind spots**: `@typescript-eslint/no-unused-vars` off; `_app.admin.sla.tsx` ends with `function _l(){}` and `void Label`; unused `zod`/`react-hook-form`; two `updated_at` trigger functions. | `eslint.config.js`, `_app.admin.sla.tsx`, migration 1 vs 2 | Rot hides real defects. |
| S-21 | S3 | **Duplicated status/priority presentation** in two route files; badge maps drift from the enum when a status is added. | `_app.tickets.tsx`, `_app.queries.tsx` | Visual inconsistency, missed cases. |
| S-22 | S3 | **Client-side aggregation** on `/dashboard` loads every ticket to compute four KPIs; list pages `select('*')` with no pagination. | `_app.dashboard.tsx`, `_app.tickets.tsx` | Breaks quietly as volume grows; no index-driven aggregates. |
| S-23 | S3 | **Metadata says "Lovable App"** in the root head (`title`, author, og) — the shipped product identity is not set. | `routes/__root.tsx` | Wrong titles in browser/SEO/share cards. |
| S-24 | S3 | **Mobile workspace is unreachable**: sidebar hidden below `md`, no drawer. | `AppSidebar.tsx`, `AppLayout.tsx` | Frontline phone use fails. |
| S-25 | S3 | **Ambiguous assignee identity**: `tickets.assigned_to` vs `assigned_to_email`; UI writes the email only. | migration 4, `_app.tickets.tsx` | Assignment reporting and access control cannot be trusted. |
| S-26 | S3 | **`previewAuthStorage` broker** posts session tokens to a parent frame on Lovable preview domains. Intended for the Lovable editor, but it is production code on every host decision path. | `previewAuthStorage.ts` | External review needed before this app is hosted off-Lovable; keep behind a capability flag. |
| S-27 | S3 | **No error boundaries, no loading skeletons on most pages, no empty states on several tables**; failures surface only as toasts. | routes | Poor failure UX, invisible breakage. |

### 7.1 Code-level correctness bugs

1. `_app.tickets.tsx` — status `Select` contains a no-op tail: `{...(v === "resolved" && !t.resolution_summary ? {} : {})}`, and marking resolved from the dropdown bypasses the `ResolveDialog`, so a ticket can be resolved with **no** resolution summary (contradicting the resolve dialog's own validation).
2. `_app.claims.tsx` — `patch(r, { management_approved: true, status: "under_review" })`: `under_review` is not a value in any documented status set, and `claims.status` is free text, so status vocabulary is unconstrained.
3. `set_ticket_sla` clears `escalated` on **any** status change, including the auto-advance performed by `sla-tick` — so auto-escalation is immediately undone by auto-advance.
4. `sla-tick` reads `ticket_status_config.next_status` and advances, but `resolved → closed` advance ignores `resolved_at` semantics and can close a ticket 168 h after resolution with no audit reason field.
5. `attachments` delete: object removed before row; a policy failure on the row delete leaves an orphaned object with no retry.
6. `_app.queries.tsx` — `<Attachments queryId={q.id} />` is rendered **inside** the comment block's flex row, producing a nested layout artifact (visible in the JSX nesting: the attachments component sits inside the `flex gap-2` comment composer div).
7. `useAuth` subscribes in an effect and separately calls `getSession()`, so `roles` can be set twice and briefly render stale-permissive UI (cosmetic only, given RLS is the real gate).
8. `logAudit` writes with the *user's* session; `audit_log` has no INSERT policy, so client-originated login events are **silently dropped** by RLS. Login auditing therefore does not work at all — the code exists but cannot succeed.
9. `_app.admin.sla.tsx` `save()` loops awaited updates with no transaction and no error check; partial saves report "saved".
10. `travel_claims`/`timesheets` allow any authenticated user to delete rows (`USING (true)`), bypassing the owner/admin pattern used elsewhere.

---

## 8. End-to-end journey trace (truth table)

Legend: **✔** code path + schema agree · **◐** partial/shape mismatch · **✘** absent · `?` runtime unverified

| # | Journey (from the consolidation prompt) | Trace | Status |
|---|---|---|---|
| 1 | Requester submits a query → reference, classification, assignment, SLA starts | `/` form → `tickets` INSERT (anon) → `ticket_number` seq, `set_ticket_sla` sets `sla_due_at` from `ticket_status_config`. **No auto-assignment, no routing rule, no email acknowledgment.** | ◐ |
| 2 | Agent opens query, sees customer/contact, previous queries, documents, required SOP | Ticket drawer shows customer strings; **no account/contact record, no history view, no SOP concept**; attachments not supported on tickets | ✘ (history/SOP) — ✘ (docs on tickets) |
| 3 | Agent launches SOP checklist, steps record assignee/timestamp/outcome/evidence | No SOP/SOPVersion/WorkflowRun tables or UI | ✘ |
| 4 | Agent creates tasks from the query without touching SLA | `actions` table exists but has **no** `query_id`, so work cannot be created from or linked to a query | ✘ |
| 5 | Manager escalates/reassigns; audit records who/what/why | Escalate toggles + assignee email editable; `log_audit` captures before/after; **no reason field, no reassignment history UI** | ◐ |
| 6 | Account manager sees all related queries, opportunities, interactions, documents | No account entity; `/calls` and `/tickets` cannot be joined to a customer | ✘ |
| 7 | Upload document to a query with versioning, metadata, access control, audit | Upload/metadata/audit ✔ for `queries`; **no versioning, no ACL, no classification**; tickets unsupported | ◐ |
| 8 | Process owner revises SOP; existing runs keep their version | No SOP domain | ✘ |
| 9 | Manager dashboards across volume, SLA, workload, projects, documents, SOP compliance | Volume/status/category/CSAT only, client-side; **no SLA compliance %, no workload, no project/document/SOP analytics** | ◐ |
| 10 | Admin configures statuses, categories, SLAs, fields, roles, automation without code | Only `timeframe_hours` editable; statuses/categories are enums or hard-coded arrays; no custom fields, no automation | ✘ |
| 11 | Global search across permitted records, never leaking outside scope | Header search is inert; per-page substring filters only; no scope model exists to enforce | ✘ |

---

## 9. Deployment, configuration and observability

- **Two runtimes must line up:** the Worker (`wrangler.jsonc`) serves SSR + `/api/public/hooks/*`; Supabase serves Postgres/Auth/Storage/Realtime/Edge Function. There is **no documented environment matrix** in the repo, no `README.md`, no `.env.example`.
- Secrets are referenced (`SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY`, `GOOGLE_MAPS_API_KEY`) but not documented anywhere in-repo; a new developer cannot deploy.
- `.env` is committed to the repository (it is **not** in `.gitignore`) with a live project URL and publishable key. The publishable key is not a secret by design, but committing `.env` invites accidental secret commits later. `.gitignore` **does** exclude `.dev.vars`.
- No CI: no `.github/workflows`, no pre-commit, no branch protection evidence.
- Observability: `console.error` in the edge function; toast messages on the client; no structured logs, no metrics, no alerting, no uptime checks, no error tracking (Sentry or similar), no request IDs.
- Backups/DR: relies entirely on the Supabase plan; no PITR verification, no restore runbook, no data-retention job.

---

## 10. Performance and volume assumptions

- Every list view fetches the whole table (`select('*')`) and filters in the browser. `/audit` caps at `limit(1000)`, silently truncating history.
- Indexes declared: `tickets(status|assigned_to|customer_email|sla_due_at partial)`, `audit_log(module|user|created_at)`, `attachments(query_id|action_id)`, `ticket_comments(ticket_id)`, `feedback(ticket_id)`, `chatbot_conversations(session_id, created_at)`, `call_logs(call_sid|call_status)`.
- Missing indexes for real use: `queries(status)`, `queries(assigned_to)`, `queries(created_at)`, `actions(due_date)`, `claims(payment_due_date)`, `travel_claims(claim_date)`, `timesheets(entry_date, staff_member)`.
- No pagination contract, no `keyset` paging, no aggregate RPCs → the dashboard is O(n) in tickets per load.

---

## 11. Build/toolchain findings (reproducibility)

```
$ npm ci
npm error code EUSAGE
npm error `npm ci` can only install packages when your package.json and package-lock.json
npm error Invalid: lock file's @lovable.dev/vite-tanstack-config@1.2.0 does not satisfy 2.28.0
npm error Missing: @supabase/supabase-js@2.120.0 from lock file
npm error Invalid: lock file's @tanstack/react-router@1.168.21 does not satisfy 1.170.41
npm error Invalid: lock file's @tanstack/react-start@1.167.39 does not satisfy 1.168.60
npm error Missing: nitro@3.0.260603-beta from lock file
npm error Invalid: lock file's recharts@2.15.4 does not satisfy 3.11.3
```

`package-lock.json` predates the dependency bumps in the last commits (`e8f590f` "Update @lovable.dev/vite-tanstack-config to 2.28.0"). The repo also carries `bun.lockb`, which is the lockfile Lovable's toolchain uses. **Phase 0 must pick one package manager, regenerate its lockfile, add `typecheck`/`test` scripts and a CI job**, otherwise no later phase can claim a verified build.

For this audit's dev-server check the install was performed with `npm install --no-package-lock` so the committed lockfiles were left untouched.

---

## 12. What is sound and must be preserved

1. **`audit_log` + `log_audit` trigger + the before/after diff UI** — extend it, don't replace it.
2. **DB-enforced dual sign-off for claims** — the template for SOP publication approval and document access revocation.
3. **Generated columns for money/hours** and the `claim_payment_due` SQL function — finance rules belong in one place.
4. **Magic-link customer view (`/ticket/$token`) with `SECURITY DEFINER` token RPCs** — a good public read pattern; keep the token model, add expiry/rotation.
5. **`requireSupabaseAuth` middleware** — the existing, correct server-side auth primitive; extend it rather than inventing another.
6. **`ticket_status_config` as data** — the first step towards configurable lifecycle; generalise it instead of hard-coding enums.
7. **The visual design language** (OKLCH tokens, sidebar groups, KPI cards) — the unified product should extend it, not restyle it.
8. **Realtime on `call_logs`** — the pattern to reuse for notifications and run-tracking.

---

## 13. Unknowns that require owner input or production access

| Unknown | Why it matters | How to close |
|---|---|---|
| Deployed schema vs repo migrations (drift) | All migration advice is unsafe if production already diverged | `supabase db diff` / schema dump with read-only credentials |
| Row counts and real data volumes | Drives index/pagination decisions | Read-only count queries |
| Supabase auth settings (confirm email, password policy, rate limits) | Determines S-01 blast radius | Project settings export |
| Whether `sla-tick` is actually scheduled | S-11 impact | Check `cron.job` / Worker triggers |
| Whether `.env` in repo is the production project | Secret hygiene | Owner confirmation (project ref `jcgoaeumuukwjcczumzh`) |
| Who the tenant(s) are — one company or many | Decides whether Phase 1 introduces `organisations` as a data migration or just a column | Owner decision D-01 |
| POPIA role (responsible party vs operator) and retention periods | Drives deletion/export design | Owner + legal review |
| REA access to reference products | Comparison matrix confidence | Owner decision D-04 |

---

## 14. Verdict

The prototype is a **solid single-tenant support desk** with three unusually mature pieces (audit trail, DB-enforced dual sign-off, magic-link customer view) wrapped in a large amount of **unconnected office CRUD**. It has **no CRM, no work management, no document lifecycle and no SOP domain**, and its authorization model cannot support the "one shared identity, organisation, team, role and permission model" the unified platform requires: there is no organisation, no record scope, and self-signup hands out read access to everything.

Consolidation is therefore **not a rewrite**. It is: (a) close eight S1 exposures, (b) pick one canonical case entity and fold the other into it, (c) add organisation + record scoping + real provisioning, then (d) build CRM → work → documents → SOP on top of the corrected case spine, reusing `audit_log`, the claims dual-sign-off pattern and the magic-link read model.
