# REA Reverse-Engineering Log

> **Status: NOT PERFORMED — blocked on access and environment.** This document records what was established about REA, what could not be done in this environment, and the exact procedure to run so that the comparison matrix can move from *assumption* to *observed fact*. It is written this way on purpose: a reverse-engineering log that invents observations is worthless and dangerous.

## 1. What REA is (verified from the project's own documentation)

| Item | Verified fact | Source |
|---|---|---|
| Project | `github.com/morluto/rea` — "Reverse engineer anything with agents, from app behavior down to native binaries" | repository README |
| Distribution | npm package `rea-agents`; site `rea.tools` | repo README, `docs/installation.md` |
| **Setup is not cloning** | Cloning the repo does **not** register REA with an agent. The documented setup step is `npx rea-agents setup` (or `npx rea-agents@latest setup` for the newest release). Cloning alone configures nothing. | `docs/installation.md`, `docs/getting-started/installation.md` |
| What setup does | Adds an **MCP connection** for the selected agent(s) and installs REA's investigation **skill/workflow**; keeps a backup of existing config; shows a setup plan and **requires approval** before applying; restarts are required afterwards | `docs/installation.md`, `rea.tools/get-started` |
| Native analysis | Optional, needs Hopper/Ghidra/IDA/Kuna; setup can install Hopper **with separate explicit approval**. Static JavaScript analysis needs no native engine | repo README |
| Trust boundary | Run `npx` from a directory **outside** the project to be analysed and outside any REA checkout; pass absolute target paths to analysis commands. Package runners can resolve project-local executables, and REA cannot validate acquisition before its entrypoint starts | `docs/installation.md` (package runners section) |
| Approval model | Two separate approvals: npm package download, then REA's own setup plan. `--yes` for unattended download does **not** approve setup changes | `docs/installation.md` |
| Scope of capability | Agent-led inspection and evidence-based reconstruction. It does **not** guarantee recovery of original source, and does not clone products automatically | prompt constraint, consistent with REA's own framing |

## 2. Why it was not run here

| Blocker | Consequence |
|---|---|
| No browser / no interactive TTY in this cloud workspace → `npx rea-agents setup` cannot complete its multi-select + approval flow | Setup cannot be registered against an agent here |
| No authorised access to the four reference products (HubSpot, Zoho, Pipedrive, Salesforce; ClickUp, Trello, Asana, Monday; Drive, OneDrive, Dropbox, SharePoint; Notion, Process Street, Google Docs, Trainual) — no trial accounts, no owner-issued credentials | Nothing to inspect |
| Reference-product terms restrict automated reverse engineering / scraping of their UIs; the prompt itself requires respecting product terms, IP and privacy | Inspection must be owner-supervised, on the owner's own authorised sessions |
| No MoSCoW evidence base without (a) and (b) | The capability matrix below is honestly labelled as *documented product capability*, not *observed behaviour* |

Recorded as blocking decision **D-04** in `docs/decisions/ARCHITECTURE_DECISIONS.md`.

## 3. Procedure to execute (owner-run, reproducible)

Run by the owner (or by an agent with a real desktop session and authorised accounts). Keep this order.

```bash
# 1. Trusted working directory, outside both this repo and any REA checkout.
mkdir -p ~/rea-work && cd ~/rea-work

# 2. Register REA with the chosen agent. Approve the plan; restart the agent afterwards.
npx rea-agents@latest setup

# 3. Sanity check the installation.
npx -y rea-agents@latest doctor

# 4. Point the agent at an absolute path outside this repository only if you mean
#    to inspect this app too (Phase 0 optional):
#    /absolute/path/to/office-command-center
```

Per-session protocol (repeat for each reference product, one session per product, ≤45 min):

1. **Declare scope before touching anything**: product, plan/tier, workspace, role used (member/manager/admin), and the exact workflows in scope. Store it in the session header.
2. **Use a disposable workspace** seeded with synthetic data only. Never inspect tenant data from a real customer.
3. **Capture for each workflow**: entry point, steps taken, fields shown (labels only — no copied proprietary copy decks), validation and error states, permission gates, data written (visible state change), confidence (observed / partly observed / inferred).
4. **Stop before**: any payment flow with real cards, any bulk email, any destructive admin setting, any data export beyond synthetic rows.
5. **Write one evidence row per observation** in §5 with a screenshot reference, a timestamp and the confidence label.
6. **Separate facts from design**: no observation row may contain a design proposal. Proposals go in §6 and are labelled *proposal*.

## 4. Ethics, IP and licensing guard-rails

- No copying of proprietary source, assets, brand identity, marketing copy or private data.
- Rebuild **capability patterns**, not screens: "a stage-pipeline with win-probability and per-stage required fields" — not "Salesforce's Opportunity Kanban".
- No automation against reference products that their terms forbid, no bypassing rate limits, no scraping of authenticated pages.
- Any screenshot retained stays in a private store, is referenced (not embedded) in this repo, and is deleted at hand-over if the owner prefers.
- REA output is *evidence about behaviour*. It is not a licence to reproduce a competitor's product.

## 5. Observation log

| # | Product | Domain | Workflow | Observed (steps) | Data changed / validation | Permissions | Confidence | Evidence |
|---|---|---|---|---|---|---|---|---|
| — | — | — | — | *No sessions run. Table intentionally empty.* | — | — | none | — |

*(Populate one row per observation; delete this placeholder on first entry.)*

## 6. Proposal log derived from documented capability (not from REA)

These are design proposals based on public product documentation and general product knowledge, recorded here so the `REFERENCE_CAPABILITY_MATRIX.md` assumptions have a traceable origin. They are **assumptions**, not observations, and must be re-confirmed by REA sessions before any of them is cited as a requirement source.

| # | Proposal | Origin | Confidence |
|---|---|---|---|
| P-01 | Adopt a generic "record + related lists + activity timeline" page pattern for contact/account/case/project | CRM products' common shape | high (industry norm) |
| P-02 | Model pipeline stages as data with per-stage required fields and exit criteria | CRM best practice | high |
| P-03 | Offer list + board + calendar views over one canonical work-item record, never separate stores | task tools' norm | high |
| P-04 | Treat documents as objects with immutable versions and a mutable pointer to "current" | DMS norm | high |
| P-05 | Version-pin each SOP run to the SOP version it started on; never auto-migrate | Process Street/Trainual pattern | high |
| P-06 | Require dual control (author ≠ approver) for publishing controlled procedures, reusing the claims sign-off shape already in this codebase | Trainual / quality-management practice | medium-high |
| P-07 | Saved views as first-class, shareable, permission-scoped records | ClickUp/Monday pattern | medium |
| P-08 | Notification preferences per user per event type, digestible, not per-message emails | all four domains | high |

## 7. Definition of done for this document

This log is complete when:
1. At least **two products per domain** have ≥5 observed workflows each with confidence labels.
2. Every assumption in `REFERENCE_CAPABILITY_MATRIX.md` that is cited by a PRD requirement links to an observation ID here (or is explicitly marked assumption-derived).
3. The owner has approved the resulting capability shortlist, because that shortlist sets Phase 3–6 scope.
