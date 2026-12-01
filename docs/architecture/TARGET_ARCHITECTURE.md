# Target Architecture (to-be)

> **Proposed.** Nothing here is implemented. Current state: `CURRENT_ARCHITECTURE.md`.

## 1. Architectural stance

1. **Modular monolith** — one TanStack Start app, one Postgres, one deployment. Module boundaries are enforced in code, not by network hops. Justification: single team, single tenant set, and the existing prototype proves the deployable unit works. Service extraction is deferred until a measured bottleneck exists.
2. **Server-owned writes.** The browser stops being trusted for business rules. Business mutations move to server functions guarded by `requireSupabaseAuth` + an authorization check, which then use a scoped client. RLS remains as defence-in-depth, not as the primary gate.
3. **One case spine.** `Case` replaces `queries` + `tickets`. Everything else attaches to it *optionally*: CRM record, work items, documents, SOP runs, communications.
4. **Shared services, not shared tables.** Activity, clocks, documents, workflow — each with one owning module and explicit APIs.
5. **Preserve what works.** `audit_log`, claims dual sign-off, magic-link read model, realtime call log, `ticket_status_config` → `SLAPolicy`. No "big bang" rewrite.

## 2. Module map (bounded contexts)

```mermaid
flowchart TB
    subgraph Platform["Platform module (shared kernel)"]
      IAM[Identity & access<br/>Organisation, Membership, Role, Permission, Team]
      CFG[Configuration<br/>categories, statuses, SLAs, custom fields, templates]
      ACT[Activity & audit<br/>ActivityEvent, AuditEvent, Comment, Mention]
      NOTIF[Notifications<br/>Notification, Preference, delivery jobs]
      SEARCH[Search index + query facade]
      JOBS[Job queue<br/>retries, idempotency, dead letter]
    end

    subgraph Case["Case module"]
      CASE[Case, CaseStatus, CaseCategory, CaseRelationship<br/>assignment, escalation, merge/link]
      CLOCK[SLA clock engine<br/>Clock, ClockPolicy, breaches]
    end

    subgraph CRM["CRM module"]
      CONTACT[Contact, Account, Lead, Opportunity<br/>Pipeline, Stage, conversion]
    end

    subgraph Work["Work module"]
      WI[Project, WorkItem, Dependency, Milestone, View]
    end

    subgraph Docs["Document module"]
      DOC[Library, Folder, Document, DocumentVersion<br/>Blob, Classification, Tag, ShareGrant]
    end

    subgraph Sop["SOP module"]
      SOP[SOP, SOPVersion, SOPStep, Approval<br/>WorkflowRun, StepRun, Training]
    end

    subgraph Lean["Existing office modules (kept)"]
      FIN[Claims, Travel, Budget]
      HR[Employees, Timesheets, Training records]
      OPS[Calls, ICT assets, Registers, Meetings, Objectives, Flagships]
    end

    Case --> IAM
    Case --> ACT
    Case --> CLOCK
    CRM --> IAM
    CRM --> ACT
    Work --> IAM
    Work --> ACT
    Docs --> IAM
    Docs --> ACT
    Sop --> IAM
    Sop --> ACT
    Sop --> DOC
    Case --> CRM
    Case --> Work
    Case --> DOC
    Case --> Sop
    Lean --> ACT
```

**Contract rules**
- A module exposes server functions and read models; it never writes another module's tables directly (except the platform's `ActivityEvent`/`AuditEvent` emitters).
- Cross-module references are by ID + type; no cascading deletes across module boundaries (soft-retire instead).
- Reads for UI go through per-module "view" queries that already apply scope, so components never assemble authorization themselves.

## 3. Request path (target)

```mermaid
sequenceDiagram
    actor U as User
    participant UI as React route
    participant SF as Server function (module)
    participant AZ as authorize()
    participant DB as Postgres (service or user client)
    participant EV as ActivityEvent emitter
    U->>UI: action
    UI->>SF: mutation (Zod-validated input)
    SF->>AZ: requireScope(userId, 'case.update', {caseId})
    AZ-->>SF: allowed | 403 (record scope + role)
    SF->>DB: transaction { update, clock recalc, activity }
    DB-->>SF: row
    SF->>EV: append typed event
    SF-->>UI: typed result
    UI->>UI: invalidate query cache, toast, optimistic reconcile
```

## 4. Authorization model (target)

```mermaid
flowchart LR
    U[Authenticated user] --> M{Membership in org?}
    M -- no --> DENY1[403]
    M -- yes --> R[Resolve effective permissions<br/>role + team grants + record grants]
    R --> P{Has permission for action?}
    P -- no --> DENY2[403]
    P -- yes --> S{Record in scope?<br/>org_id + team/assignee/grant}
    S -- no --> DENY3[403 + audit reason]
    S -- yes --> ALLOW[Proceed; emit audit]
```

Enforcement points (all three, deliberately redundant):
1. **Server function** `authorize()` — the primary gate.
2. **RLS policies** — `org_id = current_org()` plus record predicates, so a leaked publishable key cannot read across orgs or records.
3. **Storage policies** — object path begins with `org/{org_id}/`; signed URLs minted only after a `ShareGrant`/scope check.

## 5. Case spine and its relationships

