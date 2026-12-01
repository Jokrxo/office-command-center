# Infrastructure and Deployment Diagram

Legend: **[C]** = exists today · **[P]** = proposed · **[U]** = unknown, requires owner confirmation.

## 1. Environments

```mermaid
flowchart TB
    subgraph Dev["Local development [C]"]
      VITE["vite dev<br/>@lovable.dev/vite-tanstack-config<br/>sandbox host/port detection"]
      ENVL[".env [C]<br/>SUPABASE_URL / PUBLISHABLE_KEY<br/>[P] .env.example, no secrets"]
    end
    subgraph Preview["Preview / sandbox [P]"]
      LOV["Lovable preview host [C]<br/>brokered auth via postMessage<br/>previewAuthStorage.ts"]
      PREVB["Preview Supabase branch [P]<br/>or seeded fixtures [P]"]
    end
    subgraph Prod["Production [C]"]
      CFW["Cloudflare Worker<br/>tanstack-start-app<br/>compat 2025-09-24, nodejs_compat"]
      SB[Supabase project<br/>jcgoaeumuukwjcczumzh [U: is this prod?]"]
    end
    Dev -->|deploy| Prod
    Dev -->|preview| Preview
```

**Gaps to close (Phase 0)**
1. No `.env.example`, no environment matrix, no documented secret list — a new developer cannot deploy.
2. One project ref serves everything; there is no staging database.
3. `.env` is committed (not in `.gitignore`) — publishable only today, but the pattern invites a secret leak.

## 2. Deployment topology

```mermaid
flowchart LR
    subgraph Edge["Cloudflare [C]"]
      ROUTES["Worker routes<br/>SSR + /api/public/hooks/*"]
      ASSETS["Static assets (build output)"]
    end
    subgraph Supa["Supabase [C]"]
      GW["API gateway (Kong)"]
      PG[("Postgres + RLS<br/>28 tables [C] → ~50 [P]")]
      AUTH["GoTrue auth"]
      STOR[("Storage: attachments [C]<br/>+ org-prefixed [P]")]
      RT["Realtime: call_logs [C]"]
      FUNC["Deno function: ai-assistant [C]"]
      CRON["pg_cron [U]<br/>claims to call sla-tick"]
    end
    subgraph Ext["External"]
      AI["ai.gateway.lovable.dev [C]"]
      MAPS["connector-gateway.lovable.dev [C]"]
      TWILIO["Voice provider webhooks [C]"]
      MAIL["Transactional email [P]"]
      ERR["Error tracking [P]"]
    end
    ROUTES --> GW
    ROUTES -->|service role| GW
    ROUTES --> AI
    ROUTES --> MAPS
    ROUTES -->|signed tick| ROUTES
    CRON --> ROUTES
    TWILIO --> ROUTES
    GW --> PG
    GW --> AUTH
    GW --> STOR
    FUNC --> AI
    PG -->|triggers| PG
    ROUTES --> MAIL
    ROUTES --> ERR
    RT -.->|websocket| ROUTES
```

## 3. Network boundaries and trust zones

| Zone | Contains | Trust |
|---|---|---|
| Browser (untrusted) | React app, anon/publishable Supabase key, customer magic-link page | **Must not be trusted for authorization.** Today it is: UI hides buttons, RLS gates data, and validation is client-side. |
| Worker (server) | SSR, server routes, server functions, service-role client | Trusted, but today two of its endpoints are public and mutating (S-02, S-03) |
| Supabase API (RLS) | PostgREST, RPCs, Storage | Trust boundary; permissive policies currently widen it to "any authenticated user" |
| Supabase privileged | service-role key, migrations, edge function secrets | Highest trust; never in the browser. Verified: `client.server.ts` is server-only, but the key is absent locally |
| Third-party | Lovable AI/Maps gateways, voice provider, (proposed) email | Untrusted input; each needs auth, rate limits and a failure path |

## 4. CI/CD (proposed)

