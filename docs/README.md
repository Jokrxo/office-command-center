# Documentation index — Unified Query Platform (Stage A)

Everything here is **discovery and design output**: no application code, schema or data was changed. Stage B (implementation) begins only after the owner approves this set and answers the decisions in `decisions/ARCHITECTURE_DECISIONS.md` and `PRD_UNIFIED_QUERY_PLATFORM.md` §11.

## Read in this order

| # | Document | What it answers |
|---|---|---|
| 1 | [`discovery/DISCOVERY_REPORT.md`](discovery/DISCOVERY_REPORT.md) | The nine-item Stage A response, and the questions that need owner decisions |
| 2 | [`discovery/EXISTING_SYSTEM_AUDIT.md`](discovery/EXISTING_SYSTEM_AUDIT.md) | What exists today: stack, modules, schema, auth, defects S-01…S-27, journey truth table, build findings |
| 3 | [`discovery/BASELINE_FEATURE_INVENTORY.md`](discovery/BASELINE_FEATURE_INVENTORY.md) | Every feature with status, evidence, dependencies, risk and recommendation |
| 4 | [`security/THREAT_MODEL.md`](security/THREAT_MODEL.md) | STRIDE threats T-01…T-22, closing plan per threat, POPIA gap assessment |
| 5 | [`architecture/CURRENT_ARCHITECTURE.md`](architecture/CURRENT_ARCHITECTURE.md) | As-is diagrams: context, containers, topology, intake/SLA sequences, authorization flow |
| 6 | [`PRD_UNIFIED_QUERY_PLATFORM.md`](PRD_UNIFIED_QUERY_PLATFORM.md) | Vision, personas, 55 prioritised requirements with acceptance criteria, journeys, NFRs, metrics |
| 7 | [`architecture/TARGET_ARCHITECTURE.md`](architecture/TARGET_ARCHITECTURE.md) | To-be: modules, request path, authorization, workflow engine, jobs, NFR targets |
| 8 | [`architecture/ENTITY_RELATIONSHIP_DIAGRAM.md`](architecture/ENTITY_RELATIONSHIP_DIAGRAM.md) | Proposed entities, cardinality, ownership rules, legacy mapping |
| 9 | [`architecture/INFRASTRUCTURE_DIAGRAM.md`](architecture/INFRASTRUCTURE_DIAGRAM.md) | Environments, deployment, trust zones, CI/CD, secrets, DR, alerting |
| 10 | [`architecture/DATA_MIGRATION_PLAN.md`](architecture/DATA_MIGRATION_PLAN.md) | Additive-first migration, backfill, verification SQL, backout per phase |
| 11 | [`implementation/PHASED_IMPLEMENTATION_PLAN.md`](implementation/PHASED_IMPLEMENTATION_PLAN.md) | Phases 0–8 with acceptance criteria, gates and dependencies |
| 12 | [`testing/REGRESSION_AND_TEST_STRATEGY.md`](testing/REGRESSION_AND_TEST_STRATEGY.md) | Baseline tests, scope matrix, the 11 journeys as executable scenarios |
| 13 | [`operations/DEPLOYMENT_AND_ROLLBACK.md`](operations/DEPLOYMENT_AND_ROLLBACK.md) | Deploy runbook, rollback matrix, feature flags, routine operations |
| 14 | [`decisions/ARCHITECTURE_DECISIONS.md`](decisions/ARCHITECTURE_DECISIONS.md) | ADR-001…ADR-018 with consequences |
| 15 | [`discovery/REA_REVERSE_ENGINEERING_LOG.md`](discovery/REA_REVERSE_ENGINEERING_LOG.md) | Verified REA setup facts, why no sessions ran here, the exact protocol to run them |
| 16 | [`discovery/REFERENCE_CAPABILITY_MATRIX.md`](discovery/REFERENCE_CAPABILITY_MATRIX.md) | 14 reference products rationalised into six primitives, with explicit rejections |

## The short version

The prototype is a working **single-tenant support desk** with three genuinely strong pieces (audit trail with provenanced diffs, database-enforced claim double sign-off, magic-link customer view) surrounded by eleven disconnected office CRUD modules. It has **no CRM, no work management, no document lifecycle and no SOP domain**, and its authorization model cannot carry the unified product: there is no organisation, no record scope, and open self-registration currently hands a stranger read access to everything.

Consolidation is therefore a **sequenced extension, not a rewrite**:

1. **Phase 0** — close eight critical exposures, make the build reproducible, establish a test baseline.
2. **Phase 1** — organisation, membership, scoped permissions, activity, notifications, jobs.
3. **Phase 2** — one case spine with SLA clocks that do not reset.
4. **Phases 3–6** — CRM, work, documents, SOP on top of that spine.
5. **Phases 7–8** — unified search, cross-domain dashboards, hardening, UAT, rollout.

## Conventions used in these documents

- **Evidence**: every claim cites a file, table or policy; "unverified at runtime" marks anything that needs a live environment to confirm. No feature is called working because a button exists.
- **Severity**: S1 = exposure or destructive abuse now; S2 = serious but conditional; S3 = quality that becomes risk.
- **Status**: `working` / `partial` / `broken` / `not present`, applied to code-level evidence.
- **Proposed vs current**: `CURRENT_ARCHITECTURE.md` is as-is; everything under "target", "proposed" or ADR status `proposed` is not implemented.
