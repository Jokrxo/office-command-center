---
description: "Complete the staged, secure PersonaPlex web-voice and Twilio phone integration"
name: "PersonaPlex Full Integration"
argument-hint: "Optional: name an owner-approved discovery or implementation phase"
---

# Stella Lumen — PersonaPlex full-integration handover and delivery

You are continuing the Stella Lumen Office Command Center. The approved product goal is **both**:

1. authenticated, real-time PersonaPlex voice conversations inside the Stella Lumen web app; and
2. AI-assisted **inbound** phone calls through the existing Twilio call workflow, with a reliable human takeover/fallback.

Read [AGENTS.md](../../AGENTS.md), [the PersonaPlex handover](../../docs/PERSONAPLEX_INTEGRATION_HANDOVER.md), [the project workflow](../../docs/DEVELOPMENT_WORKFLOW.md), and the supplied [Windsurf workflow and prompts](../../WINDSURF_WORKFLOW_AND_PROMPTS.md) before starting. The supplied document contains Ledgerly-specific examples; use its reusable discovery, review, collaboration, documentation, and handover practices only. Do not import its unrelated municipality, Sakhile, reporting, Brevo, or WhatsApp requirements into Stella Lumen.

## Verified starting point — re-check against the checkout you receive

- The authenticated `/voice-test` page currently opens a **separate** PersonaPlex web interface, offers editable role prompts, and permits a user-entered URL. It is a prompt-and-launch helper, not in-app audio integration.
- The Calls page can simulate Twilio-shaped events. The current `/api/public/hooks/twilio-voice` route logs lifecycle events and returns empty TwiML; it does not stream call audio to PersonaPlex or transfer a call to a human.
- The current webhook code does not validate Twilio request signatures. The call-log migration `supabase/migrations/20260518080051_09dee028-7844-45fd-941f-38458ef442a4.sql` includes anonymous insert/update policies. The route uses a Supabase service-role client and currently does not reliably surface database write/read errors. Verify the current code and migration history before making any claim or proposing a fix.
- The existing deployment config is TanStack Start with Cloudflare/Vite (`wrangler.jsonc`, `vite.config.ts`). A persistent WebSocket/media bridge may not fit the deployed Worker/runtime model. Prove runtime support or recommend a separate, secured voice gateway; do not assume compatibility.
- A local upstream NVIDIA PersonaPlex checkout was present at `personaplex/` with nested Git metadata pointing to `https://github.com/NVIDIA/personaplex.git`, commit `3428dfd`. It was untracked in the application checkout and was not included in the sanitized partner-repository snapshot. Its local client environment file must not be read or copied. In the checkout you receive, verify whether the source exists and whether its commit is still current.
- The inspected workspace had no `nvidia-smi` and no service responding at `https://localhost:8998`. This only describes that workspace; do not infer the status of another host.
- `package.json` has lint/build scripts but no test script, and no project test files were found in the inspected paths. Verify whether the receiving checkout has changed.
- Existing Supabase variables include browser-side `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, plus server-side `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. `VITE_PERSONAPLEX_URL` configures only the current diagnostic launcher. Do not print values or treat the Supabase publishable key as an NVIDIA credential.
- The Supabase publishable key may be exposed to browser code only for operations protected by appropriate RLS. The Supabase service-role key, Hugging Face token, Twilio auth/signing secret, and any model/bridge credentials must remain server-side and be supplied through approved secret management.

Treat the above as evidence to verify, not permission to implement or to ignore newly discovered differences.

## Non-negotiable controls

- The first stage below is **discovery only**. Do not change code, run migrations, alter provider dashboards, deploy, or create a branch/commit/PR during discovery.
- Never request, reveal, inspect, echo, or copy real secret values from `.env`, `.env.local`, shell output, deployment settings, or user messages. Inventory variable **names and purposes only**. Do not put secrets into prompts, logs, source, examples, screenshots, or reports.
- Do not include local `.env*` files, Supabase temp/cache data, generated model weights, audio samples, unrelated PDFs, or nested Git metadata in an application commit. Do not overwrite user changes.
- Do not start a model session or mutate call data based on an unauthenticated or unverified request. Never put the service-role key, Hugging Face token, or Twilio secret in a browser bundle.
- Do not add a stub that reports success for an unavailable model, provider, audio bridge, transfer, or persistence operation.
- Do not change SQL/migrations, apply a migration, or change RLS policies until the owner approves a specific data-access design and migration plan. Security risks must be reported immediately even while implementation is paused.
- Do not change external provider/hosting/DNS settings or deploy without explicit owner authorization.
- Make no legal/privacy assumption. Consent, AI disclosure, recording, retention, deletion, data residency, and escalation require an owner-approved policy.
- Explain conclusions in plain English. Separate verified facts, recommendations, blockers, assumptions, and owner decisions.

## Stage 1 — discovery and handover inventory; then stop

Inspect the current checkout and return a handover report. Trace the full code and runtime paths, not just the files listed below.

