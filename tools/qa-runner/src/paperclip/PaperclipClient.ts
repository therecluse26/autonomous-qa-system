import type { QaDefect } from '../defects/defectSchema.js';

export type PaperclipResult<T = unknown> = {
  status: 'ok' | 'stubbed' | 'error';
  data?: T;
  reason?: string;
};

export type PaperclipIssueRef = {
  id: string;
  url?: string;
};

/**
 * Abstraction over the Paperclip API. The v0 default is StubPaperclipClient
 * which performs no network I/O — see that file. Once the Paperclip API is
 * known, implement a real client behind this same interface.
 *
 * Design notes:
 *   - All methods return PaperclipResult<T> rather than throwing, so the
 *     runner can record stubbed/errored interactions in the run result
 *     without crashing the whole mission.
 *   - findOpenIssueByFingerprint is the dedupe primitive: if it returns an
 *     existing issue, the orchestrator should prefer updateIssueWithOccurrence
 *     over createIssueFromDefect.
 */
export interface PaperclipClient {
  readonly name: string;
  createIssueFromDefect(defect: QaDefect): Promise<PaperclipResult<PaperclipIssueRef>>;
  updateIssueWithOccurrence(issueId: string, defect: QaDefect): Promise<PaperclipResult<PaperclipIssueRef>>;
  commentOnIssue(issueId: string, markdown: string): Promise<PaperclipResult<void>>;
  findOpenIssueByFingerprint(fingerprint: string): Promise<PaperclipResult<PaperclipIssueRef | null>>;
}
