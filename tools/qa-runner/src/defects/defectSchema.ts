import { z } from 'zod';
import { RiskSchema, RoleSchema } from '../missions/missionSchema.js';

export const SeveritySchema = z.enum(['low', 'medium', 'high', 'critical']);
export type Severity = z.infer<typeof SeveritySchema>;

export const ArtifactRefsSchema = z.object({
  screenshotPaths: z.array(z.string()).optional(),
  tracePath: z.string().optional(),
  videoPaths: z.array(z.string()).optional(),
  consoleLogPath: z.string().optional(),
  networkLogPath: z.string().optional(),
  rawOutputPath: z.string().optional(),
});

export const QaDefectSchema = z.object({
  source: z.literal('paperclip-qa-runner'),
  missionId: z.string(),
  missionName: z.string(),
  pack: z.string().optional(),
  environment: z.string(),
  baseUrl: z.string(),
  buildSha: z.string().optional(),
  area: z.string().optional(),
  route: z.string().optional(),
  role: RoleSchema.optional(),
  risk: RiskSchema.optional(),
  severity: SeveritySchema,
  title: z.string(),
  expected: z.string().optional(),
  actual: z.string().optional(),
  reproSteps: z.array(z.string()),
  errorSignatures: z.array(z.string()),
  artifacts: ArtifactRefsSchema,
  fingerprint: z.string(),
  firstSeenAt: z.string().optional(),
  lastSeenAt: z.string().optional(),
});

export type QaDefect = z.infer<typeof QaDefectSchema>;
