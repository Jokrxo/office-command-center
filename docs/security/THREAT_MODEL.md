# Threat Model — Office Command Center / Unified Query Platform

Method: STRIDE over the trust boundaries in `docs/architecture/INFRASTRUCTURE_DIAGRAM.md` §3, seeded from the concrete findings in `docs/discovery/EXISTING_SYSTEM_AUDIT.md` §7. Each threat has a severity, an owner, a status and a test that closes it.

Severity: **S1** exposure/abuse now · **S2** serious but conditional · **S3** quality→risk.

## 1. Assets, actors, boundaries

| Asset | Why it matters | Where it lives |
|---|---|---|
| Customer PII (names, emails, phones, WhatsApp) | POPIA personal information | `tickets`, `queries`, `call_logs`, `feedback`, `chatbot_conversations`, attachments |
| Staff data (claims, timesheets, travel, performance) | Financial + employment | `claims`, `travel_claims`, `timesheets`, `performance_entries` |
| Credentials register | Direct path to other systems | `credentials` |
| Controlled procedure evidence (future) | Audit/legal defensibility | `sop*`, `workflow_run`, `document*` |
| Audit trail | Non-repudiation | `audit_log` |
| Service-role key, AI key, Maps key, (future) email key, webhook secret | Full data control | Worker/Supabase secret stores |
| Customer magic links | Unauthenticated read of one case | `tickets.access_token` |

| Actor | Capability | Motivation |
|---|---|---|
| Anonymous internet user | Knows the public URL and the publishable key (public by design) | Spam, data harvest, cost abuse |
| Self-registered "staff" (S-01) | Full read of business data | Curiosity, insider, ex-employee |
| Legitimate staff | Scoped by role intent, not by policy | Accident, over-reach |
| Malicious/fooled staff | Can write most records | Fraud (claims), tampering (audit) |
| Third-party service (voice provider, AI gateway) | Sends data into our endpoints | Spoofing, injection |
| Malicious web page in a staff browser | Can call the AI function (CORS `*`) | Free compute, prompt injection |

## 2. STRIDE summary

| # | Boundary | Threat | Category | Sev | Status |
|---|---|---|---|---|---|
| T-01 | Browser → Supabase | Open signup + read-all policies make any visitor an insider | Elevation / Info disclosure | **S1** | Open (S-01) |
| T-02 | Anonymous → `/api/public/hooks/sla-tick` | Unauthenticated mass state mutation with service role | Tampering | **S1** | Open (S-02) |
| T-03 | Voice provider → `/api/public/hooks/twilio-voice` | Unsigned webhook allows forged call records | Spoofing / Tampering | **S1** | Open (S-03) |
| T-04 | Anon → RLS | `anon UPDATE call_logs USING (call_sid IS NOT NULL)` | Tampering | **S1** | Open (S-04) |
| T-05 | Anon → RLS | `chatbot_conversations` readable by anon (`USING true`) | Info disclosure | **S1** | Open (S-05) |
| T-06 | Web → Edge function | `verify_jwt=false` + CORS `*` = open LLM proxy | DoS / cost abuse | **S1** | Open (S-06) |
| T-07 | Authenticated → RLS | `audit_log` readable by every user; payloads contain full PII snapshots | Info disclosure | **S1** | Open (S-07) |
| T-08 | Authenticated → `credentials` | Shared readable secret index | Info disclosure | **S1** | Open (S-08) |
| T-09 | Authenticated → Storage | Any staff can download any attachment; `attachments` exposes all paths | Info disclosure | **S2** | Open (S-14) |
| T-10 | Browser → PostgREST | No server validation: writes bypass business rules (resolution without summary, arbitrary `claims.status`) | Tampering | S2 | Open |
| T-11 | Public magic link | Token never expires, never rotates, no rate limit; the link is the only credential | Spoofing / Info disclosure | S2 | Open |
| T-12 | Anon → public forms | No captcha/rate limit on ticket submission, feedback, comments, chatbot | DoS / pollution | S2 | Open |
| T-13 | AI function | Prompt injection via ticket/FAQ content; model output rendered later to customers | Tampering / Trust | S2 | Open |
| T-14 | Preview auth broker | `postMessage` session broker active on Lovable preview zones | Spoofing | S2 | Needs review before non-Lovable hosting |
| T-15 | Staff browser | XSS via stored comment/description content (React escapes by default; but any future `dangerouslySetInnerHTML`/rich text must be sanitised) | Tampering | S2 | Prevented today by React escaping; **must stay** |
| T-16 | Job/cron | No idempotency; retries double-advance clocks | Tampering | S2 | Open (S-11) |
| T-17 | Claim approvals | Trigger checks `has_role` but permits `auth.uid() IS NULL` (service-role bypass path) | Elevation | S2 | Design-accepted; must never be reachable from the browser |
| T-18 | Claims/timesheets/travel | Any authenticated user may DELETE rows (`USING true`) | Tampering / Repudiation | S2 | Open |
| T-19 | Audit | Client-side login audit cannot insert (no INSERT policy) → silent failure; auth events unrecorded | Repudiation | S2 | Open |
| T-20 | Secrets | `.env` committed; publishable key fine, pattern unsafe | Info disclosure | S3 | Open |
| T-21 | Logs | No structured logging → incidents un-investigable | Repudiation | S3 | Open |
| T-22 | Dependencies | Stale lockfiles; unvetted transitive packages (Frida/native chain in REA is unrelated, but the concept stands) | Supply chain | S3 | Open |