```mermaid
flowchart LR
    ACC[Account] --> CASE[Case]
    CON[Contact] --> CASE
    LEAD[Lead] -.converted from.-> CON
    OP[Opportunity] -.optional.-> CASE
    CASE --> WI[WorkItem]
    PRJ[Project] --> WI
    CASE --> DOC[Document]
    PRJ --> DOC
    ACC --> DOC
    CASE --> RUN[WorkflowRun]
    SELECT[SOPVersion] --> RUN
    RUN --> SR[StepRun + evidence]
    CASE --> CLK[Clock]
    CASE --> ACT[ActivityEvent<br/>comment, status, assignment, comms]
    ACC --> ACT
    WI --> ACT
    DOC --> ACT
```

**Standalone records are first-class.** A `Lead` needs no case; a `WorkItem` can belong to a project with no case; a `Document` can live in a library unlinked. Relationships are optional joins, never required parents — otherwise the model becomes "everything is a fake case", which the prompt explicitly forbids.

## 6. Workflow engine (one engine, three configurations)

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> InReview : submit (author)
    InReview --> ChangesRequested : reject (approver, reason)
    ChangesRequested --> Draft : revise
    InReview --> Published : approve (approver ≠ author)
    Published --> Retired : retire (reason)
    Retired --> [*]
    note right of Published
      Runs pin sop_version_id.
      Editing creates a new Draft version.
    end note
```

Configurations:
| Configuration | Definition source | Run shape |
|---|---|---|
| Case lifecycle | `CaseStatus` per org (+ `SLAPolicy`) | Field/state only; no step checklist |
| Work project | `Project.statusSet` | Field/state only |
| SOP procedure | `SOPStep[]` on a `SOPVersion` | Full step runs with evidence |

One `WorkflowDefinition`/`Run` pair of tables with a `kind` discriminator keeps transition rules, approvals and audit in a single implementation. **Do not** generalise record payloads into JSON — only the *transition rules* are generic.

## 7. Frontend architecture (target)

```
src/
  routes/                      thin: parse params, load view model, render
  modules/
    case/      { api.ts (server fns), views/, components/, types.ts }
    crm/       { ... }
    work/      { ... }
    documents/ { ... }
    sop/       { ... }
    platform/  { auth, config, notifications, search, activity }
  components/ui/               unchanged shadcn primitives
  lib/                         shared utils (dates, money, format)
```

Rules:
- Routes never call `supabase.from(...)` directly; they call a module's server function or view query.
- Every mutation returns a typed result and invalidates a named query key (`@tanstack/react-query` is already a dependency and currently unused for caching).
- One `<DataTable>` (built on the shipped `ui/table.tsx`) with paging/sorting/filters replaces six hand-rolled tables.
- One `<StatusBadge domain="case|work|sop">` replaces duplicated badge maps.
- Progressive disclosure: the case detail page shows **Summary + Timeline + Work + Documents + Procedure**, with Work/Documents/Procedure collapsed by default when empty.
- Mobile: sidebar becomes a sheet below `md`; tables become cards below `sm`.

## 8. Background jobs and clocks

```mermaid
flowchart LR
    SCHED[Scheduler<br/>Worker cron or pg_cron] -->|signed request| JOB[POST /api/jobs/tick<br/>HMAC + replay window]
    JOB --> Q[(job_queue)]
    Q --> W1[Clock evaluator<br/>every 5 min]
    Q --> W2[Notification dispatcher<br/>every 1 min]
    Q --> W3[Search indexer]
    Q --> W4[Export builder]
    W1 --> DB[(Postgres)]
    W2 --> MAIL[Email provider]
    W3 --> IDX[(Search index)]
    W4 --> STORE[(Storage)]
```

Requirements: idempotency key per job, bounded retries with backoff, dead-letter table, run log visible to admins, and **no unauthenticated mutation endpoints** (this is how S-02 is fixed).

## 9. Non-functional targets

| Concern | Target | Measurement |
|---|---|---|
| Case list p95 | < 400 ms for 50k cases in an org | Query plan + RPC timing |
| Case search | < 800 ms p95 | Instrumented server fn |
| Upload | 25 MB/file, streamed, MIME allow-list, virus-scan hook point | Code + test |
| Availability | 99.5% business hours (target, not an SLA promise) | Uptime check |
| RPO / RTO | 24 h / 4 h (proposal) | Restore rehearsal |
| Accessibility | WCAG 2.2 AA on core journeys | axe + manual keyboard pass |
| Observability | Structured JSON logs, request IDs, error tracking, 5 alert rules | Runbook |
| Reproducible build | One lockfile, `typecheck`+`lint`+`test` in CI | Green pipeline |

## 10. What changes vs what is preserved

| Preserved as-is | Wrapped/extended | Replaced |
|---|---|---|
| `audit_log` + `log_audit` trigger | `tickets`/`queries` → `cases` (view + backfill, old routes redirected) | Open self-signup |
| Claims dual sign-off triggers | `ticket_status_config` → `SLAPolicy` + `CaseStatus` | `attachments` as the only doc path |
| Magic-link token RPC pattern | `chatbot_conversations` → scoped conversation records | `sla-tick` unauthenticated endpoint |
| Realtime on `call_logs` | `actions` → `WorkItem` (backfilled, `responsibility` → owner field) | "Read-all" RLS policies |
| `CrudModule` for office registers | `objectives`/`flagships` → linked to projects | Duplicated badge maps / hand-rolled tables |
| Visual design language | `timesheets`, `claims`, `travel_claims` get FK identity | Decorative bell/search |

## 11. Explicitly not in the target architecture

- Microservices, event streaming, CQRS read models, a separate search cluster before search actually hurts.
- Real-time collaborative editing.
- A native mobile app.
- Multi-region deployment.
- A second datastore for "documents".
- Any new paid vendor without an owner decision (`D-06`).
