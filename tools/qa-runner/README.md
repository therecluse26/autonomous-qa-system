# `@qa/runner` — Browser QA mission runner

A repo-integrated CLI that executes browser-based QA missions and emits structured defect JSON. Built to be driven by **Paperclip Routines/Agents**, designed so downstream agents can classify defects and dispatch an AI coding agent fix PRs.

## Architecture

```
        ┌────────────────────┐
        │ Paperclip Routine  │     Calls CLI with mission/pack id + base URL
        └─────────┬──────────┘
                  │
                  ▼
        ┌────────────────────┐
        │     qa-runner CLI  │     mission | pack | verify
        └─────────┬──────────┘
                  │
   ┌──────────────┼──────────────────────┐
   ▼              ▼                      ▼
┌─────────┐  ┌──────────┐         ┌─────────────────┐
│ config  │  │ missions │         │   adapters      │
│ + env   │  │ YAML →   │         │ AiBrowser*      │
└─────────┘  │ Zod      │         │ VisualCheck*    │
             └─────┬────┘         │ Paperclip*      │
                   │              └─────────────────┘
                   ▼
            ┌──────────────┐
            │  runMission  │  Playwright launch → capture → step dispatch
            └──────┬───────┘
                   │
       ┌───────────┼───────────┐
       ▼           ▼           ▼
   artifacts/  defects/   output/
   screenshots fingerprint runResult JSON → stdout
   traces      reporter                   → run-result.json
   console.jsonl
   network.jsonl
```

**Design principle.** Playwright is the only "real" backend on day one. Stagehand (AI actions), Magnitude (visual checks), and Paperclip (issue tracking) ship as **interfaces with stub implementations**. The orchestrator depends only on the interfaces, so the stubs can be swapped for real implementations without changing call sites.

## Repo structure

```
tools/qa-runner/
├── bin/qa-runner.mjs           Production binary shim (after `pnpm build`)
├── package.json
├── tsconfig.json
├── playwright.config.ts
├── README.md                   (this file)
├── .auth/                      Storage-state files (gitignored .json)
│   └── README.md               How to (re)generate
├── missions/
│   ├── smoke/                  Default smoke pack
│   │   ├── admin-login.yaml
│   │   └── dashboard-load.yaml
│   └── examples/
│       └── customer-create.yaml
├── prompts/
│   ├── fixability-classifier.md   Conservative classifier prompt (Haiku-grade)
│   └── ai-fix-agent.md            Instructions for the AI coding agent fix agent
└── src/
    ├── cli.ts                  Commander entrypoint
    ├── config.ts               Zod-validated env + CLI merge
    ├── missions/
    │   ├── missionSchema.ts    Zod mission schema
    │   ├── loadMission.ts      YAML/JSON loader
    │   └── runMission.ts       Orchestrator: launch → steps → capture → result
    ├── browser/
    │   ├── createBrowserContext.ts
    │   ├── auth.ts             Storage-state + loginHook extension point
    │   ├── consoleCapture.ts
    │   ├── networkCapture.ts
    │   └── artifacts.ts
    ├── adapters/
    │   ├── AiBrowserAdapter.ts        interface
    │   ├── PlaywrightAiAdapter.ts     deterministic goto:/click:/fill:/press:
    │   ├── StagehandAdapter.ts        stub (TODO: install + wire)
    │   ├── VisualCheckAdapter.ts      interface
    │   ├── StubVisualAdapter.ts       screenshot-only default
    │   └── MagnitudeVisualAdapter.ts  stub (TODO: install + wire)
    ├── defects/
    │   ├── defectSchema.ts     Zod QaDefect
    │   ├── fingerprint.ts      Normalized signature → stable hash
    │   └── defectReporter.ts   Build QaDefect from FailureContext
    ├── paperclip/
    │   ├── PaperclipClient.ts       interface
    │   └── StubPaperclipClient.ts   logs intent to disk, no network
    └── output/
        ├── runResultSchema.ts  Zod RunResult
        └── writeRunResult.ts   stdout JSON + run-result.json
```

## Prerequisites

- **Node** ≥ 20.10
- **pnpm** ≥ 9
- **Chromium** for Playwright: `pnpm --filter @qa/runner exec playwright install chromium`

## Environment variables

All optional except `QA_BASE_URL` (or `--base-url`). See repo root `.env.example` for the full list.

| Var | Used for |
|---|---|
| `QA_BASE_URL` | Required. Base URL the runner navigates against. |
| `QA_ENV` | Label included in defect JSON (`staging`, `prod`, `preview`). |
| `BUILD_SHA` | Optional build identifier surfaced in defect JSON. |
| `QA_ADMIN_EMAIL` / `QA_ADMIN_PASSWORD` | Admin role creds, used by `loginHook`. |
| `QA_MANAGER_EMAIL` / `QA_MANAGER_PASSWORD` | Manager role creds. |
| `QA_USER_EMAIL` / `QA_USER_PASSWORD` | Regular user creds. |
| `ANTHROPIC_API_KEY` | For future Stagehand / Magnitude adapter implementations. |
| `OPENAI_API_KEY` | Same. |
| `PAPERCLIP_API_URL` / `PAPERCLIP_API_TOKEN` | For the future real `PaperclipClient`. |

## Auth setup

Two paths in v0:

1. **Storage state (preferred).** Drop `admin.json` / `manager.json` / `user.json` into `tools/qa-runner/.auth/`. The runner loads them automatically based on each mission's `role`. See [`.auth/README.md`](./.auth/README.md) for generation steps.
2. **Live login.** Implement the `loginHook` in `src/browser/auth.ts`. The stub currently throws a clear error pointing you at this file. Missions don't change shape — the role string is the same.

