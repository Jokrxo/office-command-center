# Stella Lumen — Office Command Center

Query-centric office operations platform: a public support centre plus a staff workspace covering tickets, client queries, claims, travel, timesheets, registers, audit and reporting.

> **Status:** prototype, Stage A complete. A forensic audit and target design for the unified platform live in [`docs/`](docs/README.md); the work outstanding from that engagement is in [`OUTSTANDING_TASK.md`](OUTSTANDING_TASK.md). Read [`docs/security/THREAT_MODEL.md`](docs/security/THREAT_MODEL.md) before putting this in front of real customers.

## Stack

| Layer | Technology |
|---|---|
| App | TanStack Start + TanStack Router (file-based routes, SSR), React 19 |
| Build | Vite 7, `@lovable.dev/vite-tanstack-config` (adds Tailwind 4, Cloudflare plugin, path alias) |
| UI | Tailwind CSS 4, shadcn/Radix primitives in `src/components/ui`, `lucide-react`, `recharts` |
| Host | Cloudflare Workers (`wrangler.jsonc`) |
| Backend | Supabase: Postgres + RLS, Auth, Storage, Realtime, one Deno edge function |
| Language | TypeScript, `strict: true` |

## Local setup

```bash
# Install. NOTE: `npm ci` currently fails because the committed
# package-lock.json predates recent dependency bumps (see OUTSTANDING_TASK.md §5.1).
npm install --no-package-lock

# Configure environment
cp .env.example .env      # then fill in the values
npm run dev               # http://localhost:3000
```

`.env` (names only) — see [`.env.example`](.env.example):

| Variable | Required for | Notes |
|---|---|---|
| `SUPABASE_URL`, `VITE_SUPABASE_URL` | everything | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PUBLISHABLE_KEY` | everything | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | `/api/public/hooks/*`, server admin client | **Server only. Never expose to the browser.** |
| `LOVABLE_API_KEY` | AI reply drafting, chatbot, Maps distance | Server only |
| `GOOGLE_MAPS_API_KEY` | travel-claim distance lookup | Server only |
| `VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY` | browser map key | Restrict by referrer |
| `TWILIO_AUTH_TOKEN` | voice webhook signature check | **Not yet used — webhook is unsigned today** |

`.env` is still tracked in Git as of this commit; keeping it out of version control is task 5.5 in `OUTSTANDING_TASK.md`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Production build |
| `npm run build:dev` | Development-mode build |
| `npm run preview` | Preview the built output |
| `npm run typecheck` | `tsc --noEmit` (passes) |
| `npm run lint` | ESLint — **fails today**: 2,090 pre-existing prettier errors (see task 5.6) |
| `npm run format` | Prettier write |

## Routes

**Public:** `/` (submit a ticket), `/faq`, `/chat` (AI assistant), `/ticket/$token` (customer magic-link view), `/auth` (staff sign-in — self-sign-up is currently open).

**Staff workspace** (`/dashboard`, behind auth): `tickets`, `queries` (legacy), `actions`, `calls`, `performance`, `objectives`, `flagships`, `employees`, `meetings`, `training`, `claims`, `travel`, `timesheets`, `budget`, `ict`, `credentials`, `registers`, `audit`, `profile`, and `admin/{faq,feedback,sla}`.

**Server:** `POST /api/public/hooks/sla-tick`, `POST /api/public/hooks/twilio-voice`, server function `lookupDistance`, edge function `ai-assistant`.

## Database

Schema lives in `supabase/migrations/*.sql` (9 files): 28 tables, 6 enums, RLS on business tables, universal `audit_log` triggers, DB-enforced claim dual sign-off, and token RPCs for the customer magic link. Apply with the Supabase CLI:

```bash
supabase link --project-ref <ref>
supabase db push
```

There is no staging project and no migration runner in CI yet — see `docs/architecture/DATA_MIGRATION_PLAN.md` before changing anything.

## Deploy

`wrangler.jsonc` targets Cloudflare Workers (`@tanstack/react-start/server-entry`, `nodejs_compat`). The full procedure, secret matrix, rollback and post-deploy checks are in [`docs/operations/DEPLOYMENT_AND_ROLLBACK.md`](docs/operations/DEPLOYMENT_AND_ROLLBACK.md).

## Documentation

| Start here | |
|---|---|
| [`docs/README.md`](docs/README.md) | Reading order for the whole design set |
| [`docs/discovery/DISCOVERY_REPORT.md`](docs/discovery/DISCOVERY_REPORT.md) | Nine-item discovery findings + owner decisions |
| [`docs/discovery/EXISTING_SYSTEM_AUDIT.md`](docs/discovery/EXISTING_SYSTEM_AUDIT.md) | As-is audit, defect register S-01…S-27 |
| [`docs/PRD_UNIFIED_QUERY_PLATFORM.md`](docs/PRD_UNIFIED_QUERY_PLATFORM.md) | Product requirements and journeys |
| [`docs/implementation/PHASED_IMPLEMENTATION_PLAN.md`](docs/implementation/PHASED_IMPLEMENTATION_PLAN.md) | Phases 0–8 |
| [`OUTSTANDING_TASK.md`](OUTSTANDING_TASK.md) | What remains, who owns it |

## Known state

- No automated tests, no CI. Typecheck passes; lint does not.
- Open self-registration grants read access to all business data (`docs/security/THREAT_MODEL.md` T-01) — fix before exposing to real customers.
- Two server endpoints mutate data without authentication (T-02, T-03).
- No email delivery, so magic links and escalations notify nobody.
- Nothing in `docs/` is implemented code; Stage B has not started.
