# Windsurf (Devin) Workflow & Prompt Structures – TZ Arietis / Ledgerly

**Team:** 1 Frontend developer + 1 Backend developer  
**Tool:** Windsurf (Cascade / Devin-style agent)  
**Repository:** Stella-lumen/-TZ-Arietis  
**Purpose:** Reusable project-wide workflow and prompt templates so any future similar municipal / multi-tenant financial application can follow the same disciplined process. The most recent development (multi-municipality scaling, Sakhile, dynamic Reporting, Brevo, WhatsApp) is kept at the end.

---

## Part A – General Project-Wide Workflow (use for every future feature)

### A.1 Shared Branch Strategy
- Create a feature branch from `main`: `feat/<short-description>` or `fix/<short-description>`.
- Backend owns: schema/SQL (applied manually via SQL Editor), RPCs, API routes, `lib/` services, communication adapters, Sakhile / LLM logic.
- Frontend owns: `components/`, `app/` pages, UI hooks, styling, municipality switcher, report parameter surfaces, channel selectors.
- Merge via Pull Request. Both developers review. Require green CI: `npx tsc --noEmit --incremental false` and `npm run build`.
- Never merge `company/main` without reviewing the diff and obtaining explicit user approval (historical infinite-re-render risk).
- Godiemen (frontend) contributions arrive only via PR and must not touch `supabase/migrations/**`, SQL files, or seed scripts.

### A.2 Daily Sync Ritual
- Short stand-up: what was prompted to Windsurf, which PR is open, blockers.
- Paste the exact prompt used into the PR description or a `#prompts` comment so the other developer can reproduce.
- Keep a living “Findings Log” or session report for non-technical stakeholders (plain English, no unexplained jargon).

### A.3 Prompt Hygiene Checklist (paste into every Windsurf session)
- [ ] “First show me the files you plan to touch and a short plan. Wait for my approval.”
- [ ] “Do not commit or push. I will review the diff.”
- [ ] “Keep changes minimal and scoped to this task.”
- [ ] “Update .env.example and any relevant docs.”
- [ ] “Add or update tests if the project already has a test suite.”
- [ ] “After the change, summarise exactly what a human still needs to do in dashboards (Brevo, Meta, Vercel, Supabase, etc.).”
- [ ] “Do not touch supabase/migrations or any SQL unless this is an explicitly approved backend schema task.”
- [ ] “Explain everything in plain English for the non-technical user – no jargon.”

### A.4 Standard Discovery / Audit Prompt (run first on any new area)
```
You are working on the TZ Arietis / Ledgerly municipal debtors platform (Next.js + Supabase + multi-LLM).

Context:
- Workspace-scoped RLS via workspace_owner_id().
- Shared LLM caller in lib/llm.ts (Mistral → Groq → Gemini fallback).
- Sakhile / AI Arietis insights + chat.
- Modular Reporting (report-generator, report-data, upload-wizard used by ten modules).
- Communication currently via Brevo (lib/mail.ts); SMS and WhatsApp planned.
- User is non-technical – any summary you produce must be plain English.

Task:
1. Scan the relevant part of the codebase and list every place that touches the feature area I name.
2. Identify central abstractions (or the lack of them).
3. List environment variables and where they are read.
4. Produce a short markdown summary of the current architecture for that area.
5. Do NOT change any code yet. Only report findings.

Output format:
- ## Current Architecture
- ## External Calls / Data Flow Map
- ## Env Vars Inventory
- ## Gaps / Risks
```

### A.5 Standard Implementation Prompt Skeleton
```
Context: [paste 2–3 sentences from SCALING_GUIDE or the discovery report]

Task:
1. [concrete change]
2. [concrete change]
3. Keep the public API / component props stable unless explicitly required.
4. Update .env.example and any relevant docs.
5. Add or update tests if a test runner already exists.

Do not touch frontend / backend files outside your ownership.
After coding, list the exact dashboard / DNS / Meta steps a human still needs to perform.
```

### A.6 After Any Feature Is Finished
1. Open a single focused PR.
2. Attach or update the relevant docs.
3. Run full regression on the affected paths (dashboard, Sakhile chat, report generation, email, etc.).
4. Update Vercel environment variables (Production + Preview) if new keys were introduced.
5. Confirm data isolation (no cross-municipality leakage) before merge.

---

## Part B – Incorporating Multi-Municipality Scaling, Sakhile / AI Arietis, Dynamic Reporting, Brevo Domain, WhatsApp & Alternatives
*(Most recent development – keep this section at the end for historical clarity)*

**Goal of this wave:** Safe, parallel, reviewable changes that stay inside the existing architecture while preparing the platform for multiple municipalities, proper Sakhile context, dynamic reports, and the new communication channels.

