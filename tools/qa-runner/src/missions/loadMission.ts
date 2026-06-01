import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { type Mission, MissionSchema } from './missionSchema.js';

export class MissionNotFoundError extends Error {
  constructor(id: string, searchedDir: string) {
    super(`Mission "${id}" not found under ${searchedDir}`);
    this.name = 'MissionNotFoundError';
  }
}

export class MissionValidationError extends Error {
  constructor(filePath: string, issues: string) {
    super(`Mission file ${filePath} failed validation:\n${issues}`);
    this.name = 'MissionValidationError';
  }
}

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await walk(full)));
    } else if (entry.isFile()) {
      const ext = extname(entry.name).toLowerCase();
      if (ext === '.yaml' || ext === '.yml' || ext === '.json') {
        out.push(full);
      }
    }
  }
  return out;
}

async function readMissionFile(filePath: string): Promise<Mission> {
  const raw = await readFile(filePath, 'utf8');
  const ext = extname(filePath).toLowerCase();
  let parsed: unknown;
  try {
    parsed = ext === '.json' ? JSON.parse(raw) : parseYaml(raw);
  } catch (err) {
    throw new MissionValidationError(filePath, (err as Error).message);
  }
  const result = MissionSchema.safeParse(parsed);
  if (!result.success) {
    throw new MissionValidationError(filePath, JSON.stringify(result.error.issues, null, 2));
  }
  return result.data;
}

export async function loadMissionById(id: string, missionDir: string): Promise<Mission> {
  const absDir = resolve(missionDir);
  try {
    await stat(absDir);
  } catch {
    throw new MissionNotFoundError(id, absDir);
  }

  const files = await walk(absDir);
  for (const file of files) {
    const mission = await readMissionFile(file);
    if (mission.id === id) return mission;
  }
  throw new MissionNotFoundError(id, absDir);
}

export async function loadMissionsByPack(pack: string, missionDir: string): Promise<Mission[]> {
  const absDir = resolve(missionDir);
  const files = await walk(absDir);
  const out: Mission[] = [];
  for (const file of files) {
    const mission = await readMissionFile(file);
    if (mission.pack === pack) out.push(mission);
  }
  return out;
}
