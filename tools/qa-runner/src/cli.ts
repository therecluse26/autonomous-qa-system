import { Command } from 'commander';
import { loadConfig } from './config.js';
import { loadMissionById, loadMissionsByPack, MissionNotFoundError, MissionValidationError } from './missions/loadMission.js';
import { runMission } from './missions/runMission.js';
import { createRunArtifacts, makeRunId } from './browser/artifacts.js';
import { writeRunResult } from './output/writeRunResult.js';
import type { RunResult, MissionResult } from './output/runResultSchema.js';
import type { Mission } from './missions/missionSchema.js';

type CommonOpts = {
  env?: string;
  baseUrl?: string;
  json?: boolean;
  headed?: boolean;
  missionDir?: string;
  paperclipIssueId?: string;
};

function buildProgram(): Command {
  const program = new Command();
  program
    .name('qa-runner')
    .description('Browser QA mission runner — Playwright base with AI/visual adapter slots')
    .version('0.1.0');

  const addCommonOptions = (cmd: Command) =>
    cmd
      .option('--env <name>', 'Environment label (staging, prod, preview)')
      .option('--base-url <url>', 'Base URL to navigate against (overrides QA_BASE_URL)')
      .option('--json', 'Emit run result JSON on stdout (default in non-TTY)')
      .option('--headed', 'Launch the browser in headed mode for local debugging')
      .option('--mission-dir <path>', 'Directory containing mission files', 'missions')
      .option('--paperclip-issue-id <id>', 'Existing Paperclip issue to update with the run');

  addCommonOptions(
    program
      .command('mission <id>')
      .description('Run a single mission by id')
      .action(async (id: string, opts: CommonOpts) => {
        await runEntrypoint('mission', { ids: [id], pack: undefined }, opts);
      }),
  );

  addCommonOptions(
    program
      .command('pack <pack>')
      .description('Run all missions tagged with a given pack')
      .action(async (pack: string, opts: CommonOpts) => {
        await runEntrypoint('pack', { ids: [], pack }, opts);
      }),
  );

  addCommonOptions(
    program
      .command('verify <id>')
      .description('Run a single mission against a PR preview URL (alias for mission)')
      .action(async (id: string, opts: CommonOpts) => {
        await runEntrypoint('verify', { ids: [id], pack: undefined }, opts);
      }),
  );

  return program;
}

async function runEntrypoint(
  mode: 'mission' | 'pack' | 'verify',
  selector: { ids: string[]; pack: string | undefined },
  opts: CommonOpts,
): Promise<void> {
  const startedAt = new Date();
  const runId = makeRunId();
  let artifactRoot = '';

  try {
    const config = loadConfig({
      baseUrl: opts.baseUrl,
      env: opts.env,
      headed: opts.headed,
      missionDir: opts.missionDir,
      json: opts.json,
      paperclipIssueId: opts.paperclipIssueId,
    });

    const runArtifacts = await createRunArtifacts(runId);
    artifactRoot = runArtifacts.root;

    let missions: Mission[];
    if (selector.pack) {
      missions = await loadMissionsByPack(selector.pack, config.missionDir);
      if (missions.length === 0) {
        throw new MissionNotFoundError(`pack:${selector.pack}`, config.missionDir);
      }
    } else {
      missions = [];
      for (const id of selector.ids) {
        missions.push(await loadMissionById(id, config.missionDir));
      }
    }

    const missionResults: MissionResult[] = [];
    for (const mission of missions) {
      const missionArtifacts = await runArtifacts.forMission(mission.id);
      const result = await runMission({ mission, config, artifacts: missionArtifacts });
      // Persist per-mission run result for downstream consumers (Paperclip,
      // future fix agents) even before the aggregate is written.
      await missionArtifacts.writeJson('mission-result.json', result);
      missionResults.push(result);
    }

    const defects = missionResults.flatMap((m) => (m.defect ? [m.defect] : []));
    const status: RunResult['status'] = missionResults.some((m) => m.status === 'error')
      ? 'error'
      : missionResults.some((m) => m.status === 'failed')
        ? 'failed'
        : 'passed';

    const finishedAt = new Date();
    const runResult: RunResult = {
      source: 'paperclip-qa-runner',
      runId,
      status,
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      environment: config.env,
      baseUrl: config.baseUrl,
      buildSha: config.buildSha,
      artifactRoot,
      missionResults,
      defects,
    };

    await writeRunResult(runResult, { json: config.json });

    process.exitCode = status === 'passed' ? 0 : status === 'failed' ? 1 : 2;
  } catch (err) {
    const message = (err as Error).message;
    const errorPayload = {
      source: 'paperclip-qa-runner',
      runId,
      status: 'error' as const,
      mode,
      artifactRoot,
      error: {
        name: (err as Error).name,
        message,
        kind:
          err instanceof MissionNotFoundError
            ? 'mission_not_found'
            : err instanceof MissionValidationError
              ? 'mission_invalid'
              : 'runtime',
      },
    };
    process.stdout.write(`${JSON.stringify(errorPayload)}\n`);
    process.stderr.write(`[qa-runner] ${message}\n`);
    process.exitCode = 2;
  }
}

const program = buildProgram();
program.parseAsync(process.argv).catch((err) => {
  process.stderr.write(`[qa-runner] fatal: ${(err as Error).message}\n`);
  process.exit(2);
});
