import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import type { RuntimeConfig } from '../config.js';
import type { Role } from '../missions/missionSchema.js';
import { getStorageStateForRole } from './auth.js';

export type BrowserSession = {
  browser: Browser;
  context: BrowserContext;
  page: Page;
  dispose: (opts?: { tracePath?: string }) => Promise<void>;
};

export async function createBrowserContext(opts: {
  config: RuntimeConfig;
  role: Role | undefined;
  videoDir?: string;
}): Promise<BrowserSession> {
  const { config, role, videoDir } = opts;

  const browser = await chromium.launch({ headless: !config.headed });

  const storageState = role ? await getStorageStateForRole(role) : null;

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    storageState: storageState ?? undefined,
    recordVideo: videoDir ? { dir: videoDir } : undefined,
  });

  await context.tracing.start({ screenshots: true, snapshots: true, sources: true });

  const page = await context.newPage();

  const dispose = async ({ tracePath }: { tracePath?: string } = {}) => {
    try {
      if (tracePath) {
        await context.tracing.stop({ path: tracePath });
      } else {
        await context.tracing.stop();
      }
    } catch {
      // tracing may already be stopped
    }
    await context.close();
    await browser.close();
  };

  return { browser, context, page, dispose };
}
