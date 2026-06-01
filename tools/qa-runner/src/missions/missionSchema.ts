import { z } from 'zod';

export const RoleSchema = z.enum(['admin', 'manager', 'user', 'anon']);
export type Role = z.infer<typeof RoleSchema>;

export const RiskSchema = z.enum(['low', 'medium', 'high', 'critical']);
export type Risk = z.infer<typeof RiskSchema>;

const GotoStep = z.object({
  type: z.literal('goto'),
  path: z.string(),
  description: z.string().optional(),
});

const ActionStep = z.object({
  type: z.literal('action'),
  instruction: z.string(),
  /**
   * Optional deterministic hint. When present the PlaywrightAiAdapter can
   * execute the step without LLM help. Supported prefixes: `click:`, `fill:`,
   * `press:`, `goto:`. Example: `click:[data-test=submit]`.
   */
  deterministic: z.string().optional(),
});

const AssertStep = z.object({
  type: z.literal('assert'),
  instruction: z.string(),
  /**
   * Optional deterministic checks. If provided, the runner verifies these
   * directly via Playwright before falling back to AI extract.
   */
  urlContains: z.string().optional(),
  titleContains: z.string().optional(),
  selectorVisible: z.string().optional(),
  selectorAbsent: z.string().optional(),
});

const VisualCheckStep = z.object({
  type: z.literal('visual_check'),
  instruction: z.string(),
});

const ExtractStep = z.object({
  type: z.literal('extract'),
  instruction: z.string(),
  as: z.string().describe('Variable name the result is bound to for later steps'),
});

export const StepSchema = z.discriminatedUnion('type', [
  GotoStep,
  ActionStep,
  AssertStep,
  VisualCheckStep,
  ExtractStep,
]);

export type Step = z.infer<typeof StepSchema>;

export const MissionSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'Mission id must be kebab-case'),
  name: z.string(),
  pack: z.string().optional(),
  role: RoleSchema.optional(),
  area: z.string().optional(),
  risk: RiskSchema.default('medium'),
  basePath: z.string().optional(),
  steps: z.array(StepSchema).min(1, 'A mission must have at least one step'),
});

export type Mission = z.infer<typeof MissionSchema>;