## 3. Closing plan per threat (implementation-level)

| # | Fix | Verification |
|---|---|---|
| T-01 | Disable self-signup; invitation-only; `before insert on auth.users` guard; roles assigned by admin only; RLS org+scope | Test: sign-up attempt returns "invite required"; new-invited user sees empty scope until granted |
| T-02 | Require `Authorization: Bearer <JOB_TICK_SECRET>` (HMAC of body + timestamp, 5-min replay window); move to `/api/jobs/tick`; idempotency key per run | Test: unsigned POST → 401; replay → 409 |
| T-03 | Verify `X-Twilio-Signature` (HMAC-SHA1 of URL + sorted params with `TWILIO_AUTH_TOKEN`); reject otherwise; 403 logged | Test: bad signature → 403, no row written |
| T-04 | Drop `public update call by sid`; webhook writes via service role only | Test: anon UPDATE → 0 rows |
| T-05 | Delete `anyone read own session`; scope by an opaque session token; authenticated users read only their own conversations | Test: anon SELECT → 0 rows |
| T-06 | `verify_jwt = true`; strict CORS allow-list of our origins; per-user daily quota; model allow-list; input size caps | Test: request without JWT → 401; over quota → 429 |
| T-07 | Restrict `audit_log`/`audit_event` SELECT to `audit.read` permission; redact sensitive keys in payloads (passwords, tokens, notes); separate PII view for admins | Test: staff → 403; admin → scoped rows only |
| T-08 | Remove the register from this app; replace with references to an external secret manager (D-08) | Test: table absent or empty and no UI |
| T-09 | Record-scoped storage policy (`org/{org_id}/doc/{document_id}` + grant check before signing); audit reads | Test: staff without grant gets 403 on sign; download writes an audit row |
| T-10 | Server functions with Zod validation + `authorize()`; revoke broad INSERT/UPDATE grants where the server now writes | Test: direct PostgREST write returns 403 |
| T-11 | Token expiry (default 90 days), rotation action, rate limit per token, optional 6-digit verification | Test: expired token → 404; rate limit → 429 |
| T-12 | Turnstile/honeypot + per-IP rate limit on public write endpoints | Test: 30 rapid submissions → throttled |
| T-13 | Treat ticket/FAQ content as data only (delimited, "untrusted" labelling), never as instructions; no tool access for the model; human approval before send; strip/limit length | Test: injected "ignore previous instructions" produces no rule change (manual eval each release) |
| T-14 | Gate the broker behind explicit host capability; document removal path when leaving Lovable | Code review + test that non-preview hosts use `localStorage` |
| T-15 | No `dangerouslySetInnerHTML` without DOMPurify; lint rule to block it | Lint gate |
| T-16 | Job table with `idempotency_key UNIQUE`; clock recompute is a pure function of history | Test: run twice → single clock advance |
| T-17 | Keep the trigger; ensure service role is never reachable from the browser; add a test that a `staff` JWT cannot set approvals | Test: staff approve → exception raised (already true) |
| T-18 | Replace with owner-or-admin delete policies, matching the office-register pattern | Test: staff delete → 0 rows |
| T-19 | Server-side auth event logging (GoTrue hooks or a server function called on sign-in) with a service client | Test: sign-in writes an `audit_event` row |
| T-20 | Git-ignore `.env`; add `.env.example`; rotate the publishable key only if exposed alongside secrets | Repo check |
| T-21 | Structured logger with request IDs; error tracking; alert rules (§7) | Log inspection in staging |
| T-22 | One lockfile, lockfile-lint in CI, dependency review on PR | CI gate |

