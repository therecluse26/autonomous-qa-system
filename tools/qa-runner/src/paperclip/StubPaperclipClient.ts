import { appendFile } from 'node:fs/promises';
import type { PaperclipClient, PaperclipIssueRef, PaperclipResult } from './PaperclipClient.js';
import type { QaDefect } from '../defects/defectSchema.js';

/**
 * TODO(paperclip): Replace with a real PaperclipClient implementation once
 * the Paperclip API surface is known. The shape of method names + arguments
 * here matches the interface in PaperclipClient.ts — only the body changes.
 *
 * What the real client will need:
 *   - PAPERCLIP_API_URL    (base URL for the Paperclip API)
 *   - PAPERCLIP_API_TOKEN  (bearer token)
 *   - Endpoint specs for:
 *       POST  /issues                              create from defect
 *       POST  /issues/{id}/occurrences             update with occurrence
 *       POST  /issues/{id}/comments                add a comment
 *       GET   /issues?fingerprint=...&status=open  fingerprint lookup
 *
 * Until then this client logs intent to disk (`paperclip.intent.jsonl` in
 * the mission's artifact directory) so the orchestrator can see what *would*
 * have happened, and returns `stubbed` for every call.
 */
export class StubPaperclipClient implements PaperclipClient {
  readonly name = 'stub-paperclip';

  constructor(private readonly intentLogPath: string) {}

  private async logIntent(payload: Record<string, unknown>): Promise<void> {
    const line = JSON.stringify({ ts: new Date().toISOString(), ...payload });
    try {
      await appendFile(this.intentLogPath, `${line}\n`, 'utf8');
    } catch {
      // intent logging is best-effort; never fail a mission because of it
    }
  }

  async createIssueFromDefect(defect: QaDefect): Promise<PaperclipResult<PaperclipIssueRef>> {
    await this.logIntent({ op: 'createIssueFromDefect', fingerprint: defect.fingerprint, missionId: defect.missionId });
    return { status: 'stubbed', reason: 'StubPaperclipClient: would create issue from defect.' };
  }

  async updateIssueWithOccurrence(issueId: string, defect: QaDefect): Promise<PaperclipResult<PaperclipIssueRef>> {
    await this.logIntent({ op: 'updateIssueWithOccurrence', issueId, fingerprint: defect.fingerprint });
    return { status: 'stubbed', reason: 'StubPaperclipClient: would update issue with occurrence.' };
  }

  async commentOnIssue(issueId: string, markdown: string): Promise<PaperclipResult<void>> {
    await this.logIntent({ op: 'commentOnIssue', issueId, length: markdown.length });
    return { status: 'stubbed', reason: 'StubPaperclipClient: would comment on issue.' };
  }

  async findOpenIssueByFingerprint(fingerprint: string): Promise<PaperclipResult<PaperclipIssueRef | null>> {
    await this.logIntent({ op: 'findOpenIssueByFingerprint', fingerprint });
    return { status: 'stubbed', data: null, reason: 'StubPaperclipClient: no real lookup.' };
  }
}
