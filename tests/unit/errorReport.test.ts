import { expect, test } from 'vitest';
import { ErrorReport } from '../../functions/src/domain/errorReport';

const DSN = 'https://key@example.ingest.de.sentry.io/1';

const envelope = (header: string) => Buffer.from(`${header}\n{"type":"event"}\n{}`);

test('only reports for the own project are passed on', () => {
    expect(ErrorReport.isFor(envelope(JSON.stringify({ dsn: DSN })), DSN)).toBe(true);
    expect(ErrorReport.isFor(envelope(JSON.stringify({ dsn: 'https://key@example.com/2' })), DSN)).toBe(false);
});

test.each(['{}', 'null', 'nonsense', ''])('a report that starts with "%s" is refused', header => {
    expect(ErrorReport.isFor(envelope(header), DSN)).toBe(false);
});

test('a report that is too large is refused', () => {
    const large = Buffer.concat([envelope(JSON.stringify({ dsn: DSN })), Buffer.alloc(ErrorReport.MAX_BYTES)]);

    expect(ErrorReport.isFor(large, DSN)).toBe(false);
});
