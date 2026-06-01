import type { Page } from 'playwright';
import type { VisualCheckAdapter, VisualCheckResult } from './VisualCheckAdapter.js';

/**
 * v0 default. Captures a screenshot at the requested path and returns
 * `not_implemented`. The screenshot still lands in the artifact directory so
 * humans can review post-hoc, and the structured result tells the runner the
 * step did not actually verify anything.
 */
export class StubVisualAdapter implements VisualCheckAdapter {
  readonly name = 'stub-visual';

  async visualCheck(
    page: Page,
    _instruction: string,
    opts: { screenshotPath: string },
  ): Promise<VisualCheckResult> {
    try {
      await page.screenshot({ path: opts.screenshotPath, fullPage: true });
    } catch (err) {
      return {
        status: 'error',
        reason: `Failed to capture screenshot: ${(err as Error).message}`,
      };
    }
    return {
      status: 'not_implemented',
      reason: 'No visual check backend wired. Screenshot captured for human review.',
      screenshotPath: opts.screenshotPath,
    };
  }
}