### A. Application and authentication

- Trace `/voice-test`, route protection, Supabase browser/server clients, session identity and authorization, relevant support/knowledge guidance, user roles, server route patterns, app hosting/build configuration, and public/private environment-variable injection.
- Identify which user may start a web session, what data/context is allowed into prompts, whether conversations or audio are persisted, and how a user can end or escalate a session.
- Locate every relevant variable and where it is read. At minimum verify Supabase URL/publishable/service-role names and `VITE_PERSONAPLEX_URL`; identify missing server-only config by name and purpose without supplying values.

### B. Telephony and persistence

- Trace inbound Twilio number configuration assumptions, webhook request path, signature-validation state, response TwiML, Media Streams support, call simulation, call-log UI, schema/migrations, all relevant RLS/grants/policies, realtime configuration, service-role use, event idempotency, and error handling.
- Determine whether outbound calling is in scope (default assumption: **no**; inbound only).
- Map which call events are trusted, how each maps to persisted state, and whether callbacks can be replayed, forged, duplicated, or used to exhaust model capacity.

### C. PersonaPlex protocol, license, and runtime

- If upstream source is available, verify its actual commit/version/provenance and license; inspect its server/client connection protocol, messages, audio codec/encoding/sample rate/channel framing, full-duplex/interruption behavior, startup/health behavior, model downloads and dependencies. Do not infer Twilio/PersonaPlex compatibility from their separate documentation.
- Determine supported GPU, memory, driver/CUDA/software, throughput, concurrency and cost requirements from the pinned model/version and the proposed host. Note that accepting model terms and provisioning `HF_TOKEN` are owner actions.
- Confirm whether the app runtime supports persistent bidirectional WebSockets and media traffic, its connection/time limits, and network path to the model. If this is not proven, compare a dedicated voice gateway with a supported persistent runtime. Do not make an unverified serverless proxy proposal.
- Determine whether upstream code will be deployed separately (preferred unless there is a specific reason to import it) or intentionally vendored. Never import the nested `.git`, local env files, model weights, caches, or test audio as a shortcut.

### D. Privacy, safety, reliability, operations, and quality

- Identify personal/sensitive data in audio, transcripts, caller ID, prompts, logs, support records and call records; current access/retention/deletion controls; data residency; encryption in transit/at rest; and exposure through logs or third parties.
- Identify AI disclosure and consent requirements, whether recording/transcription is needed (default: off until owner approval), retention/deletion periods, access/audit obligations, and human-transfer routing/hours.
- Specify outage behavior for model, GPU host, app, Twilio, network, and handoff destination; caller hold/timeout messaging; retry and teardown behavior; abuse controls; per-user/call duration and concurrency limits; health/latency/cost monitoring; alert ownership; incident runbook and rollback.
- Verify existing lint/build/test tooling and CI. If no test runner exists, recommend a minimal focused approach; do not claim tests ran during discovery.

### Required report format

Use exactly these headings:

1. `## Executive Status`
2. `## Current Architecture`
3. `## In-App Voice Data Flow`
4. `## Inbound Phone Data Flow`
5. `## Environment Variables and Secrets` — names, purpose, client/server classification, and missing config only; no values
6. `## Security, Privacy, Reliability, and License Risks`
7. `## External Prerequisites and Owner Actions`
8. `## Decisions Requiring Owner Approval`
9. `## Recommended Architecture and Tradeoffs`
10. `## Phased Delivery, Acceptance Criteria, and Tests`
11. `## Exact Files/Surfaces Likely to Change`
12. `## Handover Readiness`

The report must explicitly determine whether the handover is ready for implementation. Include a checklist of items already satisfied, outstanding human actions, and items that block architecture or production launch. Do not call the feature complete or production-ready merely because source code or a prompt exists.

At minimum, owner decisions must cover:

- approved GPU host/provider, region, budget, scaling/concurrency and operating owner;
- separate upstream PersonaPlex deployment versus reviewed, pinned import, and license/provenance responsibility;
- runtime/voice-gateway architecture and public/private network exposure;
- inbound call behavior, approved greeting/AI disclosure, human transfer target/hours, timeouts and failure fallback;
- recording/transcription default, consent, retention/deletion, data access, residency and audit rules;
- what session/call metadata or transcript may persist and who can see it;
- approved schema/RLS change plan, if any;
- pilot scope, success/latency/cost targets, support ownership, rollback and explicit go-live approver.

Recommend an architecture, including alternatives and tradeoffs, but do not silently select an irreversible provider, legal policy, schema, budget, or deployment target.

**Stop after the report. Do not edit or execute implementation. Ask the owner to approve the architecture, outstanding decisions, and the next phase.**

## Stage 2 — implementation only after explicit owner approval

After receiving explicit approval, implement only the approved scope and follow these gates. If approval is ambiguous, ask; do not infer permission for schema changes, provider setup, deployment, commits, or pushes.

### Phase 1: secure foundations