### B.1 Order of Implementation (recommended)
| Priority | Task | Owner | Depends on |
|----------|------|-------|------------|
| 1 | Document current env vars, workspace model, Sakhile call sites, report entry points | Backend | – |
| 2 | Make every Sakhile / LLM / report call accept explicit municipality / workspace context | Backend | 1 |
| 3 | Frontend municipality switcher (or inherit from existing workspace) + reset Sakhile session on switch | Frontend | 2 |
| 4 | Brevo custom domain authentication (DNS + Brevo dashboard) + update sender validation | Backend + DevOps | – |
| 5 | Extend communication service with WhatsApp adapter (municipality-aware) | Backend | 2, 4 |
| 6 | Webhook route for WhatsApp status + inbound messages (scoped to municipality) | Backend | 5 |
| 7 | Dynamic Reporting: parameterise report-generator + UI filters with municipality context + branding | Both | 2, 3 |
| 8 | Rate-limit / circuit-breaker / fallback layer around all external APIs (per municipality budgets) | Backend | 1 |
| 9 | Design (but do not yet migrate) org → municipality hierarchy tables + RLS | Backend | 1 |
| 10 | Monitoring dashboards / usage alerts (Vercel + provider consoles, per-muni where possible) | Both | 8 |
| 11 | Documentation + runbooks | Both | All |

### B.2 Specific Prompt Structures for This Wave

#### B.2.1 Discovery / Audit (run first)
```
Read SCALING_GUIDE.md (especially sections 1.1 Multi-Municipality, 4 Sakhile, and 5 Dynamic Reporting) and the current communication / Sakhile / report code.

Then execute the Discovery / Audit prompt from Part A.4, focused on:
- workspace / municipality scoping
- Sakhile / lib/llm.ts call sites
- report-generator and report-data entry points
- lib/mail.ts and any planned communication adapters

Stop after the report. Do not change code yet.
```

#### B.2.2 Backend – Sakhile / LLM Context Injection
```
Context from SCALING_GUIDE.md §4:
Every Sakhile / LLM call must receive an explicit workspace / municipality context. Session must be isolated on switch. Never send raw cross-municipality data.

Task:
1. Locate every call to callLLM, sakhile-insights, sakhile-watchdog and related chat routes.
2. Add an explicit municipality / workspace parameter (or derive it safely from the authenticated user’s current workspace).
3. Clear or re-key any conversation history / cache when the municipality changes.
4. Ensure system prompts include the municipality name for correct branding.
5. Log provider, model, tokens and municipality for cost attribution.
6. Keep the public API of the AI service stable so the frontend does not break.
7. Update .env.example if any new configuration is required.

Do not touch frontend. Do not alter the fallback order in lib/llm.ts beyond adding context.
```

#### B.2.3 Backend – Dynamic Reporting Parameterisation
```
Context from SCALING_GUIDE.md §5:
Report generation must accept municipality / workspace context, load branding from municipality settings, and never mix data across municipalities.

Task:
1. Locate report-generator.ts, report-data.ts, exception-report and the upload-wizard consumers.
2. Ensure every generation entry point accepts (or inherits) municipality / workspace context.
3. Load letterhead / logo / municipality name from existing Set-Up Municipality settings.
4. Confirm RLS / RPC filtering already isolates data; add explicit filters where missing.
5. Make export paths (Excel / PDF / zip) refuse to mix municipalities.
6. Keep existing single-workspace behaviour intact (no regression for current users).

Do not invent a new reporting engine. Parameterise what already exists.
```

#### B.2.4 Backend – Brevo Custom Domain & Sender Hardening
```
Context: We have confirmed Brevo supports custom domains and requires DKIM + DMARC for Outlook deliverability. Our app already uses BREVO_SMTP_HOST, BREVO_SMTP_PORT, BREVO_SMTP_USER, BREVO_SENDER_EMAIL.

Task:
1. Locate the email sending code (SMTP or Brevo API in lib/mail.ts).
2. Add validation that the From address belongs to an authenticated domain (or is in an allow-list of verified senders).
3. Make the Reply-To address configurable via a new env var BREVO_REPLY_TO (default to BREVO_SENDER_EMAIL).
4. Add clear error messages when Brevo returns authentication / domain errors.
5. Update any .env.example or documentation comments.
6. Write or update unit tests that mock the SMTP/API layer.

Do not touch frontend. Keep changes minimal.
After the code changes, give me the exact DNS records I still need to add in our domain registrar (TXT for Brevo code, DKIM, DMARC).
```

