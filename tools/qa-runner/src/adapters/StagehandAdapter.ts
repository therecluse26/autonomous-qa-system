import type { Page } from 'playwright';
import type { AdapterResult, AiBrowserAdapter } from './AiBrowserAdapter.js';

/**
 * TODO(stagehand): Replace this stub with a real Stagehand integration.
 *
 *   pnpm --filter @qa/runner add @browserbasehq/stagehand
 *
 *   import { Stagehand } from '@browserbasehq/stagehand';
 *   const sh = new Stagehand({ env: 'LOCAL', modelName: 'claude-opus-4-7', ... });
 *   await sh.init({ page });
 *   await sh.page.act(instruction);
 *
 * Keep this class behind the AiBrowserAdapter interface so callers don't
 * change when Stagehand is wired in.
 */
export class StagehandAdapter implements AiBrowserAdapter {
  readonly name = 'stagehand';

  async act(_page: Page, _instruction: string): Promise<AdapterResult<void>> {
    return {
      status: 'not_implemented',
      reason: 'Stagehand adapter not installed. Run: pnpm --filter @qa/runner add @browserbasehq/stagehand',
    };
  }

  async extract<T = unknown>(_page: Page, _instruction: string): Promise<AdapterResult<T>> {
    return {
      status: 'not_implemented',
      reason: 'Stagehand adapter not installed. Run: pnpm --filter @qa/runner add @browserbasehq/stagehand',
    };
  }

  async observe(_page: Page, _instruction: string): Promise<AdapterResult<{ found: boolean }>> {
    return {
      status: 'not_implemented',
      reason: 'Stagehand adapter not installed. Run: pnpm --filter @qa/runner add @browserbasehq/stagehand',
    };
  }
}
