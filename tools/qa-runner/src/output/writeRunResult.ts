import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RunResult } from './runResultSchema.js';

/**
 * Emit the run result to two places:
 *   1. `<artifactRoot>/run-result.json` — always, for later inspection.
 *   2. stdout — as a single-line JSON document when `json: true` (the
 *      default in non-TTY contexts like CI / Paperclip Routines).
 *
 * When `json: false`, we still write the file, but stdout gets a short
 * human-readable summary instead, so developers running locally don't get
 * a wall of JSON.
 */
export async function writeRunResult(result: RunResult, opts: { json: boolean }): Promise<void> {
  const filePath = join(result.artifactRoot, 'run-result.json');
  await writeFile(filePath, JSON.stringify(result, null, 2), 'utf8');

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(result)}\n`);
    return;
  }

  const lines = [
    `run ${result.runId}  [${result.status.toUpperCase()}]`,
    `env=${result.environment} baseUrl=${result.baseUrl}${result.buildSha ? ` build=${result.buildSha}` : ''}`,
    `artifacts: ${result.artifactRoot}`,
    '',
    ...result.missionResults.map(
      (m) => ` - ${m.missionId.padEnd(28)} ${m.status.padEnd(8)} (${m.durationMs}ms)`,
    ),
  ];
  if (result.defects.length > 0) {
    lines.push('', `defects (${result.defects.length}):`);
    for (const d of result.defects) {
      lines.push(` * [${d.severity}] ${d.title}  fp=${d.fingerprint.slice(0, 12)}`);
    }
  }
  process.stdout.write(`${lines.join('\n')}\n`);
}
