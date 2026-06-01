import type { Page } from 'playwright';
import type { VisualCheckAdapter, VisualCheckResult } from './VisualCheckAdapter.js';

/**
 * TODO(magnitude): Replace this stub with a real Magnitude (or equivalent
 * visual agent) integration.
 *
 * Likely shape:
 *   1. Capture a full-page screenshot at `opts.screenshotPath`.
 *   2. POST the image + instruction to Magnitude's API (or invoke a local
 *      multimodal model) and parse the structured response.
 *   3. Map findings into VisualCheckFinding[] and set status to pass/fail.
 *
 * Until then this returns `not_implemented` so the runner can record that
 * the check did not actually verify anything.
 */
export class MagnitudeVisualAdapter implements VisualCheckAdapter {
  readonly name = 'magnitude';

  async visualCheck(
    page: Page,
    _instruction: string,
    opts: { screenshotPath: string },
  ): Promise<VisualCheckResult> {
    try {
      await page.screenshot({ path: opts.screenshotPath, fullPage: true });
    } catch (err) {
      return { status: 'error', reason: `Screenshot failed: ${(err as Error).message}` };
    }
    return {
      status: 'not_implemented',
      reason: 'Magnitude adapter not wired. See TODO at top of MagnitudeVisualAdapter.ts.',
      screenshotPath: opts.screenshotPath,
    };
  }
}
