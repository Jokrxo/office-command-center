# Office Command Center

Local development setup for the Office Command Center (TanStack Start + Vite + React + Supabase).

## Prerequisites

- Node.js 20+ (recommended)
- npm (comes with Node.js)

> **Note:** This project was originally set up with Bun (`bun.lockb` is present), but **npm works fine**.

## Quick Start

### 1. Go into the correct folder

The project is nested one level deep:

```bash
cd C:\Users\zulub\Downloads\office-command-center-main\office-command-center-main
```

### 2. Install dependencies

Because of peer dependency conflicts (Vite 7), use:

```bash
npm install --legacy-peer-deps
```

### 3. Start the development server

```bash
npm run dev
```

The app will usually be available at:

- http://localhost:5173

---

## Application Overview

See the final draft overview here: [STELLA_LUMEN_APPLICATION_OVERVIEW.md](./STELLA_LUMEN_APPLICATION_OVERVIEW.md).

## PersonaPlex Browser Voice Test

The authenticated app includes a **PersonaPlex Voice Test** page that opens the separate NVIDIA PersonaPlex web UI in a new tab. It offers editable office-reception and support role prompts to copy into that UI, where you select one of the server's available voice prompts. This is a prompt-and-launch helper only: it does not provide an in-app model session, route live phone calls, or send audio through Stella Lumen.

To configure the server address, set `VITE_PERSONAPLEX_URL` in your local `.env` file (for example, `https://localhost:8998`) and restart the dev server. If unset, the voice test page defaults to `https://localhost:8998`. The test page also lets you enter another HTTPS server address at runtime.

PersonaPlex itself must be installed and running separately on supported NVIDIA GPU hardware. Follow the [official NVIDIA PersonaPlex setup](https://github.com/NVIDIA/personaplex), including model-license acceptance and Hugging Face authentication. Use HTTPS and grant microphone permission in the browser.

The target is to add both authenticated in-app voice and AI-assisted inbound calls. Neither live integration is complete. See the [PersonaPlex integration handover](./docs/PERSONAPLEX_INTEGRATION_HANDOVER.md), [development workflow](./docs/DEVELOPMENT_WORKFLOW.md), and [Devin integration prompt](./.github/prompts/personaplex-full-integration.prompt.md) for current gaps, external prerequisites, and the staged implementation process.

The developer assistant also offers an opt-in **5-stage AI team review** (Planner, Architect, Security, QA Agent, Reviewer). It makes five sequential model requests and returns their review notes; it does not access the repository, execute tests, modify code, or instantiate the 68 autonomous agents described in the reference article. Human review and normal development tools are still required.

## Available Scripts

| Command                    | Description                          |
|---------------------------|--------------------------------------|
| `npm run dev`             | Start development server (Vite)     |
| `npm run build`           | Production build                     |
| `npm run build:dev`       | Development-mode build               |
| `npm run preview`         | Preview the production build         |
| `npm run lint`            | Run ESLint                           |
| `npm run format`          | Format code with Prettier            |

---

## Important Notes

- Always run commands from the **inner** `office-command-center-main` folder (the one that contains `package.json`).
- If you see `Missing script: "dev"`, you are in the wrong directory.
- Use `--legacy-peer-deps` when installing to avoid Vite peer dependency errors.
- Do not commit `.env` or other local environment files. The Supabase publishable key is intended for the browser when protected by Row Level Security; the Supabase service-role key and model/provider credentials must remain server-side.

## Troubleshooting

| Problem                          | Solution                                      |
|----------------------------------|-----------------------------------------------|
| `Missing script: "dev"`          | You are in the wrong folder. `cd` into the inner project folder. |
| `ERESOLVE` / peer dependency error | Use `npm install --legacy-peer-deps`         |
| Port already in use              | Kill the process using the port or change it in `vite.config.ts` |

---

Happy building!
