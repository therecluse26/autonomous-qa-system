import { z } from 'zod';

export const RuntimeConfigSchema = z.object({
  baseUrl: z.string().url({ message: 'baseUrl must be a valid URL. Pass --base-url or set QA_BASE_URL.' }),
  env: z.string().min(1).default('staging'),
  buildSha: z.string().optional(),
  headed: z.boolean().default(false),
  missionDir: z.string().default('missions'),
  json: z.boolean().default(false),
  paperclipIssueId: z.string().optional(),
  credentials: z.object({
    admin: z.object({ email: z.string(), password: z.string() }).optional(),
    manager: z.object({ email: z.string(), password: z.string() }).optional(),
    user: z.object({ email: z.string(), password: z.string() }).optional(),
  }),
  secrets: z.object({
    anthropicApiKey: z.string().optional(),
    openaiApiKey: z.string().optional(),
    paperclipApiUrl: z.string().optional(),
    paperclipApiToken: z.string().optional(),
  }),
});

export type RuntimeConfig = z.infer<typeof RuntimeConfigSchema>;

export type CliOverrides = {
  baseUrl?: string;
  env?: string;
  headed?: boolean;
  missionDir?: string;
  json?: boolean;
  paperclipIssueId?: string;
};

function pickCredential(emailVar: string, passwordVar: string) {
  const email = process.env[emailVar];
  const password = process.env[passwordVar];
  if (email && password) return { email, password };
  return undefined;
}

export function loadConfig(overrides: CliOverrides = {}): RuntimeConfig {
  const raw = {
    baseUrl: overrides.baseUrl ?? process.env.QA_BASE_URL ?? '',
    env: overrides.env ?? process.env.QA_ENV ?? 'staging',
    buildSha: process.env.BUILD_SHA,
    headed: overrides.headed ?? false,
    missionDir: overrides.missionDir ?? 'missions',
    json: overrides.json ?? !process.stdout.isTTY,
    paperclipIssueId: overrides.paperclipIssueId,
    credentials: {
      admin: pickCredential('QA_ADMIN_EMAIL', 'QA_ADMIN_PASSWORD'),
      manager: pickCredential('QA_MANAGER_EMAIL', 'QA_MANAGER_PASSWORD'),
      user: pickCredential('QA_USER_EMAIL', 'QA_USER_PASSWORD'),
    },
    secrets: {
      anthropicApiKey: process.env.ANTHROPIC_API_KEY,
      openaiApiKey: process.env.OPENAI_API_KEY,
      paperclipApiUrl: process.env.PAPERCLIP_API_URL,
      paperclipApiToken: process.env.PAPERCLIP_API_TOKEN,
    },
  };

  return RuntimeConfigSchema.parse(raw);
}
