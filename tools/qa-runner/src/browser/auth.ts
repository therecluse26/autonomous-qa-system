import { access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from 'playwright';
import type { Role } from '../missions/missionSchema.js';
import type { RuntimeConfig } from '../config.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * v0 auth model:
 *
 *  1. Preferred: a pre-generated Playwright storage state file at
 *     `tools/qa-runner/.auth/<role>.json`. The runner just loads it into the
 *     browser context. No live login traffic, fast, deterministic.
 *
 *  2. Fallback: live login via `loginHook`. App-specific — implement this
 *     when storage state regeneration becomes too painful (e.g., short-lived
 *     tokens, MFA prompts, fresh-user scenarios).
 *
 *  3. Future: API-created sessions. Wire here when an internal endpoint
 *     exists to mint a session cookie for a known test user.
 */

const AUTH_DIR = resolve(__dirname, '../../.auth');

export async function getStorageStateForRole(role: Role): Promise<string | null> {
  if (role === 'anon') return null;
  const candidate = join(AUTH_DIR, `${role}.json`);
  try {
    await access(candidate);
    return candidate;
  } catch {
    return null;
  }
}

export type LoginHook = (page: Page, role: Role, config: RuntimeConfig) => Promise<void>;

/**
 * App-specific login. This is intentionally a stub. To implement:
 *
 *   1. Navigate to the login route.
 *   2. Fill credentials sourced from `config.credentials[role]`.
 *   3. Submit, wait for the post-login route to be reachable.
 *
 * Example skeleton:
 *
 *   export const loginHook: LoginHook = async (page, role, config) => {
 *     const creds = config.credentials[role === 'anon' ? 'user' : role];
 *     if (!creds) throw new Error(`No credentials configured for role ${role}`);
 *     await page.goto(new URL('/login', config.baseUrl).toString());
 *     await page.getByLabel('Email').fill(creds.email);
 *     await page.getByLabel('Password').fill(creds.password);
 *     await page.getByRole('button', { name: /sign in/i }).click();
 *     await page.waitForURL(/\/(dashboard|home)/);
 *   };
 */
export const loginHook: LoginHook = async (_page, role) => {
  // TODO: implement once apps/web/ login UI is finalized.
  throw new Error(
    `[auth] loginHook is not implemented. Either generate ` +
      `tools/qa-runner/.auth/${role}.json (preferred) or implement the loginHook ` +
      `in src/browser/auth.ts.`,
  );
};
