import type { Page } from 'playwright';
import type { AdapterResult, AiBrowserAdapter } from './AiBrowserAdapter.js';

/**
 * Deterministic fallback. Interprets a tiny grammar embedded in mission
 * instructions so common steps can run without any LLM:
 *
 *   goto:/some/path
 *   click:[data-test=submit]
 *   fill:[data-test=email]::user@example.com
 *   press:Enter
 *
 * Anything that doesn't match returns `not_implemented` so the caller knows
 * to fall back to a real AI adapter (Stagehand) or fail the step.
 */
export class PlaywrightAiAdapter implements AiBrowserAdapter {
  readonly name = 'playwright-deterministic';

  async act(page: Page, instruction: string): Promise<AdapterResult<void>> {
    const trimmed = instruction.trim();
    try {
      if (trimmed.startsWith('goto:')) {
        await page.goto(trimmed.slice('goto:'.length));
        return { status: 'ok' };
      }
      if (trimmed.startsWith('click:')) {
        await page.locator(trimmed.slice('click:'.length)).click();
        return { status: 'ok' };
      }
      if (trimmed.startsWith('fill:')) {
        const rest = trimmed.slice('fill:'.length);
        const sep = rest.indexOf('::');
        if (sep === -1) {
          return { status: 'error', reason: `fill: instruction missing "::" separator` };
        }
        const selector = rest.slice(0, sep);
        const value = rest.slice(sep + 2);
        await page.locator(selector).fill(value);
        return { status: 'ok' };
      }
      if (trimmed.startsWith('press:')) {
        await page.keyboard.press(trimmed.slice('press:'.length));
        return { status: 'ok' };
      }
      return {
        status: 'not_implemented',
        reason: `PlaywrightAiAdapter only understands goto:/click:/fill:/press: prefixes. Got: ${instruction.slice(0, 80)}`,
      };
    } catch (err) {
      const message = (err as Error).message;
      return { status: 'error', reason: message, errorSignature: message };
    }
  }

  async extract<T = unknown>(_page: Page, _instruction: string): Promise<AdapterResult<T>> {
    return { status: 'not_implemented', reason: 'extract requires an AI backend (e.g., Stagehand)' };
  }

  async observe(_page: Page, _instruction: string): Promise<AdapterResult<{ found: boolean }>> {
    return { status: 'not_implemented', reason: 'observe requires an AI backend (e.g., Stagehand)' };
  }
}