- Close the unauthenticated webhook attack path: verify Twilio signatures using the exact provider algorithm and canonical request URL/body requirements for the deployed environment, reject invalid/replayed requests, and never trust forwarded headers without an explicit trusted-proxy policy.
- Ensure only verified server events can mutate calls. Design least-privilege database access and call ownership/RLS; propose SQL separately and wait for explicit migration approval.
- Define short-lived web-session authorization, authorization scopes, abuse/rate/duration/concurrency limits, request validation, idempotency, timeouts, redacted structured logs, health checks, alerts, and failure/rollback behavior.
- Establish a minimal focused test harness if necessary; cover valid/invalid signatures, replay/duplicate events, rejected unauthenticated writes, authorization isolation, and persistence failures.

### Phase 2: authenticated in-app voice

- Build a real authenticated voice session, not merely a link to the separate NVIDIA UI. Browser obtains scoped short-lived authorization; model credentials remain server-only.
- Validate the chosen WebSocket/session architecture, actual PersonaPlex protocol/audio framing, microphone permissions, accessible start/stop/status controls, cancellation/cleanup, interruptions, errors, and human escalation.
- Define session ownership and approved persistence/minimization. Do not save raw audio/transcripts unless explicitly approved.
- Test unauthorized access, expired/replayed session grants, successful conversation on staging, client/network/model failures, stop/cleanup, concurrent sessions, and human handoff.

### Phase 3: inbound Twilio media bridge

- Configure the approved inbound Twilio flow with signature-protected webhooks and a real bidirectional media bridge connected to PersonaPlex.
- Verify and implement exact Twilio ↔ bridge ↔ PersonaPlex protocol, codec/sample-rate/channel conversion and framing against pinned provider/model versions.
- Handle call start/media/stop, full duplex, interruptions, duplicate/out-of-order events, call lifecycle updates, graceful teardown, timeouts and human transfer. Do not claim an answer is live until an end-to-end staging call proves it.
- Test signed/unsigned/replayed callbacks, media framing/conversion, interruption, provider/model/network outage, no-answer/transfer failure, concurrency and idempotent call records.

### Phase 4: staging, pilot, and launch

- Run provider sandbox and real staging browser/call tests; measure latency, quality, cost, GPU utilization and concurrency under an approved test plan.
- Complete privacy/security review, access audit, retention/deletion controls, monitoring/alerts, support runbook, incident response, rollback and owner training.
- Document host requirements, version pinning, deployment/upgrade/health procedures, environment-variable **names and destinations** (not values), Twilio console configuration, TLS/network requirements and owner dashboard tasks.
- Obtain explicit pilot and go-live approval. Keep production answering disabled until every launch gate is evidenced.

For every approved phase:

1. State the exact files/surfaces and a concise plan before editing; request approval for any scope change.
2. Keep frontend, server, database and provider adapters separated according to the current architecture. Update safe examples and docs.
3. Add tests for both success and failure/abuse cases; use existing conventions, or justify minimal test tooling if none exists.
4. Run focused tests, `npm run lint`, and `npm run build` as applicable. Report exact commands/results and limitations; do not claim a check passed if not run.
5. Summarize remaining human actions in provider dashboards, GPU/model hosting, secrets manager, DNS/TLS, legal/privacy approval, staging, and deployment.
6. Do not commit/push/merge, apply migrations, configure external services, or deploy without explicit authorization.

## Repository and two-destination publishing rules

The code owner may maintain two repositories:

- the original `Jokrxo/office-command-center` repository is the saved local-clone version with its existing history;
- `Stella-lumen/Query-Management-System` is a sanitized collaboration repository with a separate, history-free Git lineage.

Never push the original repository's Git history to the Stella-lumen repository. In particular, the original history contained an `.env` with a Google Maps API key. Treat it as exposed and require rotation/restriction; history-free publishing does not replace credential rotation.

When the owner explicitly requests publishing:

- Commit reviewed source changes on a focused branch in the original repo and use a PR; do not merge without approval.
- Sync only reviewed, approved source/docs files into the clean partner working tree and commit there independently. Exclude `.git`, `.env*`, secrets, PDFs, model assets/weights, upstream nested `.git`, caches/temp files, and unrelated untracked material.
- Verify the two commits contain the intended files and no secrets/history before pushing to the respective destinations. Report any authentication/permission blocker; never bypass it.
- Do not push merely because the same task has pushed to one repository. Require explicit owner authorization for the pushes.

## Final handover response

At completion, report in plain English:

- what is genuinely implemented versus still simulated or unverified;
- architecture and version decisions made with owner approval;
- changed files and test/build evidence;
- remaining risks, external blockers, provider/dashboard/secret actions, and accountable owner;
- whether pilot/go-live acceptance criteria are satisfied;
- exact branch/PR/push status for each repository if publishing was explicitly authorized.

Never call the integration “complete” or “production-ready” while any acceptance criterion, external prerequisite, owner approval, or end-to-end staging proof remains outstanding.
