# autonomous-qa-system

Internal AI-assisted QA automation pipeline. The runner executes browser-based QA missions, captures artifacts, emits structured defect JSON, and is designed to be driven by Paperclip Routines/Agents.

## Repo layout

```
.
├── tools/
│   └── qa-runner/      The QA runner package — see its README for full docs
├── apps/               Future home for the web app(s) under test
└── packages/           Future home for shared internal libraries
```

## Quick start

```bash
pnpm install
pnpm --filter @qa/runner exec playwright install chromium
cp .env.example .env  # then fill in QA_BASE_URL at minimum

pnpm qa:mission admin-login --base-url https://your.app.example
pnpm qa:pack    smoke      --base-url https://your.app.example
pnpm qa:verify  admin-login --base-url https://pr-123.preview.example
```

Full documentation lives in [`tools/qa-runner/README.md`](./tools/qa-runner/README.md).
