# Entity Relationship Diagram (proposed)

> **Proposed target model.** As-is model: `CURRENT_ARCHITECTURE.md` §8. Cardinality is explicit; ownership is stated per cluster. Names are proposals, not yet created.

## 1. Core relationships — case spine

```mermaid
erDiagram
    ORGANISATION ||--o{ MEMBERSHIP : "has"
    ORGANISATION ||--o{ TEAM : "has"
    USER ||--o{ MEMBERSHIP : "joins"
    MEMBERSHIP }o--|| ROLE : "granted"
    TEAM ||--o{ TEAM_MEMBER : "includes"
    USER ||--o{ TEAM_MEMBER : "member of"

    ORGANISATION ||--o{ ACCOUNT : "owns"
    ACCOUNT ||--o{ CONTACT : "employs"
    ACCOUNT ||--o{ CASE : "raises"
    CONTACT ||--o{ CASE : "requests"
    CONTACT }o--o| ACCOUNT : "belongs to"
    ACCOUNT ||--o{ OPPORTUNITY : "pursues"
    PIPELINE ||--o{ OPPORTUNITY : "contains"
    PIPELINE ||--o{ PIPELINE_STAGE : "ordered"
    LEAD }o--o| CONTACT : "converts to"
    LEAD }o--o| OPPORTUNITY : "converts to"

    CASE ||--o{ CASE_LINK : "merged/linked"
    CASE ||--o{ CLOCK : "tracked by"
    CLOCK }o--|| CLOCK_POLICY : "governed by"
    CASE ||--o{ ACTIVITY_EVENT : "subject"
    CASE ||--o{ WORK_ITEM : "spawns"
    CASE ||--o{ DOCUMENT_LINK : "evidences"
    CASE ||--o{ WORKFLOW_RUN : "executes"

    PROJECT ||--o{ WORK_ITEM : "contains"
    PROJECT ||--o{ PROJECT_MEMBER : "includes"
    WORK_ITEM ||--o{ WORK_ITEM : "subtask of"
    WORK_ITEM ||--o{ WORK_ITEM_DEPENDENCY : "blocked by"
    PROJECT ||--o{ MILESTONE : "scheduled"

    DOCUMENT ||--o{ DOCUMENT_VERSION : "versioned"
    DOCUMENT_VERSION ||--|| BLOB_OBJECT : "stored as"
    DOCUMENT ||--o{ DOCUMENT_LINK : "linked from"
    DOCUMENT ||--o{ SHARE_GRANT : "shared by"
    FOLDER ||--o{ DOCUMENT : "contains"

    SOP ||--o{ SOP_VERSION : "versioned"
    SOP_VERSION ||--o{ SOP_STEP : "ordered"
    SOP_VERSION ||--o{ APPROVAL : "approved by"
    SOP_VERSION ||--o{ WORKFLOW_RUN : "pinned by"
    WORKFLOW_RUN ||--o{ STEP_RUN : "instantiated"
    STEP_RUN }o--|| SOP_STEP : "executes"
    STEP_RUN ||--o{ DOCUMENT_LINK : "evidence"

    ACTIVITY_EVENT }o--|| USER : "actor"
    AUDIT_EVENT }o--|| USER : "actor"
    NOTIFICATION }o--|| USER : "recipient"
    CUSTOM_FIELD_DEFINITION ||--o{ CUSTOM_FIELD_VALUE : "typed"
```

## 2. Detailed entities (key columns only)

### Identity / tenancy — owner: platform module

| Entity | Columns (key ones) | Notes |
|---|---|---|
| `organisation` | id, name, slug, timezone, locale, retention_profile, created_at | Every business row carries `org_id`. Single row initially. |
| `user` | id (= `auth.users.id`), email, full_name, avatar, mfa_enrolled | Profile fields move out of `profiles` |
| `membership` | id, org_id, user_id, role_id, status(active/suspended), joined_at | **Scope anchor**: one user may belong to >1 org |
| `role` | id, org_id NULL for system roles, key, name, is_system | `admin`, `manager`, `staff`, plus future `process_owner`, `auditor` |
| `permission` / `role_permission` | role_id, permission_key | e.g. `case.update`, `document.share`, `sop.approve` |
| `team` / `team_member` | org_id, name, lead_user_id | Drives team-scoped visibility and routing |

### Case — owner: case module

