#!/usr/bin/env node
// Thin shim so the runner can be invoked as a binary after `pnpm build`.
// During development, prefer `pnpm dev` (tsx src/cli.ts) instead.
import('../dist/cli.js').catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[qa-runner] Failed to load compiled CLI. Did you run `pnpm --filter @qa/runner build`?');
  console.error(err);
  process.exit(2);
});
