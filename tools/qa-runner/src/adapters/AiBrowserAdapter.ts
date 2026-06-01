import type { Page } from 'playwright';

export type AdapterStatus = 'ok' | 'not_implemented' | 'error';

export type AdapterResult<T = unknown> = {
  status: AdapterStatus;
  data?: T;
  reason?: string;
  errorSignature?: string;
};

/**
 * Common surface for any "AI-assisted browser" backend (Stagehand today,
 * potentially other agents tomorrow). Mission step dispatchers should depend
 * on this interface, never directly on a concrete adapter.
 */
export interface AiBrowserAdapter {
  readonly name: string;
  act(page: Page, instruction: string): Promise<AdapterResult<void>>;
  extract<T = unknown>(page: Page, instruction: string): Promise<AdapterResult<T>>;
  observe(page: Page, instruction: string): Promise<AdapterResult<{ found: boolean; selector?: string }>>;
}
