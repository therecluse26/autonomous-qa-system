import type { Page } from 'playwright';
import type { RuntimeConfig } from '../config.js';
import { createBrowserContext } from '../browser/createBrowserContext.js';
import { attachConsoleCapture } from '../browser/consoleCapture.js';
import { attachNetworkCapture } from '../browser/networkCapture.js';
import type { MissionArtifacts } from '../browser/artifacts.js';
import type { AiBrowserAdapter } from '../adapters/AiBrowserAdapter.js';
import type { VisualCheckAdapter } from '../adapters/VisualCheckAdapter.js';
import { PlaywrightAiAdapter } from '../adapters/PlaywrightAiAdapter.js';
import { StubVisualAdapter } from '../adapters/StubVisualAdapter.js';
import { buildDefect, type FailureContext } from '../defects/defectReporter.js';
import type { MissionResult } from '../output/runResultSchema.js';
import type { Mission, Step } from './missionSchema.js';

type StepOutcome = {
  status: 'ok' | 'failed' | 'skipped' | 'not_implemented';
  reason?: string;
  errorSignature?: string;
  expected?: string;
  actual?: string;
};

export type RunMissionOptions = {
  mission: Mission;
  config: RuntimeConfig;
  artifacts: MissionArtifacts;
  aiAdapter?: AiBrowserAdapter;
  visualAdapter?: VisualCheckAdapter;
};

function absoluteUrl(baseUrl: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return new URL(path, baseUrl).toString();
}

async function runStep(
  step: Step,
  ctx: {
    page: Page;
    config: RuntimeConfig;
    artifacts: MissionArtifacts;
    aiAdapter: AiBrowserAdapter;
    visualAdapter: VisualCheckAdapter;
    index: number;
  },
): Promise<StepOutcome> {
  const { page, config, artifacts, aiAdapter, visualAdapter, index } = ctx;

  switch (step.type) {
    case 'goto': {
      const url = absoluteUrl(config.baseUrl, step.path);
      try {
        await page.goto(url, { waitUntil: 'load', timeout: 30_000 });
        return { status: 'ok' };
      } catch (err) {
        const message = (err as Error).message;
        return { status: 'failed', reason: `goto ${url} failed: ${message}`, errorSignature: message };
      }
    }

    case 'action': {
      const instruction = step.deterministic ?? step.instruction;
      const result = await aiAdapter.act(page, instruction);
      if (result.status === 'ok') return { status: 'ok' };
      if (result.status === 'not_implemented') {
        return {
          status: 'not_implemented',
          reason: result.reason ?? 'action not implemented by adapter',
        };
      }
      return { status: 'failed', reason: result.reason, errorSignature: result.errorSignature ?? result.reason };
    }

    case 'assert': {
      const failures: string[] = [];
      if (step.urlContains) {
        const url = page.url();
        if (!url.includes(step.urlContains)) {
          failures.push(`expected URL to contain "${step.urlContains}", got "${url}"`);
        }
      }
      if (step.titleContains) {
        const title = await page.title();
        if (!title.includes(step.titleContains)) {
          failures.push(`expected title to contain "${step.titleContains}", got "${title}"`);
        }
      }
      if (step.selectorVisible) {
        const visible = await page.locator(step.selectorVisible).first().isVisible().catch(() => false);
        if (!visible) failures.push(`expected selector visible: ${step.selectorVisible}`);
      }
      if (step.selectorAbsent) {
        const count = await page.locator(step.selectorAbsent).count();
        if (count > 0) failures.push(`expected selector absent but found ${count}: ${step.selectorAbsent}`);
      }
      if (!step.urlContains && !step.titleContains && !step.selectorVisible && !step.selectorAbsent) {
        return {
          status: 'not_implemented',
          reason: `assert "${step.instruction}" has no deterministic checks; AI-backed assert not yet wired.`,
        };
      }
      if (failures.length > 0) {
        return {
          status: 'failed',
          reason: failures.join('; '),
          expected: step.instruction,
          actual: failures.join('; '),
          errorSignature: failures.join('; '),
        };
      }
      return { status: 'ok' };
    }

    case 'visual_check': {
      const screenshotPath = artifacts.screenshotPath(`step-${index}-visual`);
      const result = await visualAdapter.visualCheck(page, step.instruction, { screenshotPath });
      if (result.status === 'pass') return { status: 'ok' };
      if (result.status === 'not_implemented') {
        return { status: 'not_implemented', reason: result.reason ?? 'visual check not implemented' };
      }
      if (result.status === 'fail') {
        const reason = (result.findings ?? []).map((f) => `[${f.severity}] ${f.description}`).join('; ');
        return {
          status: 'failed',
          reason: reason || 'visual check failed',
          expected: step.instruction,
          actual: reason,
          errorSignature: reason || 'visual check failed',
        };
      }
      return { status: 'failed', reason: result.reason ?? 'visual check errored' };
    }

    case 'extract': {
      const result = await aiAdapter.extract(page, step.instruction);
      if (result.status === 'ok') return { status: 'ok' };
      if (result.status === 'not_implemented') {
        return { status: 'not_implemented', reason: result.reason ?? 'extract not implemented' };
      }
      return { status: 'failed', reason: result.reason };
    }
  }
}

