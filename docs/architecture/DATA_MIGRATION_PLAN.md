# Data Migration Plan

**Principle: no data loss, no destructive change, everything reversible.** Every step below has a verification query and a backout. Nothing in this plan may be executed against production until a fresh backup has been taken and a restore has been proven (§2).

## 1. Migration principles

1. **Additive first.** New tables/columns are added; nothing is dropped in the same release that stops using it.
2. **Dual-write, then backfill, then switch reads, then retire.** Never "rename and hope".
3. **Backfill in batches** with an idempotent script; safe to re-run; records progress.
4. **Verification is part of the migration**, not a follow-up: row counts, checksums, spot samples, and a negative test (no orphaned children).
5. **Every migration is forward-only**, with a documented compensating action (not a Down script that pretends to restore data).
6. **No production mutation during business hours** for the case-spine consolidation (Phase 2); schedule a maintenance window and announce it.

## 2. Preconditions (blocking)

- [ ] `supabase db diff` between repo migrations and the **live** schema produces an empty diff, or the differences are documented and reconciled. *(Unknown today — audit §13.)*
- [ ] A backup exists and **a restore into a scratch project has been completed and verified** (row counts per table match within tolerance).
- [ ] Row counts per table recorded as the baseline (`docs/discovery/BASELINE_FEATURE_INVENTORY.md` companion artifact).
- [ ] `pg_dump --schema-only` archived in the release folder.
- [ ] All Phase 0 security fixes deployed, because migration work will touch RLS.
- [ ] Owner has approved D-09 (keep, don't delete) and D-02 (legacy visibility during migration).

## 3. Phase 1 — tenancy and identity (additive, low risk)

```sql
-- 1.1 organisations + membership
CREATE TABLE organisation (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
  slug text UNIQUE, timezone text DEFAULT 'Africa/Johannesburg', created_at timestamptz DEFAULT now());
INSERT INTO organisation (name, slug) VALUES ('Stella Lumen', 'stella-lumen');   -- single org seed

CREATE TABLE membership (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organisation(id), user_id uuid NOT NULL REFERENCES auth.users(id),
  role_key text NOT NULL DEFAULT 'staff', status text NOT NULL DEFAULT 'active',
  UNIQUE (org_id, user_id));

INSERT INTO membership (org_id, user_id, role_key)
SELECT (SELECT id FROM organisation WHERE slug='stella-lumen'), u.id,
       COALESCE((SELECT role::text FROM public.user_roles r WHERE r.user_id=u.id ORDER BY
         CASE r.role WHEN 'admin' THEN 1 WHEN 'manager' THEN 2 ELSE 3 END LIMIT 1), 'staff')
FROM auth.users u
ON CONFLICT DO NOTHING;

-- 1.2 org_id on every business table (28 tables), nullable first
ALTER TABLE public.tickets ADD COLUMN org_id uuid REFERENCES organisation(id);
-- … repeat for queries, actions, call_logs, attachments, claims, travel_claims, timesheets,
--    employees, credentials, ict_assets, budget_items, flagships, registers, meetings,
--    objectives, training, performance_entries, feedback, faq, audit_log, ticket_comments,
--    query_comments, chatbot_conversations, ticket_status_config
UPDATE public.tickets SET org_id = (SELECT id FROM organisation WHERE slug='stella-lumen') WHERE org_id IS NULL;
-- … repeat; then:
ALTER TABLE public.tickets ALTER COLUMN org_id SET NOT NULL;
```

**Verification:** `SELECT count(*) FROM <table> WHERE org_id IS NULL` returns 0 for all 28 tables.
**Backout:** drop the added column; no data has moved.

## 4. Phase 2 — case spine consolidation (high risk, maintenance window)

### 4.1 Target: `case` absorbs `queries` + `tickets`

| Source | Target field mapping |
|---|---|
| `tickets.*` | `case` 1:1, `legacy_ref = 'T' || ticket_number`, `source` retained |
| `queries.*` | `case` 1:1, `legacy_ref = 'Q' || query_number`, `source = 'legacy_query'` |
| `tickets.status` (`new/in_progress/pending/resolved/closed`) | `case_status.key` (same keys, seeded) |
| `queries.status` (`waiting_on_client`) | new status key `waiting_on_client` (seeded) — **status vocabularies merge, not collapse** |
| `tickets.category` enum | `case_category` seed rows |
| `queries.category` text | `case_category`, creating any missing key (report of new keys required before execution) |
| comments | `case_comment` with `visibility`, `is_ai_suggested`, `channel` |
| `attachments.query_id` | `document_link(target_kind='case')` |
| `access_token` | `case_public_link.token` (new table) — tokens preserved so live magic links keep working |

### 4.2 Procedure (expand → backfill → switch → contract)

1. **Expand** — create `case`, `case_comment`, `case_status`, `case_category`, `case_transition`, `case_public_link`, `clock`, `clock_policy` (with the existing `ticket_status_config` rows translated: `timeframe_hours` → `duration_minutes`, `next_status` → a transition row).
2. **Backfill (batched, idempotent)** — a script keyed by `legacy_ref`; `INSERT … ON CONFLICT (org_id, legacy_ref) DO NOTHING`; progress table `migration_run(kind, last_id, processed)`.
3. **Dual-write** — for one release the app writes both the old table and the new one (server function `createCase` writes `case`; a compatibility trigger mirrors to `tickets` for the legacy read-only view). This keeps a rollback path open.
4. **Switch reads** — routes read `case`; `/tickets` and `/queries` become filtered views of `case` by `legacy_ref` prefix, marked read-only.
5. **Contract (later release, after sign-off)** — drop the dual-write trigger; keep old tables as archives (renamed `legacy_tickets`, `legacy_queries`) for one quarter; then archive to cold storage.

### 4.3 Verification suite (must run before switch)

```sql
-- row parity
SELECT (SELECT count(*) FROM tickets) AS tickets, (SELECT count(*) FROM case WHERE legacy_ref LIKE 'T%') AS migrated_tickets;
SELECT (SELECT count(*) FROM queries) AS queries, (SELECT count(*) FROM case WHERE legacy_ref LIKE 'Q%') AS migrated_queries;

-- comment parity
SELECT (SELECT count(*) FROM ticket_comments)+(SELECT count(*) FROM query_comments) AS src,
       (SELECT count(*) FROM case_comment WHERE legacy_of IS NOT NULL) AS dst;

-- attachment parity
SELECT count(*) FROM attachments WHERE NOT EXISTS (
  SELECT 1 FROM document_link dl WHERE dl.target_kind='case' AND dl.target_id = attachments.query_id);

-- no orphans
SELECT count(*) FROM case_comment c LEFT JOIN case x ON x.id=c.case_id WHERE x.id IS NULL;

-- money/metrics sanity (must match the pre-migration dashboard exactly)
SELECT status_key, count(*) FROM case_v GROUP BY 1 ORDER BY 2 DESC;
```

Checksums: `md5(string_agg(id::text, ',' ORDER BY id))` per table before and after.

### 4.4 Backout for Phase 2

| Signal | Action |
|---|---|
| Row parity fails | Stop the script; the new tables are additive, so drop them and re-run after fixing the mapping. No legacy data was mutated. |
| Dual-write causes errors | Disable the mirror trigger; legacy remains authoritative, app falls back to old read path via feature flag `case_spine_v2=false` |
| Post-switch functional defect | Flip the flag back; `case` continues to receive writes via the mirror so no new data is lost |
| Time-box exceeded | Abort the window, keep the flag off, resume next window — the script is idempotent |

## 5. Phase 3–6 migrations (each additive within its phase)

| Phase | Tables added | Backfill |
|---|---|---|
| 3 CRM | `account`, `contact`, `lead`, `pipeline`, `pipeline_stage`, `opportunity` | **Derive** contacts/accounts from `case` customer strings: normalise email (lowercase/trim), group by account name OR email domain; produce a *review report* of proposed merges before creating rows; never auto-merge across different names |
| 4 Work | `project`, `work_item`, `work_item_dependency`, `milestone`, `work_template` | `actions` → `work_item` in a synthetic "Operations" project; `responsibility` text preserved in `notes` and flagged `owner_unresolved=true` |
| 5 Documents | `library`, `folder`, `document`, `document_version`, `blob_object`, `classification`, `tag`, `share_grant`, `document_link` | `attachments` → document + version 1 pointing at the **same** storage path (no re-upload, no copy). Storage paths migrate from `{userId}/…` to `org/{org_id}/doc/…` **by moving objects**, with a mapping table and a verification pass |
| 6 SOP | `sop`, `sop_version`, `sop_step`, `approval`, `workflow_run`, `step_run`, `training_assignment`, `acknowledgement` | `training` rows → `training_assignment` (course names preserved); FAQ → `page(kind='faq')` optionally, or left alone |
| 7 Platform | `activity_event`, `notification`, `notification_preference`, `custom_field_*`, `saved_view`, `automation_*`, `job`, `job_run` | `audit_log` retained as-is and **not** copied into `activity_event` (different semantics: change log vs activity) |

### 5.1 Storage migration detail (Phase 5) — the riskiest non-schema step

1. Create target objects by **server-side copy** within the bucket; keep the source object.
2. Insert `blob_object` rows with the new path and `sha256` computed from the copy.
3. Verify: `SELECT count(*) FROM blob_object b WHERE b.sha256 IS NULL` = 0; sample 20 files and diff hashes against source.
4. Flip the app to read `blob_object.storage_path`.
5. Delete source objects only after one week of clean operation, with a manifest retained.
6. **Rollback:** paths are additive; revert the app to read the source path; delete copies.

## 6. RLS migration (the part that usually breaks apps)

Order matters: **new policies must be at least as permissive as the old ones until the app is scoped**, then tighten.

1. Keep existing policies in place; add `org_id = current_org_id()` predicates to *new* tables immediately.
2. Introduce `is_org_member(org_id)` helper (`SECURITY DEFINER`, `search_path` pinned) and `can_access_case(case_id)`.
3. Once every route reads through scoped server functions, replace `USING (true)` policies with:
   ```sql
   CREATE POLICY case_select_scoped ON public.case FOR SELECT TO authenticated
   USING (org_id = current_org_id() AND (
     has_permission('case.read_all')
     OR assignee_user_id = auth.uid()
     OR team_id IN (SELECT team_id FROM my_teams())
     OR EXISTS (SELECT 1 FROM case_grant g WHERE g.case_id = case.id AND g.user_id = auth.uid())
   ));
   ```
4. Test with the scope matrix (§7) **before** removing permissive policies. Removal is a separate release.

## 7. Scope test matrix (runs against staging after every RLS change)

| Actor | Resource | Expected |
|---|---|---|
| anon | `case`, `account`, `document`, `audit_event`, `notification` | 0 rows / 401 |
| staff A (team 1) | staff B's case (team 2) | 0 rows, and detail by ID → 404/403 |
| staff A | own team's case | 200 |
| manager (team 1) | team 1 + team 2 | team 1 only, unless `case.read_all` |
| admin (org 1) | org 2 case | 0 rows (**must not** inherit superpower across orgs) |
| staff A | document without grant | 403; signed URL mint refused |
| staff A | document with team grant | 200 + download audit row |
| any user | `audit_event` | only permitted scope, or 403 |
| any user | `notification` | own rows only |

## 8. Data quality rules applied during backfill

| Condition | Rule |
|---|---|
| Email empty or malformed | Contact created with `email_normalised = NULL`; flagged `needs_review` |
| Same email, different names | One contact, alternate names kept as aliases; **report** produced |
| Same name, different domains | Separate contacts; never auto-merged |
| `actions.responsibility` matches a user name | Proposed owner match written to a review list, not auto-linked |
| `claims.claimant` / `timesheets.staff_member` matches an employee | Same review-list treatment |
| Currency/amount null | Preserved as null; no default value ever invented |
| Timestamps without timezone | Stored as-is with `tz_assumed='Africa/Johannesburg'` note |

## 9. Retention and deletion (Phase 5+, per classification)

- Soft-archive is the default; hard delete requires an approved retention job run and an `audit_event` per deletion.
- "Delete my data" (POPIA request): locate by contact/email across `case`, `contact`, `document`, `call_log`; pseudonymise rather than delete where a legal retention obligation exists; produce a certificate of action.
- Exports: user-initiated export is audited; exported files are never written to a public bucket.

## 10. Migration runbook (per phase)

1. Announce window; freeze deploys.
2. Snapshot row counts + checksums → `migration/YYYY-MM-DD/before.json`.
3. Take backup; confirm restore works (scratch project).
4. Apply migrations in order; each step logged with duration.
5. Run the verification suite; store output alongside `before.json`.
6. Run the scope test matrix.
7. Deploy app behind the phase feature flag (off).
8. Enable flag; monitor 30 min; watch error rate, job failures, 403 spikes.
9. Sign-off record in the release note (who, when, evidence links).
10. If any step fails → §4.4/§5.1 backout for that phase.

## 11. Explicit non-goals

- No rewriting of historical audit entries to "fix" historical actor names.
- No silent normalisation of customer names/amounts.
- No deletion of `legacy_*` archives without the owner's written confirmation.
- No cross-environment data copies from production to development (use synthetic fixtures instead).
