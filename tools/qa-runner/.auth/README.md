# `.auth/` — Playwright storage state

This directory holds **Playwright storage state files** that contain post-login cookies + localStorage for each test role. The QA runner loads them into the browser context so missions can start in an authenticated state without going through the live login flow on every run.

## Files (gitignored)

- `admin.json`   — admin role
- `manager.json` — manager role
- `user.json`    — user role

The `.gitignore` rule `tools/qa-runner/.auth/*.json` keeps these out of git. Never commit them — they contain live session cookies.

## How to (re)generate

The simplest path is a one-shot script using the `loginHook` you wire up in `src/browser/auth.ts`:

```ts
// tools/qa-runner/scripts/generate-auth.ts (sketch — not yet implemented)
import { chromium } from 'playwright';
import { loginHook } from '../src/browser/auth.js';
import { loadConfig } from '../src/config.js';

const role = process.argv[2] as 'admin' | 'manager' | 'user';
const config = loadConfig({ baseUrl: process.env.QA_BASE_URL });

const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();
await loginHook(page, role, config);
await context.storageState({ path: `tools/qa-runner/.auth/${role}.json` });
await browser.close();
```

Until that script lands, you can also generate storage state interactively with the Playwright codegen:

```bash
pnpm --filter @qa/runner exec playwright codegen --save-storage=tools/qa-runner/.auth/admin.json https://your.app.example/login
```

## Rotating

Re-run the generator whenever:
- A test user's password changes.
- The app's session lifetime expires the saved cookies.
- The auth backend's token format changes.
