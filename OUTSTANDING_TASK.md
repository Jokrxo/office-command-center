# Outstanding Tasks

Generated at the end of the Stage A engagement (2026-12-01). Complements [`docs/README.md`](docs/README.md) and [`docs/discovery/DISCOVERY_REPORT.md`](docs/discovery/DISCOVERY_REPORT.md).

**Updated the same day:** PR #2 merged into `main` (`38bf3eb`); repo `README.md`, `.env.example` and the `typecheck` script added; lint baseline measured (see §5.6).

Legend: ☐ open · ☑ done · ⚠ needs your decision · 🔒 needs a credential or account only you can provide

---

## 0. Do these first (before the access token is revoked)

| # | Task | Why it is time-boxed | Owner |
|---|---|---|---|
| 0.1 | ☑ **Merged into `main`** — merge commit `38bf3eb` | — | Done |
| 0.2 | ☑ **Pull request** — [#2](https://github.com/Jokrxo/office-command-center/pull/2) opened and merged | — | Done |
| 0.3 | ⚠ **Consider making the repo private before Phase 0 is complete** — see §1 | This branch publishes a map of exploitable weaknesses | You |
| 0.4 | ☐ **Revoke `QMS_PAT`** once the branch is where you want it | It currently has write access to this repo | You |
| 0.5 | ☐ **Delete the invalidated older token** (the first `Jokrxo` PAT, now returning `401`) | Dead credential hygiene | You |

Completed before handover: ~~merge to `main`~~ ☑ · ~~open the PR~~ ☑ · ~~`README.md`~~ ☑ · ~~`.env.example`~~ ☑ · ~~`typecheck` script~~ ☑.

Deliberately **not** added: a CI workflow. Any workflow committed today would be red on its first run — `npm ci` cannot work until the lockfile is regenerated (ADR-013, §5.1) and `npm run lint` fails on 2,090 pre-existing prettier errors (§5.6). Adding it would produce a permanently failing check that trains everyone to ignore CI. It is a 20-line file once those two are settled.

---

## 1. ⚠ Exposure notice — the docs are public now

This repository is public and branch `docs/stage-a-discovery` is public, so `docs/discovery/EXISTING_SYSTEM_AUDIT.md`, `docs/security/THREAT_MODEL.md` and `docs/PRD_UNIFIED_QUERY_PLATFORM.md` now describe, in detail and in public:

- that `/api/public/hooks/sla-tick` is an unauthenticated endpoint that mutates ticket state (S-02);
- that the voice webhook accepts unsigned requests (S-03);
- that `anon` can `UPDATE` `call_logs` (S-04);
- that `chatbot_conversations` is world-readable (S-05);
- that the `ai-assistant` function runs with `verify_jwt = false` and `CORS: *` (S-06);
- that sign-up is open and grants read access to `credentials`, `claims`, `audit_log` (S-01).

The Supabase project reference (`jcgoaeumuukwjcczumzh`) is also in the repo's committed `.env`, so the target is identifiable.

**Recommended, in priority order:**
1. ☐ Make the repository **private** until Phase 0 (the eight S1 fixes) is deployed, then re-publish if you want.
2. ☐ Confirm the commit history never contained a *service-role* key or other secret (`git log -p -- .env`); the publishable key is public-by-design and fine.
3. ☐ Alternatively: keep `main` public but do not merge this branch publicly — hold it on a private fork until the fixes ship.
4. ☐ Rotate the project's **publishable** key only if you also exposed the service-role key anywhere (they are different secrets; rotating the publishable one is optional).

Nothing here is a breach on its own — the findings were already true whether or not they are written down — but publishing them raises the chance someone acts on them before you fix them. Fix-first is cheaper than argue-later.

---

## 2. Decisions only you can make (blocks Phase 0/1)

| ID | Decision | Recommended | Blocks |
|---|---|---|---|
| D-01 | ☐ ⚠ One organisation, or multi-tenant from day one? | Add `org_id` now with one org seeded | Phase 1 |
| D-02 | ☐ ⚠ Keep the legacy `queries` module visible during migration? | Read-only archive behind a flag | Phase 2 |
| D-03 | ☐ 🔒 Which **transactional email provider**? (magic links, resolution summaries, escalations, CSAT all need it) | Pick one now — nothing customer-facing works without it | Phase 1, S-12 |
| D-04 | ☐ ⚠ Run REA sessions, or accept the documented-capability matrix? | ≥2 products per domain before Phase 3 scope freezes | Phases 3–6 scope |
| D-05 | ☐ ⚠ SOP training/quizzes in scope, or acknowledgements only? | Acknowledgements now, quizzes deferred | Phase 6 |
| D-06 | ☐ ⚠ Any new paid vendor (search, virus scan, e-sign)? | None in Phases 0–5 | Phase 0 |
| D-07 | ☐ 🔒 Data retention periods per classification (POPIA review) | Confirm with legal review | Phase 5 |
| D-08 | ☐ ⚠ Replace the `credentials` register with a real secret manager? | Yes — it should not live in this database | Phase 0/1 |
| D-09 | ☐ ⚠ Confirm "archive, never delete" for existing modules and data | Yes | Phase 0 |

---

## 3. 🔒 Access I need from you to verify anything

| # | Item | Why | Status |
|---|---|---|---|
| 3.1 | Read-only database access: schema dump (`pg_dump --schema-only`) or `supabase db diff` output | Every migration instruction is unsafe while the deployed schema is unknown; repo has 9 migrations, production may differ | ☐ |
| 3.2 | Row counts per table (read-only query) | Drives index/pagination decisions; the dashboard is O(n) in tickets today | ☐ |
| 3.3 | A **staging** Supabase project (or a branch database) | Migration rehearsal and RLS scope tests currently impossible | ☐ |
| 3.4 | Two seeded test accounts: one `admin`, one `staff` (non-production) | The 11 journey tests and the scope matrix cannot run without them | ☐ |
| 3.5 | Confirmation of the Supabase auth settings (email confirmation on/off, password policy, rate limits) | Determines the blast radius of S-01 | ☐ |
| 3.6 | Whether `sla-tick` is actually scheduled (`cron.job`, Worker triggers) | S-11: nothing in the repo schedules it, so auto-advance may never run | ☐ |
| 3.7 | Authorised REA access + disposable workspaces for reference products (D-04) | Comparison matrix confidence | ☐ |
| 3.8 | The deployed app URL + who holds the Worker/Supabase secrets | Deployment runbook cannot be verified otherwise | ☐ |

---

## 4. Security work that must ship before any feature phase (Phase 0)

Each requires a regression test that proves the hole is closed — see `docs/security/THREAT_MODEL.md` §3.

| # | Fix | Threat | Test that closes it |
|---|---|---|---|
| 4.1 | ☐ Disable open sign-up; invite-only provisioning; admin-assigned roles | T-01 / S-01 | Sign-up attempt returns "invite required"; new user sees no data until granted |
| 4.2 | ☐ Authenticate `/api/public/hooks/sla-tick` (HMAC + replay window) and move to `/api/jobs/tick` | T-02 / S-02 | Unsigned POST → 401; replay → 409 |
| 4.3 | ☐ Verify `X-Twilio-Signature` on the voice webhook | T-03 / S-03 | Bad signature → 403 and no row written |
| 4.4 | ☐ Drop the `anon` `UPDATE` policy on `call_logs` | T-04 / S-04 | Anon UPDATE → 0 rows |
| 4.5 | ☐ Remove `chatbot_conversations` anon read | T-05 / S-05 | Anon SELECT → 0 rows |
| 4.6 | ☐ `verify_jwt = true` + CORS allow-list + per-user AI quota + model allow-list | T-06 / S-06 | No JWT → 401; over quota → 429 |
| 4.7 | ☐ Restrict `audit_log` reads to an `audit.read` permission; redact PII in payloads | T-07 / S-07 | Staff → 403; admin → scoped rows |
| 4.8 | ☐ Retire the `credentials` register (D-08) | T-08 / S-08 | Table empty/absent, no UI |
| 4.9 | ☐ Record logins **server-side** (client `logAudit` cannot insert; login auditing is silently dropped) | T-19 | Sign-in writes an audit row |
| 4.10 | ☐ Delete policies on `timesheets` / `travel_claims` currently open to any authenticated user | T-18 | Staff delete → 0 rows |

---

## 5. Build and repository hygiene (Phase 0)

| # | Task | Evidence |
|---|---|---|
| 5.1 | ☐ Choose **one** package manager; regenerate its lockfile; remove the other (`package-lock.json` is stale, `bun.lockb` unvalidated) | `npm ci` currently fails with `EUSAGE` |
| 5.2 | ☑ `typecheck` added (`tsc --noEmit` — verified passing). ☐ `test` still needs a framework and a first spec set | `npm run typecheck` exits 0 |
| 5.3 | ☐ Add CI: install → typecheck → build → deploy dry-run. **Blocked** until 5.1 (lockfile) and 5.6 (lint) are resolved, otherwise the first run fails | No `.github/workflows` |
| 5.4 | ☑ `.env.example` and `README.md` added (setup, scripts, routes, env matrix, deploy pointers). ☐ Staging/production environment matrix still needed (`docs/operations/DEPLOYMENT_AND_ROLLBACK.md` §3) | Files exist at repo root |
| 5.5 | ☐ Stop committing `.env` (add to `.gitignore`) | `.env` is tracked with a live project ref |
| 5.6 | ☐ Make lint pass, then re-enable `@typescript-eslint/no-unused-vars` and delete the dead code it reveals (`_l()` hack, unused `zod`/`react-hook-form`). **Measured baseline: `npx eslint .` → 2,104 problems, of which 2,090 are `prettier/prettier` formatting errors** — a `prettier --write .` sweep plus review is the first step | `eslint.config.js` disables the rule; lint currently fails |
| 5.7 | ☐ Fix `routes/__root.tsx` metadata ("Lovable App" title/author/og) | Shipped brand is wrong |
| 5.8 | ☐ Establish a test baseline before touching behaviour (claims sign-off, SLA computation, magic-link read, audit diff) | `docs/testing/REGRESSION_AND_TEST_STRATEGY.md` §2–4 |

---

## 6. Functional bugs found in code (cheap wins, no architecture work)

| # | Bug | Location |
|---|---|---|
| 6.1 | ☐ Resolving from the status dropdown bypasses the resolution-summary requirement | `_app.tickets.tsx` |
| 6.2 | ☐ `status: "under_review"` written to `claims`, a value in no defined vocabulary (and `claims.status` is unconstrained text) | `_app.claims.tsx` |
| 6.3 | ☐ `Attachments` rendered inside the comment composer flex row (layout artefact) | `_app.queries.tsx` |
| 6.4 | ☐ `/admin/sla` save loop is non-transactional and ignores errors (reports "saved" on partial success) | `_app.admin.sla.tsx` |
| 6.5 | ☐ Attachment delete removes the storage object before the row → orphaned objects on policy failure | `Attachments.tsx` |
| 6.6 | ☐ Global search input in the header does nothing | `AppLayout.tsx` |
| 6.7 | ☐ Bell icon shows a hard-coded unread dot; nothing generates notifications | `AppLayout.tsx` |
| 6.8 | ☐ Mobile: sidebar hidden below `md` with no drawer — workspace unreachable on phones | `AppSidebar.tsx` |
| 6.9 | ☐ Two `updated_at` trigger functions doing the same job | migrations 1 and 2 |
| 6.10 | ☐ Two case systems and two comment tables to be consolidated (`Q####` vs `T-####`) | migrations 1 and 4 — Phase 2 |

---

## 7. Verification still owed on the Stage A work itself

| # | Item | Status |
|---|---|---|
| 7.1 | Live schema vs repo migrations reconciled | ☐ unknown — needs 3.1 |
| 7.2 | Any journey exercised end-to-end with a real account | ☐ not done (no accounts) |
| 7.3 | UI visually reviewed by a human on the dev server | ☐ not done by me — the server was confirmed to return `200` and render the landing HTML, nothing more |
| 7.4 | RLS scope matrix executed against a real database | ☐ not done — the matrix is specified, not run |
| 7.5 | REA observations captured | ☐ not done (D-04) |

---

## 8. Where to pick up

1. Answer D-01…D-09 in §2 (or reply "accept all recommended").
2. Make the repo private, or accept the exposure noted in §1.
3. Provide 3.1–3.4 so Phase 0 can be verified rather than assumed.
4. I then start **Phase 0**: the ten §4 fixes, the eight §5 build items, and the §6 cheap wins — each with the regression test listed, on a branch, with the rollback path already written.

Nothing in `docs/` is implemented code. Stage B has not begun.
