# Reference Capability Matrix

Fourteen reference products across four domains, rationalised into **one** capability model. This matrix is the bridge between "what competitors do" and "what we will build", and it deliberately separates **observed** from **assumed** evidence.

**Evidence status of this matrix:** all rows are derived from **public product documentation and general product knowledge**, not from REA sessions (see `REA_REVERSE_ENGINEERING_LOG.md` §2 — blocked). Each domain ends with an explicit confidence statement. Nothing here may be presented to the owner as a reverse-engineering finding.

Legend: ● native/core · ◐ present but secondary/add-on · ○ absent/not a product concern · `?` uncertain pending REA verification

---

## 1. CRM domain

| Capability | HubSpot | Zoho CRM | Pipedrive | Salesforce | Verdict for us |
|---|---|---|---|---|---|
| Contacts (person records) | ● | ● | ● | ● | **Adopt.** Replaces our free-text customer strings |
| Accounts/companies | ● | ● | ● (orgs) | ● | **Adopt** as `Account` |
| Leads as separate pre-qualification object | ● | ● | ◐ (as deals) | ● | **Adopt**; optional link to case |
| Lead → contact/deal conversion | ● | ● | ● | ● | **Adopt** with audit trail |
| Deals/opportunities with amount+stage | ● | ● | ● | ● | **Adopt** |
| Configurable pipelines & stages | ● | ● | ● | ● | **Adopt** (multi-pipeline) |
| Stage required fields / exit criteria | ◐ | ◐ | ◐ | ● | **Adopt** (validation on transition) |
| Per-record activity timeline | ● | ● | ● | ● | **Adopt** — shared `ActivityEvent` |
| Email/logged call logging against a record | ● | ● | ● | ● | **Adopt**; we already have call logs |
| Custom fields | ● | ● | ◐ | ● | **Adopt** (`CustomFieldDefinition/Value`) |
| Owner/team assignment & rotation | ● | ● | ● | ● | **Adopt** (round-robin later) |
| Duplicate detection/merge | ● | ● | ◐ | ● | **Adopt later** (Phase 7) |
| Forecasting | ◐ | ● | ◐ | ● | **Defer** — not needed for query-centric ops |
| Marketing automation / sequences | ● | ◐ | ○ | ● | **Reject** — out of scope |
| Products/quotes/invoicing | ◐ | ● | ◐ | ● | **Reject** — finance module stays separate |

**Confidence:** high on capability presence, medium on validation/automation detail (`?` rows need REA).

## 2. Task & project management domain

| Capability | ClickUp | Trello | Asana | Monday | Verdict for us |
|---|---|---|---|---|---|
| Projects containing tasks | ● | ● (boards) | ● | ● | **Adopt** (`Project`) |
| Tasks + subtasks | ● | ◐ (checklists) | ● | ● | **Adopt** (`WorkItem` self-referencing) |
| Assignee + watchers | ● | ● | ● | ● | **Adopt** |
| Status/workflow per project | ● | ● (lists) | ● | ● (groups) | **Adopt** — reuse case workflow engine |
| Due dates + priority | ● | ● | ● | ● | **Adopt**; **keep distinct from case SLA** |
| Dependencies/blockers | ● | ○ | ● | ◐ | **Adopt** (`WorkItemDependency`) |
| Milestones | ● | ○ | ● | ● | **Adopt** |
| Multiple views over one record (list/board/calendar/timeline) | ● | ◐ | ● | ● | **Adopt — same query, different render** |
| Custom fields | ● | ◐ | ● | ● | **Adopt** (shared with CRM) |
| Templates | ● | ● | ● | ● | **Adopt** (work + SOP templates) |
| Time tracking / estimates | ● | ○ | ◐ | ◐ | **Partial** — link to existing `timesheets` |
| Automation rules | ● | ◐ | ◐ | ● | **Adopt** (Phase 7, guarded) |
| Goals/OKRs | ● | ○ | ● | ● | **Reuse** our `objectives`, link to projects |
| Docs wikis inside the tool | ● | ○ | ○ | ◐ | **Reject here** — our SOP domain covers it |
| Chat/comment threads per task | ● | ● | ● | ● | **Adopt** via shared comment model |

**Confidence:** high. The consistent pattern across all four — one canonical record, many views — is the single most important design lesson for us.

## 3. Document management domain

| Capability | Google Drive | OneDrive | Dropbox | SharePoint | Verdict for us |
|---|---|---|---|---|---|
| Folders/libraries | ● | ● | ● | ● | **Adopt** (`Library` + `Folder`, shallow) |
| Version history | ● | ● | ● | ● | **Adopt** (`DocumentVersion`, immutable) |
| Metadata/properties | ● | ● | ◐ | ● | **Adopt** |
| Tags/labels | ● | ◐ | ◐ | ● | **Adopt** |
| Sharing with specific people/roles | ● | ● | ● | ● | **Adopt** (`ShareGrant`) |
| Link sharing with expiry/password | ● | ● | ● | ● | **Adopt** (expiring signed links) |
| Audit of access and downloads | ◐ | ● | ◐ | ● | **Adopt — including reads** |
| Retention/labels/policies | ◐ | ● | ◐ | ● | **Adopt** (metadata + policy, not full eDiscovery) |
| Search by name/metadata | ● | ● | ● | ● | **Adopt** |
| Search inside content (OCR/full-text) | ● | ● | ◐ | ● | **Defer** (Phase 7, needs extraction pipeline) |
| Previews | ● | ● | ● | ● | **Adopt basic** (PDF/image inline) |
| Real-time co-editing | ● | ● | ● | ● | **Reject** — explicitly excluded by the prompt unless a validated editor is chosen |
| Sync client | ● | ● | ● | ● | **Reject** — out of scope |
| Approval flows on documents | ◐ | ● | ○ | ● | **Adopt** via SOP approval record |