#### B.2.5 Backend – WhatsApp Adapter (municipality-aware)
```
Context from SCALING_GUIDE.md §3:
We will integrate WhatsApp Business API either via Brevo Professional (preferred first) or a BSP that exposes a simple REST API.
New env vars: WHATSAPP_BSP_URL, WHATSAPP_API_KEY, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_WEBHOOK_SECRET (adjust to chosen provider).
Existing communication service already handles Email; we want a parallel WhatsApp channel that is municipality-scoped.

Task:
1. Extend (or create) the communication service so it has a clean interface:
   sendMessage({ channel: 'email' | 'whatsapp' | 'sms', to, templateId?, body, metadata, municipalityId / workspaceId })
2. Implement the WhatsApp provider behind that interface. Start with a stub that logs + returns success, then fill in the real HTTP calls once we choose the BSP.
3. Add a Vercel serverless route /api/webhooks/whatsapp that:
   - Verifies the webhook signature
   - Handles message status updates and inbound user replies
   - Maps the conversation back to our debtor model **and municipality**
4. Store message status in the existing communications log (or create a minimal extension).
5. Add rate-limit / retry logic consistent with how we already handle LLM providers.
6. Update .env.example with the new variables and short comments.
7. Do not implement UI yet.

After coding, list the exact environment variables the frontend and ops will need, and any Meta / BSP dashboard steps still required.
```

#### B.2.6 Backend – Resilience Layer (circuit breaker / fallback)
```
Context: We already have multiple LLM providers. We need production-grade resilience before scaling to multiple municipalities.

Task:
1. Locate every place an LLM is called (lib/llm.ts and callers).
2. Introduce (or improve) a provider router that:
   - Tries primary provider
   - Falls back on 429 / 5xx / timeout
   - Respects per-provider rate limits
3. Add a circuit-breaker pattern (open after N consecutive failures, half-open after cooldown).
4. Log structured metrics: provider, model, latency, tokens, success/failure, municipality.
5. Keep the public API of the AI service unchanged.
6. Add tests that simulate 429s and verify fallback order.

Do not change model selection logic beyond the fallback; keep existing preferred order.
```

#### B.2.7 Frontend – Municipality Switcher + Sakhile Reset + Channel Selection
```
Context: Backend will expose municipality / workspace context. Sakhile session must reset on switch. Debtors already have contact details and (hopefully) consent flags.

Task:
1. Locate the current workspace / user context and Sakhile UI (empty states, worklists, chat).
2. Add or improve a municipality / workspace switcher that only shows municipalities the user may access.
3. On switch: clear Sakhile conversation history / local caches and re-fetch insights for the new municipality.
4. Add a channel selector (Email / WhatsApp / SMS) that only enables channels for which we have a verified contact method and consent, scoped to the active municipality.
5. For WhatsApp: show a simple template picker (or free-text if inside 24 h window) and a cost estimate placeholder (R 0.13–0.63 range).
6. Surface any backend validation errors cleanly (domain not authenticated, template not approved, isolation breach, etc.).
7. Keep existing single-municipality email flow working exactly as before.
8. Use the same design system / components already in the project.

Do not hard-code any API keys. All configuration must come from the backend or public env.
```

#### B.2.8 Joint – Documentation & Runbook
```
Create / update the following files in the repo:
1. docs/SCALING.md – link to or summarise SCALING_GUIDE.md.
2. docs/COMMUNICATION_CHANNELS.md – how to configure Brevo domain, WhatsApp BSP, SMS, and the env vars required.
3. docs/SAKHILE.md – how context, session isolation and cost attribution work.
4. docs/REPORTING.md – how to run the same report definition against different municipalities, branding, scheduling.
5. docs/RUNBOOK.md – what to do when:
   - Brevo returns domain authentication errors
   - WhatsApp template is rejected
   - LLM provider returns 429
   - Vercel function is throttled
   - A user can see data from the wrong municipality (isolation breach)
Keep the tone practical for the two of us. Include the Windsurf prompts we used so future changes stay consistent.
```

### B.3 After Both Developers Finish This Wave
1. Open a single PR titled `feat: multi-municipality readiness + Sakhile context + dynamic reports + WhatsApp channel + Brevo domain hardening`.
2. Keep both SCALING_GUIDE.md and this file at the repo root (or move to /docs).
3. Run full regression on:
   - Single-workspace email + dashboard + Sakhile chat
   - Municipality switch (data isolation + Sakhile reset)
   - Report generation with correct branding
   - New WhatsApp path (if implemented)
4. Update Vercel environment variables (Production + Preview) with any new keys.
5. Authenticate the custom domain in Brevo and verify a test email reaches Outlook and Gmail.
6. Submit first WhatsApp template for Meta approval (municipality-aware if required).
7. Review the org → municipality design doc before any schema migration is applied.

### B.4 Ready-to-use first prompt for the Backend developer
```
Read SCALING_GUIDE.md (especially sections 1.1 Multi-Municipality, 4 Sakhile, and 5 Dynamic Reporting) and the current communication / Sakhile / report code.

Then execute the Discovery / Audit prompt from Part A.4 focused on workspace scoping, Sakhile, reports and mail.

Stop after the report. Do not change code yet.
```
