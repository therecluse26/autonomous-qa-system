import type { RuntimeConfig } from '../config.js';
import type { Mission } from '../missions/missionSchema.js';
import { fingerprint, normalizeErrorSignature } from './fingerprint.js';
import { type QaDefect, type Severity } from './defectSchema.js';

export type FailureContext = {
  mission: Mission;
  config: RuntimeConfig;
  failedAtRoute?: string;
  reproSteps: string[];
  errorMessages: string[];
  expected?: string;
  actual?: string;
  artifacts: {
    screenshotPaths?: string[];
    tracePath?: string;
    videoPaths?: string[];
    consoleLogPath?: string;
    networkLogPath?: string;
    rawOutputPath?: string;
  };
};

function severityFromRisk(risk: Mission['risk']): Severity {
  // Mission risk maps 1:1 to defect severity for v0. The classifier prompt
  // can downgrade later based on fixability/scope.
  switch (risk) {
    case 'critical':
      return 'critical';
    case 'high':
      return 'high';
    case 'medium':
      return 'medium';
    case 'low':
      return 'low';
    default:
      return 'medium';
  }
}

export function buildDefect(ctx: FailureContext): QaDefect {
  const { mission, config } = ctx;
  const errorSignature = ctx.errorMessages.join(' | ') || 'unspecified failure';
  const now = new Date().toISOString();

  const fp = fingerprint({
    missionId: mission.id,
    area: mission.area,
    route: ctx.failedAtRoute ?? mission.basePath,
    role: mission.role,
    errorSignature,
    expected: ctx.expected,
    actual: ctx.actual,
  });

  const defect: QaDefect = {
    source: 'paperclip-qa-runner',
    missionId: mission.id,
    missionName: mission.name,
    pack: mission.pack,
    environment: config.env,
    baseUrl: config.baseUrl,
    buildSha: config.buildSha,
    area: mission.area,
    route: ctx.failedAtRoute ?? mission.basePath,
    role: mission.role,
    risk: mission.risk,
    severity: severityFromRisk(mission.risk),
    title: `[${mission.id}] ${mission.name} failed`,
    expected: ctx.expected,
    actual: ctx.actual,
    reproSteps: ctx.reproSteps,
    errorSignatures: ctx.errorMessages.map(normalizeErrorSignature),
    artifacts: ctx.artifacts,
    fingerprint: fp,
    firstSeenAt: now,
    lastSeenAt: now,
  };

  return defect;
}