## 4. POPIA / privacy assessment (not a legal opinion)

The prompt requires an assessment without asserting compliance. South Africa's POPIA applies if the data subjects are in South Africa (they are, based on the seeded data) — the owner is the **responsible party** for customer data; a hosting provider (Supabase/Cloudflare) is an **operator** and needs a processing agreement.

| POPIA condition | Current state | Required work |
|---|---|---|
| Accountability | No privacy owner named | Name an Information Officer (owner decision) |
| Purpose specification | Data collected for support; purpose not documented | Data-classification table + purpose per field |
| Further processing limitation | Data reused for performance metrics and AI prompts without stated basis | Document basis; restrict AI use to support purposes |
| Information quality | Free-text identity fields produce duplicates | Contact/account normalisation (Phase 3) |
| Openness | No privacy notice | Publish a notice on the public support centre |
| Security safeguards | **Eight S1 findings open** (see §2) | Phase 0 fixes are the safeguard work |
| Data subject participation | No export/delete path | Phase 5 request workflow |
| Retention | No policy anywhere | Per-classification retention (D-07) |
| Cross-border transfer | Supabase/Cloudflare regions unknown [U] | Confirm region; document transfer basis |
| Special personal information | None intentionally collected; free-text fields *could* contain health/other data | Add guidance + redaction in audit payloads |

**Explicit caution:** this section identifies *gaps to close*, not compliance. Legal review is required before any statement of compliance is published.

## 5. Abuse and cost controls

| Control | Today | Target |
|---|---|---|
| Public write endpoints | unlimited | rate limit per IP + honeypot |
| AI calls | unlimited, unauthenticated | per-user/day quota, logged, mode allow-list |
| File uploads | no MIME allow-list, no size cap enforced server-side | allow-list, 25 MB, sanitised names, scan hook |
| Search | per-page substring only | scoped, paginated, rate-limited |
| Email | none | provider with bounce/complaint handling, per-user digest limits |
| Job endpoint | open | HMAC + replay window |

## 6. Secure-by-default engineering rules (to be enforced in review)

1. Every new table: `org_id NOT NULL`, RLS enabled, policies written in the same migration, **no** `USING (true)` for `authenticated` without an explicit written exception in the PR.
2. Every mutation: server function + Zod + `authorize()`.
3. Every file read/write: scope check **before** the storage call.
4. Every secret: host secret store only; `.env.example` lists names.
5. Every external callback: signature or shared secret, verified before parsing body.
6. Every job: idempotency key.
7. Every audit payload: redaction list applied (passwords, tokens, `notes`, `description` where PII).
8. Where a UI hides a control, the server must also reject it — UI hiding is never a control.

## 7. Incident response (proposal)

1. **Detect** — alert rules (§`INFRASTRUCTURE_DIAGRAM.md` §7), or staff report.
2. **Contain** — disable the affected endpoint via feature flag; rotate the affected secret; revoke sessions (`auth.admin.signOut` per user or globally).
3. **Assess** — query `audit_event` by `request_id`/actor; determine data classes touched.
4. **Notify** — POPIA requires notifying the Information Regulator and affected data subjects where there are reasonable grounds to believe personal information was accessed/acquired by unauthorised persons. Do this with legal guidance; keep a record either way.
5. **Remediate** — fix, test, redeploy; add the missing test that would have caught it.
6. **Review** — blameless write-up, threat-model update, one concrete control added.

## 8. Residual risk after Phase 0–2 (expected)

- Insider misuse by a legitimately scoped staff member remains possible; mitigated by record-level audit and periodic access review, not eliminated.
- Third-party AI gateway processing of ticket content is a residual privacy exposure; disclose in the privacy notice and consider a redaction step before sending.
- Single-region availability remains a business-continuity risk until DR is rehearsed.
- Cloudflare/Supabase platform compromise is out of our control; contractual and backup controls are the mitigation.
