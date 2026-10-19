# PersonaPlex full-integration handover

**Status reviewed:** 2026-10-19  
**Target:** Both authenticated in-app voice conversations and AI-assisted inbound phone calls, with an explicit human handoff path.

## Executive status

The repository has a prompt-and-launch helper and a Twilio-shaped call-log webhook. It does **not** yet have a full web voice client, a connection from live phone audio to PersonaPlex, or a production-ready secure call flow. Do not describe live automated call answering as available.

The Supabase publishable key supports the application's Supabase client and is unrelated to NVIDIA model access. The NVIDIA model needs its own licensed access and server-side Hugging Face token. The Supabase service-role key, Hugging Face token, and Twilio signing credentials must never be exposed in browser code.

## What exists now

| Area | Current implementation | Remaining gap |
|---|---|---|
| App and Supabase | Browser Supabase client reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; server routes also require server-side Supabase configuration. | Verify deployed variables, RLS, and least-privilege data access in each environment. |
| In-app PersonaPlex | The authenticated `/voice-test` page opens a separate PersonaPlex UI, provides editable role prompts, and lets the user choose a server URL. | No embedded or integrated audio session, backend session authorization, application conversation lifecycle, support escalation, or verified remote-server connection. |
| PersonaPlex model | NVIDIA PersonaPlex source is present locally under `personaplex/`, with a nested upstream Git repository. Its client has its own ignored `.env.local`. | The nested source is untracked in the application repo and absent from the sanitized Stella-lumen snapshot. No approved packaging/deployment decision, running server, model access setup, GPU host, or tested endpoint has been verified. |
| Phone calls | `/api/public/hooks/twilio-voice` accepts Twilio-shaped form/JSON events, writes to `call_logs`, and returns empty TwiML. The call page can simulate webhook events. | No live bidirectional audio stream, PersonaPlex call session, TwiML stream connection, transfer/handoff, provider signature verification, or end-to-end call test. |
| Call data | Existing migration adds call lifecycle fields and broad `anon` insert/update policies; the route uses the Supabase service-role key. | The public webhook is not verifying Twilio signatures. With service-role access, an unauthenticated request can forge call events. The broad anonymous table policies are also a write-access risk and must be reviewed before production. |
| Hosting | The app is configured for a Cloudflare/TanStack Start deployment. | Confirm that the chosen runtime can securely support the required persistent WebSocket/media bridge, or select a separate bridge service. Do not assume a standard serverless request handler can relay a live stream. |
| Tests | No test files or test script were found in the current project inventory. | Establish focused tests for request verification, session boundaries, stream lifecycle, failure handling, and call state before launch. |

Relevant code: [`src/routes/_app.voice-test.tsx`](../src/routes/_app.voice-test.tsx), [`src/routes/_app.calls.tsx`](../src/routes/_app.calls.tsx), [`src/routes/api/public/hooks/twilio-voice.ts`](../src/routes/api/public/hooks/twilio-voice.ts), [`src/integrations/supabase/client.ts`](../src/integrations/supabase/client.ts), and the call-log migration `supabase/migrations/20260518080051_09dee028-7844-45fd-941f-38458ef442a4.sql`.

## Required decisions and external prerequisites

These are not established by the checked-in code and must be confirmed by the owners before production implementation or launch:

### NVIDIA model hosting

- Choose a supported, budgeted NVIDIA GPU host and deployment region. Confirm current PersonaPlex GPU, memory, driver, CUDA, and throughput requirements against the pinned upstream release.
- Choose whether PersonaPlex runs on a dedicated machine or managed host, and whether the upstream source is deployed separately or intentionally imported. Record the upstream commit/version and review source and model license terms before distributing or deploying it.
- An authorised owner must accept the model terms on Hugging Face and provision a least-privilege `HF_TOKEN` as a server-only secret. Never request or paste this token into Devin's prompt.
- Provide an HTTPS/WSS endpoint with network restrictions, health checks, capacity limits, monitoring, and a restart/upgrade procedure. A local `https://localhost:8998` address is not a production endpoint.
- Confirm the application host can establish and maintain the required WebSocket connections. If not, select and secure a separate voice gateway/media bridge.

### Twilio and phone operations

- Confirm access to the Twilio account, target phone number, Voice/Media Streams capability, webhook configuration, and the deployment URL reachable by Twilio.
- Provision Twilio signing credentials only in server-side deployment secrets. Implement Twilio request-signature validation before allowing webhook events to mutate call records or start model sessions.
- Decide inbound call behavior, any outbound-call scope, queue/hold behavior, human transfer destination and hours, timeouts, retry rules, and fail-safe behavior when AI, network, GPU, or transfer fails.
- Confirm legal and business requirements for AI disclosure, caller consent, recording/transcription, retention/deletion, data residency, access, and incident handling. Default to no recording until specifically approved and implemented.