export async function runMission(opts: RunMissionOptions): Promise<MissionResult> {
  const { mission, config, artifacts } = opts;
  const aiAdapter = opts.aiAdapter ?? new PlaywrightAiAdapter();
  const visualAdapter = opts.visualAdapter ?? new StubVisualAdapter();

  const startedAt = new Date();
  const reproSteps: string[] = [];
  const errorMessages: string[] = [];
  const stepLog: MissionResult['stepLog'] = [];

  // Set up browser + capture hooks before any step runs.
  const session = await createBrowserContext({
    config,
    role: mission.role,
    videoDir: artifacts.videoDir(),
  });

  const consoleCap = attachConsoleCapture(session.page, artifacts.consoleLogPath());
  const networkCap = attachNetworkCapture(session.page, artifacts.networkLogPath());

  let firstFailure: StepOutcome | null = null;
  let failedAtRoute: string | undefined;
  let failedIndex: number | undefined;
  let runtimeError: Error | null = null;

  try {
    for (let i = 0; i < mission.steps.length; i++) {
      const step = mission.steps[i]!;
      const label =
        step.type === 'goto'
          ? `goto ${step.path}`
          : step.type === 'action'
            ? `action: ${step.instruction}`
            : step.type === 'assert'
              ? `assert: ${step.instruction}`
              : step.type === 'visual_check'
                ? `visual_check: ${step.instruction}`
                : `extract: ${step.instruction}`;
      reproSteps.push(`${i + 1}. ${label}`);

      const outcome = await runStep(step, {
        page: session.page,
        config,
        artifacts,
        aiAdapter,
        visualAdapter,
        index: i,
      });

      stepLog.push({
        index: i,
        type: step.type,
        status: outcome.status,
        reason: outcome.reason,
      });

      if (outcome.status === 'failed') {
        firstFailure = outcome;
        failedIndex = i;
        failedAtRoute = (() => {
          try {
            const u = new URL(session.page.url());
            return `${u.pathname}${u.search}`;
          } catch {
            return undefined;
          }
        })();
        if (outcome.errorSignature) errorMessages.push(outcome.errorSignature);
        else if (outcome.reason) errorMessages.push(outcome.reason);
        break;
      }
    }
  } catch (err) {
    runtimeError = err as Error;
  }

  // Fold in any console errors and network failures as signals.
  for (const e of consoleCap.errors) errorMessages.push(`console: ${e.text}`);
  for (const f of networkCap.failures.slice(0, 5)) {
    errorMessages.push(`network: ${f.kind} ${f.method} ${f.url}${f.status ? ` -> ${f.status}` : ''}`);
  }

  // Capture failure artifacts before tearing down.
  const screenshotPaths: string[] = [];
  if (firstFailure || runtimeError) {
    try {
      const path = artifacts.screenshotPath('failure');
      await session.page.screenshot({ path, fullPage: true });
      screenshotPaths.push(path);
    } catch {
      // best-effort
    }
  }

  await session.dispose({ tracePath: artifacts.tracePath() });
  await consoleCap.flush();
  await networkCap.flush();

  const finishedAt = new Date();

  if (runtimeError) {
    return {
      missionId: mission.id,
      missionName: mission.name,
      status: 'error',
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      durationMs: finishedAt.getTime() - startedAt.getTime(),
      artifactDir: artifacts.dir,
      stepLog,
      errorMessage: runtimeError.message,
    };
  }

  if (firstFailure) {
    const failureCtx: FailureContext = {
      mission,
      config,
      failedAtRoute,
      reproSteps,
      errorMessages,
      expected: firstFailure.expected,
      actual: firstFailure.actual,
      artifacts: {
        screenshotPaths,
        tracePath: artifacts.tracePath(),
        consoleLogPath: artifacts.consoleLogPath(),
        networkLogPath: artifacts.networkLogPath(),
        rawOutputPath: artifacts.rawOutputPath(),
      },
    };
    const defect = buildDefect(failureCtx);

    return {
      missionId: mission.id,
      missionName: mission.name,
      status: 'failed',
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      durationMs: finishedAt.getTime() - startedAt.getTime(),
      artifactDir: artifacts.dir,
      stepLog,
      defect,
    };
  }

  return {
    missionId: mission.id,
    missionName: mission.name,
    status: 'passed',
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt.getTime() - startedAt.getTime(),
    artifactDir: artifacts.dir,
    stepLog,
  };
}