| Entity | Columns | Rules |
|---|---|---|
| `case` | id, org_id, reference, subject, description, category_id, status_id, priority, source, account_id?, contact_id?, assignee_user_id?, team_id?, outcome, resolution_summary, first_response_at, resolved_at, closed_at, reopen_count | `reference` immutable and human-readable; legacy refs kept in `legacy_ref` |
| `case_comment` | id, case_id, author_user_id, body, visibility(internal/client), channel, created_at | One model; replaces `query_comments` + `ticket_comments` |
| `case_status` | id, org_id, key, name, category(open/pending/resolved/closed), order, sla_policy_id?, is_default | Replaces the `ticket_status` enum + `ticket_status_config` |
| `case_transition` | id, org_id, from_status_id?, to_status_id, permission_key, required_fields[], requires_reason | Server-side validation; seeded from current enum + config |
| `case_category` | id, org_id, key, name, parent_id?, default_sla_policy_id? | Replaces both category vocabularies |
| `case_link` | id, case_id, linked_case_id, kind(merge/duplicate/related), created_by | Merge points at survivor; reversible |
| `escalation` | id, case_id, level, reason, raised_by, target_user_id, raised_at, resolved_at | Survives status changes (fixes S-10 behaviour) |
| `clock` | id, case_id, clock_kind(first_response/resolution), policy_id, started_at, due_at, paused_at, paused_seconds, breached_at, stopped_at | **One row per clock instance**, never a column that resets |
| `clock_policy` | id, org_id, name, clock_kind, duration_minutes, pause_on_status_keys[], breach_action | Replaces `ticket_status_config.timeframe_hours` semantics |

### CRM — owner: crm module

| Entity | Columns | Notes |
|---|---|---|
| `contact` | id, org_id, account_id?, full_name, email_normalised, phone_normalised, whatsapp, preferences jsonb, created_at | Unique `(org_id,email_normalised)` where present |
| `account` | id, org_id, name, domain_normalised, owner_user_id, health_score?, tier | Unique `(org_id,domain_normalised)` |
| `lead` | id, org_id, source, contact_snapshot, status(new/qualified/converted/disqualified), owner_user_id, converted_contact_id?, converted_opportunity_id? | Read-only after conversion |
| `pipeline` / `pipeline_stage` | id, org_id, name; stage: pipeline_id, key, name, order, probability, required_fields[] | Stage advance validated |
| `opportunity` | id, org_id, account_id, primary_contact_id?, case_id?, pipeline_id, stage_id, amount, currency, expected_close, owner_user_id, won_at/lost_at, lost_reason | Optional case link |

### Work — owner: work module

| Entity | Columns | Notes |
|---|---|---|
| `project` | id, org_id, name, status_set_id, owner_user_id, start/due, progress_cached | Progress = derived, cached by trigger |
| `work_item` | id, org_id, project_id?, case_id?, parent_id?, title, description, assignee_user_id?, status, priority, due_date, estimate_minutes, completed_at, blocked_reason | `case_id` optional both ways — **no fake cases** |
| `work_item_dependency` | work_item_id, depends_on_id, kind(finish_to_start) | Cycle check on insert |
| `milestone` | id, project_id, name, due_date, reached_at | |
| `work_template` | id, org_id, name, payload_item_defs jsonb (typed, not record JSON) | Instantiates atomically |

### Documents — owner: document module

| Entity | Columns | Notes |
|---|---|---|
| `library` / `folder` | id, org_id, name, parent_id? | Shallow tree (max depth 4) |
| `document` | id, org_id, title, folder_id?, classification_id, current_version_id, owner_user_id, retention_until?, archived_at | Mutable pointer only |
| `document_version` | id, document_id, version_no, blob_id, mime, size, sha256, uploaded_by, uploaded_at, change_note | **Immutable**; unique `(document_id,version_no)` |
| `blob_object` | id, org_id, storage_path, size, sha256, created_at | `org/{org_id}/doc/{document_id}/{version_no}` |
| `classification` | id, org_id, key, name, retention_days, min_role | Drives retention + access |
| `share_grant` | id, org_id, document_id, subject_kind(user/team/org), subject_id?, permission(view/download), expires_at?, granted_by, revoked_at | Revocation immediate |
| `document_link` | id, document_id, target_kind(case/account/project/step_run/claim), target_id, linked_by | One document, many contexts |

### SOP — owner: sop module