### Stella Lumen application and Supabase

- Confirm per-environment `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (server only), `VITE_SUPABASE_URL`, and `VITE_SUPABASE_PUBLISHABLE_KEY`. Review RLS policies for every table accessed by the voice and call workflows.
- Decide what call/session metadata and conversation content may be persisted, who can view it, and retention/deletion rules.
- Validate how an authenticated application user is associated with a voice session. A public browser-configured PersonaPlex URL is not authentication or authorization.
- Ensure the sanitized partner repository receives the reviewed application changes and approved handover docs, not `.env`, `.env.local`, model weights, cache files, or embedded credentials.

## Target integration shape

Implement two user journeys that share appropriate server-side controls and policy, but do not assume the browser and Twilio send the same audio format or use the same connection protocol:

1. **Authenticated in-app voice:** an authorised user explicitly starts a session; the app obtains a short-lived, scoped session authorization; audio flows over a protected WebSocket path to the model; the user can stop, see connection/error state, and escalate to a human. Browser code must not contain the Hugging Face token or Supabase service-role key.
2. **Inbound phone call:** Twilio calls a signed webhook; the server validates the signature and call state, responds with a valid voice flow that connects a bidirectional media stream to a secured voice bridge, and the bridge connects to PersonaPlex. The system handles provider/model audio-format conversion, start/stop/interrupt events, call lifecycle updates, and human transfer. Verify exact formats and protocol requirements against the pinned Twilio and PersonaPlex versions; do not infer compatibility.
3. **Shared safety and operations:** enforce authentication/authorization, abuse prevention, concurrency and duration limits, provider timeouts, structured redacted logs, health monitoring, human fallback, and explicitly approved retention. Do not log raw audio, tokens, full prompts containing personal data, or secret headers.
4. **Data model and audit:** store only approved session/call metadata and outcomes. Use authenticated/server-owned database operations; remove or constrain broad anonymous write policies only through a reviewed schema change with explicit approval.

## Recommended delivery order

1. **Discovery and decision gate:** map current app authentication, hosting/runtime WebSocket support, Twilio configuration, call schema/RLS, and upstream PersonaPlex protocol/license. Return blockers and a file-level plan. Do not modify code until the owner approves architecture and schema work.
2. **Secure foundations:** validate provider signatures, close unauthorised write paths, define session/call authorization, secrets, configuration examples, rate/concurrency limits, observability, and failure states.
3. **Authenticated web voice:** integrate a real model session into the app, test browser permissions/network failures, session ownership, cancellation, escalation, and accessibility. Keep existing prompt-and-launch behavior only if intentionally retained as a separate diagnostic tool.
4. **Phone bridge:** implement the Twilio media stream flow and tested audio adaptation, including interruptions and human transfer; update call lifecycle persistence behind verified events.
5. **Staging and launch:** run provider sandbox and end-to-end tests, load/latency/concurrency tests, security and privacy review, operational runbooks, deployment secrets, a limited pilot, and an explicit go-live approval.

## Acceptance criteria for finalization

- In-app voice starts only for an authenticated, authorised user; no long-lived provider secret is present in client bundles or requests.
- The browser can converse with the deployed PersonaPlex model in real time, stop cleanly, recover from expected errors, and reach a human.
- An inbound test call can be answered by PersonaPlex through the real Twilio media flow; verified call states are recorded once, and an operator can take over or the call safely falls back.
- Invalid/forged provider callbacks cannot alter call data or open model sessions. Database access tests demonstrate least privilege and user isolation.
- Audio protocol/format conversion, interruption behavior, session and call teardown, provider outage handling, and concurrency limits have focused automated tests and staging evidence.
- Consent/disclosure, recording default, retention, deletion, access controls, and escalation have owner approval and documented operational procedures.
- Build/lint and focused tests pass; hosting and provider configuration is documented without secret values; the feature is accurately described in user-facing documentation.

## Handover procedure

Use [`personaplex-full-integration.prompt.md`](../.github/prompts/personaplex-full-integration.prompt.md) with Devin. It is intentionally staged: Devin first reports discovery and blocks for owner approval rather than making architecture, schema, or deployment decisions on its own.

Before handing over, provide Devin access to the correct repository and confirm whether the untracked local `personaplex/` source should be made available. Do not send credential values. Provide secrets through the approved deployment secret manager only after the architecture is approved.

The supplied [`WINDSURF_WORKFLOW_AND_PROMPTS.md`](../WINDSURF_WORKFLOW_AND_PROMPTS.md) informed the project workflow, but its separate Ledgerly-specific prompts are not requirements for Stella Lumen.