## Artifact storage

Every run writes to `artifacts/qa-runs/<runId>/`:

```
artifacts/qa-runs/<runId>/
├── <missionId>/
│   ├── trace.zip
│   ├── screenshot.png            (post-failure)
│   ├── screenshot-step-N-visual.png  (from visual_check steps)
│   ├── console.log.jsonl
│   ├── network.log.jsonl
│   ├── paperclip.intent.jsonl    (only if StubPaperclipClient was called)
│   ├── mission-result.json
│   └── ...
└── (one subdir per mission in the run)
```

The aggregate `run-result.json` is written at the run root once all missions complete.

## How to add a mission

Create a YAML file under `missions/<pack>/<id>.yaml`:

```yaml
id: my-mission-id            # kebab-case, unique
name: Human-readable name
pack: smoke                  # optional, used by `pnpm qa:pack`
role: admin                  # admin | manager | user | anon
area: customers              # used in defect routing + fingerprint
risk: critical               # low | medium | high | critical
basePath: /customers
steps:
  - type: goto
    path: /customers
  - type: action
    instruction: Click the create button
    deterministic: "click:[data-test=create]"     # optional
  - type: assert
    instruction: A success toast appears
    selectorVisible: "[data-test=toast-success]"  # any combination of:
    # urlContains: ...
    # titleContains: ...
    # selectorAbsent: ...
  - type: visual_check
    instruction: The page is not blank or visibly broken
  - type: extract
    instruction: Read the new customer id from the URL
    as: customerId           # variable name for future steps (placeholder in v0)
```

Validation runs against `src/missions/missionSchema.ts` — surfaced errors include the field path and offending value.

## How to run a mission locally

```bash
# from repo root
pnpm install
pnpm --filter @qa/runner exec playwright install chromium
cp .env.example .env  # set QA_BASE_URL

pnpm qa:mission admin-login --base-url https://your.app.example
pnpm qa:mission admin-login --base-url https://your.app.example --headed   # watch it
pnpm qa:pack smoke           --base-url https://your.app.example
pnpm qa:verify admin-login   --base-url https://pr-123.preview.example      # alias of mission
```

Exit codes:

- `0` — all missions passed
- `1` — at least one mission failed (defects produced)
- `2` — runner crashed (config error, mission not found, etc.)

## How Paperclip calls the runner

A Paperclip Routine or Agent should:

1. `pnpm qa:mission <id> --base-url <url> --env <env> [--paperclip-issue-id <id>] --json`
2. Parse the single-line JSON document on stdout (matches `RunResultSchema`).
3. For each entry in `defects[]`: call the classifier (`prompts/fixability-classifier.md`) and, if appropriate, dispatch an AI coding agent with `prompts/ai-fix-agent.md`.
4. Use `defect.fingerprint` as the dedupe key when calling `PaperclipClient.findOpenIssueByFingerprint(...)`.

In v0 the runner does **not** make Paperclip API calls itself. `StubPaperclipClient` only logs intended calls to `artifacts/.../paperclip.intent.jsonl` so the orchestrator can audit what *would* have happened.

## How defects are emitted

When a mission step fails, the runner builds a `QaDefect` (see `src/defects/defectSchema.ts`) with:

- mission/env/route/role metadata
- repro steps reconstructed from the mission's step list up to the failure
- normalized error signatures (UUIDs/timestamps/numbers stripped) for stable fingerprinting
- artifact path references (screenshots, trace, console JSONL, network JSONL)
- a `fingerprint` hash that stays stable across re-runs of the same issue

The defect ships inside the run-result JSON (top-level `defects[]` and per-mission `defect`).

## Where Stagehand / Magnitude fit

Both are wired behind interfaces in `src/adapters/`:

- `AiBrowserAdapter` (`act`, `extract`, `observe`) → swap `StagehandAdapter`'s body once the SDK is installed.
- `VisualCheckAdapter` (`visualCheck`) → swap `MagnitudeVisualAdapter`'s body, or write a new adapter for a different provider.

Mission step types **already exist** for both surfaces (`action`, `extract`, `visual_check`). When the real adapters land, missions don't change — only the construction wiring in the CLI / `runMission` chooses which adapter to inject.

For day one the runner uses `PlaywrightAiAdapter` (deterministic prefix grammar) and `StubVisualAdapter` (screenshot-only). Any step that needs a real AI backend records `not_implemented` in `stepLog`, so triage can see exactly which assertions are real and which are placeholders.

## v0 limitations

- **No live login.** `loginHook` throws; storage-state files are the only auth path that works out of the box.
- **No real AI actions.** Only deterministic `goto:/click:/fill:/press:` instructions resolve. AI `act`/`extract`/`observe` return `not_implemented`.
- **No real visual checks.** Screenshot is captured; the check itself is a stub.
- **No real Paperclip calls.** Intent is logged; no API traffic.
- **One browser, one role per mission.** Multi-context or multi-user flows aren't supported yet.
- **No retries.** A failing step ends the mission; we don't retry flaky steps automatically.

## Next steps

1. Wire app-specific login in `src/browser/auth.ts` (or generate storage-state files for each role).
2. Install Stagehand: `pnpm --filter @qa/runner add @browserbasehq/stagehand` and replace the stub.
3. Decide Magnitude integration path (API vs. embedded) and replace the Magnitude stub.
4. Get Paperclip API docs and replace `StubPaperclipClient`.
5. Add the Haiku-backed classifier worker (reads `prompts/fixability-classifier.md`) and the AI coding agent fix-agent driver (reads `prompts/ai-fix-agent.md`).
6. Add CI: schedule the smoke pack against staging, run on every PR against preview URLs.
