---
description: "Audit and deliver the staged in-app and Twilio PersonaPlex integration"
name: "PersonaPlex Full Integration"
argument-hint: "Optional: specify the approved architecture or phase to work on"
---

# PersonaPlex integration for Stella Lumen

Work from the repository's `AGENTS.md` and `docs/PERSONAPLEX_INTEGRATION_HANDOVER.md`. The target is **both** authenticated in-app voice and AI-assisted inbound phone calls, with safe human takeover. The current app only opens a separate PersonaPlex UI and logs Twilio-shaped call events; do not represent either live integration as complete.

## Non-negotiable workflow and safety

- Do not commit, push, merge, apply migrations, change dashboards, or deploy unless the user explicitly authorizes it.
- Do not read, print, copy, request, or place real secret values in code, prompts, logs, or output. Never expose the Supabase service-role key, Twilio signing secret, or Hugging Face token to the browser. Use approved secret managers for deployment credentials.
- Keep changes focused. Preserve unrelated workspace changes. Do not silently stub a provider or return success when a model/phone integration is not connected.
- Do not change schema/SQL or apply migrations before the owner approves the reviewed data model and migration plan.
- Treat privacy/legal requirements and provider/model licenses as launch gates, not assumptions.
- Explain findings and remaining human actions in plain English.

## Stage 1: discovery only — stop before editing

Inspect the current repository and the deployed-runtime assumptions. Trace:

1. The authenticated voice test page, login/session boundary, Supabase browser and server clients, server-side API conventions, and deployment/runtime WebSocket support.
2. The Twilio webhook, call UI, call log schema/migrations/RLS policies, phone-number configuration assumptions, and any simulation-only behavior.
3. The local PersonaPlex source/version/provenance if accessible, its client/server WebSocket protocol, audio format and sampling requirements, model access/licensing, and operational hosting requirements. Do not include model weights or ignored local environment files.
4. Existing `.env` handling, secret configuration, lint/build commands, and absence/presence of test tooling.

Return a concise report in exactly these sections:

- `## Current Architecture`
- `## Web Voice Data Flow`
- `## Phone Call Data Flow`
- `## Environment Variables and Secrets` (names and purpose only; never values)
- `## Security, Privacy, Reliability, and License Risks`
- `## External Prerequisites and Owner Decisions`
- `## Proposed Phases and Acceptance Tests`
- `## Files to Change`

Call out, at minimum, that the current Twilio webhook does not verify request signatures, that the call-log policies include anonymous writes, that empty TwiML does not bridge a call to PersonaPlex, and that a persistent WebSocket/media bridge may not fit the current Cloudflare Worker runtime. Verify these findings against current code rather than copying them blindly.

List the concrete decisions the owner must approve: model host/runtime and cost, whether upstream code is deployed separately or imported, call/human-transfer behavior, consent/disclosure and retention, data ownership/authorization, and any schema changes. Recommend an architecture with tradeoffs; do not choose irreversible provider or schema details without approval.

**Stop after the report. Do not edit files or run deployments. Ask the owner to approve the architecture and Phase 1 scope before proceeding.**

## Stage 2: implementation — only after explicit owner approval

After approval, execute only the approved phase(s), following this order unless the owner approves a different order:

1. Secure foundations: signed Twilio webhook validation, authenticated session authorization, least-privilege persistence/RLS plan, abuse/concurrency/timeout limits, redacted observability, and documented failure/handoff behavior.
2. Authenticated in-app voice: real protected WebSocket/model session, start/stop lifecycle, browser permission handling, session ownership, error states, and human escalation.
3. Inbound phone bridge: valid Twilio voice response and bidirectional media-stream lifecycle, exact version-verified audio/protocol conversion, interruptions, call-log updates from verified events, and operator takeover/fallback.
4. Staging evidence and runbooks: focused automated tests, provider sandbox/e2e checks, load/latency/concurrency evidence, deployment instructions, privacy/retention controls, and go-live checklist.

For each approved phase:

- First state the exact files and brief plan; wait for approval if the scope changes or includes migrations, external configuration, or new data collection.
- Update the relevant docs and safe environment-variable examples. Document secret names and destinations, never values.
- Add focused tests for both successful and rejected/failed flows. This repository currently has no test script; establish an appropriately small test setup only if needed and justify it.
- Validate with the narrowest relevant tests plus `npm run lint` and `npm run build` when feasible. Report commands and exact outcomes; never claim a test passed if it was not run.
- Report external human actions remaining, including provider account/dashboard setup, model-license acceptance, host/GPU provisioning, DNS/TLS, secrets, consent policy, and staged call verification.
- Do not claim production readiness until every acceptance criterion in the handover document is evidenced and the owner approves go-live.
