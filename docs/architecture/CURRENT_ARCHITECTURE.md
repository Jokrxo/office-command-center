# Current Architecture (as-is)

> Status: **current state**, derived from the repository at `main` (`e8f590f`). Target state lives in `TARGET_ARCHITECTURE.md`; do not confuse the two.

## 1. System context

```mermaid
flowchart LR
    subgraph People
      C[Customer / requester]
      S[Staff agent]
      M[Manager]
      A[Admin / office administrator]
    end

    subgraph Channels
      WEB[Public support center<br/>/ /faq /chat /ticket/:token]
      PHONE[Office phone<br/>Twilio-compatible provider]
      CRON[External scheduler<br/>claimed: pg_cron every 5 min]
    end

    subgraph Platform["Office Command Center (Cloudflare Worker + SSR)"]
      UI[React 19 / TanStack Start UI]
      SRV[Server routes + server functions]
    end

    subgraph Supabase["Supabase project jcgoaeumuukwjcczumzh"]
      PG[(Postgres + RLS)]
      AUTH[Auth]
      STOR[(Storage bucket: attachments)]
      RT[Realtime channel]
      EFN[Edge Function: ai-assistant]
    end

    LLM[Lovable AI gateway]
    MAPS[Lovable connector gateway → Google Maps]

    C --> WEB
    S --> UI
    M --> UI
    A --> UI
    PHONE -->|POST unsigned| SRV
    CRON -->|POST unauthenticated| SRV
    UI -->|anon/authed REST + RPC| PG
    UI --> AUTH
    UI --> STOR
    RT -.-> UI
    SRV -->|service role, bypasses RLS| PG
    UI --> EFN
    EFN --> LLM
    SRV --> MAPS
```

## 2. Container/component view

```mermaid
flowchart TB
    subgraph Browser
      R[TanStack Router<br/>routeTree.gen.ts]
      L[AppLayout + AppSidebar]
      P[Route components<br/>22 pages]
      CM[CrudModule<br/>generic table CRUD]
      AT[Attachments]
      HA[useAuth hook]
      SC[supabase-js proxy client]
    end

    subgraph Worker["Cloudflare Worker (wrangler.jsonc)"]
      SSR[SSR entry<br/>@tanstack/react-start/server-entry]
      H1[POST /api/public/hooks/sla-tick<br/>no auth]
      H2[POST /api/public/hooks/twilio-voice<br/>no auth]
      SF[lookupDistance server fn<br/>requireSupabaseAuth]
      MW[auth-middleware: Bearer → getClaims]
    end

    subgraph Supa[Supabase]
      PGREST[PostgREST + RLS]
      RPCS[SECURITY DEFINER RPCs<br/>get_ticket_by_token<br/>get_ticket_comments_by_token<br/>get_ticket_agent_contact]
      TRG[Triggers: log_audit, set_ticket_sla,<br/>claim_payment_rules, updated_at]
      DB[(28 tables)]
      BUCK[(storage: attachments)]
      EF[ai-assistant]
    end

    R --> L --> P
    P --> CM
    P --> AT
    P --> HA
    P --> SC
    SC --> PGREST
    SC --> RPCS
    SC --> BUCK
    P --> EF
    SSR --> H1
    SSR --> H2
    SF --> MW --> PGREST
    H1 -->|service role| DB
    H2 -->|service role| DB
    PGREST --> DB
    TRG --> DB
```

## 3. Runtime topology

```mermaid
flowchart LR
    U[User browser] -->|HTTPS| CF[Cloudflare edge / Worker<br/>tanstack-start-app<br/>compat 2025-09-24, nodejs_compat]
    CF -->|HTTPS + publishable key| SB[Supabase API gateway]
    SB --> PG[(Postgres)]
    SB --> AUTH[(GoTrue)]
    SB --> ST[Storage S3-compatible]
    SB --> FUNC[Deno Edge Runtime]
    CF -->|service role| SB
    DEV[Developer machine<br/>vite dev :port] -->|same| SB
```

**Environments:** none declared in-repo. There is one Supabase project ref and one Worker name. No staging, no preview isolation, no environment matrix, no `.env.example`.

## 4. Frontend architecture

- **Routing:** file-based; `_app` is a pathless layout with a `beforeLoad` guard; three public pages plus a magic-link route; two `/api/public/hooks/*` server routes; generated tree committed (706 lines).
- **Composition:** no feature folders, no domain layer, no hooks beyond `useAuth`/`use-mobile`. Data access is inlined in components (`supabase.from(...)` inside `useEffect`). 22 route files hold ~2,600 lines; `components/CrudModule.tsx` (255) is the only reuse abstraction.
- **Styling:** Tailwind 4 + OKLCH tokens; Radix primitives; consistent shell; duplicated badge maps (see audit S-21).
- **Forms:** uncontrolled `useState` objects, `toast.error` on failure, client-only required checks, no shared schema. `zod` and `react-hook-form` are installed but unused outside generated UI primitives.
- **Error/loading:** per-page ad-hoc; `AppLayout` shows a single "Loading workspace…" for auth; no error boundary; `/audit` has a loading row, most pages render empty tables while fetching.

## 5. Backend architecture

