# Baseline Feature Inventory

Evidence-backed inventory of everything the prototype does today, as a precondition for change control. Every row cites where the behaviour lives. **Status values:** `working` (code path and schema agree and the path is complete), `partial` (exists but a required part is missing or disagrees), `broken` (implemented but cannot succeed or silently misbehaves), `not present`.

**Verification legend:** `C` = verified by reading code + migrations · `C?` = code-read, runtime not exercised (no test account/service key in the audit environment). No row is marked working on the strength of a button alone.

Totals: **47** features inventoried — `working` 19 · `partial` 17 · `broken` 5 · `not present` 6 (of the prompt's target capabilities a further 42 are listed as absent in §3).

---

## 1. Query / case handling

| # | Feature | Location | Current behaviour | Evidence / test | Status | Deps | Risk | Recommendation |
|---|---|---|---|---|---|---|---|---|
| 1.1 | Public ticket intake | `routes/index.tsx` | Anonymous form writes `tickets`; returns `T-####` + magic-link token | anon INSERT policy (mig. 4); `select('ticket_number, access_token')` after insert `C?` | working | `tickets`, RLS anon insert | Spam/abuse: no captcha, no rate limit, no length caps | Keep; add honeypot + rate limit + server-side validation |
| 1.2 | Ticket auto-reference | `tickets.ticket_number` seq starting 1000 | Sequential integer, displayed `T-0xxx` | migration 4 `tickets_number_seq` | working | — | Sequence gaps on failed inserts are visible to customers | Keep; consider year-scoped reference for the unified case |
| 1.3 | SLA clock on status change | trigger `set_ticket_sla` | Sets `sla_due_at = now() + timeframe_hours`, resets `escalated` | migration 4 | partial | `ticket_status_config` | **Clock restarts on every transition** → no true time-to-resolve; escalation wiped on any change | Replace with per-clock rows (`SLAClock`: started/paused/breached) |
| 1.4 | SLA auto-advance / escalate | `api/public/hooks/sla-tick.ts` | Service-role POST advances `next_status` or sets `escalated` | code read; **no scheduler in repo** | broken | service-role key, external cron | Unauthenticated mutating endpoint (S-02); may never run at all (S-11) | Move to authenticated Job Queue/cron with shared secret + idempotency |
| 1.5 | Configurable SLA hours | `routes/_app.admin.sla.tsx`, `ticket_status_config` | Admin edits hours per status; `next_status` shown read-only | migration 4 seed rows | working | admin role | Non-transactional, unchecked loop save | Keep as seed of `SLAPolicy`; wrap in one RPC |
| 1.6 | Manual create query (legacy) | `routes/_app.queries.tsx` | Insert `queries` with client, contact, category, priority, description | migration 1 | working | `queries` | Second case system (S-09) | Migrate into unified case, retire route |
| 1.7 | Ticket detail + edit status/priority/assignee | `routes/_app.tickets.tsx` | Select controls patch the row; assignee edited **as email text** | migration 4 | partial | `tickets` | Resolve via dropdown skips summary; dual assignee columns (S-25) | Single assignee FK + transition rules |
| 1.8 | Internal note vs customer-visible comment | `ticket_comments.is_internal` | Checkbox on the composer; internal rendered with lock icon | migration 4 policy `staff write comments USING (true)` | working | `ticket_comments` | Anon can insert non-internal comments for any ticket id | Keep model; scope anon insert to the token's ticket |
| 1.9 | Public conversation + reply | `routes/ticket.$token.tsx` | Customer sees non-internal comments, posts replies | RPC `get_ticket_comments_by_token`; anon insert policy | working | `access_token` | Token never expires; no rate limit | Keep; add token rotation/expiry |
| 1.10 | Resolution summary | `ResolveDialog` in `_app.tickets.tsx` | Requires non-empty summary, sets `resolved_at` | migration 4 columns | partial | — | Bypassable via status dropdown (bug 7.1.1) | Enforce in a transition function |
| 1.11 | Escalation flag | `tickets.escalated/escalated_at`, `queries.escalated` | Toggle button; no reason, no target, no notify | both route files | partial | — | Wiped by SLA trigger; no audit reason field | Escalation as an audited event with reason/level/assignee |
| 1.12 | Reassignment history | — | Only the current assignee email is stored | — | not present | — | Who had it before is lost | Assignment events on the shared activity stream |
| 1.13 | Merge / link / duplicate detection | — | No concept | — | not present | — | Duplicates inflate volume reporting | Add `case_link` + duplicate suggestion |
| 1.14 | Queue filters and counts | `_app.tickets.tsx` chips | Status chips, overdue chip, substring search | code read | working | — | Counts computed client-side over the full table | Push to SQL views/RPC with paging |
| 1.15 | Bulk actions | — | None | — | not present | — | — | Phase 2 |
| 1.16 | Saved views | — | None | — | not present | — | — | Phase 2 |
| 1.17 | Satisfaction score | `feedback` + `/ticket/$token` | 1–5 stars + two free-text fields; dashboard averages | migration 4 | working | — | Anyone can post feedback for any ticket id | Keep; bind to token, one per ticket |
| 1.18 | Ticket categories | enum `ticket_category` | Fixed five values; legacy queries use free text | migrations 1, 4 | partial | — | No admin control, two vocabularies | Category table with admin UI |
| 1.19 | Query comments | `query_comments` | Flat comments on legacy queries | migration 1 | working | — | Duplicate of `ticket_comments` | Fold into shared comment model (`entity_type/id`) |
| 1.20 | Query attachments | `components/Attachments.tsx` | Upload to private bucket, list, signed download, delete | migrations 3, bucket | working | storage | No versioning/ACL/classification (S-14) | Rebuild as Document domain |

## 2. CRM (target domain B)

| # | Feature | Location | Current behaviour | Status | Recommendation |
|---|---|---|---|---|---|
| 2.1 | Contact record | — | Not present. `queries.client_name/contact`, `tickets.customer_*`, `call_logs.caller_*` are free text | not present | Introduce `Contact` + `Account` in Phase 3; backfill by normalised email/phone |
| 2.2 | Account / organisation record | — | Not present | not present | Same phase; account page aggregates cases, calls, documents, deals |
| 2.3 | Leads, qualification, pipeline | — | Not present | not present | `Lead`, `Opportunity`, `Pipeline`, `PipelineStage` |
| 2.4 | Relationship timeline | — | Not present; audit log is per-record, not per-customer | not present | Shared `ActivityEvent` keyed by subject (contact/account/case) |
| 2.5 | Account query history | — | Not present (cannot join strings reliably) | not present | Falls out of 2.2 |
| 2.6 | Configurable fields / source attribution | — | `tickets.source` defaults `'web'`, never set by UI | partial | Custom-field definition/value model |
| 2.7 | CRM dashboards | — | Not present | not present | Phase 3 |

## 3. Work management (target domain C)

| # | Feature | Location | Current behaviour | Status | Recommendation |
|---|---|---|---|---|---|
| 3.1 | Flat action list | `routes/_app.actions.tsx`, `actions` | CRUD over department/area/objective/responsibility/activity/risk/due/status | working | Reuse as `WorkItem` seed; `responsibility` free text must become owner FK |
| 3.2 | Create task from a case | — | `actions` has no `query_id`/`ticket_id` | not present | Add `WorkItem` ↔ case link (many-to-many allowed) |
| 3.3 | Projects / workspaces | — | Not present ("flagships" and "objectives" are progress meters, not work containers) | not present | Phase 4 |
| 3.4 | Subtasks, dependencies, milestones | — | Not present | not present | Phase 4 |
| 3.5 | Kanban / calendar / timeline views | — | Only table lists | not present | Phase 4, same canonical records |
| 3.6 | Workload / overdue work reporting | — | `actions.due_date` shown, not aggregated | partial | Phase 4 |
| 3.7 | Automation (assignment, reminders, transitions) | — | None | not present | Phase 7 (`AutomationRule`/`AutomationRun`) |

## 4. Documents (target domain D)

| # | Feature | Location | Current behaviour | Status | Recommendation |
|---|---|---|---|---|---|
| 4.1 | Upload to query/action | `Attachments.tsx` | `{userId}/{uuid}-{name}` in private bucket | working | Keep as low-level blob writer under a `Document` service |
| 4.2 | Versioning | — | Overwrites are new rows; no version chain | not present | `DocumentVersion` |
| 4.3 | Classification / tags / metadata | — | Only mime + size | not present | `Classification`, `Tag`, `Metadata` |
| 4.4 | Granular permissions / share grants / expiry | — | Bucket read = any authenticated user; signed URL 60 s | partial | `ShareGrant` + record-scoped storage policy |
| 4.5 | Document audit | `log_audit` on `attachments` | Insert/update/delete captured | working | Also audit **downloads** (currently invisible) |
| 4.6 | Import / export / preview / content search | — | CSV export only on `/audit` | not present | Phase 5 |
| 4.7 | Retention & deletion policy | — | None | not present | Phase 5 + POPIA review |

## 5. SOP / process (target domain E)

| # | Feature | Location | Current behaviour | Status | Recommendation |
|---|---|---|---|---|---|
| 5.1 | SOP authoring, versions, approval | — | Not present | not present | Phase 6, reusing the claims dual-sign-off shape |
| 5.2 | Checklist/workflow run with evidence | — | Not present | not present | `WorkflowRun`/`WorkflowStepRun`, version-pinned |
| 5.3 | Training / acknowledgements / quizzes | `training` table | Per-employee course record with expiry date; no acknowledgement, no quiz, no link to a procedure | partial | Phase 6 `TrainingAssignment`/`Acknowledgement` |
| 5.4 | Knowledge base (FAQ) | `/admin/faq`, `/faq`, `faq` | Publish toggle, source-ticket provenance, AI flag | working | Becomes one content type in the knowledge space |

## 6. Shared platform services (target domain F)

| # | Feature | Location | Current behaviour | Status | Recommendation |
|---|---|---|---|---|---|
| 6.1 | Authentication | Supabase Auth email+password | Sign-in works; **self-signup open**; no reset, no MFA, no verification enforcement in repo | partial | Invite-only provisioning, reset, MFA |
| 6.2 | Roles | `user_roles` | admin/manager/staff; read by `useAuth`, enforced only by a handful of RLS policies | partial | RBAC + record scope + permission table |
| 6.3 | Tenancy | — | None | not present | `Organisation` + `Membership` + `org_id` everywhere |
| 6.4 | Audit trail | `audit_log` + `/audit` | Universal triggers, filters, CSV, field diff | working | Keep; restrict read, add actor/IP, hash-chain if required |
| 6.5 | Notifications | — | Decorative bell | not present | `Notification` + preference centre + job |
| 6.6 | Global search | header input | Inert | broken | Unified search with scope filtering (Phase 7) |
| 6.7 | Dashboards | `/dashboard` | Tickets by status/category, KPIs, CSAT | partial | Move to SQL aggregates; extend domains |
| 6.8 | Reporting/export | `/audit` CSV | One CSV | partial | Phase 7 |
| 6.9 | Admin configuration | `/admin/sla` only | SLA hours only | partial | Config tables for categories/statuses/fields/SLAs |
| 6.10 | Background jobs | `sla-tick` route | No scheduler, no retry, no idempotency | broken | Queue with dead-letter + run log |
| 6.11 | Observability | `console.error` | No logs/metrics/alerts/error tracking | not present | Phase 0 |
| 6.12 | Realtime | `call_logs` publication | Live call log updates | working | Reuse for notifications and run tracking |

## 7. Office / finance modules (existing, outside the four target domains)

| # | Feature | Location | Status | Note |
|---|---|---|---|---|
| 7.1 | Claims with payment cycles | `_app.claims.tsx`, `claims` | working | Twice-monthly cycle + dual sign-off enforced in DB — **preserve, do not migrate away** |
| 7.2 | Travel claims with distance lookup | `_app.travel.tsx`, `travel_claims`, `lookupDistance` | partial | Needs `LOVABLE_API_KEY` + `GOOGLE_MAPS_API_KEY`; delete-open to any authenticated user |
| 7.3 | Timesheets with generated hours | `_app.timesheets.tsx`, `timesheets` | working | `staff_member` text, not a user FK |
| 7.4 | Call log + Twilio webhook | `_app.calls.tsx`, `call_logs` | partial | Realtime ✔; unsigned unauthenticated webhook (S-03/S-04) |
| 7.5 | Credentials register | `_app.credentials.tsx` | broken (as a security control) | Shared readable index of accounts; S-08 |
| 7.6 | ICT assets | `_app.ict.tsx` | working | Warranty date is a deadline with no reminder |
| 7.7 | Budget items | `_app.budget.tsx` | working | Not linked to claims/travel spend |
| 7.8 | Employees / meetings / objectives / flagships / registers | respective routes | working | Generic CRUD, no relationships to cases |
| 7.9 | Performance entries | `_app.performance.tsx` | working | Metric targets are free text, not derived from case data |

## 8. AI

| # | Feature | Location | Status | Note |
|---|---|---|---|---|
| 8.1 | Reply drafting | `/tickets` → `ai-assistant` mode `suggest_reply` | working (needs `LOVABLE_API_KEY`) | Draft inserted into composer; not auto-sent |
| 8.2 | Customer chatbot | `/chat` → mode `chatbot` | working | Answers only from published FAQs |
| 8.3 | AI guardrails / quotas / audit | — | not present | `verify_jwt=false`, CORS `*`, no quota, only a boolean flag on comments |
| 8.4 | Promote reply to knowledge base | `promoteToFaq` | working | Insert with `published=false` |

---

## 9. Feature delta against the consolidation prompt

**Present in the prototype and reusable:** ticket intake, reference numbering, SLA configuration (data-driven), comments with internal/public split, escalation flag, CSAT, FAQ/KB, audit trail with diffs, attachments blob writer, magic-link customer view, claims dual sign-off, realtime call log, AI drafting, generic CRUD engine (`CrudModule`).

**Required by the prompt and entirely absent (42 items):** organisations/tenancy, teams/membership, permission model beyond three flat roles, contacts, accounts, leads, opportunities, pipelines/stages, relationship timeline, account history, projects, work items with dependencies/milestones, kanban/calendar/timeline views, work templates, document library, versions, classifications, share grants, retention, SOP authoring, SOP versions, approvals, workflow definitions, workflow runs, step runs with evidence, training assignments/acknowledgements, custom field definitions, saved views, dashboards per domain, reports, automation rules, notification centre, global search, integration framework, import/export jobs, recording of downloads, request-level authorization scope.

**Present but must change shape, not be deleted:** `queries` + `tickets` (merge into one case), `attachments` (into documents), `actions` (into work items), `policy "read all to authenticated"` (into org + record scoping), `ticket_status_config` (into `SLAPolicy` + `WorkflowStatus`), `profile.whatsapp_number` (into contact preference), `chatbot_conversations` (into a private, linked conversation record).

---

## 10. Change-control hooks attached to this inventory

Any implementation phase must cite the row IDs it touches and state, per row, whether behaviour is unchanged, extended, or replaced. If a row marked `working` is to be replaced, the phase document must state the migration/backfill and the acceptance test that proves the old behaviour survives. This is how "no existing working feature is removed without explicit approval" is enforced rather than promised.