```mermaid
flowchart LR
    PR[Pull request] --> CI{CI}
    CI -->|1| L[install from single lockfile]
    L --> T[typecheck + lint + unit tests]
    T --> M[dry-run migrations on ephemeral Postgres]
    M --> S[RLS/scope test suite]
    S --> B[build + wrangler dry-run]
    B -->|all green| STG[Deploy to staging [P]]
    STG --> SMOKE[smoke + auth + scope checks]
    SMOKE -->|owner approval| PROD[Deploy to production]
    PROD --> MIG[Migrations applied in order, backup first]
    MIG --> VER[verify + publish]
    VER -->|failure| RB[Rollback: code revert + forward-fix migration]
```

**Today:** none of this exists. No `.github/workflows`, no migration runner in the repo, no smoke test, no rehearsal.

## 5. Secrets and configuration inventory

| Name | Where it is read | Status |
|---|---|---|
| `SUPABASE_URL` / `VITE_SUPABASE_URL` | `client.ts`, server routes | [C] in `.env` |
| `SUPABASE_PUBLISHABLE_KEY` / `VITE_…` | `client.ts`, `auth-middleware.ts` | [C] in `.env` |
| `SUPABASE_PROJECT_ID` / `VITE_…` | tooling | [C] |
| `SUPABASE_SERVICE_ROLE_KEY` | `client.server.ts`, `sla-tick`, `twilio-voice` | **absent locally**, must exist in Worker |
| `LOVABLE_API_KEY` | `ai-assistant`, `maps.functions.ts` | absent locally |
| `GOOGLE_MAPS_API_KEY` | `maps.functions.ts` | absent locally |
| `VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY` | client map key | [C] in `.env` — a **browser** key, must stay domain-restricted |
| `TWILIO_AUTH_TOKEN` | *not read anywhere* | **needed** to verify webhook signatures (S-03) |
| `JOB_TICK_SECRET` | *not present* | **needed** to authenticate the cron endpoint (S-02) |
| Email provider key | — | [P] blocking decision D-03 |

Rules: secrets only in the host's secret store; `.env` stays git-ignored; `.env.example` lists names with placeholders; rotation documented in `docs/operations/DEPLOYMENT_AND_ROLLBACK.md`.

## 6. Backups, DR and data protection

| Concern | Current | Proposed |
|---|---|---|
| DB backups | Supabase plan default [U] | Confirm PITR window; documented RPO |
| Storage backups | none | Enable provider versioning or periodic export of the bucket |
| Restore test | never performed | Quarterly restore rehearsal with a written result |
| Migration safety | ad-hoc SQL files, applied manually | Ordered runner + `supabase db diff` check + backup before migrate |
| Deletion | hard deletes from UI (claims, attachments, registers) | Soft-archive default; retention job for hard delete with audit |
| PII | strings in many tables, no classification | Classification table + POPIA assessment (Phase 0/5) |
| Logs | none structured | JSON logs with request ID; **no PII/tokens in logs** |

## 7. Monitoring and alerting (proposed, Phase 0 then extended)

| Signal | Alert |
|---|---|
| Worker 5xx rate > 2% for 5 min | page owner |
| Supabase connection saturation / slow queries > 2 s | notify |
| Job queue depth > 100 or dead-letter > 0 | notify |
| Clock breach count spike (day-over-day > 50%) | notify manager |
| Failed auth attempts > 20/min per IP | investigate (rate-limit tuning) |
| Storage upload failures > 5 in 10 min | notify |
| Certificate/domain expiry | 14-day advance notice |

## 8. Cost and scaling notes

- Cloudflare Workers: request-count driven; SSR per navigation is the main cost — cache public pages.
- Supabase: Postgres size + egress dominate. Document storage is the cost risk once SOPs and evidence accumulate; org-prefixed objects make per-org usage measurable before it becomes a problem.
- AI gateway: currently uncapped (S-06). Add per-user daily quotas with a visible counter; log every invocation with user, mode and token estimate.
- No new paid vendors proposed before Phase 6 (D-06); email (D-03) is the one exception because notifications are a P0 platform need.