| Concern | Implementation |
|---|---|
| Application API | Supabase PostgREST accessed directly from the browser with RLS as the only guard |
| Writes from UI | Direct `.insert/.update/.delete` — no server validation layer |
| Server routes | Raw `Request` handlers in TanStack Start server routes; both hooks build a service-role client per request |
| Server functions | One: `lookupDistance`, correctly wrapped by `requireSupabaseAuth` |
| Business rules in DB | `set_ticket_sla`, `claim_payment_due`, `enforce_claim_payment_rules`, `enforce_travel_claim_payment_rules`, `log_audit` |
| Background processing | Claimed external cron hitting `sla-tick`; nothing in-repo schedules it; no retry, no idempotency key, no run log |
| AI | Deno edge function calling `ai.gateway.lovable.dev`, `google/gemini-2.5-flash` |

## 6. Data flow — the two most important paths

### 6.1 Ticket intake → SLA clock

```mermaid
sequenceDiagram
    actor Cust
    participant Web as / (public page)
    participant SB as Supabase PostgREST
    participant DB as tickets + triggers
    Cust->>Web: submit form
    Web->>SB: INSERT tickets (anon, WITH CHECK true)
    SB->>DB: BEFORE INSERT set_ticket_sla
    DB-->>SB: sla_due_at = now() + config.hours, escalated=false
    SB->>DB: AFTER INSERT log_audit
    SB-->>Web: ticket_number, access_token
    Web-->>Cust: T-#### + magic link (displayed, never emailed)
```

### 6.2 SLA tick (claimed cron)

```mermaid
sequenceDiagram
    participant Cron as External cron
    participant W as Worker /api/public/hooks/sla-tick
    participant DB as Supabase (service role)
    Cron->>W: POST (no auth check)
    W->>DB: SELECT ticket_status_config
    W->>DB: SELECT tickets WHERE sla_due_at <= now() AND status NOT IN (resolved,closed)
    loop each due ticket
      W->>DB: UPDATE status = next_status (or escalated = true)
      DB->>DB: set_ticket_sla resets sla_due_at, clears escalated
      DB->>DB: log_audit
    end
    W-->>Cron: { ok, processed, advanced, escalated }
```

## 7. Authorization flow (as implemented)

```mermaid
sequenceDiagram
    actor U as User
    participant B as Browser
    participant G as GoTrue
    participant P as PostgREST (RLS)
    U->>B: email + password
    B->>G: signInWithPassword
    G-->>B: JWT (role=authenticated)
    B->>P: SELECT tickets (Authorization: Bearer JWT)
    P->>P: policy "staff read tickets" USING (true)
    P-->>B: ALL tickets (no org/record scope)
    Note over B,P: Hidden buttons are the only role differentiation.<br/>RLS denies deletes for staff on some tables, allows everything else.
    U->>B: /audit
    B->>P: SELECT audit_log
    P-->>B: every event, every module, every user
```

**Client guards:** `_app.beforeLoad` → `supabase.auth.getUser()` then redirect; `AppLayout` → `useAuth()` then `<Navigate to="/auth">`. Both are client-side. `requireSupabaseAuth` covers exactly one server function.

## 8. Schema shape (as-is)

```mermaid
erDiagram
    auth_users ||--o| profiles : "1:1"
    auth_users ||--o{ user_roles : "has"
    auth_users ||--o{ queries : "assigned_to / created_by"
    queries ||--o{ query_comments : "has"
    queries ||--o{ attachments : "query_id xor"
    actions ||--o{ attachments : "action_id xor"
    tickets ||--o{ ticket_comments : "has"
    tickets ||--o{ feedback : "rated"
    tickets }o--o| faq : "source_ticket_id"
    tickets }o--|| ticket_status_config : "status → hours/next"
    auth_users ||--o{ tickets : "assigned_to (uuid, unlinked email)"
    chat_sessions ||--o{ chatbot_conversations : "session_id (no table)"

    queries {
      uuid id PK
      int query_number
      text client_name
      text client_contact
      text category
      query_status status
      priority_level priority
      uuid assigned_to FK
      bool escalated
    }
    tickets {
      uuid id PK
      int ticket_number
      text customer_name
      text customer_email
      ticket_status status
      timestamptz sla_due_at
      bool escalated
      text assigned_to_email
      uuid access_token
    }
    attachments {
      uuid id PK
      uuid query_id FK
      uuid action_id FK
      text storage_path
    }
    audit_log {
      uuid id PK
      text module
      text record_id
      jsonb old_value
      jsonb new_value
    }
```

Note the two disconnected case tables and the absence of `contacts`, `accounts`, `projects`, `documents`, `sops` and `notifications`.

## 9. Known architectural limitations (carried into the target design)

1. **Single-tenant by construction** — no `org_id`, no membership, no scope.
2. **Two case entities** with different vocabularies and no link.
3. **No domain layer** — business rules live partly in triggers, partly in components, partly nowhere.
4. **No server write path** — the browser is trusted for validation; RLS is the only gate and it is permissive.
5. **Deadline logic fragmented** across seven columns and one trigger.
6. **No event bus / activity stream** — `audit_log` is a change log, not an activity timeline, and it is not queryable per customer or per case.
7. **No job infrastructure** — mutation-by-public-endpoint stands in for a scheduler.
8. **No observability** and no reproducible build (dual lockfiles, failing `npm ci`).
