import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

/**
 * One run produces one artifact root. Each mission within the run gets its
 * own subdirectory. Paths are stable and predictable so they can be embedded
 * directly into defect JSON without further bookkeeping.
 *
 *   artifacts/qa-runs/<runId>/<missionId>/
 *     screenshot.png
 *     screenshot-<label>.png
 *     trace.zip
 *     console.log.jsonl
 *     network.log.jsonl
 *     run-result.json
 */
export type MissionArtifacts = {
  dir: string;
  screenshotPath: (label?: string) => string;
  tracePath: () => string;
  videoDir: () => string;
  consoleLogPath: () => string;
  networkLogPath: () => string;
  rawOutputPath: () => string;
  paperclipIntentPath: () => string;
  writeJson: (filename: string, payload: unknown) => Promise<string>;
};

export type RunArtifacts = {
  root: string;
  forMission: (missionId: string) => Promise<MissionArtifacts>;
};

export function makeRunId(): string {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}-` +
    `${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}-` +
    Math.random().toString(36).slice(2, 8)
  );
}

export async function createRunArtifacts(runId: string, baseDir = 'artifacts/qa-runs'): Promise<RunArtifacts> {
  const root = resolve(baseDir, runId);
  await mkdir(root, { recursive: true });
  return {
    root,
    async forMission(missionId: string): Promise<MissionArtifacts> {
      const dir = join(root, missionId);
      await mkdir(dir, { recursive: true });
      return {
        dir,
        screenshotPath: (label?: string) => join(dir, label ? `screenshot-${label}.png` : 'screenshot.png'),
        tracePath: () => join(dir, 'trace.zip'),
        videoDir: () => dir,
        consoleLogPath: () => join(dir, 'console.log.jsonl'),
        networkLogPath: () => join(dir, 'network.log.jsonl'),
        rawOutputPath: () => join(dir, 'run-result.json'),
        paperclipIntentPath: () => join(dir, 'paperclip.intent.jsonl'),
        async writeJson(filename: string, payload: unknown) {
          const fullPath = join(dir, filename);
          await writeFile(fullPath, JSON.stringify(payload, null, 2), 'utf8');
          return fullPath;
        },
      };
    },
  };
}