**Confidence:** high on capability presence; medium on retention mechanics.

## 4. SOP / process domain

| Capability | Notion | Process Street | Google Docs | Trainual | Verdict for us |
|---|---|---|---|---|---|
| Spaces/pages of knowledge | ● | ◐ | ◐ | ● | **Adopt** (`KnowledgeSpace`, `Page`) |
| Reusable procedure templates | ● | ● | ● | ● | **Adopt** |
| Structured steps (not just prose) | ◐ | ● | ○ | ● | **Adopt** (`SOPStep` ordered, typed) |
| Step-level assignee, due, evidence requirement | ○ | ● | ○ | ◐ | **Adopt** — this is the core of controlled execution |
| Conditional/branching steps | ◐ | ● | ○ | ◐ | **Defer** to Phase 6b |
| Draft → review → approve → publish → retire | ◐ | ● | ○ | ● | **Adopt** with version history |
| Run a checklist against a record | ○ | ● | ○ | ◐ | **Adopt** (`WorkflowRun` linked to case/project/customer) |
| Version pinned per run | ○ | ● | ◐ | ● | **Adopt — non-negotiable** |
| Training assignments, acknowledgements, quizzes | ○ | ◐ | ○ | ● | **Adopt** acknowledgements; quizzes optional |
| Completion/compliance reporting | ○ | ● | ○ | ● | **Adopt** |
| Rich text authoring with mentions | ● | ◐ | ● | ● | **Adopt basic** (markdown/richtext, no co-edit) |
| AI drafting of procedures | ◐ | ◐ | ◐ | ◐ | **Reject for now** — no unguarded AI write paths |

**Confidence:** high on the lifecycle and run model; medium on authoring UX.

## 5. Cross-domain synthesis — what we actually build

The four domains converge on six primitives. Building them once is what makes this a unified platform rather than four bolt-ons.

| Primitive | Serves | Design decision |
|---|---|---|
| **Actor & scope** (`Organisation`, `Membership`, `Role`, record scope) | all | Build first; everything else depends on it |
| **ActivityEvent** (typed event on a subject) | CRM timeline, case timeline, work history, document access, SOP run | One table, typed events, subject = (type,id); never free-text blobs |
| **Workflow definition + run** (statuses, transitions, steps) | case lifecycle, project status, SOP checklists, claim sign-off | One engine, three configurations; version-pinned runs |
| **Attachment → Document + DocumentVersion** | documents, case evidence, SOP evidence, claim receipts | Blob store + immutable versions + grants |
| **Deadline/clock** (`Clock` with start/pause/breach, policy-driven) | case SLA, task due, SOP step due, claim payment cycle | One service; **never** a timestamp scattered on each table |
| **Configurable field/definition registry** | CRM fields, case fields, work fields, document metadata | One definition table with a domain discriminator |

### Explicit rejections (capability parity is *not* the goal)

| Rejected | Why |
|---|---|
| Real-time collaborative document editing | Prompt excludes it unless a validated editor is chosen; huge cost |
| Sync clients, browser extensions, mobile apps | Out of scope for this engagement |
| Marketing automation, sequences, campaigns | Not query-centric operations |
| Full content search/OCR in Phase 1 | Extraction pipeline + cost; defer |
| AI-driven autonomous writes to records | No guardrail story yet (see threat model T-13) |
| Multi-currency / tax / invoicing | Finance already handled elsewhere (`claims`, `budget`) |
| Native mobile app | Responsive web first; fix the missing mobile nav instead |

### The seven capabilities that matter most (in order)

1. **One case spine with SLA clocks that don't reset.** (No competitor does this for us — it is our differentiator.)
2. **Account/contact records with full case + document history.**
3. **Work items linked to cases, with views and dependencies.**
4. **Immutable document versions with record-scoped access and download audit.**
5. **Version-pinned SOP runs with evidence captured per step.**
6. **One activity timeline spanning all five domains, per subject.**
7. **Scoped global search that cannot leak outside the viewer's permissions.**

Everything else is secondary. If Phase 0–2 is done well, items 1–2 and 6 already make this product better than its prototype; items 3–5 are the CRM/work/document/SOP parity the prompt asks for.

## 6. Where competitor parity would *hurt* this product

| Temptation | Cost | Our counter-decision |
|---|---|---|
| Copy Salesforce's object model breadth | Months of configuration UI, no user benefit at this scale | Fixed core entities + configurability only where admins actually ask (statuses, categories, fields, SLAs) |
| Copy ClickUp's view matrix | Five view renderers over new data | Two views in Phase 4 (list + board), calendar in Phase 4b |
| Copy Drive's sharing model | ACL UI, link modes, org-wide links | Three grant kinds only: user, team, org |
| Copy Process Street's branching | Run-state machine complexity | Linear steps with optional/blocking flags in 6a; branching only on demand |
| Build an in-app editor | Years of work | Upload + version + preview; author SOP prose in-app, files as evidence |
