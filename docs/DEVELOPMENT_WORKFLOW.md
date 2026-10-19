# Development workflow

This workflow adapts the reusable discovery, implementation, collaboration, and handover practices from the supplied `WINDSURF_WORKFLOW_AND_PROMPTS.md` to the Stella Lumen repository. The source document's Ledgerly-specific municipality, Sakhile, reporting, Brevo, and WhatsApp instructions are not requirements for this project.

## Before implementation

1. Confirm the requested outcome and identify affected UI, server routes, integrations, data models, policies, and deployment surfaces.
2. Read relevant code and documentation. For a cross-cutting feature, produce a brief discovery report with:
   - current architecture and end-to-end data flow;
   - files and external services involved;
   - environment variables and where they are read;
   - security, privacy, reliability, and testing gaps;
   - what is already complete, what is missing, and what decisions or access are still needed.
3. List intended files and a short plan before risky or broad changes. Wait for the user to approve that plan when the task or workflow calls for approval.
4. Create a focused feature or fix branch from `main`. Do not overwrite unrelated working-tree changes.

## Implementation

- Keep UI, server-side orchestration, database access, and provider-specific code separated according to existing project patterns.
- Coordinate public API and schema changes between frontend and backend. Do not modify migrations or SQL unless the change is an explicitly approved backend schema task.
- Preserve existing behavior and keep changes minimal. Do not add a success-shaped stub for an integration that is not actually connected.
- Keep credentials and sensitive user data out of browser bundles, logs, prompts, and commits. Use the Supabase publishable key only for browser-safe operations protected by Row Level Security; service-role keys and provider credentials belong only in server-side secrets.
- Update `.env.example` (or add one when a feature introduces configuration and none exists) with variable names and safe descriptions, never live values.
- Add focused tests where tooling exists. Where there is no test runner, record that limitation and use appropriate type-check, lint, build, or manual integration checks without describing them as tests.
- Keep user-facing AI/voice behavior honest about what is live, what is simulated, and when a human must take over.

## Collaboration and review

- Keep work on a focused branch and submit one focused pull request for a coherent feature.
- Include the exact task prompt in the pull request description or link the versioned prompt file.
- For active shared work, keep a short plain-English sync note with the current task, prompt, pull request, and blockers so the other developer can reproduce progress.
- Have both collaborators review the diff. Require successful relevant CI checks before merging.
- Do not merge into `main`, push, commit, apply migrations, or change external service configuration without explicit user authorization.
- Never merge an external `main` branch or accept an incoming branch wholesale without reviewing its full diff and obtaining explicit approval.
- Leave a concise findings and handover summary in plain English, including deployment/dashboard/DNS actions, remaining blockers, and verification results.

## Two-repository publishing

The original `Jokrxo/office-command-center` repository is the saved local-clone version and retains its existing history. `Stella-lumen/Query-Management-System` is a separate, sanitized collaboration repository with a history-free lineage.

- Never push or merge the original Git history into the Stella-lumen repository. The original history contained an `.env` with a Google Maps API key; rotate or restrict that key, and do not treat a clean snapshot as a substitute for rotation.
- Only publish to either repository when the owner explicitly authorizes it. Use a focused branch and PR for the original repository; do not merge without approval.
- Sync only reviewed, approved source and documentation files into the partner repository, then commit there independently. Exclude `.git`, `.env*`, secrets, unreviewed PDFs, model weights/assets, nested upstream Git metadata, caches, temporary files, and unrelated untracked content.
- Verify each destination's commit contents and push status independently. If an account lacks permission, stop and report the blocker; do not work around access controls.

## Completion checklist

- [ ] Relevant code paths and data flow were reviewed.
- [ ] Documentation and environment-variable examples match the implementation.
- [ ] Focused tests or the available validation commands were run and reported accurately.
- [ ] Security, privacy, failure handling, and human escalation were reviewed for external integrations.
- [ ] Provider, hosting, DNS, and dashboard work still required from a human is listed.
- [ ] No unapproved commit, push, merge, migration, or external configuration change was made.