| Entity | Columns | Notes |
|---|---|---|
| `knowledge_space` / `page` | id, org_id, name, parent_id? | Reuses FAQ as a page kind later |
| `sop` | id, org_id, key, title, scope, owner_user_id, default_roles[], prerequisite_sop_ids[] | Identity, not content |
| `sop_version` | id, sop_id, version_no, status(draft/in_review/changes_requested/published/retired), authored_by, published_at, summary | **Runs pin this row** |
| `sop_step` | id, sop_version_id, order, title, instructions, role_required?, evidence_required, evidence_kind, due_offset_minutes?, is_optional | Ordered, typed |
| `approval` | id, org_id, target_kind(sop_version/document/claim), target_id, approver_user_id, decision, reason, decided_at | Approver ≠ author enforced |
| `workflow_run` | id, org_id, sop_version_id, case_id?, project_id?, account_id?, started_by, started_at, completed_at, status | Version-pinned |
| `step_run` | id, workflow_run_id, sop_step_id, assignee_user_id?, status, started_at, completed_at, outcome, notes, evidence_count | Evidence via `document_link` |
| `training_assignment` / `acknowledgement` | user_id, sop_id, version_no, acknowledged_at | Gate for launching runs (configurable) |

### Platform services — owner: platform module

| Entity | Columns | Notes |
|---|---|---|
| `activity_event` | id, org_id, subject_kind, subject_id, kind, actor_user_id, payload jsonb (typed per kind), occurred_at | One timeline for all domains; indexed `(org_id, subject_kind, subject_id, occurred_at)` |
| `audit_event` | id, org_id, actor_user_id, actor_email, module, record_id, action, before jsonb, after jsonb, reason?, ip, request_id, created_at | Extends existing `audit_log`; **restricted read** |
| `notification` | id, org_id, recipient_user_id, kind, subject_kind/id, read_at, delivered_channels[], created_at | |
| `notification_preference` | user_id, kind, channel, enabled | |
| `custom_field_definition` / `custom_field_value` | domain(case/contact/work/document), key, type, options, required; value keyed by (definition_id, entity_id) | Avoids JSON blobs |
| `saved_view` | id, org_id, owner_user_id, entity, filters jsonb, columns[], shared | Filters are declarative, validated against an allow-list |
| `automation_rule` / `automation_run` | trigger_kind, conditions jsonb, action_kind, action_config jsonb, enabled; run: rule_id, matched, result, at | Dry-run required before enable |
| `job` / `job_run` | kind, payload, idempotency_key, attempts, status, last_error, scheduled_for | Dead-letter visible |
| `integration_connection` / `webhook_event` | provider, scopes, status; event: provider, external_id unique, payload, processed_at | Replay-safe |

## 3. Cardinality and ownership rules

1. **Every business table** has `org_id NOT NULL` and an index leading with it. No exceptions.
2. `case ↔ contact` is **many-to-one** (a case has one requester contact, optional account). Additional people are linked through `case_participant` (F-05+) rather than many-to-one compromise.
3. `case ↔ work_item` is **one-to-many** and optional in both directions (task may exist without a case; case may have no tasks).
4. `document ↔ case/account/project/step_run` is **many-to-many via `document_link`**; the blob belongs to the document only.
5. `workflow_run → sop_version` is **immutable**; a migration creates a *new* run, never rewrites the old one.
6. `clock` rows are append-only per minute-of-truth: entries are added, never edited; corrections are new rows with a `supersedes_id`.
7. **No cross-module cascading deletes.** Archival (`archived_at`) or `status=retired` is used; hard delete only through a retention job with an audit event and owner approval.
8. Denormalised caches (`project.progress_cached`, `account.health_score`) are recomputed by trigger or job and must be reconstructible from source tables at any time.

## 4. Legacy mapping (see `DATA_MIGRATION_PLAN.md` for procedure)

| Legacy | Target | Rule |
|---|---|---|
| `queries` | `case` (source='legacy_query') | `query_number` → `legacy_ref` `Q####`; category text → `case_category` (create missing) |
| `tickets` | `case` (source='web'|'phone'|…) | `ticket_number` → `legacy_ref` `T####`; `access_token` carried to `case_public_link` |
| `query_comments`, `ticket_comments` | `case_comment` | `is_internal` → `visibility`; `is_ai_suggested` preserved as attribute |
| `ticket_status_config` | `clock_policy` + `case_transition` | hours → duration; `next_status` → transition |
| `attachments` | `document` + `document_version` + `document_link` | `storage_path` reused as `blob_object.storage_path`; no re-upload |
| `actions` | `work_item` (project = "Operations") | `responsibility` text → unresolved owner, flagged for review |
| `call_logs` | `call_log` (+ optional `activity_event`) | `caller_number` → `contact` match candidate |
| `faq` | `page` (kind='faq') | Provenance retained |
| `credentials` | **not migrated** as-is; replaced by external secret references | Owner decision D-08 |
| All office registers | unchanged tables + `org_id` + identity FKs | No behaviour change |
