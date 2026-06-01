import { createWriteStream, type WriteStream } from 'node:fs';
import type { Page } from 'playwright';

export type NetworkEntry = {
  ts: string;
  kind: 'failed' | 'http_error';
  url: string;
  method: string;
  status?: number;
  statusText?: string;
  failure?: string;
  resourceType?: string;
};

export type NetworkCapture = {
  entries: NetworkEntry[];
  failures: NetworkEntry[];
  flush: () => Promise<void>;
};

export function attachNetworkCapture(page: Page, logPath: string): NetworkCapture {
  const entries: NetworkEntry[] = [];
  const failures: NetworkEntry[] = [];
  const stream: WriteStream = createWriteStream(logPath, { flags: 'a' });

  const write = (entry: NetworkEntry) => {
    entries.push(entry);
    failures.push(entry);
    stream.write(`${JSON.stringify(entry)}\n`);
  };

  page.on('requestfailed', (request) => {
    write({
      ts: new Date().toISOString(),
      kind: 'failed',
      url: request.url(),
      method: request.method(),
      failure: request.failure()?.errorText,
      resourceType: request.resourceType(),
    });
  });

  page.on('response', (response) => {
    const status = response.status();
    if (status >= 400) {
      const req = response.request();
      write({
        ts: new Date().toISOString(),
        kind: 'http_error',
        url: response.url(),
        method: req.method(),
        status,
        statusText: response.statusText(),
        resourceType: req.resourceType(),
      });
    }
  });

  return {
    entries,
    failures,
    flush: () =>
      new Promise<void>((resolveFn) => {
        stream.end(() => resolveFn());
      }),
  };
}
