# Deployment and Rollback Runbook

## 1. Current state (what exists today)

| Aspect | Today |
|---|---|
| App host | Cloudflare Worker `tanstack-start-app` (`wrangler.jsonc`, compat `2025-09-24`, `nodejs_compat`) |
| Build | `vite build` via `@lovable.dev/vite-tanstack-config` (Cloudflare plugin is build-only) |
| Database | Supabase project `jcgoaeumuukwjcczumzh`; migrations are SQL files applied manually/out-of-band |
| Environments | One. No staging, no preview database |
| CI | None |
| Secrets | `.env` for local; Worker/Supabase secret stores for deployed (names not documented) |
| Lockfiles | Two, and `package-lock.json` is stale → `npm ci` fails |
| Rollback | Not defined |
| Monitoring | None |

**Therefore: deployment today is a manual, unverified action.** Phase 0 fixes this before any schema change ships.

## 2. Prerequisites for any deploy (Phase 0 target state)

- [ ] Single lockfile committed; `npm ci` succeeds on a clean clone.
- [ ] `npm run typecheck && npm run lint && npm test` green.
- [ ] `npx wrangler deploy --dry-run` succeeds.
- [ ] Migrations reviewed, ordered, and applied to **staging** first.
- [ ] Fresh database backup completed and its restore proven (once per quarter minimum).
- [ ] Secrets present in the target environment (see §3).
- [ ] Change note drafted: what changes, who is affected, how it is reverted.

## 3. Environment configuration

| Name | Local | Staging | Production | Notes |
|---|---|---|---|---|
| `SUPABASE_URL` / `VITE_SUPABASE_URL` | `.env` | staging project | prod project | Never commit |
| `SUPABASE_PUBLISHABLE_KEY` / `VITE_…` | `.env` | staging | prod | Public by design |
| `SUPABASE_SERVICE_ROLE_KEY` | optional | required | required | Server-only; never in client bundle |
| `LOVABLE_API_KEY` | optional | required for AI | required | Server-only |
| `GOOGLE_MAPS_API_KEY` | optional | required | required | Server-only |
| `TWILIO_AUTH_TOKEN` | optional | required | required | Needed for webhook signature verification |
| `JOB_TICK_SECRET` | optional | required | required | New: authenticates the job endpoint |
| Email provider key | — | required | required | Blocking decision D-03 |
| `VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY` | `.env` | domain-restricted | domain-restricted | Browser key; restrict referrers |

`.env` must be git-ignored; `.env.example` lists every name with a placeholder and a one-line description.

## 4. Deploy procedure (application)

1. Freeze merges; announce the window if a migration is included.
2. `git fetch && git checkout <release-sha>`; verify the SHA against the approved change note.
3. `npm ci` → `npm run typecheck` → `npm run lint` → `npm test`. Any failure aborts.
4. `npm run build`.
5. Apply migrations **before** the app if the app depends on new columns; **after** if the app tolerates missing ones. Document which, per release. Never mix.
6. Deploy the Worker; capture the deployment id.
7. Run the smoke suite (§2.1 of the test strategy) against the deployed origin.
8. Verify `/api/public/hooks/*` reject unsigned calls (401/403) — confirms Phase 0 hardening survived.
9. Watch error rate, 5xx, auth failures and job failures for 30 minutes.
10. Publish the release note with deployment id, migration list, smoke result.

## 5. Migration procedure

1. Verify `supabase db diff` is empty **before** adding new migrations (proves no undocumented drift).
2. Review each migration for: transaction safety, lock duration on large tables (`ALTER TABLE … ADD COLUMN … NOT NULL DEFAULT` rewrites on old PG; prefer nullable + backfill + `SET NOT NULL`), and index creation concurrency.
3. Take a backup; record timestamp and row counts per table.
4. Apply in filename order, recording duration per file.
5. Run the verification suite from `docs/architecture/DATA_MIGRATION_PLAN.md` §4.3.
6. Run the scope matrix (`docs/testing/REGRESSION_AND_TEST_STRATEGY.md` §2.4).
7. Sign off in the release note.

## 6. Rollback matrix

| Failure | Rollback | Data consequence | Time |
|---|---|---|---|
| App error only (no migration) | Redeploy previous Worker version | None | < 5 min |
| Migration additive, app broken | Redeploy previous app; leave columns in place | None | < 5 min |
| Backfill wrong | Stop job; new tables are additive → truncate and re-run corrected script | New tables only; legacy untouched | minutes–hours |
| Dual-write mirror failing | Disable mirror trigger; flip `case_spine_v2=false` | Legacy remains authoritative | < 5 min |
| Data loss/corruption | Restore backup into a **new** project, verify, repoint config | Loss = time since backup (RPO) | hours |
| Security incident | Disable endpoint via flag; rotate secrets; revoke sessions | None | < 15 min |
| Storage migration wrong | Revert app to source path; delete copies | Copies only | < 15 min |

**Never** roll back by reversing a destructive migration. Forward-fix instead, except in the backup-restore case.

## 7. Feature flags required before Phase 2

| Flag | Purpose | Removal |
|---|---|---|
| `case_spine_v2` | Read/write the new `case` entity | After 2 clean weeks + sign-off |
| `clocks_v2` | Non-resetting SLA clocks | After compliance report validated |
| `documents_v2` | Document domain instead of `attachments` | After hash verification + 2 weeks |
| `sop_runs` | SOP execution | After UAT |
| `invite_only_auth` | Phase 0 hardening | Never removed |
| `ai_quota` | AI rate limits | Never removed |

Flags are server-read environment values (not client-editable) so a user cannot grant themselves a capability.

## 8. Post-deploy verification checklist

- [ ] `/` loads and a test ticket can be submitted (then deleted by an admin with an audit note).
- [ ] Sign-in, sign-out, session refresh.
- [ ] `/dashboard`, `/tickets`, `/audit` load with data.
- [ ] One case status change → audit event present.
- [ ] Document upload + download → audit event present.
- [ ] Magic link opens and shows only customer-visible content.
- [ ] Job endpoint rejects unsigned/replayed requests.
- [ ] Webhook rejects an unsigned request.
- [ ] AI function rejects a JWT-less request.
- [ ] No new console errors on any visited page.

## 9. Routine operations

| Task | Frequency | Owner |
|---|---|---|
| Backup restore rehearsal | Quarterly | Owner/tech lead |
| Secret rotation (service role, AI, maps, email, job) | 6-monthly or on suspicion | Tech lead |
| Dependency update + security audit | Monthly | Tech lead |
| Access review (who has admin/manager) | Quarterly | Owner |
| Retention job review | Monthly | Office admin |
| Alert rule review | After each incident | Tech lead |
| Log retention check | Monthly | Tech lead |

## 10. Known operational limitations (current)

1. No staging environment — every change is effectively deployed into the data it protects.
2. No automated deploy, so a deploy is only as reliable as the person running it.
3. `sla-tick` may not be scheduled at all (no scheduler in the repo) — verify `cron.job` in the database before assuming SLA automation works.
4. No email, so customer-facing promises (magic link, resolution summary) rely on the user keeping the browser tab.
5. `.env` is committed — treat the repository as semi-public and rotate anything that looks like a secret.
