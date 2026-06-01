import { createHash } from 'node:crypto';

/**
 * Normalize an error or assertion string so that repeated occurrences of the
 * same underlying problem produce the same fingerprint. We strip the things
 * that make every occurrence look unique:
 *
 *   - UUIDs            (any 8-4-4-4-12 hex pattern)
 *   - ISO timestamps   (2024-... and time fragments)
 *   - long hex IDs     (>= 8 hex chars)
 *   - bare numbers     (request IDs, ports, line numbers)
 *   - whitespace runs  (formatting drift)
 *
 * Result is lowercased so case differences from logs don't matter.
 */
export function normalizeErrorSignature(input: string): string {
  return input
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>')
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?/g, '<ts>')
    .replace(/\b[0-9a-f]{8,}\b/gi, '<hex>')
    .replace(/\b\d+\b/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export type FingerprintInput = {
  missionId: string;
  area?: string;
  route?: string;
  role?: string;
  errorSignature: string;
  expected?: string;
  actual?: string;
};

export function fingerprint(input: FingerprintInput): string {
  const parts = [
    input.missionId,
    input.area ?? '',
    input.route ?? '',
    input.role ?? '',
    normalizeErrorSignature(input.errorSignature),
    input.expected ? normalizeErrorSignature(input.expected) : '',
    input.actual ? normalizeErrorSignature(input.actual) : '',
  ];
  return createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 32);
}
