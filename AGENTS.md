# Agent and contributor guidance

## Project context

Stella Lumen is a TanStack Start, React, and Supabase office-support application. Follow existing patterns and keep changes scoped to the requested feature.

## Working agreements

- For cross-cutting or externally integrated work, inspect the current implementation first and report the affected files, data flow, environment variables, risks, and proposed plan before editing.
- Work on a focused `feat/<name>` or `fix/<name>` branch based on `main`. Keep frontend, server, database, and provider changes within their appropriate boundaries; coordinate API and schema changes explicitly.
- Do not commit, push, merge, apply database migrations, or change provider dashboards unless the user explicitly authorizes that action. Never merge changes to `main` without user approval.
- Keep prompts used for collaborative work with the PR or in the relevant project prompt file so another developer can reproduce the task.
- Preserve existing behavior, update relevant documentation and environment-variable examples, and add focused tests using the project's established tooling. If the project has no test runner for the affected area, report that gap and propose the smallest suitable validation approach.
- Never copy real credentials into source, prompts, logs, screenshots, or documentation. Keep Supabase service-role keys, provider tokens, and signing secrets server-only. Supabase publishable keys may be used in browser code only with appropriate Row Level Security.
- For database changes, inspect existing policies and data access paths before proposing SQL. Treat schema changes as a separately reviewed backend task; do not apply them without explicit approval.
- After implementation, run the narrowest relevant validation, report exact results, and list any remaining human actions in provider consoles, DNS, hosting, or deployment settings.
- Explain the outcome and outstanding decisions in plain English, including for non-technical stakeholders.

## Project references

- [Development workflow](./docs/DEVELOPMENT_WORKFLOW.md) adapts the reusable process in the supplied Windsurf workflow document to this repository.
- [PersonaPlex integration handover](./docs/PERSONAPLEX_INTEGRATION_HANDOVER.md) is the source of truth for current voice integration status, blockers, acceptance criteria, and operator prerequisites.
- [PersonaPlex integration prompt](./.github/prompts/personaplex-full-integration.prompt.md) is the staged implementation brief for Devin or another coding agent.

## Validation commands

- `npm run lint`
- `npm run build`

There is currently no test script in `package.json`; do not claim tests ran unless a test runner is added and executed.
