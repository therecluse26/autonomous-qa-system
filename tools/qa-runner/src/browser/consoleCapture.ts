import { createWriteStream, type WriteStream } from 'node:fs';
import type { Page } from 'playwright';

export type ConsoleEntry = {
  ts: string;
  type: 'log' | 'info' | 'warn' | 'error' | 'debug' | 'pageerror' | 'other';
  text: string;
  location?: { url: string; lineNumber: number; columnNumber: number };
};

export type ConsoleCapture = {
  entries: ConsoleEntry[];
  errors: ConsoleEntry[];
  flush: () => Promise<void>;
};

export function attachConsoleCapture(page: Page, logPath: string): ConsoleCapture {
  const entries: ConsoleEntry[] = [];
  const errors: ConsoleEntry[] = [];
  const stream: WriteStream = createWriteStream(logPath, { flags: 'a' });

  const write = (entry: ConsoleEntry) => {
    entries.push(entry);
    if (entry.type === 'error' || entry.type === 'pageerror') errors.push(entry);
    stream.write(`${JSON.stringify(entry)}\n`);
  };

  page.on('console', (msg) => {
    const type = msg.type();
    write({
      ts: new Date().toISOString(),
      type: (['log', 'info', 'warn', 'error', 'debug'].includes(type) ? type : 'other') as ConsoleEntry['type'],
      text: msg.text(),
      location: msg.location(),
    });
  });

  page.on('pageerror', (err) => {
    write({
      ts: new Date().toISOString(),
      type: 'pageerror',
      text: `${err.name}: ${err.message}`,
    });
  });

  return {
    entries,
    errors,
    flush: () =>
      new Promise<void>((resolveFn) => {
        stream.end(() => resolveFn());
      }),
  };
}
