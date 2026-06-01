import type { Page } from 'playwright';

export type VisualCheckStatus = 'pass' | 'fail' | 'not_implemented' | 'error';

export type VisualCheckFinding = {
  severity: 'low' | 'medium' | 'high';
  description: string;
};

export type VisualCheckResult = {
  status: VisualCheckStatus;
  reason?: string;
  findings?: VisualCheckFinding[];
  screenshotPath?: string;
};

/**
 * Surface for any "visually inspect the page" backend. The mission step
 * dispatcher only ever depends on this interface — concrete adapters
 * (Magnitude, GPT-4V, future visual agents) are swapped at construction.
 */
export interface VisualCheckAdapter {
  readonly name: string;
  visualCheck(page: Page, instruction: string, opts: { screenshotPath: string }): Promise<VisualCheckResult>;
}
