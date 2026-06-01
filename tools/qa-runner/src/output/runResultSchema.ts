import { z } from 'zod';
import { QaDefectSchema } from '../defects/defectSchema.js';

export const MissionStatusSchema = z.enum(['passed', 'failed', 'error', 'skipped']);
export type MissionStatus = z.infer<typeof MissionStatusSchema>;

export const RunStatusSchema = z.enum(['passed', 'failed', 'error']);
export type RunStatus = z.infer<typeof RunStatusSchema>;

export const MissionResultSchema = z.object({
  missionId: z.string(),
  missionName: z.string(),
  status: MissionStatusSchema,
  startedAt: z.string(),
  finishedAt: z.string(),
  durationMs: z.number(),
  artifactDir: z.string(),
  stepLog: z.array(
    z.object({
      index: z.number(),
      type: z.string(),
      status: z.enum(['ok', 'failed', 'skipped', 'not_implemented']),
      reason: z.string().optional(),
    }),
  ),
  defect: QaDefectSchema.optional(),
  errorMessage: z.string().optional(),
});
export type MissionResult = z.infer<typeof MissionResultSchema>;

export const RunResultSchema = z.object({
  source: z.literal('paperclip-qa-runner'),
  runId: z.string(),
  status: RunStatusSchema,
  startedAt: z.string(),
  finishedAt: z.string(),
  environment: z.string(),
  baseUrl: z.string(),
  buildSha: z.string().optional(),
  artifactRoot: z.string(),
  missionResults: z.array(MissionResultSchema),
  defects: z.array(QaDefectSchema),
});
export type RunResult = z.infer<typeof RunResultSchema>;
